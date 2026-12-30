import React from "react";
import { BackButton } from "../../shared/components/common/BackButton.jsx";
import { C } from "../../shared/constants/colors.js";
import { IslamicPattern, Wave } from "../../shared/components/icons.jsx";
import { S } from "../../shared/styles/primitives.js";
import LocationsHierarchyDisplayPage from "./LocationsHierarchyDisplayPage.jsx";
import AdminInjusticeMapPage from "./AdminInjusticeMapPage.jsx";
import { importPoiPlaces } from "../services/adminService.js";

// صفحة واحدة متكاملة (مصطفى 2026-12-30): المدن والمناطق + خريطة مناطق
// الظلم في عرض واحد بلا تبويبات — ترويسة وإحصاءات، بحث موحد لاصق يفلتر
// الخريطة والتسلسل معاً، الخريطة ثم التسلسل تحتها (جنباً إلى جنب على
// الشاشات الواسعة)، والاختيار متزامن تلقائياً بالاتجاهين: اختيار منطقة
// ظلم يفتح سجلها في التسلسل في مكانه، وفتح موقع يركّز الخريطة عليه
// ويبرز منطقته. الرابطان القديمين يفتحان الصفحة نفسها؛ رابط الخريطة
// ينزل عند قسم الخريطة. الخريطة للإدارة الكاملة فقط كما كانت.

export default function UnifiedLocationsPage({ DC, user, initialTab = "hierarchy" }) {
  const isFullAdmin = user?.role === "admin";
  const [mapStats, setMapStats] = React.useState(null);
  const [query, setQuery] = React.useState("");
  const [selectedArea, setSelectedArea] = React.useState(null);
  const [openedLocation, setOpenedLocation] = React.useState(null);
  const [hierarchyFocus, setHierarchyFocus] = React.useState(null);
  const [mapFocus, setMapFocus] = React.useState(null);
  const [wide, setWide] = React.useState(false);
  const [poiBusy, setPoiBusy] = React.useState(false);
  const [poiStatus, setPoiStatus] = React.useState("");
  const rootRef = React.useRef(null);
  const nonce = React.useRef(0);
  const mapSectionRef = React.useRef(null);
  const hierarchySectionRef = React.useRef(null);
  // منع حلقة الصدى بين الاتجاهين: آخر منطقة/موقع تمت مزامنته.
  const syncedAreaId = React.useRef(null);
  const syncedLocationKey = React.useRef(null);

  // جنباً إلى جنب فقط إذا اتسعت الحاوية نفسها، لا نافذة العرض: عمود
  // الهاتف المتمركز في شاشة واسعة يبقى مكدّساً (خريطة كاملة ثم تسلسل).
  React.useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(entries => {
      setWide((entries[0]?.contentRect?.width || 0) >= 980);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // رابط /admin/injustice-map: الصفحة نفسها، والنزول عند قسم الخريطة.
  React.useEffect(() => {
    if (initialTab === "map" && isFullAdmin) {
      const t = setTimeout(() => mapSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 350);
      return () => clearTimeout(t);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scrollTo = ref => ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  // تحديث خدمات الخريطة (مدارس/مشافٍ/مساجد…) من ملف الجمع الشهري
  // المفتوح المصدر إلى جدول poi_places.
  const handleImportPoi = async () => {
    if (poiBusy) return;
    setPoiBusy(true);
    setPoiStatus("جارٍ الاستيراد…");
    try {
      const { meta, total } = await importPoiPlaces((done, all) =>
        setPoiStatus(`جارٍ الاستيراد… ${done}/${all}`));
      setPoiStatus(`✅ خدمات الخريطة: ${total} مكاناً (جمع ${String(meta.collected_at).slice(0, 10)})`);
    } catch (e) {
      setPoiStatus(`تعذر الاستيراد: ${e?.message || e} — هل نُفّذ SQL إنشاء جدول poi_places؟`);
    } finally {
      setPoiBusy(false);
    }
  };

  // من الخريطة إلى التسلسل: اختيار منطقة يفتح سجلها المرتبط في مكانه.
  const handleSelectArea = React.useCallback(area => {
    setSelectedArea(area);
    if (!area || String(syncedAreaId.current) === String(area.id)) return;
    syncedAreaId.current = area.id;
    const type = area.village_id != null ? "village" : area.district_id != null ? "district" : null;
    if (!type) return;
    syncedLocationKey.current = `${type}-${area.village_id ?? area.district_id}`;
    nonce.current += 1;
    setHierarchyFocus({ type, id: area.village_id ?? area.district_id, nonce: nonce.current });
  }, []);

  // من التسلسل إلى الخريطة: فتح موقع يركّز الخريطة عليه ويبرز منطقته.
  const handleOpenLocation = React.useCallback(loc => {
    setOpenedLocation(loc);
    if (!loc?.item) return;
    const key = loc.kind === "village" ? `village-${loc.item.id}`
      : loc.kind === "city" ? `city-${loc.item.id}` : `district-${loc.item.id}`;
    if (syncedLocationKey.current === key) return;
    syncedLocationKey.current = key;
    const linked = loc.linkedAreas?.[0];
    if (linked) syncedAreaId.current = linked.id;
    setSelectedArea(linked || null);
    nonce.current += 1;
    if (linked) setMapFocus({ areaId: linked.id, nonce: nonce.current });
    else if (loc.item.lat != null && loc.item.lng != null) {
      setMapFocus({ lat: loc.item.lat, lng: loc.item.lng, label: loc.item.name, nonce: nonce.current });
    }
  }, []);

  const areaLinked = selectedArea && (selectedArea.village_id != null || selectedArea.district_id != null);
  const locationMappable = openedLocation && (openedLocation.linkedAreas?.length
    || (openedLocation.item.lat != null && openedLocation.item.lng != null));

  const statChip = (value, label, color) => (
    <div style={{
      flex: 1, minWidth: 0, textAlign: "center", borderRadius: 12, padding: "8px 2px",
      background: DC?.white || "#fff", border: `1px solid ${DC?.border || "#DDE8E1"}`,
    }}>
      <div style={{ fontSize: 16, fontWeight: 900, color }}>{value ?? "…"}</div>
      <div style={{ fontSize: 9, fontWeight: 800, color: DC?.text3 || "#64748B" }}>{label}</div>
    </div>
  );

  const sectionTitle = (icon, text, ref, jumpLabel) => (
    <div style={{
      display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8,
      margin: "16px 14px 0",
    }}>
      <div style={{ fontSize: 15, fontWeight: 900, color: DC?.text || "#17251D" }}>{icon} {text}</div>
      {!wide && (
        <button type="button" onClick={() => scrollTo(ref)} style={{
          border: `1px solid ${DC?.border || "#DDE8E1"}`, borderRadius: 999, padding: "5px 12px",
          background: DC?.white || "#fff", color: C.primary, fontFamily: "inherit",
          fontSize: 11, fontWeight: 900, cursor: "pointer", whiteSpace: "nowrap",
        }}>
          {jumpLabel}
        </button>
      )}
    </div>
  );

  const selectionBar = (selectedArea || (openedLocation && locationMappable)) && isFullAdmin && (
    <div style={{
      marginTop: 8, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap",
      border: `1px solid ${selectedArea ? (selectedArea.level === "banned" ? "#FECACA" : "#FDE68A") : (DC?.border || "#DDE8E1")}`,
      background: selectedArea ? (selectedArea.level === "banned" ? "#FEF2F2" : "#FFFBEB") : (DC?.white || "#fff"),
      borderRadius: 12, padding: "8px 11px", fontSize: 12, fontWeight: 800,
      color: DC?.text || "#17251D",
    }}>
      <span style={{ flex: 1, minWidth: 140 }}>
        {selectedArea
          ? <>{selectedArea.level === "banned" ? "🔴" : "🟡"} {selectedArea.name} — {selectedArea.governorate}
              {areaLinked ? " · سجلها مفتوح في التسلسل تحت" : " · بلا سجل موقع مرتبط بمعرّف"}</>
          : <>📍 {openedLocation.item.name}
              {openedLocation.linkedAreas?.length
                ? ` — منطقة ظلم: ${openedLocation.linkedAreas.map(a => `${a.level === "banned" ? "🔴" : "🟡"} ${a.name}`).join("، ")}`
                : ""}</>}
      </span>
      <button type="button" onClick={() => scrollTo(mapSectionRef)} style={{
        border: "none", borderRadius: 999, padding: "6px 12px", background: C.primary,
        color: "#fff", fontFamily: "inherit", fontSize: 11, fontWeight: 900, cursor: "pointer",
      }}>
        🗺️ الخريطة
      </button>
      <button type="button" onClick={() => scrollTo(hierarchySectionRef)} style={{
        border: "none", borderRadius: 999, padding: "6px 12px", background: C.primary,
        color: "#fff", fontFamily: "inherit", fontSize: 11, fontWeight: 900, cursor: "pointer",
      }}>
        🏙️ التسلسل
      </button>
    </div>
  );

  return (
    <div ref={rootRef} style={S.pageShell(DC)} dir="rtl">
      <div style={S.primaryHero(C.primary)}>
        <IslamicPattern opacity={0.1} color="#FFFFFF" width={430} height={200} />
        <div style={S.absTopRight14}>
          <BackButton />
        </div>
        <div style={S.relZ1}>
          <div style={S.title20White}>🗺️ المدن والمناطق وخريطة الظلم</div>
          <div style={S.whiteMeta12}>المدينة ← المنطقة ← الحي الرئيسي ← قرية / حي فرعي · مناطق الظلم على الخريطة وفي التسلسل، متزامنة</div>
        </div>
        <Wave />
      </div>

      {isFullAdmin && (
        <div style={{ display: "flex", gap: 6, margin: "12px 14px 0" }}>
          {statChip(mapStats ? mapStats.banned + mapStats.review : null, "إجمالي مناطق الظلم", C.primary)}
          {statChip(mapStats?.banned, "🔴 محظورة", "#B91C1C")}
          {statChip(mapStats?.review, "🟡 مشبوهة", "#B45309")}
          {statChip(mapStats?.linked, "🔗 مرتبطة بسجل موقع", "#1D4ED8")}
        </div>
      )}

      {/* بحث موحد لاصق + شريط الاختيار المتزامن */}
      <div style={{
        position: "sticky", top: 8, zIndex: 50, margin: "10px 14px 0",
        background: DC?.white || "#fff", border: `1px solid ${DC?.border || "#DDE8E1"}`,
        borderRadius: 14, padding: 8, boxShadow: "0 6px 20px rgba(15,23,42,.10)",
      }}>
        <div style={{ display: "flex", gap: 8 }}>
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="🔎 بحث موحد: مدينة، منطقة، حي رئيسي، قرية / حي فرعي، أو منطقة ظلم…"
            style={{
              flex: 1, minWidth: 0, boxSizing: "border-box", borderRadius: 11, padding: "10px 12px",
              border: `1px solid ${DC?.border || "#CBD5E1"}`, background: DC?.white || "#fff",
              color: DC?.text || "#17251D", fontFamily: "inherit", fontSize: 13, outline: "none",
            }}
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} aria-label="مسح البحث" style={{
              border: `1px solid ${DC?.border || "#CBD5E1"}`, borderRadius: 11, padding: "0 12px",
              background: DC?.white || "#fff", color: DC?.text2 || "#475569",
              fontFamily: "inherit", fontSize: 14, fontWeight: 900, cursor: "pointer",
            }}>
              ✕
            </button>
          )}
        </div>
        {selectionBar}
      </div>

      {isFullAdmin && (
        <details style={{ margin: "10px 14px 0" }}>
          <summary style={{ fontSize: 12, fontWeight: 900, color: DC?.text2 || "#475569", cursor: "pointer" }}>
            🏫 خدمات الخريطة (مدارس، مشافٍ، مساجد…)
          </summary>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
            <button type="button" onClick={handleImportPoi} disabled={poiBusy} style={{
              border: "none", borderRadius: 999, padding: "8px 14px", background: C.primary,
              color: "#fff", fontFamily: "inherit", fontSize: 12, fontWeight: 900,
              cursor: poiBusy ? "wait" : "pointer", opacity: poiBusy ? 0.6 : 1,
            }}>
              {poiBusy ? "جارٍ التحديث…" : "⬇️ تحديث خدمات الخريطة"}
            </button>
            {poiStatus && (
              <span style={{ fontSize: 12, fontWeight: 800, color: DC?.text || "#17251D" }}>{poiStatus}</span>
            )}
          </div>
        </details>
      )}

      <div style={wide && isFullAdmin
        ? { display: "grid", gridTemplateColumns: "1fr 1fr", alignItems: "start", maxWidth: 1500, margin: "0 auto" }
        : undefined}>
        {isFullAdmin && (
          <section ref={mapSectionRef} style={{ scrollMarginTop: 90, ...(wide ? { position: "sticky", top: 84 } : {}) }}>
            {sectionTitle("🗺️", "الخريطة ومناطق الظلم", hierarchySectionRef, "⬇️ التسلسل")}
            <AdminInjusticeMapPage
              DC={DC}
              embedded
              active
              onSelectArea={handleSelectArea}
              focusRequest={mapFocus}
              onStats={setMapStats}
              externalQuery={query}
            />
          </section>
        )}
        <section ref={hierarchySectionRef} style={{ scrollMarginTop: 90 }}>
          {sectionTitle("🏙️", "المدن والمناطق", mapSectionRef, "⬆️ الخريطة")}
          <LocationsHierarchyDisplayPage
            DC={DC}
            user={user}
            embedded
            onOpenLocation={handleOpenLocation}
            focusRequest={hierarchyFocus}
            externalSearch={query}
            onSearchChange={setQuery}
          />
        </section>
      </div>
    </div>
  );
}
