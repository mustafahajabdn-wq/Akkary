import React, { useEffect, useMemo, useRef, useState } from "react";
import { BackButton } from "../../shared/components/common/BackButton.jsx";
import { isClusterInjusticeArea } from "../../shared/utils/restrictedAreas.js";
import { loadInjusticeAreas, clearInjusticeAreasCache } from "../../shared/services/injusticeAreasService.js";
import { installInjusticeAreas, linkInjusticeAreas, applyLowestLevelBan } from "../services/adminService.js";
import { adminGet } from "../services/adminApi.js";
import { ensureLeafletLoaded } from "../../shared/utils/leafletLoader.js";

// خريطة مستقلة في الإدارة لمناطق الظلم العقاري من قائمتنا بمصادرها.
// طبقتان: محظور موثق (أحمر) ومشبوه/مراجعة (أصفر). المواقع دوائر تقريبية
// على مستوى الحي/البلدة، ليست حدوداً قانونية ولا حكماً نهائياً.
// لاحقاً تُدمج مع زر «إبلاغ عن إشكال ملكية» ونظام تبليغ مفتوح المصدر.

const LEVELS = {
  banned: { label: "🔴 محظورة", color: "#DC2626" },
  review: { label: "🟡 مشبوهة", color: "#D97706" },
};

const CONFIDENCE = { high: "ثقة عالية", medium: "ثقة متوسطة", low: "ثقة منخفضة" };
const RESTITUTION = { restored: "✅ رُدت لأصحابها كاملة", partially_restored: "🟢 رُدت جزئياً", in_progress: "🔄 استرداد جارٍ/متنازع عليه", blocked: "⛔ الاسترداد معطّل", new_displacement: "🔴 تهجير جديد بعد السقوط", unknown: "❔ لا دليل خاص بعد السقوط" };
const CATEGORIES = {
  regulation: "تنظيم ناقل للملكية (مرسوم 66 / قانون 10)",
  expropriation: "استملاك",
  seizure: "استيلاء / مصادرة",
  flooding: "غمر سدود",
  awqaf: "أوقاف",
  displacement: "تهجير / منع عودة",
  agrarian: "إصلاح زراعي / حزام",
  mixed: "مختلط / مراجعة",
};

// تطبيع بحث: المزة = مزة، ة=ه، ى=ي، بلا تشكيل — حتى يجد البحث المنطقة
function normSearch(v) {
  return String(v ?? "").replace(/[ً-ٰٟ]/g, "").replace(/ة/g, "ه").replace(/ى/g, "ي")
    .replace(/(^|\s)ال/g, "$1").trim().toLowerCase();
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export default function AdminInjusticeMapPage({ DC, embedded = false, active = true, onSelectArea, focusRequest, onStats, externalQuery, externalLevel }) {
  const mapRef = useRef(null);
  const mapInst = useRef(null);
  const layerRef = useRef(null);
  const circlesRef = useRef(new Map());
  const [show, setShow] = useState({ banned: true, review: true });
  // فلتر المستوى الموحد من الصفحة المتكاملة: الكل/محظورة/مشبوهة.
  useEffect(() => {
    if (externalLevel === "banned") setShow({ banned: true, review: false });
    else if (externalLevel === "review") setShow({ banned: false, review: true });
    else if (externalLevel === "all") setShow({ banned: true, review: true });
  }, [externalLevel]);
  const [cat, setCat] = useState("all");
  const [conf, setConf] = useState("all");
  const [rest, setRest] = useState("all");
  const [maint, setMaint] = useState("");
  const [reports, setReports] = useState([]);
  const [ownQuery, setOwnQuery] = useState("");
  const query = externalQuery != null ? externalQuery : ownQuery;
  const [selected, setSelected] = useState(null);
  const [areas, setAreas] = useState([]);
  const [areasSource, setAreasSource] = useState("");
  const [areasLoading, setAreasLoading] = useState(true);

  // المصدر الموحد: جدول injustice_areas بعد لصق SQL ونشره، وقبل ذلك
  // ملف injusticeAreas.js احتياطاً، ويُذكر المصدر على الصفحة صراحة.
  useEffect(() => {
    let cancelled = false;
    loadInjusticeAreas()
      .then(({ areas: rows, source }) => {
        if (cancelled) return;
        setAreas(rows);
        setAreasSource(source);
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setAreasLoading(false); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    adminGet("/rest/v1/ownership_reports?select=id,status,injustice_area_slug,injustice_area_name&status=in.(new,reviewing)&limit=10000", [])
      .then(rows => setReports(Array.isArray(rows) ? rows : [])).catch(() => setReports([]));
  }, []);
  const counts = useMemo(() => ({
    banned: areas.filter(a => a.level === "banned").length,
    review: areas.filter(a => a.level === "review").length,
    linked: areas.filter(a => a.district_id != null || a.village_id != null).length,
    polygons: areas.filter(a => a.polygon_geojson).length,
  }), [areas]);

  useEffect(() => { onStats?.(counts); }, [counts]); // eslint-disable-line react-hooks/exhaustive-deps

  const catCounts = useMemo(() => {
    const m = {};
    for (const a of areas) m[a.category] = (m[a.category] || 0) + 1;
    return m;
  }, [areas]);

  const visible = useMemo(() => areas.filter(a =>
    show[a.level] && (cat === "all" || a.category === cat) &&
    (conf === "all" || a.confidence === conf) && (rest === "all" || a.restitution_status === rest) &&
    (!query.trim() || normSearch(a.name).includes(normSearch(query)) || normSearch(a.governorate).includes(normSearch(query)))
  ), [areas, show, cat, conf, rest, query]);

  useEffect(() => {
    let cancelled = false;
    ensureLeafletLoaded({ addZFix: true }).then(L => {
      if (cancelled || !mapRef.current || mapInst.current) return;
      const map = L.map(mapRef.current, { scrollWheelZoom: false, touchZoom: true, zoomControl: true, preferCanvas: true }).setView([35.0, 38.3], 6);
      map.scrollWheelZoom.disable();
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
      const isSel = selected && String(selected.id) === String(a.id);
      const circle = a.polygon_geojson
        ? L.geoJSON(a.polygon_geojson, { style: { color, weight: isSel ? 5 : 2, fillColor: color, fillOpacity: isSel ? 0.45 : 0.25 } }).addTo(layerRef.current)
        : L.circle([a.lat, a.lng], {
            radius: a.radius, color, weight: isSel ? 5 : 2, dashArray: isSel ? null : "6 6", fillColor: color, fillOpacity: isSel ? 0.4 : 0.18,
          }).addTo(layerRef.current);
      circle.bindPopup(
        `<div dir="rtl" style="font-family:inherit;min-width:200px">` +
        `<b>${esc(a.name)}</b>${isClusterInjusticeArea(a) ? " — عنقود" : ""}<br/>${esc(a.governorate)} — ${esc(LEVELS[a.level].label)} — ${esc(CATEGORIES[a.category] || a.category)}<br/>` +
        `<span>${esc(a.reason)}</span><br/>` + (a.status_after_fall ? `<span><b>${esc(RESTITUTION[a.restitution_status] || a.restitution_status)}</b> — ${esc(a.status_after_fall)}</span><br/>` : "") +
        `<span>درجة الثقة: ${esc(CONFIDENCE[a.confidence] || a.confidence || "—")} — ${a.polygon_geojson ? "حدود مضلع من OpenStreetMap (حدود المكان، ليست حداً قانونياً للظلم)" : "دائرة تقريبية"}</span><br/>` +
        ((a.district_id != null || a.village_id != null)
          ? `<span>🔗 مرتبطة بمعرّف بسجل موقع: ${esc(a.linkedName || "")} (${a.district_id != null ? "منطقة/حي" : "قرية"} #${esc(a.district_id ?? a.village_id)})</span><br/>`
          : `<span>بلا رابط موقع: ${esc(a.location_link_note || "عنقود واسع أو لا سجل مطابق مؤكد")}</span><br/>`) +
        (a.sourceUrl
          ? `<a href="${esc(a.sourceUrl)}" target="_blank" rel="noreferrer">المصدر: ${esc(a.source)}</a>`
          : `<span>المصدر: ${esc(a.source)}</span>`) +
        `</div>`
      );
      circle.on("click", () => { setSelected(a); onSelectArea?.(a); });
      circlesRef.current.set(a.id, circle);
    }
  }

  useEffect(() => {
    if (mapInst.current && window.L) draw(window.L);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, selected]);

  // البحث يركّز الخريطة على المناطق المطابقة (المزة ← مزة 86 وما حولها)
  useEffect(() => {
    if (!query.trim() || !visible.length || !mapInst.current || !window.L) return undefined;
    const t = setTimeout(() => {
      if (!mapInst.current || !window.L) return;
      const pts = visible.filter(a => a.lat != null && a.lng != null).map(a => [a.lat, a.lng]);
      if (!pts.length) return;
      if (pts.length === 1) mapInst.current.flyTo(pts[0], 12);
      else mapInst.current.flyToBounds(window.L.latLngBounds(pts).pad(0.25), { maxZoom: 12 });
    }, 450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, visible.length]);

  // عند إظهار تبويب الخريطة بعد إخفائه يعيد Leaflet حساب الحجم.
  useEffect(() => {
    if (active && mapInst.current) setTimeout(() => mapInst.current?.invalidateSize(), 60);
  }, [active]);

  // طلب تركيز من التسلسل: منطقة ظلم بمعرّفها أو نقطة موقع بإحداثياته.
  const focusNonce = focusRequest?.nonce;
  useEffect(() => {
    if (!focusRequest || !active) return;
    if (focusRequest.areaId != null) {
      const a = areas.find(x => String(x.id) === String(focusRequest.areaId));
      if (a) focusArea(a);
    } else if (focusRequest.lat != null && focusRequest.lng != null && mapInst.current && window.L) {
      mapInst.current.flyTo([focusRequest.lat, focusRequest.lng], 12);
      window.L.popup().setLatLng([focusRequest.lat, focusRequest.lng])
        .setContent(`<div dir="rtl"><b>${esc(focusRequest.label || "")}</b><br/>سجل موقع من التسلسل — لا منطقة ظلم مرتبطة بمعرّف</div>`)
        .openOn(mapInst.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusNonce, active, areas.length]);

  function focusArea(a) {
    setSelected(a);
    onSelectArea?.(a);
    if (mapInst.current) {
      mapInst.current.flyTo([a.lat, a.lng], a.radius > 4000 ? 9 : a.radius > 1500 ? 11 : 13);
      const c = circlesRef.current.get(a.id);
      if (c) setTimeout(() => c.openPopup(), 600);
    }
  }

  const card = {
    background: DC?.card || "#fff", border: `1px solid ${DC?.border || "#e5e7eb"}`,
    borderRadius: 14, padding: 12, marginBottom: 12,
  };

  return (
    <div dir="rtl" style={{ padding: embedded ? "10px 14px 4px" : 14, maxWidth: 900, margin: "0 auto", color: DC?.text || "#111" }}>
      {!embedded && <><BackButton />
      <h2 style={{ margin: "8px 0 4px" }}>🗺️ خريطة مناطق الظلم العقاري</h2></>}
      {(
        <details style={{ margin: "0 0 10px", fontSize: 12, opacity: 0.85 }}>
          <summary style={{ cursor: "pointer", fontWeight: 800, fontSize: 12 }}>
            ℹ️ {areasLoading ? "جارٍ تحميل المناطق…" : embedded ? "قواعد الخريطة ومصدرها" : `${areas.length} منطقة ظلم: ${counts.banned} محظورة، ${counts.review} مشبوهة، ${counts.linked} مرتبطة بسجل موقع — قواعد الخريطة ومصدرها`}
          </summary>
          <p style={{ margin: "6px 0 0", lineHeight: 1.7 }}>
        {areasLoading || embedded ? "" : `${areas.length} منطقة ظلم: ${counts.banned} محظورة، ${counts.review} مشبوهة، ${counts.linked} مرتبطة بسجل موقع. `}
        المواقع دوائر تقريبية على مستوى الحي/البلدة، ليست حدوداً قانونية دقيقة ولا حكماً قانونياً نهائياً؛
        الحسم لكل عقار بسجله وأصل أرضه، والظلم المقصود ظلم أصل الملكية (استملاك/مصادرة/تنظيم ناقل/وقف/غمر/إصلاح زراعي)، لا مجرد حرق أو تهجير أو حيازة بلا نقل ملكية.
        الحظر على أدنى مستوى فقط، وما فوقه مشبوه، والعنقود موسوم ولا يُحظر بسببه ما حوله.
        مصدر كل منطقة مذكور في بطاقتها؛ المرصد السوري لا يُعتمد وحده للحظر، وأي مصدر توثيقي لا يحل محل سجل الملكية.
        {areasLoading
          ? " جارٍ تحميل المناطق…"
          : areasSource === "database"
            ? " المصدر: جدول injustice_areas الموحد."
            : " المصدر احتياطياً: ملف الخريطة، حتى يُلصق SQL الجدول الموحد ويُنشر."}
          </p>
        </details>
      )}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        {Object.entries(LEVELS).map(([key, v]) => (
          <button key={key} onClick={() => setShow(s => ({ ...s, [key]: !s[key] }))}
            style={{
              border: `2px solid ${v.color}`, borderRadius: 999, padding: "6px 14px",
              background: show[key] ? v.color : "transparent",
              color: show[key] ? "#fff" : v.color, fontWeight: 700, cursor: "pointer",
            }}>
            {v.label}{embedded ? "" : `: ${counts[key]}`}
          </button>
        ))}
        {!embedded && (<>
        <span style={{ border: "1px solid #6B7280", borderRadius: 999, padding: "6px 12px", fontWeight: 700, fontSize: 13 }}>
          الإجمالي: {areas.length}
        </span>
        <span style={{ border: "1px solid #1D4ED8", color: "#1D4ED8", borderRadius: 999, padding: "6px 12px", fontWeight: 700, fontSize: 13 }}>
          🔗 مرتبطة بسجل موقع: {counts.linked}
        </span>
        </>)}
        {externalQuery == null && <input value={ownQuery} onChange={e => setOwnQuery(e.target.value)} placeholder="بحث بالاسم…"
          style={{
            flex: 1, minWidth: 140, borderRadius: 999, padding: "6px 14px",
            border: `1px solid ${DC?.border || "#d1d5db"}`, background: DC?.card || "#fff",
            color: DC?.text || "#111",
          }} />}
      </div>

      <div ref={mapRef} style={{ height: "55vh", minHeight: 340, borderRadius: 14, overflow: "hidden", marginBottom: 12, zIndex: 0 }} />

      <details style={{...card, padding: "10px 12px"}}>
        <summary style={{ cursor: "pointer", fontWeight: 800, fontSize: 13 }}>🔎 فلاتر الخريطة{cat !== "all" || conf !== "all" || rest !== "all" ? " — مفعّلة" : ""}</summary>
        <div style={{ marginTop: 10 }}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
        <button onClick={() => setCat("all")}
          style={{ border: "1px solid #6B7280", borderRadius: 999, padding: "4px 12px", fontSize: 12,
            background: cat === "all" ? "#374151" : "transparent", color: cat === "all" ? "#fff" : "#374151",
            fontWeight: 700, cursor: "pointer" }}>
          كل الأنواع: {areas.length}
        </button>
        {Object.entries(CATEGORIES).filter(([k]) => catCounts[k]).map(([k, label]) => (
          <button key={k} onClick={() => setCat(cat === k ? "all" : k)}
            style={{ border: "1px solid #6B7280", borderRadius: 999, padding: "4px 12px", fontSize: 12,
              background: cat === k ? "#374151" : "transparent", color: cat === k ? "#fff" : "#374151",
              fontWeight: 700, cursor: "pointer" }}>
            {label}: {catCounts[k]}
          </button>
        ))}
      </div>

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
        <button onClick={() => setConf("all")} style={{ border: "1px solid #6B7280", borderRadius: 999, padding: "4px 12px", fontSize: 12, background: conf === "all" ? "#374151" : "transparent", color: conf === "all" ? "#fff" : "#374151", fontWeight: 700, cursor: "pointer" }}>كل درجات الثقة</button>
        {Object.entries(CONFIDENCE).map(([k, label]) => (
          <button key={k} onClick={() => setConf(conf === k ? "all" : k)} style={{ border: "1px solid #6B7280", borderRadius: 999, padding: "4px 12px", fontSize: 12, background: conf === k ? "#374151" : "transparent", color: conf === k ? "#fff" : "#374151", fontWeight: 700, cursor: "pointer" }}>
            {label}: {areas.filter(a => a.confidence === k).length}
          </button>
        ))}
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
        <button onClick={() => setRest("all")} style={{ border: "1px solid #6B7280", borderRadius: 999, padding: "4px 12px", fontSize: 12, background: rest === "all" ? "#374151" : "transparent", color: rest === "all" ? "#fff" : "#374151", fontWeight: 700, cursor: "pointer" }}>حالة ما بعد السقوط: الكل</button>
        {Object.entries(RESTITUTION).map(([k, label]) => (
          <button key={k} onClick={() => setRest(rest === k ? "all" : k)} style={{ border: "1px solid #6B7280", borderRadius: 999, padding: "4px 12px", fontSize: 12, background: rest === k ? "#374151" : "transparent", color: rest === k ? "#fff" : "#374151", fontWeight: 700, cursor: "pointer" }}>
            {label}: {areas.filter(a => a.restitution_status === k).length}
          </button>
        ))}
      </div>
        </div>
      </details>
      <details style={{...card, padding: "10px 12px"}}>
        <summary style={{ cursor: "pointer", fontWeight: 800, fontSize: 13 }}>🛠️ صيانة الخريطة والربط والحظر الأدنى</summary>
        <div style={{ marginTop: 10 }}>
      <div style={card}>
        <b>صيانة الخريطة والربط والحظر الأدنى</b>
        <div style={{ fontSize: 12, opacity: 0.85, margin: "6px 0" }}>
          مضلعات OSM: {counts.polygons} من {areas.length}، والباقي دوائر تقريبية متقطعة. مرتبطة بمعرّف: {counts.linked}.
          بلاغات ملكية مفتوحة: {reports.length}
          {reports.length ? ` (مرتبطة بمنطقة ظلم: ${reports.filter(r => r.injustice_area_slug).length})` : ""} — <a href="/admin/ownership-reports">قائمة مراجعة البلاغات</a>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {[["تعبئة/نشر جدول المناطق", installInjusticeAreas], ["🔗 ربط بالمواقع بمعرّف صريح", linkInjusticeAreas], ["⬇️ تطبيق الحظر على أدنى مستوى", applyLowestLevelBan]].map(([label, fn]) => (
            <button key={label} disabled={Boolean(maint)} onClick={async () => {
              setMaint(`جارٍ: ${label}…`);
              try { const r = await fn(); clearInjusticeAreasCache(); setMaint(`✅ ${label}: ${JSON.stringify(r)} — حدّث الصفحة`); }
              catch (e) { setMaint(`❌ ${label}: ${e?.message || e}`); }
            }} style={{ borderRadius: 999, padding: "6px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>{label}</button>
          ))}
        </div>
        {maint && <div style={{ fontSize: 12, marginTop: 8, wordBreak: "break-word" }}>{maint}</div>}
      </div>
        </div>
      </details>

      {selected && (
        <div style={card}>
          <b>{selected.name}</b>{isClusterInjusticeArea(selected) ? " — عنقود" : ""} — {selected.governorate} — {LEVELS[selected.level].label} — {CATEGORIES[selected.category] || selected.category}
          <div style={{ fontSize: 13, marginTop: 6 }}>{selected.reason}</div>
          {selected.status_after_fall && <div style={{ fontSize: 13, marginTop: 6 }}><b>{RESTITUTION[selected.restitution_status] || selected.restitution_status}</b> — {selected.status_after_fall} {selected.status_source_url ? <a href={selected.status_source_url} target="_blank" rel="noreferrer">({selected.status_source}، {selected.status_date})</a> : null}</div>}
          <div style={{ fontSize: 13, marginTop: 6 }}>درجة الثقة: {CONFIDENCE[selected.confidence] || selected.confidence || "—"} — {selected.polygon_geojson ? `حدود مضلع (${selected.boundary_source || "OpenStreetMap"})، حدود مكان لا حد قانوني للظلم` : "دائرة تقريبية"}</div>
          <div style={{ fontSize: 13, marginTop: 6 }}>
            {selected.district_id != null || selected.village_id != null
              ? <>🔗 مرتبطة بمعرّف بسجل موقع: {selected.linkedName || "—"} ({selected.district_id != null ? "منطقة/حي" : "قرية"} #{selected.district_id ?? selected.village_id})</>
              : <>بلا رابط موقع: {selected.location_link_note || "عنقود واسع أو لا سجل مطابق مؤكد"}</>}
          </div>
          <div style={{ fontSize: 13, marginTop: 6 }}>
            {selected.sourceUrl
              ? <a href={selected.sourceUrl} target="_blank" rel="noreferrer">المصدر: {selected.source}</a>
              : <>المصدر: {selected.source}</>}
          </div>
        </div>
      )}

      <details style={card}>
        <summary style={{ cursor: "pointer" }}>
          <b>المناطق المعروضة: {visible.length}</b>
          {!embedded && <span style={{ fontSize: 12, opacity: 0.8 }}> — مرتبطة بمعرّف بسجل موقع: {counts.linked} من {areas.length}، والباقي عناقيد واسعة أو بلا سجل مطابق</span>}
        </summary>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
          {visible.map(a => (
            <button key={a.id} onClick={() => focusArea(a)}
              style={{
                border: `1px solid ${LEVELS[a.level].color}`, color: LEVELS[a.level].color,
                background: "transparent", borderRadius: 999, padding: "4px 10px",
                fontSize: 12, cursor: "pointer",
              }}>
              {a.name}{isClusterInjusticeArea(a) ? " · عنقود" : ""}
            </button>
          ))}
        </div>
      </details>
    </div>
  );
}
