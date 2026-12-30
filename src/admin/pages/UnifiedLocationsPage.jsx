import React from "react";
import { BackButton } from "../../shared/components/common/BackButton.jsx";
import { C } from "../../shared/constants/colors.js";
import { IslamicPattern, Wave } from "../../shared/components/icons.jsx";
import { S } from "../../shared/styles/primitives.js";
import LocationsHierarchyDisplayPage from "./LocationsHierarchyDisplayPage.jsx";
import AdminInjusticeMapPage from "./AdminInjusticeMapPage.jsx";

// صفحة موحدة (مصطفى 2026-12-30): المدن والمناطق + خريطة مناطق الظلم
// في صفحة واحدة منظمة بتبويبين، بلا تكرار: نفس المكوّنين والبيانات،
// والاختيار متزامن بين التسلسل والخريطة. الرابطان القديمين يعملان
// ويفتحان التبويب المناسب. تبويب الخريطة للإدارة الكاملة فقط كما كان.

export default function UnifiedLocationsPage({ DC, user, initialTab = "hierarchy" }) {
  const isFullAdmin = user?.role === "admin";
  const [tab, setTab] = React.useState(initialTab === "map" && isFullAdmin ? "map" : "hierarchy");
  const [mapStats, setMapStats] = React.useState(null);
  const [selectedArea, setSelectedArea] = React.useState(null);
  const [openedLocation, setOpenedLocation] = React.useState(null);
  const [hierarchyFocus, setHierarchyFocus] = React.useState(null);
  const [mapFocus, setMapFocus] = React.useState(null);
  const nonce = React.useRef(0);

  const showAreaInHierarchy = () => {
    if (!selectedArea) return;
    const type = selectedArea.village_id != null ? "village"
      : selectedArea.district_id != null ? "district" : null;
    if (!type) return;
    nonce.current += 1;
    setHierarchyFocus({ type, id: selectedArea.village_id ?? selectedArea.district_id, nonce: nonce.current });
    setTab("hierarchy");
  };

  const showLocationOnMap = () => {
    if (!openedLocation) return;
    nonce.current += 1;
    const linked = openedLocation.linkedAreas?.[0];
    setMapFocus(linked
      ? { areaId: linked.id, nonce: nonce.current }
      : { lat: openedLocation.item.lat, lng: openedLocation.item.lng, label: openedLocation.item.name, nonce: nonce.current });
    setTab("map");
  };

  const areaLinked = selectedArea && (selectedArea.village_id != null || selectedArea.district_id != null);
  const locationMappable = openedLocation && (openedLocation.linkedAreas?.length
    || (openedLocation.item.lat != null && openedLocation.item.lng != null));

  const tabBtn = (key, label) => (
    <button
      type="button"
      onClick={() => setTab(key)}
      aria-pressed={tab === key}
      style={{
        flex: 1, border: "none", borderRadius: 11, padding: "11px 6px",
        background: tab === key ? C.primary : "transparent",
        color: tab === key ? "#fff" : DC?.text2 || "#475569",
        fontFamily: "inherit", fontSize: 13, fontWeight: 900, cursor: "pointer",
      }}
    >
      {label}
    </button>
  );

  const statChip = (value, label, color) => (
    <div style={{
      flex: 1, minWidth: 0, textAlign: "center", borderRadius: 12, padding: "8px 2px",
      background: DC?.white || "#fff", border: `1px solid ${DC?.border || "#DDE8E1"}`,
    }}>
      <div style={{ fontSize: 16, fontWeight: 900, color }}>{value ?? "…"}</div>
      <div style={{ fontSize: 9, fontWeight: 800, color: DC?.text3 || "#64748B" }}>{label}</div>
    </div>
  );

  return (
    <div style={S.pageShell(DC)} dir="rtl">
      <div style={S.primaryHero(C.primary)}>
        <IslamicPattern opacity={0.1} color="#FFFFFF" width={430} height={200} />
        <div style={S.absTopRight14}>
          <BackButton />
        </div>
        <div style={S.relZ1}>
          <div style={S.title20White}>🗺️ المدن والمناطق وخريطة الظلم</div>
          <div style={S.whiteMeta12}>المدينة ← المنطقة ← الحي ← قرى / أحياء · مناطق الظلم على الخريطة وفي التسلسل</div>
        </div>
        <Wave />
      </div>

      {/* بلا حاوية قصيرة حول التبويبات: اللاصق يحتاج أباً بطول الصفحة كله */}
      <>
        {isFullAdmin && (
          <div style={{ display: "flex", gap: 6, margin: "12px 14px 10px" }}>
            {statChip(mapStats ? mapStats.banned + mapStats.review : null, "إجمالي مناطق الظلم", C.primary)}
            {statChip(mapStats?.banned, "🔴 محظورة", "#B91C1C")}
            {statChip(mapStats?.review, "🟡 مشبوهة", "#B45309")}
            {statChip(mapStats?.linked, "🔗 مرتبطة بسجل موقع", "#1D4ED8")}
          </div>
        )}

        {isFullAdmin && mapStats && (
          <div style={{ margin: "-4px 2px 10px", fontSize: 11, fontWeight: 800, color: DC?.text3 || "#64748B", textAlign: "center" }}>
            {mapStats.banned + mapStats.review} منطقة ظلم: {mapStats.banned} محظورة، {mapStats.review} مشبوهة، {mapStats.linked} مرتبطة بسجل موقع
          </div>
        )}

        {isFullAdmin && (
          <div
            role="tablist"
            aria-label="أقسام الصفحة"
            style={{
              position: "sticky", top: 8, zIndex: 50, display: "flex", gap: 4, margin: "0 14px",
              background: DC?.white || "#fff", border: `1px solid ${DC?.border || "#DDE8E1"}`,
              borderRadius: 14, padding: 4, boxShadow: "0 6px 20px rgba(15,23,42,.10)",
            }}
          >
            {tabBtn("hierarchy", "🏙️ المدن والمناطق")}
            {tabBtn("map", "🗺️ الخريطة ومناطق الظلم")}
          </div>
        )}

        {tab === "map" && selectedArea && (
          <div style={{
            margin: "10px 14px 0", display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap",
            border: `1px solid ${selectedArea.level === "banned" ? "#FECACA" : "#FDE68A"}`,
            background: selectedArea.level === "banned" ? "#FEF2F2" : "#FFFBEB",
            borderRadius: 12, padding: "9px 11px", fontSize: 12, fontWeight: 800,
            color: DC?.text || "#17251D",
          }}>
            <span>{selectedArea.level === "banned" ? "🔴" : "🟡"} {selectedArea.name} — {selectedArea.governorate}</span>
            {areaLinked ? (
              <button type="button" onClick={showAreaInHierarchy} style={{
                border: "none", borderRadius: 999, padding: "6px 12px", background: C.primary,
                color: "#fff", fontFamily: "inherit", fontSize: 11, fontWeight: 900, cursor: "pointer",
              }}>
                🏙️ عرض سجلها في التسلسل
              </button>
            ) : (
              <span style={{ fontSize: 11, color: DC?.text3 || "#64748B" }}>بلا سجل موقع مرتبط بمعرّف</span>
            )}
          </div>
        )}

        {tab === "hierarchy" && openedLocation && locationMappable && isFullAdmin && (
          <div style={{
            margin: "10px 14px 0", display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap",
            border: `1px solid ${DC?.border || "#DDE8E1"}`, background: DC?.white || "#fff",
            borderRadius: 12, padding: "9px 11px", fontSize: 12, fontWeight: 800,
            color: DC?.text || "#17251D",
          }}>
            <span>
              📍 {openedLocation.item.name}
              {openedLocation.linkedAreas?.length
                ? ` — مرتبطة بمنطقة ظلم: ${openedLocation.linkedAreas.map(a => `${a.level === "banned" ? "🔴" : "🟡"} ${a.name}`).join("، ")}`
                : ""}
            </span>
            <button type="button" onClick={showLocationOnMap} style={{
              border: "none", borderRadius: 999, padding: "6px 12px", background: C.primary,
              color: "#fff", fontFamily: "inherit", fontSize: 11, fontWeight: 900, cursor: "pointer",
            }}>
              🗺️ عرض على الخريطة
            </button>
          </div>
        )}
      </>

      <div style={{ display: tab === "hierarchy" ? "block" : "none" }}>
        <LocationsHierarchyDisplayPage
          DC={DC}
          user={user}
          embedded
          onOpenLocation={setOpenedLocation}
          focusRequest={hierarchyFocus}
        />
      </div>
      {isFullAdmin && (
        <div style={{ display: tab === "map" ? "block" : "none" }}>
          <AdminInjusticeMapPage
            DC={DC}
            embedded
            active={tab === "map"}
            onSelectArea={setSelectedArea}
            focusRequest={mapFocus}
            onStats={setMapStats}
          />
        </div>
      )}
    </div>
  );
}
