import React, { useEffect, useState } from "react";
import { fetchAppSettings, fetchSupplyWantMatch, setSupplyWantMatch } from "../services/adminService.js";

import { isGlobalMatchEnabled } from "../../shared/utils/wantMatching.js";

// خياران منفصلان خاصان باليوزر، كل واحد ميزة، والافتراضي غير مفعّل.
// فوقهما مفتاحان عامان للموقع كله في إعدادات الإدارة؛ إن أُطفئ العام
// يصبح خيار اليوزر المقابل غير فعال: معطّل ومبهت ولا تظهر مطابقة.
// قبل لصق SQL يظهران معطّلين.
const TOGGLES = [
  { kind: "supply", label: "إظهار تطابق العرض مع الطلب — خاص باليوزر" },
  { kind: "want", label: "إظهار تطابق الطلب مع العرض — خاص باليوزر" },
];
export default function SupplyWantMatchToggle({ userId, adminId, isAdmin }) {
  const [state, setState] = useState({ ready: null, supply: false, want: false });
  const [globals, setGlobals] = useState(null);
  const [busy, setBusy] = useState("");

  useEffect(() => {
    let alive = true;
    if (!userId) return undefined;
    fetchSupplyWantMatch(userId)
      .then(result => { if (alive) setState(result); })
      .catch(() => {});
    fetchAppSettings()
      .then(rows => { if (alive) setGlobals({ supply: isGlobalMatchEnabled(rows, false), want: isGlobalMatchEnabled(rows, true) }); })
      .catch(() => { if (alive) setGlobals({ supply: true, want: true }); });
    return () => { alive = false; };
  }, [userId]);

  async function toggle(kind) {
    if (busy || state.ready === false || !isAdmin || !globals?.[kind]) return;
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
        const globalOff = globals !== null && !globals[kind];
        const disabled = Boolean(busy) || state.ready === false || !isAdmin || globals === null || globalOff;
        return (
          <button
            key={kind}
            type="button"
            onClick={() => toggle(kind)}
            disabled={disabled}
            style={{
              width: "100%", padding: "8px", borderRadius: 8,
              border: "1.5px solid " + (!globalOff && enabled ? "#BBF7D0" : "#E5E7EB"),
              background: !globalOff && enabled ? "#F0FDF4" : "#F3F4F6",
              color: !globalOff && enabled ? "#16A34A" : "#9CA3AF",
              fontSize: 11, fontWeight: 700,
              cursor: disabled ? "not-allowed" : "pointer",
              fontFamily: "inherit", opacity: disabled ? 0.6 : 1
            }}
          >
            {state.ready === false
              ? `🔗 ${label} (بانتظار SQL)`
              : globalOff
                ? `🔗 ${label}: المفتاح العام مطفأ — غير فعال`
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
