import React from "react";
import { BackButton } from "../../shared/components/common/BackButton.jsx";
import { C } from "../../shared/constants/colors.js";
import { S } from "../../shared/styles/primitives.js";
import LocationsHierarchyPage from "./LocationsHierarchyPage.jsx";

// إعادة بناء كاملة (مصطفى 2026-12-31، صلاحية كاملة): صفحة واحدة
// متكاملة بلا تبويبات — بحث موحد لاصق يفلتر
// الخريطة والتسلسل معاً، إحصاءات قابلة للضغط، اختيار متزامن
// بالاتجاهين، والخريطة تُحمّل كسولاً حتى لا تبطئ فتح التسلسل.
// التسلسل: مدينة ← منطقة ← حي رئيسي ← قرية / حي فرعي، والحظر على
// أدنى مستوى فقط. الخريطة للإدارة الكاملة فقط، والكلمات
// «محظورة/مشبوهة» للإدارة فقط ولا تظهر للعامة.

const AdminInjusticeMapPage = React.lazy(() => import("./AdminInjusticeMapPage.jsx"));
const AdminInjusticeAreasTablePage = React.lazy(() => import("./AdminInjusticeAreasTablePage.jsx"));

export default function UnifiedLocationsPage({ DC, user, initialTab = "hierarchy" }) {
  const isFullAdmin = user?.role === "admin";
  // تبويبان (مصطفى 2026-12-31): الخريطة والتسلسل، وجدول مناطق الظلم
  // القابل للتعديل للمدير الكامل فقط.
  const [tab, setTab] = React.useState("main");
  const [query, setQuery] = React.useState("");
  const level = "all";
  const [selectedArea, setSelectedArea] = React.useState(null);
  const [openedLocation, setOpenedLocation] = React.useState(null);
  const [hierarchyFocus, setHierarchyFocus] = React.useState(null);
  const [mapFocus, setMapFocus] = React.useState(null);
  const [wide, setWide] = React.useState(false);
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

  const queryRef = React.useRef("");
  queryRef.current = query;

  const onSelectArea = React.useCallback(area => {
    setSelectedArea(area);
    if (!area) return;
    // اختيار منطقة (ولو نفسها ثانية) يمسح بحثاً مثل «عمريت» كان
    // يفلتر التسلسل فتظهر «لا نتائج مطابقة»، ويعيد إرسال التركيز.
    const hadQuery = Boolean(queryRef.current);
    if (hadQuery) setQuery("");
    if (!hadQuery && String(syncedArea.current) === String(area.id)) return;
    syncedArea.current = area.id;
    const type = area.village_id != null ? "village" : area.district_id != null ? "district" : null;
    if (!type) {
      // منطقة بلا رابط معرّف (مثل كفرتخاريم): طابِقها بالاسم في
      // التسلسل حتى تظهر بطاقتها تحت، لا أن يختفي الاختيار.
      nonce.current += 1;
      setHierarchyFocus({ type: "area", name: area.name, governorate: area.governorate, nonce: nonce.current });
      return;
    }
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

  const border = DC?.border || "#DDE8E1";
  const card = { background: DC?.white || "#fff", border: `1px solid ${border}` };
  const sectionHead = (title, ref, label) => (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "14px 14px 0" }}>
      <div style={{ fontSize: 13, fontWeight: 900, color: DC?.text3 || "#64748B" }}>{title}</div>
      {!wide && <button type="button" onClick={() => scrollTo(ref)} style={{
        border: "none", background: "transparent", color: C.primary, fontFamily: "inherit",
        fontSize: 11, fontWeight: 900, cursor: "pointer", padding: 4,
      }}>{label}</button>}
    </div>
  );

  return (
    <div ref={rootRef} style={S.pageShell(DC)} dir="rtl">
      {/* ترويسة مدمجة: عنوان واحد فقط، بلا زخرفة ولا شرح */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 14px 0" }}>
        <BackButton />
        <div style={{ fontSize: 16, fontWeight: 900, color: DC?.text || "#17251D" }}>المدن والمناطق وخريطة الظلم</div>
      </div>

      {isFullAdmin && (
        <div role="tablist" style={{ display: "flex", gap: 8, margin: "12px 14px 0" }}>
          {[["main", "🗺️ الخريطة والتسلسل"], ["table", "📋 جدول مناطق الظلم"]].map(([key, title]) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key}
              onClick={() => setTab(key)} style={{
                flex: 1, borderRadius: 12, padding: "11px 8px", fontFamily: "inherit",
                fontSize: 13, fontWeight: 900, cursor: "pointer",
                border: `1px solid ${tab === key ? "#0F766E" : border}`,
                background: tab === key ? "#0F766E" : (DC?.white || "#fff"),
                color: tab === key ? "#fff" : (DC?.text || "#17251D"),
              }}>{title}</button>
          ))}
        </div>
      )}

      {tab === "table" && isFullAdmin ? (
        <React.Suspense fallback={<div style={{ padding: 20, textAlign: "center", fontWeight: 800 }}>جارٍ تحميل الجدول…</div>}>
          <AdminInjusticeAreasTablePage DC={DC} />
        </React.Suspense>
      ) : (<>
      {/* البحث فقط بالأعلى */}
      <div style={{
        position: "sticky", top: 8, zIndex: 50, margin: "10px 14px 0", ...card,
        borderRadius: 14, padding: 8, boxShadow: "0 6px 20px rgba(15,23,42,.10)",
      }}>
        <div style={{ display: "flex", gap: 8 }}>
          <input value={query} onChange={e => setQuery(e.target.value)}
            placeholder="🔎 ابحث: مدينة، حي، قرية، منطقة ظلم…"
            style={{
              flex: 1, minWidth: 0, boxSizing: "border-box", borderRadius: 11, padding: "11px 12px",
              border: `1px solid ${border}`, background: DC?.white || "#fff",
              color: DC?.text || "#17251D", fontFamily: "inherit", fontSize: 14, outline: "none",
            }} />
          {query && (
            <button type="button" onClick={() => setQuery("")} aria-label="مسح البحث" style={{
              ...card, borderRadius: 11, padding: "0 12px", fontFamily: "inherit",
              fontSize: 14, fontWeight: 900, cursor: "pointer", color: DC?.text2 || "#475569",
            }}>✕</button>
          )}
        </div>

      </div>

      <div style={wide && isFullAdmin
        ? { display: "grid", gridTemplateColumns: "1fr 1fr", alignItems: "start", maxWidth: 1500, margin: "0 auto" }
        : undefined}>
        {isFullAdmin && (
          <section ref={mapRef} style={{ scrollMarginTop: 120, ...(wide ? { position: "sticky", top: 110 } : {}) }}>
            {sectionHead("🗺️ الخريطة ومناطق الظلم", hierarchyRef, "⬇️ التسلسل")}
            <React.Suspense fallback={<div style={{ padding: 20, textAlign: "center", fontWeight: 800 }}>جارٍ تحميل الخريطة…</div>}>
              <AdminInjusticeMapPage DC={DC} embedded active
                onSelectArea={onSelectArea} focusRequest={mapFocus}
                externalQuery={query} externalLevel={level} />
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
      </>)}
    </div>
  );
}
