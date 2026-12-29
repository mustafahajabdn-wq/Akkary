import React, { useEffect, useMemo, useRef, useState } from "react";
import { BackButton } from "../../shared/components/common/BackButton.jsx";
import { INJUSTICE_AREAS } from "../../shared/data/injusticeAreas.js";
import { ensureLeafletLoaded } from "../../shared/utils/leafletLoader.js";

// خريطة مستقلة في الإدارة لمناطق الظلم العقاري من قائمتنا بمصادرها.
// طبقتان: محظور موثق (أحمر) ومشبوه/مراجعة (أصفر). المواقع دوائر تقريبية
// على مستوى الحي/البلدة، ليست حدوداً قانونية ولا حكماً نهائياً.
// لاحقاً تُدمج مع زر «إبلاغ عن إشكال ملكية» ونظام تبليغ مفتوح المصدر.

const LEVELS = {
  banned: { label: "🔴 محظور موثق", color: "#DC2626" },
  review: { label: "🟡 مشبوه / مراجعة", color: "#D97706" },
};

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export default function AdminInjusticeMapPage({ DC }) {
  const mapRef = useRef(null);
  const mapInst = useRef(null);
  const layerRef = useRef(null);
  const circlesRef = useRef(new Map());
  const [show, setShow] = useState({ banned: true, review: true });
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);

  const counts = useMemo(() => ({
    banned: INJUSTICE_AREAS.filter(a => a.level === "banned").length,
    review: INJUSTICE_AREAS.filter(a => a.level === "review").length,
  }), []);

  const visible = useMemo(() => INJUSTICE_AREAS.filter(a =>
    show[a.level] && (!query.trim() || a.name.includes(query.trim()))
  ), [show, query]);

  useEffect(() => {
    let cancelled = false;
    ensureLeafletLoaded({ addZFix: true }).then(L => {
      if (cancelled || !mapRef.current || mapInst.current) return;
      const map = L.map(mapRef.current).setView([33.52, 36.29], 11);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19, attribution: "&copy; OpenStreetMap",
      }).addTo(map);
      layerRef.current = L.layerGroup().addTo(map);
      mapInst.current = map;
      draw(L);
    }).catch(() => {});
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function draw(L) {
    if (!layerRef.current) return;
    layerRef.current.clearLayers();
    circlesRef.current.clear();
    for (const a of visible) {
      const color = LEVELS[a.level].color;
      const circle = L.circle([a.lat, a.lng], {
        radius: a.radius, color, weight: 2, fillColor: color, fillOpacity: 0.25,
      }).addTo(layerRef.current);
      circle.bindPopup(
        `<div dir="rtl" style="font-family:inherit;min-width:200px">` +
        `<b>${esc(a.name)}</b><br/>${esc(a.governorate)} — ${esc(LEVELS[a.level].label)}<br/>` +
        `<span>${esc(a.reason)}</span><br/>` +
        (a.sourceUrl
          ? `<a href="${esc(a.sourceUrl)}" target="_blank" rel="noreferrer">المصدر: ${esc(a.source)}</a>`
          : `<span>المصدر: ${esc(a.source)}</span>`) +
        `</div>`
      );
      circle.on("click", () => setSelected(a));
      circlesRef.current.set(a.id, circle);
    }
  }

  useEffect(() => {
    if (mapInst.current && window.L) draw(window.L);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  function focusArea(a) {
    setSelected(a);
    if (mapInst.current) {
      mapInst.current.flyTo([a.lat, a.lng], 13);
      const c = circlesRef.current.get(a.id);
      if (c) setTimeout(() => c.openPopup(), 600);
    }
  }

  const card = {
    background: DC?.card || "#fff", border: `1px solid ${DC?.border || "#e5e7eb"}`,
    borderRadius: 14, padding: 12, marginBottom: 12,
  };

  return (
    <div dir="rtl" style={{ padding: 14, maxWidth: 900, margin: "0 auto", color: DC?.text || "#111" }}>
      <BackButton />
      <h2 style={{ margin: "8px 0 4px" }}>🗺️ خريطة مناطق الظلم العقاري</h2>
      <p style={{ margin: "0 0 12px", fontSize: 13, opacity: 0.8 }}>
        المواقع دوائر تقريبية على مستوى الحي/البلدة، ليست حدوداً قانونية دقيقة ولا حكماً قانونياً نهائياً؛
        الحسم لكل عقار بسجله وأصل أرضه.
      </p>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        {Object.entries(LEVELS).map(([key, v]) => (
          <button key={key} onClick={() => setShow(s => ({ ...s, [key]: !s[key] }))}
            style={{
              border: `2px solid ${v.color}`, borderRadius: 999, padding: "6px 14px",
              background: show[key] ? v.color : "transparent",
              color: show[key] ? "#fff" : v.color, fontWeight: 700, cursor: "pointer",
            }}>
            {v.label}: {counts[key]}
          </button>
        ))}
        <input value={query} onChange={e => setQuery(e.target.value)} placeholder="بحث بالاسم…"
          style={{
            flex: 1, minWidth: 140, borderRadius: 999, padding: "6px 14px",
            border: `1px solid ${DC?.border || "#d1d5db"}`, background: DC?.card || "#fff",
            color: DC?.text || "#111",
          }} />
      </div>

      <div ref={mapRef} style={{ height: "55vh", minHeight: 340, borderRadius: 14, overflow: "hidden", marginBottom: 12, zIndex: 0 }} />

      {selected && (
        <div style={card}>
          <b>{selected.name}</b> — {selected.governorate} — {LEVELS[selected.level].label}
          <div style={{ fontSize: 13, marginTop: 6 }}>{selected.reason}</div>
          <div style={{ fontSize: 13, marginTop: 6 }}>
            {selected.sourceUrl
              ? <a href={selected.sourceUrl} target="_blank" rel="noreferrer">المصدر: {selected.source}</a>
              : <>المصدر: {selected.source}</>}
          </div>
        </div>
      )}

      <div style={card}>
        <b>المناطق المعروضة: {visible.length}</b>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
          {visible.map(a => (
            <button key={a.id} onClick={() => focusArea(a)}
              style={{
                border: `1px solid ${LEVELS[a.level].color}`, color: LEVELS[a.level].color,
                background: "transparent", borderRadius: 999, padding: "4px 10px",
                fontSize: 12, cursor: "pointer",
              }}>
              {a.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
