import React from "react";
import { BackButton } from "../../shared/components/common/BackButton.jsx";
import { C } from "../../shared/constants/colors.js";
import { IslamicPattern, Wave } from "../../shared/components/icons.jsx";
import { S } from "../../shared/styles/primitives.js";
import LocationsHierarchyPage from "./LocationsHierarchyPage.jsx";
import { importPoiPlaces } from "../services/adminService.js";

// إعادة بناء كاملة (مصطفى 2026-12-31، صلاحية كاملة): صفحة واحدة
// متكاملة بلا تبويبات — بحث وفلتر مستوى موحدان لاصقان يفلتران
// الخريطة والتسلسل معاً، إحصاءات قابلة للضغط، اختيار متزامن
// بالاتجاهين، والخريطة تُحمّل كسولاً حتى لا تبطئ فتح التسلسل.
// التسلسل: مدينة ← منطقة ← حي رئيسي ← قرية / حي فرعي، والحظر على
// أدنى مستوى فقط. الخريطة للإدارة الكاملة فقط، والكلمات
// «محظورة/مشبوهة» للإدارة فقط ولا تظهر للعامة.

const AdminInjusticeMapPage = React.lazy(() => import("./AdminInjusticeMapPage.jsx"));

const LEVELS = [
  { key: "all", label: "الكل", color: C.primary },
  { key: "banned", label: "🔴 محظورة", color: "#B91C1C" },
  { key: "review", label: "🟡 مشبوهة", color: "#B45309" },
];

export default function UnifiedLocationsPage({ DC, user, initialTab = "hierarchy" }) {
  const isFullAdmin = user?.role === "admin";
  const [stats, setStats] = React.useState(null);
  const [query, setQuery] = React.useState("");
  const [level, setLevel] = React.useState("all");
  const [selectedArea, setSelectedArea] = React.useState(null);
  const [openedLocation, setOpenedLocation] = React.useState(null);
  const [hierarchyFocus, setHierarchyFocus] = React.useState(null);
  const [mapFocus, setMapFocus] = React.useState(null);
  const [wide, setWide] = React.useState(false);
  const [poiBusy, setPoiBusy] = React.useState(false);
  const [poiStatus, setPoiStatus] = React.useState("");
  const rootRef = React.useRef(null);
  const mapRef = React.useRef(null);
  const hierarchyRef = React.useRef(null);
  const nonce = React.useRef(0);
  const syncedArea = React.useRef(null);
  const syncedLoc = React.useRef(null);

  React.useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(e => setWide((e[0]?.contentRect?.width || 0) >= 980));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  React.useEffect(() => {
    if (initialTab === "map" && isFullAdmin) {
      const t = setTimeout(() => mapRef.current?.scrollIntoView({ behavior: "smooth" }), 350);
      return () => clearTimeout(t);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scrollTo = ref => ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  const onSelectArea = React.useCallback(area => {
    setSelectedArea(area);
    if (!area || String(syncedArea.current) === String(area.id)) return;
    syncedArea.current = area.id;
    const type = area.village_id != null ? "village" : area.district_id != null ? "district" : null;
    if (!type) return;
    syncedLoc.current = `${type}-${area.village_id ?? area.district_id}`;
    nonce.current += 1;
    setHierarchyFocus({ type, id: area.village_id ?? area.district_id, nonce: nonce.current });
  }, []);

  const onOpenLocation = React.useCallback(loc => {
    setOpenedLocation(loc);
    if (!loc?.item) return;
    const key = `${loc.kind}-${loc.item.id}`;
    if (syncedLoc.current === key) return;
    syncedLoc.current = key;
    const linked = loc.linkedAreas?.[0];
    if (linked) syncedArea.current = linked.id;
    setSelectedArea(linked || null);
    nonce.current += 1;
    if (linked) setMapFocus({ areaId: linked.id, nonce: nonce.current });
    else if (loc.item.lat != null && loc.item.lng != null)
      setMapFocus({ lat: loc.item.lat, lng: loc.item.lng, label: loc.item.name, nonce: nonce.current });
  }, []);

  const importPoi = async () => {
    if (poiBusy) return;
    setPoiBusy(true); setPoiStatus("جارٍ الاستيراد…");
    try {
      const { meta, total } = await importPoiPlaces((done, all) => setPoiStatus(`جارٍ الاستيراد… ${done}/${all}`));
      setPoiStatus(`✅ خدمات الخريطة: ${total} مكاناً (جمع ${String(meta.collected_at).slice(0, 10)})`);
    } catch (e) {
      setPoiStatus(`تعذر الاستيراد: ${e?.message || e}`);
    } finally { setPoiBusy(false); }
  };

  const border = DC?.border || "#DDE8E1";
  const card = { background: DC?.white || "#fff", border: `1px solid ${border}` };
  const stat = (value, label, color, key) => (
    <button key={label} type="button" onClick={() => key && setLevel(key)} style={{
      ...card, flex: 1, minWidth: 0, textAlign: "center", borderRadius: 12, padding: "8px 2px",
      fontFamily: "inherit", cursor: key ? "pointer" : "default",
      outline: key && level === key ? `2px solid ${color}` : "none",
    }}>
      <div style={{ fontSize: 16, fontWeight: 900, color }}>{value ?? "…"}</div>
      <div style={{ fontSize: 9, fontWeight: 800, color: DC?.text3 || "#64748B" }}>{label}</div>
    </button>
  );

  const jump = (ref, label) => !wide && (
    <button type="button" onClick={() => scrollTo(ref)} style={{
      ...card, borderRadius: 999, padding: "5px 12px", color: C.primary,
      fontFamily: "inherit", fontSize: 11, fontWeight: 900, cursor: "pointer", whiteSpace: "nowrap",
    }}>{label}</button>
  );

  const sectionHead = (title, ref, label) => (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, margin: "16px 14px 0" }}>
      <div style={{ fontSize: 15, fontWeight: 900, color: DC?.text || "#17251D" }}>{title}</div>
      {jump(ref, label)}
    </div>
  );

  return (
    <div ref={rootRef} style={S.pageShell(DC)} dir="rtl">
      <div style={S.primaryHero(C.primary)}>
        <IslamicPattern opacity={0.1} color="#FFFFFF" width={430} height={200} />
        <div style={S.absTopRight14}><BackButton /></div>
        <div style={S.relZ1}>
          <div style={S.title20White}>🗺️ المدن والمناطق وخريطة الظلم</div>
          <div style={S.whiteMeta12}>المدينة ← المنطقة ← الحي الرئيسي ← قرية / حي فرعي · مناطق الظلم على الخريطة وفي التسلسل، متزامنة</div>
        </div>
        <Wave />
      </div>

      {isFullAdmin && (
        <div style={{ display: "flex", gap: 6, margin: "12px 14px 0" }}>
          {stat(stats ? stats.banned + stats.review : null, "إجمالي مناطق الظلم", C.primary, "all")}
          {stat(stats?.banned, "🔴 محظورة", "#B91C1C", "banned")}
          {stat(stats?.review, "🟡 مشبوهة", "#B45309", "review")}
          {stat(stats?.linked, "🔗 مرتبطة بسجل موقع", "#1D4ED8", null)}
        </div>
      )}

      <div style={{
        position: "sticky", top: 8, zIndex: 50, margin: "10px 14px 0", ...card,
        borderRadius: 14, padding: 8, boxShadow: "0 6px 20px rgba(15,23,42,.10)",
      }}>
        <div style={{ display: "flex", gap: 8 }}>
          <input value={query} onChange={e => setQuery(e.target.value)}
            placeholder="🔎 بحث موحد: مدينة، منطقة، حي، قرية، أو منطقة ظلم…"
            style={{
              flex: 1, minWidth: 0, boxSizing: "border-box", borderRadius: 11, padding: "10px 12px",
              border: `1px solid ${border}`, background: DC?.white || "#fff",
              color: DC?.text || "#17251D", fontFamily: "inherit", fontSize: 13, outline: "none",
            }} />
          {query && (
            <button type="button" onClick={() => setQuery("")} aria-label="مسح البحث" style={{
              ...card, borderRadius: 11, padding: "0 12px", fontFamily: "inherit",
              fontSize: 14, fontWeight: 900, cursor: "pointer", color: DC?.text2 || "#475569",
            }}>✕</button>
          )}
        </div>
        {isFullAdmin && (
          <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
            {LEVELS.map(l => (
              <button key={l.key} type="button" onClick={() => setLevel(l.key)} style={{
                flex: 1, borderRadius: 999, padding: "7px 4px", fontFamily: "inherit",
                fontSize: 12, fontWeight: 900, cursor: "pointer",
                border: `2px solid ${l.color}`,
                background: level === l.key ? l.color : "transparent",
                color: level === l.key ? "#fff" : l.color,
              }}>{l.label}</button>
            ))}
          </div>
        )}
        {(selectedArea || openedLocation) && isFullAdmin && (
          <div style={{
            marginTop: 8, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap",
            borderRadius: 12, padding: "8px 11px", fontSize: 12, fontWeight: 800,
            color: DC?.text || "#17251D",
            border: `1px solid ${selectedArea ? (selectedArea.level === "banned" ? "#FECACA" : "#FDE68A") : border}`,
            background: selectedArea ? (selectedArea.level === "banned" ? "#FEF2F2" : "#FFFBEB") : (DC?.white || "#fff"),
          }}>
            <span style={{ flex: 1, minWidth: 140 }}>
              {selectedArea
                ? <>{selectedArea.level === "banned" ? "🔴" : "🟡"} {selectedArea.name} — {selectedArea.governorate}
                    {(selectedArea.village_id != null || selectedArea.district_id != null)
                      ? " · سجلها مفتوح في التسلسل" : " · بلا سجل موقع مرتبط"}</>
                : <>📍 {openedLocation.item.name}
                    {openedLocation.linkedAreas?.length
                      ? ` — ${openedLocation.linkedAreas.map(a => `${a.level === "banned" ? "🔴" : "🟡"} ${a.name}`).join("، ")}` : ""}</>}
            </span>
            <button type="button" onClick={() => scrollTo(mapRef)} style={{
              border: "none", borderRadius: 999, padding: "6px 12px", background: C.primary,
              color: "#fff", fontFamily: "inherit", fontSize: 11, fontWeight: 900, cursor: "pointer",
            }}>🗺️ الخريطة</button>
            <button type="button" onClick={() => scrollTo(hierarchyRef)} style={{
              border: "none", borderRadius: 999, padding: "6px 12px", background: C.primary,
              color: "#fff", fontFamily: "inherit", fontSize: 11, fontWeight: 900, cursor: "pointer",
            }}>🏙️ التسلسل</button>
          </div>
        )}
      </div>

      {isFullAdmin && (
        <details style={{ margin: "10px 14px 0" }}>
          <summary style={{ fontSize: 12, fontWeight: 900, color: DC?.text2 || "#475569", cursor: "pointer" }}>
            🏫 خدمات الخريطة (مدارس، مشافٍ، مساجد…)
          </summary>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
            <button type="button" onClick={importPoi} disabled={poiBusy} style={{
              border: "none", borderRadius: 999, padding: "8px 14px", background: C.primary,
              color: "#fff", fontFamily: "inherit", fontSize: 12, fontWeight: 900,
              cursor: poiBusy ? "wait" : "pointer", opacity: poiBusy ? 0.6 : 1,
            }}>{poiBusy ? "جارٍ التحديث…" : "⬇️ تحديث خدمات الخريطة"}</button>
            {poiStatus && <span style={{ fontSize: 12, fontWeight: 800 }}>{poiStatus}</span>}
          </div>
        </details>
      )}

      <div style={wide && isFullAdmin
        ? { display: "grid", gridTemplateColumns: "1fr 1fr", alignItems: "start", maxWidth: 1500, margin: "0 auto" }
        : undefined}>
        {isFullAdmin && (
          <section ref={mapRef} style={{ scrollMarginTop: 120, ...(wide ? { position: "sticky", top: 110 } : {}) }}>
            {sectionHead("🗺️ الخريطة ومناطق الظلم", hierarchyRef, "⬇️ التسلسل")}
            <React.Suspense fallback={<div style={{ padding: 20, textAlign: "center", fontWeight: 800 }}>جارٍ تحميل الخريطة…</div>}>
              <AdminInjusticeMapPage DC={DC} embedded active
                onSelectArea={onSelectArea} focusRequest={mapFocus}
                onStats={setStats} externalQuery={query} externalLevel={level} />
            </React.Suspense>
          </section>
        )}
        <section ref={hierarchyRef} style={{ scrollMarginTop: 120 }}>
          {sectionHead("🏙️ المدن والمناطق", mapRef, "⬆️ الخريطة")}
          <LocationsHierarchyPage DC={DC} user={user} embedded
            onOpenLocation={onOpenLocation} focusRequest={hierarchyFocus}
            externalSearch={query} onSearchChange={setQuery} externalStatus={level} />
        </section>
      </div>
    </div>
  );
}
