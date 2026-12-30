import React, { useEffect, useMemo, useRef, useState } from "react";
import { ensureLeafletLoaded } from "../../shared/utils/leafletLoader.js";

// خريطة أفضلية الأحياء: مؤشر موضوعي من /api/area-page?neighborhoods=1
// (خدمات مفتوحة المصدر + وسيط أسعار إعلاناتنا + حالة أصل الملكية).
// المحاسن/المساوئ محسوبة من البيانات أو محررة من الإدارة، وموسومة كذلك.
const scoreColor = (s) => (s >= 7 ? "#16a34a" : s >= 5 ? "#65a30d" : s >= 3.5 ? "#d97706" : "#dc2626");
const CAT_LABELS = { school: "🏫 مدارس", kindergarten: "🧸 رياض", hospital: "🏥 مشافٍ/عيادات", pharmacy: "💊 صيدليات", market: "🛒 متاجر", mosque: "🕌 مساجد", restaurant: "🍽️ مطاعم", park: "🌳 حدائق" };

export default function NeighborhoodsPage({ DC }) {
  const [data, setData] = useState(null);
  const [city, setCity] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const mapRef = useRef(null);
  const mapInst = useRef(null);
  const layerRef = useRef(null);

  useEffect(() => {
    fetch("/api/area-page?neighborhoods=1")
      .then((r) => r.json())
      .then(setData)
      .catch(() => setData({ ok: false, enabled: true, items: [] }));
  }, []);

  const items = data?.items || [];
  const cities = useMemo(() => [...new Set(items.map((i) => i.city).filter(Boolean))].sort(), [items]);
  const shown = useMemo(() => items.filter((i) =>
    (!city || i.city === city) &&
    (!query || `${i.name} ${i.city}`.includes(query.trim()))
  ), [items, city, query]);

  useEffect(() => {
    if (!data?.enabled || !mapRef.current) return;
    let cancelled = false;
    ensureLeafletLoaded({ addZFix: true }).then((L) => {
      if (cancelled || !mapRef.current) return;
      if (!mapInst.current) {
        mapInst.current = L.map(mapRef.current, { scrollWheelZoom: false }).setView([34.8, 38.0], 7);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "© OpenStreetMap",
        }).addTo(mapInst.current);
        layerRef.current = L.layerGroup().addTo(mapInst.current);
      }
      layerRef.current.clearLayers();
      shown.slice(0, 400).forEach((i) => {
        L.circleMarker([i.lat, i.lng], {
          radius: 7, color: "#fff", weight: 1.5,
          fillColor: scoreColor(i.score), fillOpacity: 0.9,
        }).addTo(layerRef.current)
          .bindTooltip(`${i.name} — ${i.score}/10`)
          .on("click", () => setSelected(i));
      });
      if (shown.length) {
        const b = L.latLngBounds(shown.slice(0, 400).map((i) => [i.lat, i.lng]));
        mapInst.current.fitBounds(b.pad(0.08));
      }
      setTimeout(() => mapInst.current?.invalidateSize(), 60);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [data, shown]);

  const card = { background: DC?.card || "#fff", color: DC?.text || "#111", borderRadius: 14, padding: 14, marginBottom: 10, boxShadow: "0 1px 6px rgba(0,0,0,.08)" };
  if (!data) return <div style={{ padding: 24, textAlign: "center" }}>جارٍ حساب مؤشر الأحياء…</div>;
  if (!data.enabled) return <div style={{ padding: 24, textAlign: "center" }}>خريطة أفضلية الأحياء مخفية حالياً.</div>;

  return (
    <div dir="rtl" style={{ padding: "14px 12px 90px", maxWidth: 860, margin: "0 auto" }}>
      <h1 style={{ fontSize: 22, margin: "4px 0" }}>🏘️ خريطة أفضلية الأحياء</h1>
      <p style={{ opacity: 0.75, fontSize: 13, marginTop: 0 }}>
        درجة من 10 محسوبة من الخدمات المسجلة على خرائط مفتوحة ضمن 1.5 كم،
        ووسيط أسعار إعلاناتنا، وحالة أصل الملكية عندنا. مؤشر مساعد لا حكم نهائي،
        وغياب خدمة قد يعني أنها غير مسجلة على الخريطة لا أنها غير موجودة.
      </p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
        <select value={city} onChange={(e) => setCity(e.target.value)} style={{ padding: "9px 10px", borderRadius: 10 }}>
          <option value="">كل المدن</option>
          {cities.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ابحث عن حي أو قرية…"
          style={{ flex: 1, minWidth: 160, padding: "9px 10px", borderRadius: 10, border: "1px solid #ccc" }} />
      </div>
      <div ref={mapRef} style={{ height: 340, borderRadius: 16, overflow: "hidden", marginBottom: 12 }} />
      <div style={{ fontSize: 13, opacity: 0.8, marginBottom: 10 }}>
        {shown.length} حياً/قرية — الأعلى درجة أولاً. اضغط نقطة أو بطاقة للتفاصيل.
      </div>
      {selected && (
        <div style={{ ...card, border: `2px solid ${scoreColor(selected.score)}` }}>
          <b>{selected.name}</b> — {selected.city}
          <span style={{ float: "left", background: scoreColor(selected.score), color: "#fff", borderRadius: 999, padding: "2px 10px" }}>
            {selected.score}/10
          </span>
          <div style={{ fontSize: 13, marginTop: 8 }}>
            {Object.entries(CAT_LABELS).map(([k, label]) => (
              <span key={k} style={{ marginInlineEnd: 10 }}>{label}: {selected.counts?.[k] || 0}</span>
            ))}
          </div>
          {selected.priceMedian > 0 && <div style={{ fontSize: 13 }}>وسيط سعر المتر بإعلاناتنا: نحو {selected.priceMedian}$ ({selected.priceCount} إعلاناً)</div>}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 8, fontSize: 13 }}>
            <div><b>✅ المحاسن</b><ul style={{ margin: "4px 0", paddingInlineStart: 18 }}>{selected.pros.map((p, i) => <li key={i}>{p}</li>)}</ul></div>
            <div><b>⚠️ المساوئ</b><ul style={{ margin: "4px 0", paddingInlineStart: 18 }}>{selected.cons.map((p, i) => <li key={i}>{p}</li>)}</ul></div>
          </div>
          <div style={{ fontSize: 12, opacity: 0.65 }}>{selected.edited ? "محاسن/مساوئ محررة من الإدارة" : "محاسن/مساوئ محسوبة من البيانات"}</div>
        </div>
      )}
      {shown.slice(0, 100).map((i) => (
        <button key={i.key} onClick={() => setSelected(i)} style={{ ...card, display: "block", width: "100%", textAlign: "right", border: "none", cursor: "pointer" }}>
          <b>{i.name}</b> <span style={{ opacity: 0.7 }}>{i.city}</span>
          {i.ownership === "review" && <span> ★</span>}
          {i.ownership === "banned" && <span> ×</span>}
          <span style={{ float: "left", background: scoreColor(i.score), color: "#fff", borderRadius: 999, padding: "2px 10px" }}>{i.score}/10</span>
          <div style={{ fontSize: 12.5, opacity: 0.75, marginTop: 4 }}>
            🏫 {i.counts?.school || 0} · 🏥 {i.counts?.hospital || 0} · 💊 {i.counts?.pharmacy || 0} · 🛒 {i.counts?.market || 0} · 🌳 {i.counts?.park || 0}
            {i.priceMedian > 0 ? ` · المتر ~${i.priceMedian}$` : ""}
          </div>
        </button>
      ))}
    </div>
  );
}
