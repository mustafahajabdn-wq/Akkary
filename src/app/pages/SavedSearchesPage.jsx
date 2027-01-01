import React, { useState, useEffect } from "react";
import { C } from "../../shared/constants/colors.js";
import { IslamicPattern, Wave } from "../../shared/components/icons.jsx";
import { BackButton } from "../../shared/components/common/BackButton.jsx";
import { fetchMyAlerts, setAlertStatus, renewAlert, deleteAlert, fetchSmartAlertSettings } from "../services/alertService.js";
import { alertLabel } from "../../shared/services/smartAlerts.js";
import { S } from "../../shared/styles/primitives.js";

// «تنبيهاتي» — كانت «أبحاثي المحفوظة»، دُمجت في التنبيهات الذكية.
function SavedSearchesPage({ setPage, DC, user }) {
  if (!DC) DC = C;
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [enabled, setEnabled] = useState(null); // null = لم تُعرف بعد، لا يظهر شيء
  const [busy, setBusy] = useState({});

  useEffect(() => {
    fetchSmartAlertSettings().then(s => setEnabled(s.enabled)).catch(() => setEnabled(false));
    if (!user) { setLoading(false); return; }
    fetchMyAlerts(user.id).then(rows => { setAlerts(rows); setLoading(false); });
  }, [user]);

  async function act(alert, fn) {
    setBusy(p => ({ ...p, [alert.id]: true }));
    try { await fn(); } finally { setBusy(p => ({ ...p, [alert.id]: false })); }
  }
  const toggle = a => act(a, async () => {
    const next = a.status === "active" ? "paused" : "active";
    const { error } = await setAlertStatus(a, next);
    if (!error) setAlerts(p => p.map(x => x.id === a.id ? { ...x, status: next } : x));
  });
  const renew = a => act(a, async () => {
    const { data, error } = await renewAlert(a);
    if (!error && data) setAlerts(p => p.map(x => x.id === a.id ? { ...x, ...data } : x));
  });
  const remove = a => act(a, async () => {
    if (!window.confirm("حذف هذا التنبيه؟")) return;
    const { error } = await deleteAlert(a);
    if (!error) setAlerts(p => p.filter(x => x.id !== a.id));
  });

  const btn = (bg, color, border) => ({
    padding: "7px 14px", borderRadius: 9, border: border || "none",
    background: bg, color, fontSize: 11, fontWeight: 800,
    cursor: "pointer", fontFamily: "inherit",
  });

  return (
    <div style={S.pageShell(DC)}>
      <div style={S.primaryHero(C.primary)}>
        <IslamicPattern opacity={0.1} color="#FFFFFF" />
        <div style={{ position: "absolute", top: 16, right: 16, zIndex: 2 }}>
          <BackButton onPress={() => setPage("profile")} />
        </div>
        <div style={S.relZ1}>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,0.5)", marginBottom: 4, letterSpacing: 1 }}>حسابي</div>
          <div style={{ fontSize: 20, fontWeight: 900, color: "white", marginBottom: 4 }}>🔔 تنبيهاتي</div>
          {alerts.length > 0 && (
            <div style={{ fontSize: 12, color: "rgba(255,255,255,0.7)", fontWeight: 700 }}>
              {alerts.length} تنبيه
            </div>
          )}
        </div>
        <Wave />
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: 16, paddingBottom: 30 }}>
        {enabled === false && (
          <div style={{ textAlign: "center", padding: 40, color: DC.text3, fontSize: 14 }}>
            التنبيهات متوقفة حالياً من الإدارة.
          </div>
        )}
        {enabled === true && (loading ? (
          <div style={{ textAlign: "center", padding: 60, color: DC.text3, fontSize: 14 }}>جاري التحميل...</div>
        ) : !user ? (
          <div style={{ textAlign: "center", padding: 60 }}>
            <div style={{ fontSize: 48, marginBottom: 12 }}>🔒</div>
            <button onClick={() => setPage("login")} style={btn(C.primary, "white")}>تسجيل الدخول</button>
          </div>
        ) : alerts.length === 0 ? (
          <div style={{ textAlign: "center", padding: 60 }}>
            <div style={{ fontSize: 52, marginBottom: 12 }}>🔔</div>
            <div style={{ fontSize: 16, fontWeight: 900, color: DC.text, marginBottom: 8 }}>لا تنبيهات بعد</div>
            <div style={{ fontSize: 13, color: DC.text3, lineHeight: 1.6, marginBottom: 20 }}>
              ابحث واضغط «🔔 نبّهني» ليصلك كل إعلان مطابق فور نزوله.
            </div>
            <button onClick={() => setPage("search")} style={btn(C.primary, "white")}>🔍 ابدأ البحث</button>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {alerts.map(a => {
              const expired = a.expires_at && new Date(a.expires_at) <= new Date();
              const active = a.status === "active" && !expired;
              return (
                <div key={a.id} style={{
                  background: DC.white, borderRadius: 16, padding: "14px",
                  border: "1.5px solid " + (active ? C.primary : DC.border),
                  opacity: busy[a.id] ? 0.6 : 1,
                }}>
                  <div style={{ fontSize: 14, fontWeight: 800, color: DC.text, marginBottom: 4 }}>
                    🔔 {alertLabel(a)}
                  </div>
                  <div style={{ fontSize: 11, color: DC.text3, marginBottom: 10 }}>
                    {expired ? "⏳ انتهى — جدّده ليعود"
                      : a.status === "paused" ? "⏸️ موقوف"
                      : "✅ مفعّل"}
                    {a.expires_at && !expired &&
                      ` · حتى ${new Date(a.expires_at).toLocaleDateString("ar-SY")}`}
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {!a.legacy && (
                      <button onClick={() => renew(a)} style={btn(C.primary, "white")}>🔄 تجديد</button>
                    )}
                    <button onClick={() => toggle(a)}
                      style={btn("transparent", DC.text2, "1.5px solid " + DC.border)}>
                      {a.status === "active" ? "⏸️ إيقاف" : "▶️ تشغيل"}
                    </button>
                    <button onClick={() => remove(a)}
                      style={btn("transparent", "#EF4444", "1.5px solid #FCA5A5")}>🗑 حذف</button>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
export default SavedSearchesPage;
