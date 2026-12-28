// التعافي من حزم قديمة بعد نشر جديد.
//
// عند نشر إصدار جديد تتغيّر أسماء حزم JS (hash)، وصفحة مفتوحة من
// الإصدار السابق قد تطلب حزمة حُذفت من الخادم فيفشل التحميل الديناميكي.
// الحل: إعادة تحميل واحدة تجلب index الجديد، مع تجاوز كاش الصفحات
// والحزم القديمة، ودون إلغاء تسجيل Service Worker حتى لا ينكسر
// اشتراك Push، ودون مسح بيانات المستخدم أو جلسته.

export const CHUNK_RELOAD_KEY = "aq_chunk_reload_at";
// لا إعادة ثانية خلال خمس دقائق: إن تكرر الخطأ بعد إعادة التحميل
// فالمشكلة ليست نسخة قديمة، وتظهر شاشة الخطأ بدل حلقة إعادة تحميل.
export const CHUNK_RELOAD_COOLDOWN_MS = 5 * 60 * 1000;

const CHUNK_ERROR_PATTERNS = [
  /Failed to fetch dynamically imported module/i,
  /Importing a module script failed/i,
  /error loading dynamically imported module/i,
  /Loading chunk [\w-]+ failed/i,
  /Unable to preload CSS/i,
];

export function isChunkLoadError(err) {
  if (!err) return false;
  if (err.name === "ChunkLoadError") return true;
  const msg = String(err.message || err || "");
  return CHUNK_ERROR_PATTERNS.some(pattern => pattern.test(msg));
}

export function shouldRecoverFromChunkError(lastReloadAt, now = Date.now()) {
  const last = Number(lastReloadAt || 0);
  if (!last) return true;
  return now - last >= CHUNK_RELOAD_COOLDOWN_MS;
}

// كاشات النسخة القديمة فقط: precache الحزم والصفحات وحزم lazy.
// كاشات الصور تبقى، واشتراك Push لا يمسّه حذف الكاش أصلاً.
export function isStaleAppCache(cacheName) {
  const name = String(cacheName || "");
  return (
    name.startsWith("workbox-precache") ||
    name === "pages-cache" ||
    name === "lazy-chunks-cache"
  );
}

function readLastReloadAt() {
  try {
    return Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || 0);
  } catch {
    return 0;
  }
}

export function canRecoverFromChunkError(now = Date.now()) {
  if (typeof window === "undefined") return false;
  // دون اتصال قد يكون الفشل شبكياً لا نسخة قديمة؛ لا نمسح الكاش
  // الذي يخدم العمل دون اتصال، وتظهر شاشة الخطأ كالمعتاد.
  if (typeof navigator !== "undefined" && navigator.onLine === false) return false;
  return shouldRecoverFromChunkError(readLastReloadAt(), now);
}

async function prepareFreshLoad() {
  const tasks = [];

  if ("caches" in window) {
    tasks.push(
      caches
        .keys()
        .then(names =>
          Promise.all(
            names.filter(isStaleAppCache).map(name => caches.delete(name))
          )
        )
        .catch(() => {})
    );
  }

  if ("serviceWorker" in navigator) {
    // تحديث التسجيل القائم لا إلغاؤه: إلغاء التسجيل ينهي اشتراك Push.
    tasks.push(
      navigator.serviceWorker
        .getRegistration()
        .then(registration => registration?.update())
        .catch(() => {})
    );
  }

  // لا نعلّق إعادة التحميل إن تأخر الكاش أو التحديث.
  await Promise.race([
    Promise.all(tasks),
    new Promise(resolve => setTimeout(resolve, 1500)),
  ]);
}

// يعيد true إن بدأ التعافي وستُعاد إعادة تحميل الصفحة.
export function recoverFromChunkError() {
  if (!canRecoverFromChunkError()) return false;

  try {
    sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
  } catch {
    // بلا sessionStorage لا حماية من الحلقة؛ لا نعيد التحميل تلقائياً.
    return false;
  }

  void prepareFreshLoad().finally(() => {
    // app_version يمنع تقديم index القديم من كاش المتصفح أو الصفحات.
    const url = new URL(window.location.href);
    url.searchParams.set("app_version", String(Date.now()));
    window.location.replace(url.toString());
  });

  return true;
}

// Vite يطلق هذا الحدث عند فشل تحميل حزمة ديناميكية قبل أن يصل
// الخطأ إلى React؛ نتعافى منه مباشرة حتى لا تظهر شاشة الخطأ.
export function installChunkRecoveryListener() {
  if (typeof window === "undefined") return;
  window.addEventListener("vite:preloadError", event => {
    if (recoverFromChunkError()) event.preventDefault();
  });
}
