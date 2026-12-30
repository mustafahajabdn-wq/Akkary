import React from "react";

const OPTIONS = [
  ["all", "الكل"],
  ["owner", "من المالك"],
  ["broker", "مكتب-وسيط"],
  ["unknown", "غير مذكور"]
];

// فلتر نوع المعلن: كلمة واحدة وسهم صغير، مثل فلتر العرض «الأحدث» تماماً.
export function AdvertiserTypeFilter({ value = "all", onChange, DC }) {
  return (
    <span style={{ position: "relative", display: "inline-flex", alignItems: "center", flexShrink: 0 }}>
      <select
        aria-label="فلتر نوع المعلن"
        value={value}
        onChange={event => onChange?.(event.target.value)}
        style={{
          appearance: "none",
          WebkitAppearance: "none",
          border: "none",
          borderRadius: 0,
          background: "transparent",
          color: DC.text,
          fontFamily: "inherit",
          fontSize: 12,
          fontWeight: 700,
          padding: "2px 13px 2px 0",
          outline: "none",
          maxWidth: 94,
          cursor: "pointer"
        }}
      >
        {OPTIONS.map(([key, label]) => (
          <option key={key} style={{ fontFamily: "inherit" }} value={key}>{label}</option>
        ))}
      </select>
      <span aria-hidden="true" style={{
        position: "absolute",
        right: 0,
        top: "50%",
        transform: "translateY(-35%)",
        width: 0,
        height: 0,
        borderLeft: "4px solid transparent",
        borderRight: "4px solid transparent",
        borderTop: "5px solid " + DC.text3,
        pointerEvents: "none"
      }} />
    </span>
  );
}
