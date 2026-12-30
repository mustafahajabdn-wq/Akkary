import React, { useEffect, useState } from "react";
import { fetchSupplyWantMatch, setSupplyWantMatch } from "../services/adminService.js";

// خياران منفصلان لكل حساب، كل واحد ميزة، والافتراضي غير مفعّل:
// 1) إظهار تطابق العرض مع الطلب: إعلان العرض يعرض الطلبات تحت الأسئلة.
// 2) إظهار تطابق الطلب مع العرض: إعلان الطلب يعرض العروض تحت الأسئلة.
// قبل لصق SQL يظهران معطّلين.
const TOGGLES = [
  { kind: "supply", label: "إظهار تطابق العرض مع الطلب" },
  { kind: "want", label: "إظهار تطابق الطلب مع العرض" },
];
export default function SupplyWantMatchToggle({ userId, adminId, isAdmin }) {
  const [state, setState] = useState({ ready: null, supply: false, want: false });
  const [busy, setBusy] = useState("");

  useEffect(() => {
    let alive = true;
    if (!userId) return undefined;
    fetchSupplyWantMatch(userId)
      .then(result => { if (alive) setState(result); })
      .catch(() => {});
    return () => { alive = false; };
  }, [userId]);

  async function toggle(kind) {
    if (busy || state.ready === false || !isAdmin) return;
    setBusy(kind);
    try {
      setState(await setSupplyWantMatch(userId, kind, !state[kind], adminId || null));
    } catch (err) {
      window.alert("تعذر تغيير الخيار: " + (err?.message || err));
    } finally {
      setBusy("");
    }
  }

  return (
    <div onClick={e => e.stopPropagation()} style={{ marginTop: 8, display: "grid", gap: 6 }}>
      {TOGGLES.map(({ kind, label }) => {
        const enabled = Boolean(state[kind]);
        const disabled = Boolean(busy) || state.ready === false || !isAdmin;
        return (
          <button
            key={kind}
            type="button"
            onClick={() => toggle(kind)}
            disabled={disabled}
            style={{
              width: "100%", padding: "8px", borderRadius: 8,
              border: "1.5px solid " + (enabled ? "#BBF7D0" : "#E5E7EB"),
              background: enabled ? "#F0FDF4" : "#F9FAFB",
              color: enabled ? "#16A34A" : "#6B7280",
              fontSize: 11, fontWeight: 700,
              cursor: disabled ? "not-allowed" : "pointer",
              fontFamily: "inherit", opacity: state.ready === false ? 0.6 : 1
            }}
          >
            {state.ready === false
              ? `🔗 ${label} (بانتظار SQL)`
              : busy === kind
                ? "⏳ جارٍ التنفيذ..."
                : enabled
                  ? `✓ ${label}: مفعّل`
                  : `${label}: غير مفعّل`}
          </button>
        );
      })}
    </div>
  );
}
