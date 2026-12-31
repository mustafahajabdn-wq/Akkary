import React, { useEffect, useMemo, useRef, useState } from "react";
import { BackButton } from "../../shared/components/common/BackButton.jsx";
import { isClusterInjusticeArea } from "../../shared/utils/restrictedAreas.js";
import { loadInjusticeAreas } from "../../shared/services/injusticeAreasService.js";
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
  const [reports, setReports] = useState([]);
  const [ownQuery, setOwnQuery] = useState("");
  const query = externalQuery != null ? externalQuery : ownQuery;
  const [selected, setSelected] = useState(null);
  const selectedCardRef = useRef(null);
  const scrollToCardRef = useRef(false);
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
    (conf === "all" || a.confidence === conf) &&
    (!query.trim() || normSearch(a.name).includes(normSearch(query)) || normSearch(a.governorate).includes(normSearch(query)))
  ), [areas, show, cat, conf, query]);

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

  function focusArea(a, scrollToCard = false) {
    scrollToCardRef.current = scrollToCard;
    setSelected(a);
    onSelectArea?.(a);
    if (mapInst.current) {
      mapInst.current.flyTo([a.lat, a.lng], a.radius > 4000 ? 9 : a.radius > 1500 ? 11 : 13);
      const c = circlesRef.current.get(a.id);
      if (c) setTimeout(() => c.openPopup(), 600);
    }
  }

  // اختيار من «المناطق المعروضة» مباشرة: مرّر البطاقة تحت القائمة
  // لتصبح ظاهرة (مثل كفرتخاريم)، وإلا بقيت تحت الشاشة فبدت غائبة.
  useEffect(() => {
    if (!selected || !scrollToCardRef.current) return;
    scrollToCardRef.current = false;
    const t = setTimeout(() => selectedCardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 80);
    return () => clearTimeout(t);
  }, [selected]);

  const card = {
    background: DC?.card || "#fff", border: `1px solid ${DC?.border || "#e5e7eb"}`,
    borderRadius: 14, padding: 12, marginBottom: 12,
  };

  return (
    <div dir="rtl" style={{ padding: embedded ? "10px 14px 4px" : 14, maxWidth: 900, margin: "0 auto", color: DC?.text || "#111" }}>
      {!embedded && <><BackButton />
      <h2 style={{ margin: "8px 0 4px" }}>🗺️ خريطة مناطق الظلم العقاري</h2></>}
      {!embedded && (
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

      <div style={{ display: embedded ? "none" : "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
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

      <div ref={mapRef} style={{ height: embedded ? "38vh" : "55vh", minHeight: embedded ? 260 : 340, borderRadius: 14, overflow: "hidden", marginBottom: 12, zIndex: 0 }} />

      <section style={{...card, padding: 0, overflow: "hidden"}}>
      <div style={{ padding: "10px 12px" }}>
        <div style={{ fontWeight: 800, fontSize: 13 }}>⚙️ أدوات الخريطة{cat !== "all" || conf !== "all" ? " • فلتر مفعّل" : ""}</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 8, marginTop: 10 }}>
          {[
            ["نوع الظلم", cat, setCat, Object.entries(CATEGORIES).filter(([k]) => catCounts[k]).map(([k, label]) => [k, `${label} (${catCounts[k]})`])],
            ["الثقة", conf, setConf, Object.entries(CONFIDENCE).map(([k, label]) => [k, `${label} (${areas.filter(a => a.confidence === k).length})`])],
          ].map(([label, value, set, options]) => (
            <label key={label} style={{ fontSize: 12, fontWeight: 700 }}>{label}
              <select value={value} onChange={e => set(e.target.value)}
                style={{ display: "block", width: "100%", marginTop: 4, padding: "8px", borderRadius: 10, border: `1px solid ${DC?.border || "#d1d5db"}`, background: DC?.card || "#fff", color: DC?.text || "#111", fontSize: 13 }}>
                <option value="all">الكل</option>
                {options.map(([k, text]) => <option key={k} value={k}>{text}</option>)}
              </select>
            </label>
          ))}
        </div>
        {(cat !== "all" || conf !== "all") && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 8, fontSize: 11, opacity: 0.75 }}>
            <span>{visible.length} من {areas.length}</span>
            <button onClick={() => { setCat("all"); setConf("all"); }} aria-label="إلغاء الفلاتر"
              style={{ border: "none", background: "none", padding: "2px 0", fontSize: 11, fontWeight: 700, color: "inherit", cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3 }}>إلغاء</button>
          </div>
        )}
        <div style={{ marginTop: 12, fontSize: 13 }}>
          <div style={{ fontWeight: 800, fontSize: 12 }}>المناطق المعروضة: {visible.length}{conf !== "all" ? ` (${CONFIDENCE[conf]})` : ""}</div>
          <select value={selected ? String(selected.id) : ""} onChange={e => {
              if (e.target.value === "all") {
                // «الكل» = كل المعروض حالياً بعد الفلاتر (ومنها الثقة)، لا إلغاؤها.
                setSelected(null);
                if (mapInst.current && window.L) {
                  mapInst.current.closePopup();
                  const pts = visible.filter(a => a.lat != null && a.lng != null).map(a => [a.lat, a.lng]);
                  if (pts.length > 1) mapInst.current.flyToBounds(window.L.latLngBounds(pts).pad(0.15), { maxZoom: 10 });
                  else mapInst.current.flyTo([35.0, 38.3], 6);
                }
                return;
              }
              const a = visible.find(x => String(x.id) === e.target.value); if (a) focusArea(a, true);
            }}
            style={{ display: "block", width: "100%", marginTop: 8, padding: "8px", borderRadius: 10, border: `1px solid ${DC?.border || "#d1d5db"}`, background: DC?.card || "#fff", color: DC?.text || "#111", fontSize: 13 }}>
            <option value="">اختر منطقة للذهاب إليها…</option>
            <option value="all">الكل ({visible.length})</option>
            {visible.map(a => <option key={a.id} value={a.id}>{a.name}{isClusterInjusticeArea(a) ? " · عنقود" : ""}{conf !== "all" ? ` · ${CONFIDENCE[a.confidence] || a.confidence}` : ""}</option>)}
          </select>
        </div>
      </div>

      {selected && (
        <div ref={selectedCardRef} style={{ borderTop: `1px solid ${DC?.border || "#e5e7eb"}`, padding: "12px", background: selected.level === "banned" ? "rgba(220,38,38,.04)" : "rgba(217,119,6,.05)" }}>
          <b>{selected.name}</b> — {selected.governorate} · {LEVELS[selected.level].label}
          <div style={{ fontSize: 13, marginTop: 6, lineHeight: 1.7 }}>{selected.reason}</div>
          <details style={{ marginTop: 8, fontSize: 13 }}>
            <summary style={{ cursor: "pointer", fontWeight: 800, fontSize: 12 }}>التفاصيل والمصدر</summary>
            <div style={{ marginTop: 6, lineHeight: 1.7 }}>
              {CATEGORIES[selected.category] || selected.category}{isClusterInjusticeArea(selected) ? " — عنقود" : ""}
              {selected.status_after_fall && <div><b>{RESTITUTION[selected.restitution_status] || selected.restitution_status}</b> — {selected.status_after_fall} {selected.status_source_url ? <a href={selected.status_source_url} target="_blank" rel="noreferrer">({selected.status_source}، {selected.status_date})</a> : null}</div>}
              <div>درجة الثقة: {CONFIDENCE[selected.confidence] || selected.confidence || "—"} — {selected.polygon_geojson ? `حدود مضلع (${selected.boundary_source || "OpenStreetMap"})` : "دائرة تقريبية"}</div>
              <div>{selected.district_id != null || selected.village_id != null
                ? <>🔗 مرتبطة بسجل موقع: {selected.linkedName || "—"}</>
                : <>بلا رابط موقع: {selected.location_link_note || "عنقود واسع أو لا سجل مطابق مؤكد"}</>}</div>
              <div>{selected.sourceUrl
                ? <a href={selected.sourceUrl} target="_blank" rel="noreferrer">المصدر: {selected.source}</a>
                : <>المصدر: {selected.source}</>}</div>
            </div>
          </details>
        </div>
      )}
      </section>

    </div>
  );
}
