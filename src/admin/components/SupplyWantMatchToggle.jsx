import React, { useEffect, useState } from "react";
import { fetchSupplyWantMatch, setSupplyWantMatch } from "../services/adminService.js";

// خيار لكل حساب: إظهار تطابق في الإعلان مع المطلوب.
// الافتراضي غير مفعّل لكل الحسابات؛ عند تفعيله تظهر في إعلان العرض
// (بيع/إيجار) الطلبات المطابقة تحت الأسئلة. قبل لصق SQL يظهر معطّلاً.
export default function SupplyWantMatchToggle({ userId, adminId, isAdmin }) {
  const [state, setState] = useState({ ready: null, enabled: false });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    if (!userId) return undefined;
    fetchSupplyWantMatch(userId)
      .then(result => { if (alive) setState(result); })
      .catch(() => {});
    return () => { alive = false; };
  }, [userId]);

  async function toggle(e) {
    e?.stopPropagation?.();
    if (busy || state.ready === false || !isAdmin) return;
    setBusy(true);
    try {
      setState(await setSupplyWantMatch(userId, !state.enabled, adminId || null));
    } catch (err) {
      window.alert("تعذر تغيير الخيار: " + (err?.message || err));
    } finally {
      setBusy(false);
    }
  }

  const disabled = busy || state.ready === false || !isAdmin;
  return (
    <div onClick={e => e.stopPropagation()} style={{ marginTop: 8 }}>
      <button
        type="button"
        onClick={toggle}
        disabled={disabled}
        style={{
          width: "100%", padding: "8px", borderRadius: 8,
          border: "1.5px solid " + (state.enabled ? "#BBF7D0" : "#E5E7EB"),
          background: state.enabled ? "#F0FDF4" : "#F9FAFB",
          color: state.enabled ? "#16A34A" : "#6B7280",
          fontSize: 11, fontWeight: 700,
          cursor: disabled ? "not-allowed" : "pointer",
          fontFamily: "inherit", opacity: state.ready === false ? 0.6 : 1
        }}
      >
        {state.ready === false
          ? "🔗 إظهار تطابق في الإعلان مع المطلوب (بانتظار SQL)"
          : busy
            ? "⏳ جارٍ التنفيذ..."
            : state.enabled
              ? "✓ إظهار تطابق في الإعلان مع المطلوب: مفعّل"
              : "إظهار تطابق في الإعلان مع المطلوب: غير مفعّل"}
      </button>
    </div>
  );
}
