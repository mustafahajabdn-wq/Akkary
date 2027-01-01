import React, { useEffect, useState } from "react";
import { getCurrentUserId } from "../services/authService.js";
import { createAlert, fetchSmartAlertSettings } from "../services/alertService.js";

// زر «🔔 نبّهني» — يأخذ معايير البحث/الإعلان الحالي بضغطة واحدة.
// يختفي كلياً إن أخفى المدير الميزة من الإعدادات العامة.
export default function SmartAlertButton({ criteria, DC, onNeedLogin, onNotice, compact = false }) {
  const [enabled, setEnabled] = useState(null);
  const [state, setState] = useState("idle"); // idle|busy|done|dup

  useEffect(() => {
    let alive = true;
    fetchSmartAlertSettings()
      .then(s => { if (alive) setEnabled(s.enabled); })
      .catch(() => { if (alive) setEnabled(false); }); // عند الشك يختفي، لا يظهر
    return () => { alive = false; };
  }, []);

  if (enabled !== true) return null;

  async function press() {
    if (state === "busy" || state === "done") return;
    setState("busy");
    try {
      const userId = await getCurrentUserId();
      if (!userId) {
        setState("idle");
        if (onNeedLogin) onNeedLogin();
        else if (onNotice) onNotice("سجّل الدخول أولاً لتفعيل التنبيه", "error");
        return;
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

  const label = state === "busy" ? "..."
    : state === "done" ? "🔔 التنبيه مفعّل ✓"
    : state === "dup" ? "🔔 مفعّل عندك ✓"
    : compact ? "🔔 نبّهني" : "🔔 نبّهني عن إعلان مشابه";

  return (
    <button onClick={press} disabled={state === "busy"} style={{
      padding: compact ? "7px 12px" : "11px 16px",
      borderRadius: 12,
      border: "1.5px solid " + (DC?.primary || "#1A4A2E"),
      background: state === "done" || state === "dup" ? (DC?.primary || "#1A4A2E") : "transparent",
      color: state === "done" || state === "dup" ? "#fff" : (DC?.primary || "#1A4A2E"),
      fontSize: compact ? 12 : 13, fontWeight: 800,
      cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap",
    }}>{label}</button>
  );
}
