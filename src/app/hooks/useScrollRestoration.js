import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

// حفظ موضع تمرير النافذة لكل إدخال في سجل التنقل (location.key) واستعادته
// عند الرجوع/التقدم (POP)، حتى تعود القائمة إلى موضع الإعلان نفسه بعد فتحه
// والرجوع منه. عند فتح صفحة جديدة (PUSH/REPLACE) تبدأ من الأعلى كالمعتاد.
const positions = new Map();
const MAX_ENTRIES = 60;

function savePosition(key) {
  if (!key) return;
  positions.set(key, window.scrollY);
  if (positions.size > MAX_ENTRIES) {
    positions.delete(positions.keys().next().value);
  }
}

export function useScrollRestoration() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const keyRef = useRef(location.key);
  const firstRef = useRef(true);

  // تتبّع التمرير وحفظه تحت مفتاح الصفحة الحالية، مع حفظ فوري عند النقر
  // قبل أن يغيّر التنقل محتوى الصفحة وينكمش طولها.
  useEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }

    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        savePosition(keyRef.current);
      });
    };
    const onClickCapture = () => savePosition(keyRef.current);

    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("click", onClickCapture, true);
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("click", onClickCapture, true);
    };
  }, []);

  useEffect(() => {
    const key = location.key;
    const isFirst = firstRef.current;
    firstRef.current = false;
    keyRef.current = key;

    // أول تحميل: لا نتدخل في موضع التمرير.
    if (isFirst) return;

    if (navigationType !== "POP") {
      window.scrollTo(0, 0);
      return;
    }

    const target = positions.get(key) || 0;
    if (!target) {
      window.scrollTo(0, 0);
      return;
    }

    // القائمة قد لا تكون اكتملت بعد (بيانات تُجلب أو صور تُحمّل)،
    // فنعيد فرض الموضع حتى يستقر أو يتدخل المستخدم بنفسه.
    let cancelled = false;
    const cancel = () => {
      cancelled = true;
    };
    window.addEventListener("touchstart", cancel, { passive: true, once: true });
    window.addEventListener("wheel", cancel, { passive: true, once: true });
    window.addEventListener("keydown", cancel, { once: true });

    const started = Date.now();
    const attempt = () => {
      if (cancelled) return;
      window.scrollTo(0, target);
      const elapsed = Date.now() - started;
      const reached = Math.abs(window.scrollY - target) <= 2;
      if (elapsed < 1500 && (!reached || elapsed < 400)) {
        setTimeout(attempt, 50);
      }
    };
    requestAnimationFrame(attempt);

    return () => {
      cancelled = true;
      window.removeEventListener("touchstart", cancel);
      window.removeEventListener("wheel", cancel);
      window.removeEventListener("keydown", cancel);
    };
  }, [location.key, navigationType]);
}
