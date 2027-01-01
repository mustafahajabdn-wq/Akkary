import React, { useEffect, useState } from "react";
import { getCurrentUserId } from "../services/authService.js";
import { createAlert, fetchSmartAlertSettings, fetchMyWhatsappState } from "../services/alertService.js";
import { hasWhatsappNumber } from "../../shared/services/smartAlerts.js";

// زر «🔔 نبّهني» — يأخذ معايير البحث/الإعلان الحالي بضغطة واحدة.
// يختفي كلياً إن أخفى المدير الميزة من الإعدادات العامة.
// fullWidth (صفحة الإعلان): بنفس حجم أزرار الصفحة تماماً
// (عرض كامل، padding 9، خط 12) كزر «الإبلاغ عن هذا الإعلان»،
// وإن لم يكن في الحساب رقم واتساب يُكتب ذلك على الزر ويُعطَّل.
export default function SmartAlertButton({ criteria, DC, onNeedLogin, onNotice, compact = false, fullWidth = false, user = null }) {
  const [enabled, setEnabled] = useState(null);
  const [state, setState] = useState("idle"); // idle|busy|done|dup
  // unknown|guest|none|ready — تُفحص فقط لزر صفحة الإعلان
  const [wa, setWa] = useState(fullWidth ? "unknown" : "ready");

  useEffect(() => {
    let alive = true;
    fetchSmartAlertSettings()
      .then(s => { if (alive) setEnabled(s.enabled); })
      .catch(() => { if (alive) setEnabled(false); }); // عند الشك يختفي، لا يظهر
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!fullWidth) return;
    let alive = true;
    (async () => {
      // رقم ظاهر في بيانات الحساب الحالية يكفي، وإلا نفحص الملف
      if (user?.id && hasWhatsappNumber(user)) { if (alive) setWa("ready"); return; }
      const userId = user?.id || await getCurrentUserId().catch(() => null);
      if (!alive) return;
      if (!userId) { setWa("guest"); return; }
      const has = await fetchMyWhatsappState(userId).catch(() => null);
      if (alive) setWa(has === false ? "none" : "ready");
    })();
    return () => { alive = false; };
  }, [fullWidth, user?.id, user?.phone, user?.advertiserPhone]);

  if (enabled !== true) return null;

  const noWhatsapp = fullWidth && wa === "none";
  const checking = fullWidth && wa === "unknown";

  async function press() {
    if (state === "busy" || state === "done" || noWhatsapp || checking) return;
    setState("busy");
    try {
      const userId = await getCurrentUserId();
      if (!userId) {
        setState("idle");
        if (onNeedLogin) onNeedLogin();
        else if (onNotice) onNotice("سجّل الدخول أولاً لتفعيل التنبيه", "error");
        return;
      }
      // إعادة فحص الرقم قبل الإنشاء: بلا واتساب لا يُنشأ تنبيه
      if (fullWidth && !hasWhatsappNumber(user)) {
        const has = await fetchMyWhatsappState(userId).catch(() => null);
        if (has === false) { setWa("none"); setState("idle"); return; }
      }
      const { error, duplicate } = await createAlert(userId, criteria || {});
      if (error) {
        setState("idle");
        if (onNotice) onNotice(error.message || "تعذر تفعيل التنبيه", "error");
        return;
      }
      setState(duplicate ? "dup" : "done");
      if (onNotice) onNotice(duplicate ? "هذا التنبيه مفعّل عندك أصلاً" : "🔔 فعّلنا التنبيه — سنخبرك عند نزول مطابق", "ok");
    } catch {
      setState("idle");
      if (onNotice) onNotice("تعذر تفعيل التنبيه", "error");
    }
  }

  const label = noWhatsapp ? "🔔 نبّهني عن إعلان مشابه — لا واتساب في حسابك"
    : state === "busy" ? "..."
    : state === "done" ? "🔔 التنبيه مفعّل ✓"
    : state === "dup" ? "🔔 مفعّل عندك ✓"
    : compact ? "🔔 نبّهني" : "🔔 نبّهني عن إعلان مشابه";

  const active = state === "done" || state === "dup";
  const style = fullWidth ? {
    // نفس مقاس زر «الإبلاغ عن هذا الإعلان» حرفياً
    marginTop: 8,
    width: "100%",
    padding: "9px",
    borderRadius: 10,
    border: "1px solid " + (noWhatsapp ? (DC?.border || "#ddd") : (DC?.primary || "#1A4A2E")),
    background: noWhatsapp ? (DC?.neutralSoft || "#f3f4f6")
      : active ? (DC?.primary || "#1A4A2E") : (DC?.primarySoft || "#E8F4F0"),
    fontSize: 12,
    color: noWhatsapp ? (DC?.text3 || "#888") : active ? "#fff" : (DC?.primary || "#1A4A2E"),
    fontWeight: 700,
    cursor: noWhatsapp || checking ? "default" : "pointer",
    fontFamily: "inherit",
  } : {
    padding: compact ? "7px 12px" : "11px 16px",
    borderRadius: 12,
    border: "1.5px solid " + (DC?.primary || "#1A4A2E"),
    background: active ? (DC?.primary || "#1A4A2E") : "transparent",
    color: active ? "#fff" : (DC?.primary || "#1A4A2E"),
    fontSize: compact ? 12 : 13, fontWeight: 800,
    cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap",
  };

  return (
    <button type="button" onClick={press}
      disabled={state === "busy" || noWhatsapp || checking}
      style={style}>{label}</button>
  );
}
