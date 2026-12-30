import React from "react";

const OPTIONS = [
  ["all", "الكل"],
  ["owner", "من المالك"],
  ["broker", "مكتب-وسيط"],
  ["unknown", "غير مذكور"]
];

// فلتر نوع المعلن بدل عدّاد «عرض N من النتائج».
export function AdvertiserTypeFilter({ value = "all", onChange, DC }) {
  return (
    <div role="group" aria-label="فلتر نوع المعلن" style={{ display: "flex", gap: 6, overflowX: "auto", maxWidth: "100%", paddingBottom: 2 }}>
      {OPTIONS.map(([key, label]) => {
        const active = value === key;
        return (
          <button
            key={key}
            type="button"
            aria-pressed={active}
            onClick={() => onChange?.(key)}
            style={{
              flexShrink: 0,
              border: "1px solid " + (active ? DC.primary : DC.border),
              background: active ? DC.primary : DC.white,
              color: active ? "#fff" : DC.text2,
              borderRadius: 999,
              padding: "5px 11px",
              fontSize: 12,
              fontWeight: 700,
              fontFamily: "inherit",
              cursor: "pointer"
            }}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
