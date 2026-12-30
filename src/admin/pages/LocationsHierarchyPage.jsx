import React from "react";
import { useNavigate } from "react-router-dom";
import { C } from "../../shared/constants/colors.js";
import { BackButton } from "../../shared/components/common/BackButton.jsx";
import { IslamicPattern, Wave } from "../../shared/components/icons.jsx";
import { S } from "../../shared/styles/primitives.js";
import { injusticeAreaAliases, isClusterAreaName, normalizeArabicText } from "../../shared/utils/restrictedAreas.js";
import {
  clearRestrictedAreaRulesCache,
  primeRestrictedAreaRules,
} from "../../shared/services/restrictedAreaRulesService.js";
import { refreshGeoCache } from "../../app/services/geoCache.js";
import { loadInjusticeAreas } from "../../shared/services/injusticeAreasService.js";
import {
  countListingsForLocation,
  deleteLocation,
  fetchLocationsAdminData,
  saveCity,
  saveDistrict,
  saveVillage,
  updateDistrictRestriction,
  updateVillageRestriction,
} from "../services/locationsAdminService.js";

const DEFAULT_REASON = "يلزم التحقق من أصل الملكية قبل نشر الإعلان";

function emptyForm(kind = "city", cityId = "", districtId = "", parentId = "") {
  return {
    open: false,
    kind,
    id: null,
    name: "",
    cityId: String(cityId || ""),
    districtId: String(districtId || ""),
    parentId: String(parentId || ""),
    lat: "",
    lng: "",
    sortOrder: "0",
    isRestricted: false,
    origRestricted: false,
    reason: DEFAULT_REASON,
  };
}

function sameName(a, b) {
  return normalizeArabicText(a) === normalizeArabicText(b);
}

function nextOrder(items, parentKey = null, parentId = null) {
  const rows = parentKey
    ? items.filter(item => String(item?.[parentKey]) === String(parentId))
    : items;
  const values = rows
    .map(item => Number(item?.sort_order || 0))
    .filter(Number.isFinite);
  return String((values.length ? Math.max(...values) : 0) + 1);
}

function inputStyle(DC) {
  return {
    width: "100%",
    boxSizing: "border-box",
    border: `1px solid ${DC?.border || "#CBD5E1"}`,
    borderRadius: 11,
    padding: "10px 11px",
    background: DC?.white || "#fff",
    color: DC?.text || "#17251D",
    fontFamily: "inherit",
    outline: "none",
  };
}

function SmallButton({ children, onClick, tone = "blue", disabled = false, style }) {
  const tones = {
    blue: ["#EFF6FF", "#1D4ED8", "#BFDBFE"],
    green: ["#ECFDF5", "#15803D", "#BBF7D0"],
    red: ["#FEF2F2", "#B91C1C", "#FECACA"],
    redSolid: ["#DC2626", "#FFFFFF", "#991B1B"],
    gray: ["#F8FAFC", "#475569", "#CBD5E1"],
  };
  const [background, color, border] = tones[tone] || tones.blue;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={{
        border: `1px solid ${border}`,
        background,
        color,
        borderRadius: 10,
        padding: "7px 10px",
        fontFamily: "inherit",
        fontSize: 11,
        fontWeight: 900,
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.55 : 1,
        ...style,
      }}
    >
      {children}
    </button>
  );
}

// حالة السجل من المصدر الموحد: محظور بعلم الجدول أو بمطابقة منطقة محظورة
// في جدول injustice_areas (وملفه الاحتياطي قبل لصق SQL)، ومشبوه بعلم
// is_suspicious أو بمطابقة منطقة مراجعة، وما عداه نظيف.
function recordStatus(name, cityName, isRestricted, isSuspicious, placeNames = null, injusticeAreas = [], recordRef = null) {
  // الحظر على أدنى مستوى فقط: سجل منطقة/حي في districts لا يكون محظوراً
  // كاملاً أبداً، وعلم حظره القديم أو مطابقة منطقة محظورة يجعله مشبوهاً.
  const lowestLevel = recordRef?.type === "village";
  if (isRestricted && lowestLevel) return "banned";
  const normalized = normalizeArabicText(name);
  let suspicious = isSuspicious === true || isRestricted === true;
  // الرابط الصريح بمعرّف أولاً: منطقة ظلم مرتبطة بهذا السجل نفسه تحسم
  // حالته، والمطابقة بالاسم احتياطاً للمناطق بلا رابط فقط.
  if (recordRef) {
    for (const area of injusticeAreas) {
      const linkedId = recordRef.type === "district" ? area.district_id : area.village_id;
      if (linkedId == null || String(linkedId) !== String(recordRef.id)) continue;
      if (area.level === "banned" && lowestLevel) return "banned";
      suspicious = true;
    }
  }
  // اسم مدينة أو منطقة أم (مثل «جبلة» في «عرب الملك / جبلة») ليس مرادفاً للمنطقة المحظورة.
  if (normalized.length >= 3 && !(placeNames && placeNames.has(normalized) && normalized === normalizeArabicText(cityName))) {
    for (const area of injusticeAreas) {
      if (area.district_id != null || area.village_id != null) continue;
      const gov = String(area.governorate || "");
      if (cityName && !gov.includes(cityName) && !(gov.includes("دمشق") && cityName.includes("دمشق"))) continue;
      // تطابق تام مع اسم المنطقة أو مرادفها فقط: «برزة» لا تُحسب محظورة لأن
      // «مساكن برزة» محظورة، و«القابون» لا يُحسب محظوراً لأن الصناعية محظورة.
      const hit = injusticeAreaAliases(area).some(alias => normalizeArabicText(alias) === normalized);
      if (!hit) continue;
      if (area.level === "banned" && lowestLevel) return "banned";
      suspicious = true;
    }
  }
  return suspicious ? "suspicious" : "clean";
}

function StatusCircles({ counts }) {
  const items = [
    ["clean", counts.clean, "#16A34A", "نظيف"],
    ["suspicious", counts.suspicious, "#F97316", "مشبوه"],
    ["banned", counts.banned, "#DC2626", "محظور"],
  ];
  return (
    <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
      {items.map(([key, value, color, label]) => (
        <span
          key={key}
          title={`${label}: ${value}`}
          style={{
            minWidth: 22,
            height: 22,
            padding: "0 4px",
            boxSizing: "border-box",
            borderRadius: 999,
            background: color,
            color: "#FFFFFF",
            fontSize: 10,
            fontWeight: 900,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {value}
        </span>
      ))}
    </span>
  );
}

// شريط نسبة: البطاقة تتلون بقدر ما فيها، والأحمر بنسبة المحظور.
function StatusRatioBar({ counts }) {
  const total = (counts?.clean || 0) + (counts?.suspicious || 0) + (counts?.banned || 0);
  if (!total) return null;
  const pct = value => Math.round((value / total) * 100);
  const bannedRaw = ((counts.banned || 0) / total) * 100;
  const bannedPct = bannedRaw > 0 && bannedRaw < 1 ? "<1" : Math.round(bannedRaw);
  const segments = [
    ["clean", counts.clean || 0, "#16A34A", "نظيف"],
    ["suspicious", counts.suspicious || 0, "#F97316", "مشبوه"],
    ["banned", counts.banned || 0, "#DC2626", "محظور"],
  ].filter(([, value]) => value > 0);
  return (
    <div style={{ marginTop: 8 }}>
      <div
        role="img"
        aria-label={`نسبة المحظور ${bannedPct}%`}
        title={segments.map(([, value, , label]) => `${label} ${pct(value)}%`).join(" · ")}
        style={{ display: "flex", height: 8, borderRadius: 999, overflow: "hidden", background: "#E2E8F0" }}
      >
        {segments.map(([key, value, color]) => (
          <span key={key} style={{ width: `${(value / total) * 100}%`, background: color, minWidth: value ? 3 : 0 }} />
        ))}
      </div>
      <div style={{ marginTop: 3, fontSize: 9, fontWeight: 900, color: counts.banned ? "#B91C1C" : "#64748B" }}>
        نسبة المحظور {bannedPct}%
      </div>
    </div>
  );
}

function LocationCard({
  item,
  kind,
  childCount,
  counts,
  DC,
  pathLabel = "",
  openable = false,
  onOpen,
  onEdit,
  onDelete,
  onToggleRestriction,
  linkedAreas = [],
}) {
  const [menuOpen, setMenuOpen] = React.useState(false);
  const restricted = kind === "village" && item?.is_restricted === true;
  const suspicious = item?.is_suspicious === true || (kind !== "village" && item?.is_restricted === true);
  const cluster = kind === "village" && isClusterAreaName(item?.name);
  const canOpen = kind !== "village" || openable;
  const canRestrict = kind === "village";
  const label = kind === "city" ? "المدينة" : kind === "region" ? "المنطقة" : kind === "neighborhood" ? "الحي الرئيسي" : "قرية / حي فرعي";
  const reason = restricted
    ? item.restriction_reason || DEFAULT_REASON
    : suspicious
      ? item.suspicion_reason || item.restriction_reason || ""
      : "";

  // تنسيق موحد لكل البطاقات (مصطفى 2026-12-29): نفس التخطيط والأزرار في
  // نفس الأماكن لكل سجل، والمحظورة تتميز فقط بشارتها وحدودها الحمراء.
  const runAction = action => {
    setMenuOpen(false);
    action?.();
  };

  return (
    <div
      style={{
        position: "relative",
        background: DC?.white || "#fff",
        border: `2px solid ${restricted ? "#DC2626" : DC?.border || "#DDE8E1"}`,
        borderRadius: 15,
        padding: 13,
        boxShadow: "0 4px 16px rgba(15,23,42,.05)",
      }}
    >
      <button
        type="button"
        aria-label={`قائمة إجراءات ${item.name}`}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={event => {
          event.stopPropagation();
          setMenuOpen(value => !value);
        }}
        style={{
          position: "absolute",
          top: 9,
          left: 9,
          zIndex: 3,
          width: 34,
          height: 34,
          borderRadius: 999,
          border: `1px solid ${DC?.border || "#DDE8E1"}`,
          background: DC?.white || "#fff",
          color: DC?.text || "#17251D",
          fontFamily: "inherit",
          fontSize: 20,
          fontWeight: 900,
          lineHeight: 1,
          cursor: "pointer",
          boxShadow: "0 2px 8px rgba(15,23,42,.08)",
        }}
      >
        ⋯
      </button>
      {menuOpen ? (
        <>
          <button
            type="button"
            aria-label="إغلاق قائمة الإجراءات"
            onClick={() => setMenuOpen(false)}
            style={{ position: "fixed", inset: 0, zIndex: 1, border: "none", background: "transparent", cursor: "default" }}
          />
          <div
            role="menu"
            aria-label={`إجراءات ${item.name}`}
            style={{
              position: "absolute",
              top: 47,
              left: 9,
              zIndex: 2,
              width: 178,
              maxWidth: "calc(100% - 18px)",
              display: "grid",
              gap: 6,
              padding: 8,
              borderRadius: 13,
              border: `1px solid ${DC?.border || "#DDE8E1"}`,
              background: DC?.white || "#fff",
              boxShadow: "0 12px 32px rgba(15,23,42,.18)",
            }}
          >
            <SmallButton onClick={() => runAction(onEdit)} style={{ width: "100%", textAlign: "right" }}>✏️ تعديل</SmallButton>
            <SmallButton tone="red" onClick={() => runAction(onDelete)} style={{ width: "100%", textAlign: "right" }}>🗑 حذف</SmallButton>
            {canRestrict ? (
              <SmallButton tone="gray" onClick={() => runAction(onToggleRestriction)} style={{ width: "100%", textAlign: "right" }}>
                {restricted ? "إلغاء الحظر" : "تفعيل الحظر"}
              </SmallButton>
            ) : null}
          </div>
        </>
      ) : null}
      <button
        type="button"
        onClick={canOpen ? onOpen : undefined}
        style={{
          display: "block",
          width: "100%",
          minWidth: 0,
          border: "none",
          background: "transparent",
          padding: "0 0 0 42px",
          boxSizing: "border-box",
          textAlign: "right",
          fontFamily: "inherit",
          cursor: canOpen ? "pointer" : "default",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
          <strong style={{ color: DC?.text || "#17251D", fontSize: 14 }}>{item.name}</strong>
          <span
            style={{
              borderRadius: 999,
              padding: "3px 8px",
              background: kind === "city" ? "#F3E8FF" : kind === "region" ? "#E8F4F0" : kind === "neighborhood" ? "#FEF3C7" : "#EFF6FF",
              color: kind === "city" ? "#7E22CE" : kind === "region" ? C.primary : kind === "neighborhood" ? "#B45309" : "#1D4ED8",
              fontSize: 9,
              fontWeight: 900,
            }}
          >
            {label}
          </span>
          {restricted ? (
            <span style={{ borderRadius: 999, padding: "3px 8px", background: "#DC2626", color: "#FFFFFF", fontSize: 9, fontWeight: 900 }}>
              محظورة
            </span>
          ) : suspicious ? (
            <span style={{ borderRadius: 999, padding: "3px 8px", background: "#F97316", color: "#FFFFFF", fontSize: 9, fontWeight: 900 }}>
              مشبوهة
            </span>
          ) : null}
          {cluster ? (
            <span title="سجل عنقود في أدنى مستوى: يجمع أكثر من قرية/حي، ولا يُحظر بسببه ما حوله" style={{ borderRadius: 999, padding: "3px 8px", background: "#EDE9FE", color: "#6D28D9", fontSize: 9, fontWeight: 900 }}>
              عنقود
            </span>
          ) : null}
        </div>

        {pathLabel ? (
          <div style={{ marginTop: 5, color: DC?.text3 || "#64748B", fontSize: 10, fontWeight: 800 }}>{pathLabel}</div>
        ) : null}

        {counts ? (
          <div style={{ marginTop: 7 }}>
            <StatusCircles counts={counts} />
          </div>
        ) : null}
        {counts ? <StatusRatioBar counts={counts} /> : null}

        <div style={{ marginTop: 6, color: DC?.text3 || "#64748B", fontSize: 11 }}>
          {kind === "village" && openable
            ? "اضغط للانتقال إليها في التسلسل"
            : canOpen
              ? `${childCount} ${kind === "city" ? "منطقة وحي رئيسي" : kind === "region" ? "حي رئيسي وقرية / حي فرعي" : "قرية / حي فرعي"} · اضغط للفتح`
              : "لا مستوى تحتها في التسلسل"}
        </div>

        {item?.lat != null && item?.lng != null ? (
          <div dir="ltr" style={{ marginTop: 5, textAlign: "right", color: DC?.text3 || "#64748B", fontSize: 10 }}>
            📍 {item.lat}, {item.lng}
          </div>
        ) : (
          <div style={{ marginTop: 5, color: "#B45309", fontSize: 10, fontWeight: 800 }}>⚠️ بلا إحداثيات في الجدول</div>
        )}

        {reason ? (
          <div style={{ marginTop: 6, color: DC?.text3 || "#64748B", fontSize: 11, fontWeight: 600, lineHeight: 1.7 }}>
            {reason}
          </div>
        ) : null}

        {linkedAreas.length ? (
          <div style={{ marginTop: 6, color: DC?.text3 || "#64748B", fontSize: 11, fontWeight: 800, lineHeight: 1.7 }}>
            🔗 مرتبطة بمناطق ظلم بمعرّف: {linkedAreas.map(area => `${area.level === "banned" ? "🔴" : "🟡"} ${area.name}`).join("، ")}
          </div>
        ) : null}
      </button>

    </div>
  );
}

export default function LocationsHierarchyPage({ DC, embedded = false, onOpenLocation, focusRequest, externalSearch, onSearchChange, externalStatus }) {
  const navigate = useNavigate();
  const [data, setData] = React.useState({ cities: [], districts: [], villages: [], schemaReady: true });
  const [injusticeAreas, setInjusticeAreas] = React.useState([]);
  const [level, setLevel] = React.useState("city");
  // قائمة مسطحة من بطاقة إحصاء: كل المدن/المناطق/الأحياء/القرى/المحظورة.
  const [statView, setStatView] = React.useState(null);
  const [selectedCityId, setSelectedCityId] = React.useState("");
  const [selectedRegionId, setSelectedRegionId] = React.useState("");
  const [selectedDistrictId, setSelectedDistrictId] = React.useState("");
  const [search, setSearch] = React.useState("");
  // بحث موحد من الصفحة المتكاملة: يفلتر التسلسل والخريطة معاً.
  React.useEffect(() => {
    if (externalSearch != null) setSearch(externalSearch);
  }, [externalSearch]);
  // فلتر المستوى الموحد: محظورة فقط عند اختيارها من الصفحة المتكاملة.
  React.useEffect(() => {
    if (externalStatus != null) setRestrictedOnly(externalStatus === "banned");
  }, [externalStatus]);
  const [restrictedOnly, setRestrictedOnly] = React.useState(false);
  const [missingCoordsOnly, setMissingCoordsOnly] = React.useState(false);
  const [selectedVillageId, setSelectedVillageId] = React.useState("");
  const [confirmDelete, setConfirmDelete] = React.useState(null);
  const [confirmRestrict, setConfirmRestrict] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState("");
  const [notice, setNotice] = React.useState("");
  const [form, setForm] = React.useState(() => emptyForm());
  const [formRestrictConfirm, setFormRestrictConfirm] = React.useState(false);
  const formRef = React.useRef(null);

  React.useEffect(() => {
    let cancelled = false;
    loadInjusticeAreas()
      .then(({ areas }) => { if (!cancelled) setInjusticeAreas(areas); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);
  const confirmRef = React.useRef(null);
  // مكدس الرجوع داخل التسلسل: قرية ← حي ← منطقة ← مدينة ← الصفحة السابقة
  const backStackRef = React.useRef([]);
  const stateRef = React.useRef({});
  stateRef.current = { level, statView, selectedCityId, selectedRegionId, selectedDistrictId, selectedVillageId, search, restrictedOnly, missingCoordsOnly };

  function pushSnapshot() {
    backStackRef.current.push({ ...stateRef.current });
  }

  function restoreSnapshot(snapshot) {
    setLevel(snapshot.level);
    setStatView(snapshot.statView || null);
    setSelectedCityId(snapshot.selectedCityId);
    setSelectedRegionId(snapshot.selectedRegionId);
    setSelectedDistrictId(snapshot.selectedDistrictId);
    setSelectedVillageId(snapshot.selectedVillageId);
    setSearch(snapshot.search || "");
    setRestrictedOnly(snapshot.restrictedOnly === true);
    setMissingCoordsOnly(snapshot.missingCoordsOnly === true);
    setConfirmDelete(null);
    setConfirmRestrict(null);
    setForm(emptyForm());
  }

  function goBack() {
    const previous = backStackRef.current.pop();
    if (previous) {
      restoreSnapshot(previous);
      return;
    }
    if (window.history.length > 1) navigate(-1);
    else navigate("/admin/listings");
  }

  // زر رجوع المتصفح/الهاتف: خطوة داخل التسلسل أولاً، ثم مغادرة الصفحة.
  React.useEffect(() => {
    window.history.pushState({ locationsHierarchy: true }, "");
    function onPopState() {
      const previous = backStackRef.current.pop();
      if (previous) {
        restoreSnapshot(previous);
        window.history.pushState({ locationsHierarchy: true }, "");
      } else {
        navigate(-1);
      }
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const next = await fetchLocationsAdminData();
      setData(next);
      setSelectedCityId(current =>
        current && next.cities.some(city => String(city.id) === String(current)) ? current : ""
      );
      setSelectedDistrictId(current =>
        current && next.districts.some(district => String(district.id) === String(current)) ? current : ""
      );
      setSelectedRegionId(current =>
        current && next.districts.some(district => String(district.id) === String(current)) ? current : ""
      );
    } catch (loadError) {
      setError(loadError?.message || "تعذر تحميل المدن والمناطق");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  React.useEffect(() => {
    if (confirmDelete || confirmRestrict) confirmRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [confirmDelete, confirmRestrict]);
  React.useEffect(() => {
    if (form.open) formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [form.open, form.id, form.kind]);

  const cityById = React.useMemo(
    () => new Map(data.cities.map(item => [String(item.id), item])),
    [data.cities]
  );
  const districtById = React.useMemo(
    () => new Map(data.districts.map(item => [String(item.id), item])),
    [data.districts]
  );
  const selectedCity = cityById.get(String(selectedCityId));
  const selectedRegion = districtById.get(String(selectedRegionId));
  const selectedDistrict = districtById.get(String(selectedDistrictId));
  const selectedVillage = data.villages.find(item => String(item.id) === String(selectedVillageId));

  const cityDistricts = React.useMemo(
    () => data.districts.filter(item => String(item.city_id) === String(selectedCityId)),
    [data.districts, selectedCityId]
  );
  const cityRegions = React.useMemo(
    () => cityDistricts.filter(item => item.level_type === "region"),
    [cityDistricts]
  );
  const cityNeighborhoods = React.useMemo(
    () => cityDistricts.filter(item => item.level_type !== "region"),
    [cityDistricts]
  );
  const regionNeighborhoods = React.useMemo(
    () => selectedRegionId
      ? cityNeighborhoods.filter(item => String(item.parent_id || "") === String(selectedRegionId))
      : cityNeighborhoods,
    [cityNeighborhoods, selectedRegionId]
  );
  const validParentOf = React.useCallback(item => {
    if (!item?.parent_id) return null;
    const parent = districtById.get(String(item.parent_id));
    return parent && parent.level_type === "region" && String(parent.city_id) === String(item.city_id) ? parent : null;
  }, [districtById]);
  const unlinkedNeighborhoods = React.useMemo(
    () => cityNeighborhoods.filter(item => !validParentOf(item)),
    [cityNeighborhoods, validParentOf]
  );
  const districtVillages = React.useMemo(
    () => data.villages.filter(item => String(item.district_id) === String(selectedDistrictId)),
    [data.villages, selectedDistrictId]
  );
  // القوائم متاحة دائماً: قبل اختيار الأب تعرض كل السجلات، واختيار سجل يضبط أباه تلقائياً.
  const regionOptions = selectedCity ? cityRegions : data.districts.filter(item => item.level_type === "region");
  const neighborhoodOptions = selectedRegion ? regionNeighborhoods : selectedCity ? cityNeighborhoods : data.districts.filter(item => item.level_type !== "region");
  const villageOptions = selectedDistrict
    ? districtVillages
    : selectedRegion
      ? data.villages.filter(item => String(item.district_id) === String(selectedRegionId) || regionNeighborhoods.some(n => String(n.id) === String(item.district_id)))
      : selectedCity
        ? data.villages.filter(item => cityDistricts.some(district => String(district.id) === String(item.district_id)))
        : data.villages;

  const hierarchyKind = level === "city"
    ? "city"
    : level === "region"
      ? (cityRegions.length ? "region" : "neighborhood")
      : level === "neighborhood"
        ? "neighborhood"
        : "village";
  const sourceItems = level === "city"
    ? data.cities
    : level === "region"
      ? (cityRegions.length ? cityRegions : cityNeighborhoods)
      : level === "neighborhood"
        ? regionNeighborhoods
        : districtVillages;
  // بطاقات الإحصاء تفتح كل سجلات المستوى/النوع، لا أبناء الاختيار الحالي فقط.
  const statEntries = !statView
    ? null
    : statView === "city"
      ? data.cities.map(item => ({ item, kind: "city" }))
      : statView === "region"
        ? data.districts.filter(item => item.level_type === "region").map(item => ({ item, kind: "region" }))
        : statView === "neighborhood"
          ? data.districts.filter(item => item.level_type !== "region").map(item => ({ item, kind: "neighborhood" }))
          : statView === "village"
            ? data.villages.map(item => ({ item, kind: "village" }))
            : data.villages.filter(item => item.is_restricted).map(item => ({ item, kind: "village" }));
  const sourceEntries = statEntries || [
    ...sourceItems.map(item => ({ item, kind: hierarchyKind })),
    ...(level === "region" && cityRegions.length
      ? unlinkedNeighborhoods.map(item => ({ item, kind: "neighborhood" }))
      : []),
  ];

  // عدّادات الدوائر: نظيف/مشبوه/محظور للسجل وما تحته من سجلات الجداول.
  const statusCounts = React.useMemo(() => {
    const blank = () => ({ clean: 0, suspicious: 0, banned: 0 });
    const add = (target, status) => { target[status] += 1; };
    const merge = (target, source) => { target.clean += source.clean; target.suspicious += source.suspicious; target.banned += source.banned; };
    const byDistrict = new Map();
    const byCity = new Map();
    const villageCounts = new Map();
    const cityNames = new Set(data.cities.map(item => normalizeArabicText(item.name)));
    const placeNames = new Set([
      ...cityNames,
      ...data.districts.map(item => normalizeArabicText(item.name)),
    ]);
    for (const village of data.villages) {
      const parent = districtById.get(String(village.district_id));
      const cityName = cityById.get(String(parent?.city_id))?.name || "";
      const counts = blank();
      add(counts, recordStatus(village.name, cityName, village.is_restricted === true, village.is_suspicious === true, placeNames, injusticeAreas, { type: "village", id: village.id }));
      villageCounts.set(String(village.id), counts);
    }
    for (const district of data.districts) {
      const cityName = cityById.get(String(district.city_id))?.name || "";
      const counts = blank();
      add(counts, recordStatus(district.name, cityName, district.is_restricted === true, district.is_suspicious === true, cityNames, injusticeAreas, { type: "district", id: district.id }));
      for (const village of data.villages) {
        if (String(village.district_id) === String(district.id)) merge(counts, villageCounts.get(String(village.id)));
      }
      byDistrict.set(String(district.id), counts);
    }
    const validParent = district => {
      if (!district.parent_id) return null;
      const parent = districtById.get(String(district.parent_id));
      return parent && parent.level_type === "region" && String(parent.city_id) === String(district.city_id) ? parent : null;
    };
    for (const district of data.districts) {
      const parent = district.level_type === "neighborhood" ? validParent(district) : null;
      if (parent && byDistrict.has(String(parent.id))) {
        merge(byDistrict.get(String(parent.id)), byDistrict.get(String(district.id)));
      }
    }
    for (const city of data.cities) {
      const counts = blank();
      add(counts, recordStatus(city.name, city.name, false, false, cityNames, injusticeAreas));
      for (const district of data.districts) {
        if (String(district.city_id) !== String(city.id)) continue;
        if (district.level_type === "neighborhood" && validParent(district)) continue;
        merge(counts, byDistrict.get(String(district.id)));
      }
      byCity.set(String(city.id), counts);
    }
    return { byCity, byDistrict, villageCounts };
  }, [data, cityById, districtById, injusticeAreas]);

  const linkedAreasByRecord = React.useMemo(() => {
    const map = new Map();
    for (const area of injusticeAreas) {
      const key = area.district_id != null
        ? `district-${area.district_id}`
        : area.village_id != null
          ? `village-${area.village_id}`
          : null;
      if (!key) continue;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(area);
    }
    return map;
  }, [injusticeAreas]);

  const normalizedSearch = normalizeArabicText(search);
  const visibleEntries = sourceEntries.filter(({ item }) => {
    if (!statView && restrictedOnly && level !== "city" && item.is_restricted !== true) return false;
    if (!normalizedSearch) return true;
    return normalizeArabicText(`${item.name} ${item.restriction_reason || ""}`).includes(normalizedSearch);
  });

  const stats = React.useMemo(() => {
    const missing = rows => rows.filter(r => r.lat == null || r.lng == null).length;
    return {
      cities: data.cities.length,
      regions: data.districts.filter(r => r.level_type === "region").length,
      neighborhoods: data.districts.filter(r => r.level_type !== "region").length,
      villages: data.villages.length,
      restricted: data.villages.filter(r => r.is_restricted).length,
      missingCoords: missing(data.cities) + missing(data.districts) + missing(data.villages),
    };
  }, [data]);

  const districtPath = React.useCallback(r => {
    const parent = validParentOf(r);
    const middle = parent ? `${parent.name} ← ` : r.level_type !== "region" ? "بلا منطقة ← " : "";
    return `${cityById.get(String(r.city_id))?.name || ""} ← ${middle}${r.name}`;
  }, [cityById, validParentOf]);

  // السجلات الناقصة إحداثياتها بمسارها الكامل، لقسم «بلا إحداثيات» تحت التسلسل.
  const missingCoordsList = React.useMemo(() => {
    const missing = r => r.lat == null || r.lng == null;
    const out = [];
    data.cities.forEach(r => { if (missing(r)) out.push({ kind: "city", item: r, path: r.name }); });
    data.districts.forEach(r => { if (missing(r)) out.push({ kind: r.level_type === "region" ? "region" : "neighborhood", item: r, path: districtPath(r) }); });
    data.villages.forEach(r => {
      if (!missing(r)) return;
      const d = districtById.get(String(r.district_id));
      out.push({ kind: "village", item: r, path: `${d ? districtPath(d) : ""} ← ${r.name}` });
    });
    return out;
  }, [data, districtById, districtPath]);

  const globalResults = React.useMemo(() => {
    if (!normalizedSearch) return { items: [], total: 0 };
    const out = [];
    data.cities.forEach(r => { if (normalizeArabicText(r.name).includes(normalizedSearch)) out.push({ kind: "city", item: r, path: r.name }); });
    data.districts.forEach(r => { if (normalizeArabicText(r.name).includes(normalizedSearch)) out.push({ kind: r.level_type === "region" ? "region" : "neighborhood", item: r, path: districtPath(r) }); });
    data.villages.forEach(r => {
      if (!normalizeArabicText(r.name).includes(normalizedSearch)) return;
      const d = districtById.get(String(r.district_id));
      out.push({ kind: "village", item: r, path: `${d ? districtPath(d) : ""} ← ${r.name}` });
    });
    return { items: out.slice(0, 30), total: out.length };
  }, [normalizedSearch, data, districtById, districtPath]);

  function jumpTo(result) {
    if (result.kind === "city") { openCity(result.item); return; }
    if (result.kind === "region") { openRegion(result.item); return; }
    if (result.kind === "neighborhood") { openNeighborhood(result.item); return; }
    openVillage(result.item);
  }

  // طلب تركيز من خريطة الظلم: الانتقال لسجل الموقع المرتبط بمعرّف.
  const focusNonce = focusRequest?.nonce;
  React.useEffect(() => {
    if (!focusRequest || loading) return;
    if (focusRequest.type === "village") {
      const v = data.villages.find(r => String(r.id) === String(focusRequest.id));
      if (v) openVillage(v);
    } else if (focusRequest.type === "district") {
      const d = districtById.get(String(focusRequest.id));
      if (d) { if (d.level_type === "region") openRegion(d); else openNeighborhood(d); }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusNonce, loading]);

  async function refreshCaches() {
    clearRestrictedAreaRulesCache();
    await Promise.all([
      primeRestrictedAreaRules(),
      refreshGeoCache().catch(() => null),
    ]);
  }

  function clearFilters() {
    setRestrictedOnly(false);
    setMissingCoordsOnly(false);
  }

  function goToCities() {
    pushSnapshot();
    clearFilters();
    setStatView(null);
    setLevel("city");
    setSelectedCityId("");
    setSelectedRegionId("");
    setSelectedDistrictId("");
    setSelectedVillageId("");
    setSearch("");
    setForm(emptyForm());
  }

  function openStatView(view) {
    if (loading || statView === view) return;
    pushSnapshot();
    clearFilters();
    setStatView(view);
    setLevel(view === "restricted" ? "city" : view);
    setSelectedCityId("");
    setSelectedRegionId("");
    setSelectedDistrictId("");
    setSelectedVillageId("");
    setSearch("");
    setForm(emptyForm());
  }

  function notifyOpen(kind, item) {
    const key = kind === "village" ? `village-${item.id}` : kind === "city" ? null : `district-${item.id}`;
    onOpenLocation?.({ kind, item, linkedAreas: key ? linkedAreasByRecord.get(key) || [] : [] });
  }

  function openCity(city) {
    notifyOpen("city", city);
    pushSnapshot();
    clearFilters();
    setStatView(null);
    setSelectedCityId(String(city.id));
    setSelectedRegionId("");
    setSelectedDistrictId("");
    setSelectedVillageId("");
    const hasRegions = data.districts.some(item => String(item.city_id) === String(city.id) && item.level_type === "region");
    setLevel(hasRegions ? "region" : "neighborhood");
    setSearch("");
    setForm(emptyForm());
  }

  function openRegion(region) {
    notifyOpen("region", region);
    pushSnapshot();
    clearFilters();
    setStatView(null);
    setSelectedCityId(String(region.city_id));
    setSelectedRegionId(String(region.id));
    setSelectedVillageId("");
    // منطقة قراها تحتها مباشرة بلا أحياء (مثل منبج): افتح قراها مباشرة
    // دون مستوى أحياء فارغ وضغطة زائدة، والرجوع يعود لقائمة المناطق.
    const hasNeighborhoods = data.districts.some(item => String(item.parent_id || "") === String(region.id));
    const hasDirectVillages = data.villages.some(item => String(item.district_id) === String(region.id));
    if (!hasNeighborhoods && hasDirectVillages) {
      setSelectedDistrictId(String(region.id));
      setLevel("village");
    } else {
      setSelectedDistrictId("");
      setLevel("neighborhood");
    }
    setSearch("");
    setForm(emptyForm());
  }

  function openNeighborhood(neighborhood) {
    notifyOpen("neighborhood", neighborhood);
    pushSnapshot();
    clearFilters();
    setStatView(null);
    setSelectedCityId(String(neighborhood.city_id));
    setSelectedRegionId(String(neighborhood.parent_id || ""));
    setSelectedDistrictId(String(neighborhood.id));
    setSelectedVillageId("");
    setLevel("village");
    setSearch("");
    setForm(emptyForm());
  }

  function openVillage(village) {
    notifyOpen("village", village);
    pushSnapshot();
    clearFilters();
    setStatView(null);
    const district = districtById.get(String(village.district_id));
    if (district) {
      setSelectedCityId(String(district.city_id));
      setSelectedRegionId(String(district.level_type === "region" ? district.id : district.parent_id || ""));
    }
    setSelectedDistrictId(String(village.district_id));
    setSelectedVillageId(String(village.id));
    setLevel("village");
    setSearch(village.name || "");
    setForm(emptyForm());
  }

  // مسار التنقل تحت البحث: المدينة > المنطقة > الحي > قرية / حي فرعي، وكل جزء يرجع لمستواه.
  const statViewLabels = {
    city: `كل المدن (${stats.cities})`,
    region: `كل المناطق (${stats.regions})`,
    neighborhood: `كل الأحياء الرئيسية (${stats.neighborhoods})`,
    village: `كل القرى والأحياء الفرعية (${stats.villages})`,
    restricted: `كل المحظورة (${stats.restricted})`,
  };
  const breadcrumb = [{ key: "root", label: "كل المدن", current: level === "city" && !statView, onClick: () => { if (level !== "city" || statView) goToCities(); } }];
  if (statView) {
    breadcrumb.push({ key: "stat", label: statViewLabels[statView], current: true, onClick: () => {} });
  }
  if (!statView && selectedCity && level !== "city") {
    breadcrumb.push({
      key: "city",
      label: selectedCity.name,
      current: (level === "region" || level === "neighborhood") && !selectedRegion && !selectedDistrict,
      onClick: () => { if (!((level === "region" || level === "neighborhood") && !selectedRegion && !selectedDistrict)) openCity(selectedCity); },
    });
  }
  if (!statView && selectedRegion && level !== "city" && level !== "region") {
    breadcrumb.push({
      key: "region",
      label: selectedRegion.name,
      current: (level === "neighborhood" && !selectedDistrict)
        || (level === "village" && String(selectedDistrictId) === String(selectedRegionId) && !selectedVillage),
      onClick: () => {
        const isCurrent = (level === "neighborhood" && !selectedDistrict)
          || (level === "village" && String(selectedDistrictId) === String(selectedRegionId) && !selectedVillage);
        if (!isCurrent) openRegion(selectedRegion);
      },
    });
  }
  if (!statView && selectedDistrict && level === "village" && String(selectedDistrict.id) !== String(selectedRegionId)) {
    breadcrumb.push({
      key: "district",
      label: selectedDistrict.name,
      current: !selectedVillage,
      onClick: () => {
        if (selectedVillage) {
          if (selectedDistrict.level_type === "region") openRegion(selectedDistrict);
          else openNeighborhood(selectedDistrict);
        }
      },
    });
  }
  if (!statView && selectedVillage && level === "village") {
    breadcrumb.push({ key: "village", label: selectedVillage.name, current: true, onClick: () => {} });
  }

  function currentKind() {
    if (statView && statView !== "restricted") return statView;
    if (level === "city") return "city";
    if (level === "region") return cityRegions.length ? "region" : "neighborhood";
    if (level === "neighborhood") return "neighborhood";
    return "village";
  }

  function openCreate() {
    const kind = currentKind();
    const next = emptyForm(kind, selectedCityId, selectedDistrictId, selectedRegionId);
    next.open = true;
    next.sortOrder = kind === "city"
      ? nextOrder(data.cities)
      : kind === "village"
        ? nextOrder(data.villages, "district_id", selectedDistrictId)
        : nextOrder(data.districts, "city_id", selectedCityId);
    setError("");
    setNotice("");
    setFormRestrictConfirm(false);
    setForm(next);
  }

  function openEdit(item, kind = currentKind()) {
    const parentDistrict = kind === "village"
      ? districtById.get(String(item.district_id))
      : null;
    const invalidParent = kind === "neighborhood" && item.parent_id && !validParentOf(item);
    setFormRestrictConfirm(false);
    setForm({
      open: true,
      kind,
      id: item.id,
      name: item.name || "",
      cityId: String(kind === "city" ? item.id : parentDistrict?.city_id || item.city_id || selectedCityId || ""),
      districtId: String(kind === "village" ? item.district_id || selectedDistrictId : ""),
      parentId: String(kind === "neighborhood" && !invalidParent ? item.parent_id || "" : ""),
      lat: item.lat ?? "",
      lng: item.lng ?? "",
      sortOrder: String(item.sort_order ?? 0),
      isRestricted: item.is_restricted === true,
      origRestricted: item.is_restricted === true,
      reason: item.restriction_reason || DEFAULT_REASON,
    });
    setError(invalidParent ? "المنطقة المرتبط بها هذا الحي الرئيسي حالياً ليست منطقة في مدينته، فُرّغ الربط: اختر منطقته الصحيحة من القائمة ثم احفظ." : "");
    setNotice("");
  }

  function duplicateExists() {
    if (form.kind === "city") {
      return data.cities.some(item => String(item.id) !== String(form.id) && sameName(item.name, form.name));
    }
    if (form.kind === "region" || form.kind === "neighborhood") {
      return data.districts.some(item =>
        String(item.id) !== String(form.id) &&
        String(item.city_id) === String(form.cityId) &&
        item.level_type === form.kind &&
        sameName(item.name, form.name)
      );
    }
    return data.villages.some(item =>
      String(item.id) !== String(form.id) &&
      String(item.district_id) === String(form.districtId) &&
      sameName(item.name, form.name)
    );
  }

  async function submitForm(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    if (!String(form.name || "").trim()) {
      setError("اكتب الاسم");
      return;
    }
    if ((form.kind === "region" || form.kind === "neighborhood") && !form.cityId) {
      setError("اختر المدينة");
      return;
    }
    if (form.kind === "village" && !form.districtId) {
      setError("اختر المنطقة أو الحي");
      return;
    }
    if ((form.kind === "region" || form.kind === "neighborhood") && !cityById.has(String(form.cityId))) {
      setError("اختر مدينة موجودة في الجدول");
      return;
    }
    if (form.kind === "neighborhood" && form.parentId) {
      const parent = districtById.get(String(form.parentId));
      if (!parent || parent.level_type !== "region" || String(parent.city_id) !== String(form.cityId)) {
        setError("المنطقة المختارة لا تتبع هذه المدينة، اختر منطقة منها أو اترك الربط فارغاً");
        return;
      }
      if (!data.schemaReady) {
        setError("عمودا المنطقة/الحي الرئيسي غير موجودين في الجدول بعد، الربط لن يُحفظ حتى يُلصق SQL المستويات");
        return;
      }
    }
    if (form.kind === "village") {
      const parent = districtById.get(String(form.districtId));
      if (!parent || String(parent.city_id) !== String(form.cityId)) {
        setError("المنطقة أو الحي الرئيسي المختار لا يتبع هذه المدينة، اختره من جديد");
        return;
      }
    }
    if (form.kind === "village" && form.isRestricted !== form.origRestricted && !formRestrictConfirm) {
      setFormRestrictConfirm(true);
      setError("");
      return;
    }
    if (duplicateExists()) {
      setError("يوجد سجل بالاسم نفسه ضمن الأب المحدد");
      return;
    }
    const hasLat = String(form.lat ?? "").trim() !== "";
    const hasLng = String(form.lng ?? "").trim() !== "";
    if (hasLat !== hasLng) {
      setError("أدخل خطي العرض والطول معاً أو اتركهما فارغين");
      return;
    }
    if (hasLat && (!Number.isFinite(Number(form.lat)) || Math.abs(Number(form.lat)) > 90 ||
        !Number.isFinite(Number(form.lng)) || Math.abs(Number(form.lng)) > 180)) {
      setError("الإحداثيات غير صحيحة: العرض بين -90 و90 والطول بين -180 و180");
      return;
    }

    setSaving(true);
    try {
      if (form.kind === "city") {
        await saveCity({ id: form.id, name: form.name, lat: form.lat, lng: form.lng, sortOrder: form.sortOrder });
      } else if (form.kind === "region" || form.kind === "neighborhood") {
        await saveDistrict({
          id: form.id,
          name: form.name,
          cityId: form.cityId,
          parentId: form.parentId || null,
          levelType: form.kind,
          schemaReady: data.schemaReady,
          lat: form.lat,
          lng: form.lng,
          sortOrder: form.sortOrder,
          isRestricted: false,
          reason: form.reason,
        });
      } else {
        await saveVillage({
          id: form.id,
          name: form.name,
          districtId: form.districtId,
          lat: form.lat,
          lng: form.lng,
          sortOrder: form.sortOrder,
          isRestricted: form.isRestricted,
          reason: form.reason,
        });
      }

      await refreshCaches();
      await load();
      setForm(emptyForm());
      setFormRestrictConfirm(false);
      setNotice(form.kind === "neighborhood" && form.parentId
        ? "تم الحفظ وربط الحي الرئيسي بمنطقته وتحديث بيانات الموقع والحظر."
        : "تم الحفظ وتحديث بيانات الموقع والحظر.");
    } catch (saveError) {
      setError(saveError?.message || "تعذر حفظ التعديل");
    } finally {
      setSaving(false);
    }
  }

  function askToggleRestriction(item, kind = currentKind()) {
    if (kind !== "village") return;
    setError("");
    setConfirmRestrict({ kind, item, nextRestricted: item.is_restricted !== true });
  }

  async function toggleRestriction() {
    if (!confirmRestrict) return;
    const { kind, item, nextRestricted } = confirmRestrict;

    setSaving(true);
    setError("");
    setNotice("");
    try {
      await updateVillageRestriction(item.id, nextRestricted, item.restriction_reason || DEFAULT_REASON);
      await refreshCaches();
      await load();
      setConfirmRestrict(null);
      setNotice(nextRestricted ? "تم تفعيل الحظر." : "تم إلغاء الحظر.");
    } catch (toggleError) {
      setError(toggleError?.message || "تعذر تعديل الحظر");
    } finally {
      setSaving(false);
    }
  }

  async function askDelete(item, kind = currentKind()) {
    const children = kind === "city"
      ? data.districts.filter(r => String(r.city_id) === String(item.id)).length
      : kind === "region"
        ? data.districts.filter(r => String(r.parent_id || "") === String(item.id)).length +
          data.villages.filter(r => String(r.district_id) === String(item.id)).length
        : kind === "neighborhood"
          ? data.villages.filter(r => String(r.district_id) === String(item.id)).length
          : 0;
    if (children) {
      setError(`لا يُحذف «${item.name}» وفيه ${children} سجل تحته. انقلها أو احذفها أولاً.`);
      return;
    }
    setError("");
    setSaving(true);
    try {
      const linked = await countListingsForLocation(kind, item, {
        cityName: kind === "city" ? item.name : cityById.get(String(item.city_id || districtById.get(String(item.district_id))?.city_id))?.name || "",
        districtName: kind === "village" ? districtById.get(String(item.district_id))?.name || "" : item.name,
      });
      if (linked > 0) {
        setError(`لا يُحذف «${item.name}» وفيه ${linked} إعلان مرتبط بهذا الاسم. انقل الإعلانات أو احذفها أولاً.`);
        return;
      }
    } catch {
      setError("تعذر فحص الإعلانات المرتبطة، لم يُحذف شيء. حاول مجدداً.");
      return;
    } finally {
      setSaving(false);
    }
    setConfirmDelete({ kind, item });
  }

  async function doDelete() {
    if (!confirmDelete) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await deleteLocation(confirmDelete.kind === "region" || confirmDelete.kind === "neighborhood" ? "district" : confirmDelete.kind, confirmDelete.item.id);
      await refreshCaches();
      await load();
      setNotice(`حُذف «${confirmDelete.item.name}» من الجدول.`);
      setConfirmDelete(null);
    } catch (deleteError) {
      setError(deleteError?.message || "تعذر الحذف، قد تكون إعلانات مرتبطة بهذا الموقع");
    } finally {
      setSaving(false);
    }
  }

  const title = statView
    ? statViewLabels[statView]
    : level === "city"
    ? "المدينة"
    : level === "region"
      ? cityRegions.length
        ? `المناطق في ${selectedCity?.name || ""}`
        : `الأحياء الرئيسية في ${selectedCity?.name || ""}`
      : level === "neighborhood"
        ? selectedRegion
          ? `الأحياء الرئيسية في منطقة ${selectedRegion.name}`
          : `الأحياء الرئيسية في ${selectedCity?.name || ""}`
        : `قرية / حي فرعي في ${selectedDistrict?.name || ""}`;

  const addLabel = statView
    ? statView === "city" ? "+ إضافة مدينة" : statView === "region" ? "+ إضافة منطقة" : statView === "neighborhood" ? "+ إضافة حي رئيسي" : "+ إضافة قرية / حي فرعي"
    : level === "city"
    ? "+ إضافة مدينة"
    : level === "region"
      ? cityRegions.length ? "+ إضافة منطقة" : "+ إضافة حي رئيسي"
      : level === "neighborhood"
        ? "+ إضافة حي رئيسي"
        : "+ إضافة قرية / حي فرعي";

  return (
    <div style={S.pageShell(DC)} dir="rtl">
      {!embedded && (<div style={S.primaryHero(C.primary)}>
        <IslamicPattern opacity={0.1} color="#FFFFFF" width={430} height={200} />
        <div style={S.absTopRight14}>
          <BackButton onPress={goBack} />
        </div>
        <div style={S.relZ1}>
          <div style={S.title20White}>🗺️ إدارة المواقع</div>
          <div style={S.whiteMeta12}>المدينة ← المنطقة ← الحي الرئيسي ← قرية / حي فرعي</div>
        </div>
        <Wave />
      </div>)}

      <div style={{ padding: "10px 14px 90px" }}>
        <div style={{ fontSize: 11, fontWeight: 900, color: DC?.text3 || "#64748B", marginBottom: 5 }}>سجلات المواقع في الجداول</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 5, textAlign: "center" }}>
          {[
            ["city", "مدينة", stats.cities],
            ["region", "منطقة", stats.regions],
            ["neighborhood", "حي رئيسي", stats.neighborhoods],
            ["village", "قرية / حي فرعي", stats.villages],
            ["restricted", "محظورة", stats.restricted],
          ].map(([view, label, value]) => {
            const danger = view === "restricted";
            const active = statView === view;
            return (
            <button
              key={view}
              type="button"
              onClick={() => openStatView(view)}
              disabled={loading}
              aria-pressed={active}
              aria-label={`فتح بطاقات ${label}`}
              title={`اضغط لفتح بطاقات ${label}`}
              style={{ background: danger ? "#FEE2E2" : DC?.white || "#fff", border: danger || active ? `2px solid ${danger ? "#DC2626" : C.primary}` : `1px solid ${DC?.border || "#DDE8E1"}`, borderRadius: 12, padding: "6px 2px", fontFamily: "inherit", cursor: loading ? "wait" : "pointer", boxShadow: active ? `0 0 0 2px ${danger ? "#FECACA" : "#BBF7D0"}` : "none" }}
            >
              <div style={{ fontSize: 16, fontWeight: 900, color: danger ? "#B91C1C" : C.primary }}>{loading ? "…" : value}</div>
              <div style={{ fontSize: 9, fontWeight: 800, color: danger ? "#991B1B" : DC?.text3 || "#64748B" }}>{label}</div>
            </button>
            );
          })}
        </div>
        <details style={{ marginTop: 6, fontSize: 10, color: DC?.text3 || "#64748B" }}>
          <summary style={{ cursor: "pointer", fontWeight: 900, fontSize: 11 }}>ℹ️ المصدر وقواعد الحظر والدوائر</summary>
          <div style={{ marginTop: 5, lineHeight: 1.7 }}>
            المصدر: جداول cities وdistricts وvillages، ومناطق الظلم من جدول injustice_areas الموحد، وهي نفسها التي يقرأها الموقع والبحث. «الحي الرئيسي» (78) حي مدينة كبير يتبع منطقة أو المدينة مباشرة ولا يُحظر، و«القرية / الحي الفرعي» (475) سجل أدنى تحتهما وهو وحده القابل للحظر؛ ليسا مكررين، والتشابه كان بالتسمية فقط، وما فوقه مشبوه، وسجل العنقود موسوم «عنقود» ولا يُحظر بسببه ما حوله. بجانب كل سجل: خضراء بعدد النظيف، برتقالية بعدد المشبوه، حمراء بعدد المحظور، للسجل وما تحته.
            {!data.schemaReady && !loading ? (
              <div style={{ marginTop: 5, color: "#B45309", fontWeight: 800 }}>
                ⚠️ عمودا المنطقة/الحي الرئيسي لم يُضافا للجدول بعد، التصنيف الحالي من الواجهة حتى يُلصق SQL المستويات.
              </div>
            ) : null}
          </div>
        </details>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginTop: 9 }}>
          <label style={{ fontSize: 11, fontWeight: 900, color: DC?.text || "#17251D" }}>
            المدينة ({stats.cities})
            <select
              value={selectedCityId}
              onChange={event => {
                const city = cityById.get(String(event.target.value));
                if (city) openCity(city); else goToCities();
              }}
              style={{ ...inputStyle(DC), marginTop: 3, padding: "7px 8px", fontSize: 12 }}
            >
              <option value="">اختر المدينة من الجدول</option>
              {data.cities.map(city => (
                <option key={city.id} value={city.id}>
                  {city.name} ({data.districts.filter(r => String(r.city_id) === String(city.id) && r.level_type === "region").length} منطقة، {data.districts.filter(r => String(r.city_id) === String(city.id) && r.level_type !== "region").length} حي رئيسي)
                </option>
              ))}
            </select>
          </label>
          <label style={{ fontSize: 11, fontWeight: 900, color: DC?.text || "#17251D" }}>
            المنطقة {selectedCity ? `في ${selectedCity.name} (${cityRegions.length})` : `(${regionOptions.length})`}
            <select
              value={selectedRegionId}
              onChange={event => {
                const region = districtById.get(String(event.target.value));
                if (region) openRegion(region);
                else if (selectedCity) openCity(selectedCity);
              }}
              style={{ ...inputStyle(DC), marginTop: 3, padding: "7px 8px", fontSize: 12 }}
            >
              <option value="">كل المناطق / اختر منطقة من الجدول</option>
              {regionOptions.map(region => (
                <option key={region.id} value={region.id}>
                  {selectedCity ? "" : `${cityById.get(String(region.city_id))?.name || ""} ← `}{region.name}{region.is_restricted || region.is_suspicious ? " ★" : ""} ({data.districts.filter(r => String(r.parent_id || "") === String(region.id)).length} حي رئيسي، {data.villages.filter(r => String(r.district_id) === String(region.id)).length} قرية / حي فرعي)
                </option>
              ))}
            </select>
          </label>
          <label style={{ fontSize: 11, fontWeight: 900, color: DC?.text || "#17251D" }}>
            الحي الرئيسي {selectedRegion ? `في منطقة ${selectedRegion.name} (${regionNeighborhoods.length})` : selectedCity ? `في ${selectedCity.name} (${cityNeighborhoods.length})` : `(${neighborhoodOptions.length})`}
            <select
              value={selectedDistrict && selectedDistrict.level_type !== "region" ? selectedDistrictId : ""}
              onChange={event => {
                const neighborhood = districtById.get(String(event.target.value));
                if (neighborhood) openNeighborhood(neighborhood);
                else if (selectedRegion) openRegion(selectedRegion);
                else if (selectedCity) openCity(selectedCity);
              }}
              style={{ ...inputStyle(DC), marginTop: 3, padding: "7px 8px", fontSize: 12 }}
            >
              <option value="">كل الأحياء الرئيسية</option>
              {neighborhoodOptions.map(neighborhood => (
                <option key={neighborhood.id} value={neighborhood.id}>
                  {selectedCity ? "" : `${cityById.get(String(neighborhood.city_id))?.name || ""} ← `}{neighborhood.name}{neighborhood.is_restricted || neighborhood.is_suspicious ? " ★" : ""} ({data.villages.filter(r => String(r.district_id) === String(neighborhood.id)).length} قرية / حي فرعي)
                </option>
              ))}
            </select>
          </label>
          <label style={{ fontSize: 11, fontWeight: 900, color: DC?.text || "#17251D" }}>
            قرية / حي فرعي (أدنى مستوى) {selectedDistrict ? `في ${selectedDistrict.name} (${districtVillages.length})` : `(${villageOptions.length})`}
            <select
              value={selectedVillageId}
              onChange={event => {
                const village = data.villages.find(r => String(r.id) === String(event.target.value));
                if (village) openVillage(village);
                else {
                  setSelectedVillageId("");
                  setSearch("");
                  if (selectedDistrict) setLevel("village");
                }
              }}
              style={{ ...inputStyle(DC), marginTop: 3, padding: "7px 8px", fontSize: 12 }}
            >
              <option value="">كل القرى والأحياء الفرعية</option>
              {villageOptions.map(village => (
                <option key={village.id} value={village.id}>
                  {selectedDistrict ? "" : `${districtById.get(String(village.district_id))?.name || ""} ← `}{village.name}{village.is_restricted ? " ×" : village.is_suspicious ? " ★" : ""}{village.lat == null ? " ⚠️" : ""}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div style={{ marginTop: 5, fontSize: 10, fontWeight: 800, color: DC?.text3 || "#64748B", lineHeight: 1.6 }}>الحي الرئيسي داخل المدينة أو المنطقة ولا يُحظر؛ القرية / الحي الفرعي تحته وهو أدنى مستوى ويُحظر وحده.</div>

        <div style={{ marginTop: 10, border: `1px solid ${missingCoordsOnly ? "#F59E0B" : DC?.border || "#CBD5E1"}`, borderRadius: 12, background: missingCoordsOnly ? "#FFFBEB" : DC?.white || "#fff", padding: 10 }}>
          <button
            type="button"
            onClick={() => setMissingCoordsOnly(value => !value)}
            style={{ width: "100%", border: "none", background: "transparent", padding: 0, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, fontFamily: "inherit", fontSize: 12, fontWeight: 900, color: "#B45309", cursor: "pointer" }}
          >
            <span>⚠️ بلا إحداثيات ({stats.missingCoords})</span>
            <span>{missingCoordsOnly ? "إغلاق ▲" : "فتح ▼"}</span>
          </button>
          {missingCoordsOnly ? (
            <div style={{ marginTop: 9, display: "grid", gap: 6 }}>
              {missingCoordsList.length ? missingCoordsList.map(result => (
                <button
                  key={`${result.kind}-${result.item.id}`}
                  type="button"
                  onClick={() => jumpTo(result)}
                  style={{ textAlign: "right", border: "1px solid #FDE68A", background: DC?.white || "#fff", borderRadius: 11, padding: "8px 10px", fontFamily: "inherit", fontSize: 12, fontWeight: 800, color: DC?.text || "#17251D", cursor: "pointer" }}
                >
                  {result.kind === "city" ? "🏙️" : result.kind === "region" ? "🗺️" : result.kind === "neighborhood" ? "🏘️" : "🏡"} {result.path}
                </button>
              )) : (
                <div style={{ fontSize: 11, fontWeight: 800, color: DC?.text3 || "#64748B" }}>لا سجلات بلا إحداثيات.</div>
              )}
            </div>
          ) : null}
        </div>

        <div style={{ marginTop: 13, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <div style={{ fontSize: 14, fontWeight: 900, color: DC?.text || "#17251D" }}>{title}</div>
          {statView === "restricted" ? null : (
          <button
            type="button"
            onClick={openCreate}
            disabled={loading || saving || (!statView && ((level === "region" || level === "neighborhood") && !selectedCity) || (!statView && level === "village" && !selectedDistrict))}
            style={{
              border: "none",
              borderRadius: 11,
              padding: "9px 12px",
              background: C.primary,
              color: "#fff",
              fontFamily: "inherit",
              fontSize: 11,
              fontWeight: 900,
              cursor: "pointer",
            }}
          >
            {addLabel}
          </button>
          )}
        </div>

        {/* البحث الداخلي مخفي عند وجود البحث الموحد في الصفحة المتكاملة */}
        <div style={{ display: externalSearch != null && (statView || level === "city") ? "none" : "flex", gap: 8, marginTop: 10 }}>
          {externalSearch == null ? (<>
          <input
            value={search}
            onChange={event => { setSearch(event.target.value); onSearchChange?.(event.target.value); }}
            placeholder="بحث في كل الجداول: مدينة أو منطقة أو حي أو قرية..."
            style={{ ...inputStyle(DC), flex: 1, minWidth: 0 }}
          />
          {search ? (
            <button
              type="button"
              onClick={() => { setSearch(""); onSearchChange?.(""); }}
              aria-label="مسح البحث"
              style={{ border: `1px solid ${DC?.border || "#CBD5E1"}`, borderRadius: 11, padding: "0 12px", background: DC?.white || "#fff", color: DC?.text2 || "#475569", fontFamily: "inherit", fontSize: 14, fontWeight: 900, cursor: "pointer" }}
            >
              ✕
            </button>
          ) : null}
          </>) : null}
          {!statView && level !== "city" ? (
            <button
              type="button"
              onClick={() => setRestrictedOnly(value => !value)}
              style={{
                border: "2px solid #DC2626",
                borderRadius: 11,
                padding: "0 10px",
                background: restrictedOnly ? "#DC2626" : "#FEE2E2",
                color: restrictedOnly ? "#fff" : "#B91C1C",
                fontFamily: "inherit",
                fontSize: 11,
                fontWeight: 900,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              🛡️ المحظورة
            </button>
          ) : null}
        </div>

        <nav aria-label="مسار التنقل" style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap", fontSize: 12, fontWeight: 800 }}>
          {breadcrumb.map((crumb, index) => (
            <React.Fragment key={crumb.key}>
              {index > 0 ? <span aria-hidden="true" style={{ color: DC?.text3 || "#64748B" }}>&gt;</span> : null}
              <button
                type="button"
                onClick={crumb.onClick}
                aria-current={crumb.current ? "page" : undefined}
                style={{
                  border: `1px solid ${crumb.current ? C.primary : DC?.border || "#DDE8E1"}`,
                  borderRadius: 999,
                  padding: "4px 10px",
                  background: crumb.current ? C.primary : DC?.white || "#fff",
                  color: crumb.current ? "#fff" : C.primary,
                  fontFamily: "inherit",
                  fontSize: 12,
                  fontWeight: 900,
                  cursor: crumb.current ? "default" : "pointer",
                }}
              >
                {crumb.label}
              </button>
            </React.Fragment>
          ))}
        </nav>

        {normalizedSearch && globalResults.total ? (
          <div style={{ marginTop: 10, display: "grid", gap: 6 }}>
            <div style={{ fontSize: 11, fontWeight: 900, color: DC?.text3 || "#64748B" }}>نتائج من كل الجداول ({globalResults.total}){globalResults.total > globalResults.items.length ? `، تُعرض أول ${globalResults.items.length}` : ""}، اضغط للانتقال:</div>
            {globalResults.items.map(result => (
              <button
                key={`${result.kind}-${result.item.id}`}
                type="button"
                onClick={() => jumpTo(result)}
                style={{ textAlign: "right", border: `1px solid ${DC?.border || "#DDE8E1"}`, background: DC?.white || "#fff", borderRadius: 11, padding: "8px 10px", fontFamily: "inherit", fontSize: 12, fontWeight: 800, color: DC?.text || "#17251D", cursor: "pointer" }}
              >
                {result.kind === "city" ? "🏙️" : result.kind === "region" ? "🗺️" : result.kind === "neighborhood" ? "🏘️" : "🏡"} {result.path}
              </button>
            ))}
          </div>
        ) : null}

        {confirmDelete ? (
          <div ref={confirmRef} style={{ marginTop: 10, padding: 12, borderRadius: 12, background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B", fontSize: 12, fontWeight: 800 }}>
            حذف «{confirmDelete.item.name}» نهائياً من الجدول؟ لا يمكن التراجع.
            <div style={{ display: "flex", gap: 8, marginTop: 9 }}>
              <SmallButton tone="red" disabled={saving} onClick={doDelete}>{saving ? "جارٍ الحذف..." : "نعم، احذف"}</SmallButton>
              <SmallButton tone="gray" disabled={saving} onClick={() => setConfirmDelete(null)}>إلغاء</SmallButton>
            </div>
          </div>
        ) : null}

        {confirmRestrict ? (
          <div ref={confirmRef} style={{ marginTop: 10, padding: 12, borderRadius: 12, background: confirmRestrict.nextRestricted ? "#FEF2F2" : "#FFFBEB", border: `1px solid ${confirmRestrict.nextRestricted ? "#FECACA" : "#FDE68A"}`, color: confirmRestrict.nextRestricted ? "#991B1B" : "#92400E", fontSize: 12, fontWeight: 800 }}>
            {confirmRestrict.nextRestricted
              ? `تفعيل الحظر على «${confirmRestrict.item.name}»؟ لن يُنشر أي إعلان فيه بعدها.`
              : `إلغاء الحظر عن «${confirmRestrict.item.name}»؟ سيصير النشر فيه ممكناً.`}
            <div style={{ display: "flex", gap: 8, marginTop: 9 }}>
              <SmallButton tone={confirmRestrict.nextRestricted ? "red" : "gray"} disabled={saving} onClick={toggleRestriction}>{saving ? "جارٍ التنفيذ..." : confirmRestrict.nextRestricted ? "نعم، فعّل الحظر" : "نعم، ألغِ الحظر"}</SmallButton>
              <SmallButton tone="gray" disabled={saving} onClick={() => setConfirmRestrict(null)}>إلغاء</SmallButton>
            </div>
          </div>
        ) : null}

        {error ? (
          <div style={{ marginTop: 10, padding: 10, borderRadius: 11, background: "#FEF2F2", color: "#B91C1C", fontSize: 12, fontWeight: 800 }}>
            {error}
            <div style={{ marginTop: 8 }}>
              <SmallButton tone="red" onClick={load}>↻ إعادة المحاولة</SmallButton>
            </div>
          </div>
        ) : null}
        {notice ? (
          <div style={{ marginTop: 10, padding: 10, borderRadius: 11, background: "#F0FDF4", color: "#166534", fontSize: 12, fontWeight: 800 }}>
            {notice}
          </div>
        ) : null}

        {form.open ? (
          <form
            ref={formRef}
            onSubmit={submitForm}
            style={{
              marginTop: 12,
              padding: 13,
              borderRadius: 15,
              border: `1.5px solid ${C.primary}`,
              background: DC?.white || "#fff",
              display: "grid",
              gap: 9,
            }}
          >
            <div style={{ fontSize: 14, fontWeight: 900, color: C.primary }}>
              {form.id ? "تعديل" : "إضافة"} {form.kind === "city" ? "المدينة" : form.kind === "region" ? "المنطقة" : form.kind === "neighborhood" ? "الحي الرئيسي" : "قرية / حي فرعي"}
            </div>

            {form.kind === "region" || form.kind === "neighborhood" ? (
              <>
                <select
                  value={form.cityId}
                  onChange={event => setForm(current => ({ ...current, cityId: event.target.value, parentId: "" }))}
                  style={inputStyle(DC)}
                >
                  <option value="">اختر المدينة</option>
                  {data.cities.map(city => <option key={city.id} value={city.id}>{city.name}</option>)}
                </select>
                {form.kind === "neighborhood" ? (
                  <label style={{ display: "grid", gap: 4, fontSize: 11, fontWeight: 900, color: DC?.text || "#17251D" }}>
                    المنطقة التابع لها الحي
                    <select
                      value={form.parentId}
                      disabled={!data.schemaReady}
                      onChange={event => setForm(current => ({ ...current, parentId: event.target.value }))}
                      style={inputStyle(DC)}
                    >
                      <option value="">بلا منطقة — يتبع المدينة مباشرة</option>
                      {data.districts
                        .filter(item => String(item.city_id) === String(form.cityId) && item.level_type === "region")
                        .map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                    <span style={{ fontSize: 10, fontWeight: 800, color: form.parentId ? DC?.text3 || "#64748B" : "#B45309" }}>
                      {!data.schemaReady
                        ? "⚠️ الربط معطّل حتى يُلصق SQL المستويات في الجدول."
                        : form.parentId
                          ? "مرتبط بهذه المنطقة، والحفظ يثبّت الربط في الجدول."
                          : "غير مرتبط بمنطقة بعد: اختر منطقته من القائمة ثم احفظ لربطه بنفسك."}
                    </span>
                  </label>
                ) : null}
              </>
            ) : null}

            {form.kind === "village" ? (
              <>
                <select
                  value={form.cityId}
                  onChange={event => {
                    const cityId = event.target.value;
                    setForm(current => ({ ...current, cityId, districtId: "" }));
                  }}
                  style={inputStyle(DC)}
                >
                  <option value="">اختر المدينة</option>
                  {data.cities.map(city => <option key={city.id} value={city.id}>{city.name}</option>)}
                </select>
                <select
                  value={form.districtId}
                  onChange={event => setForm(current => ({ ...current, districtId: event.target.value }))}
                  style={inputStyle(DC)}
                >
                  <option value="">اختر المنطقة أو الحي الرئيسي التابعة له القرية / الحي الفرعي</option>
                  {data.districts
                    .filter(item => String(item.city_id) === String(form.cityId))
                    .map(item => <option key={item.id} value={item.id}>{item.level_type === "region" ? "منطقة" : "حي"}: {item.name}</option>)}
                </select>
              </>
            ) : null}

            <input
              value={form.name}
              onChange={event => setForm(current => ({ ...current, name: event.target.value }))}
              placeholder="الاسم"
              style={inputStyle(DC)}
            />

            <input
              value={form.sortOrder}
              onChange={event => setForm(current => ({ ...current, sortOrder: event.target.value }))}
              type="number"
              placeholder="ترتيب الظهور"
              style={inputStyle(DC)}
            />

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <input
                    value={form.lat}
                    onChange={event => setForm(current => ({ ...current, lat: event.target.value }))}
                    type="number"
                    step="any"
                    placeholder="Latitude"
                    dir="ltr"
                    style={inputStyle(DC)}
                  />
                  <input
                    value={form.lng}
                    onChange={event => setForm(current => ({ ...current, lng: event.target.value }))}
                    type="number"
                    step="any"
                    placeholder="Longitude"
                    dir="ltr"
                    style={inputStyle(DC)}
                  />
                </div>

            {form.kind === "village" ? (
              <>
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, fontWeight: 900, color: DC?.text || "#17251D" }}>
                  <input
                    type="checkbox"
                    checked={form.isRestricted}
                    onChange={event => { setFormRestrictConfirm(false); setForm(current => ({ ...current, isRestricted: event.target.checked })); }}
                  />
                  محظورة وتحتاج مراجعة الملكية
                </label>
                {form.isRestricted ? (
                  <textarea
                    value={form.reason}
                    onChange={event => setForm(current => ({ ...current, reason: event.target.value }))}
                    rows={3}
                    placeholder="سبب الحظر"
                    style={{ ...inputStyle(DC), resize: "vertical" }}
                  />
                ) : null}
              </>
            ) : null}

            {formRestrictConfirm ? (
              <div style={{ padding: 11, borderRadius: 11, background: form.isRestricted ? "#FEF2F2" : "#FFFBEB", border: `1px solid ${form.isRestricted ? "#FECACA" : "#FDE68A"}`, color: form.isRestricted ? "#991B1B" : "#92400E", fontSize: 12, fontWeight: 800 }}>
                {form.isRestricted
                  ? `تأكيد: سيُفعَّل الحظر على «${form.name}» مع هذا الحفظ، ولن يُنشر أي إعلان فيه بعدها. اضغط حفظ مرة أخرى للتنفيذ.`
                  : `تأكيد: سيُلغى الحظر عن «${form.name}» مع هذا الحفظ، وسيصير النشر فيه ممكناً. اضغط حفظ مرة أخرى للتنفيذ.`}
              </div>
            ) : null}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <button
                type="submit"
                disabled={saving}
                style={{ border: "none", borderRadius: 11, padding: 10, background: C.primary, color: "#fff", fontFamily: "inherit", fontWeight: 900, cursor: "pointer" }}
              >
                {saving ? "جارٍ الحفظ..." : "حفظ"}
              </button>
              <button
                type="button"
                onClick={() => { setForm(emptyForm()); setFormRestrictConfirm(false); }}
                disabled={saving}
                style={{ border: `1px solid ${DC?.border || "#CBD5E1"}`, borderRadius: 11, padding: 10, background: "transparent", color: DC?.text2 || "#475569", fontFamily: "inherit", fontWeight: 900, cursor: "pointer" }}
              >
                إلغاء
              </button>
            </div>
          </form>
        ) : null}

        {!statView && level === "neighborhood" && selectedRegion && !regionNeighborhoods.length && unlinkedNeighborhoods.length ? (
          <button
            type="button"
            onClick={() => { if (selectedCity) openCity(selectedCity); }}
            style={{ marginTop: 12, width: "100%", border: "1px solid #FDE68A", borderRadius: 11, padding: 10, background: "#FFFBEB", color: "#92400E", fontFamily: "inherit", fontSize: 12, fontWeight: 900, cursor: "pointer" }}
          >
            ⚠️ لا أحياء مرتبطة بهذه المنطقة بعد، وفي {selectedCity?.name || "المدينة"} {unlinkedNeighborhoods.length} حي بلا منطقة — اضغط لعرضها وربط كل حي بمنطقته من تعديل
          </button>
        ) : null}

        {!statView && level === "neighborhood" && selectedRegion && data.villages.some(r => String(r.district_id) === String(selectedRegion.id)) ? (
          <button
            type="button"
            onClick={() => { pushSnapshot(); clearFilters(); setSelectedDistrictId(String(selectedRegion.id)); setSelectedVillageId(""); setLevel("village"); setSearch(""); }}
            style={{ marginTop: 12, width: "100%", border: `1px solid ${DC?.border || "#CBD5E1"}`, borderRadius: 11, padding: 10, background: DC?.white || "#fff", color: DC?.text || "#17251D", fontFamily: "inherit", fontSize: 12, fontWeight: 900, cursor: "pointer" }}
          >
            🏡 قرية / حي فرعي منطقة {selectedRegion.name} مباشرة ({data.villages.filter(r => String(r.district_id) === String(selectedRegion.id)).length})
          </button>
        ) : null}

        <div style={{ marginTop: 14, display: "grid", gap: 9 }}>
          {loading ? (
            <div style={S.emptyStateCentered}>⏳ جارٍ قراءة جداول المدن والمناطق والقرى...</div>
          ) : visibleEntries.length ? (
            visibleEntries.map(({ item, kind }) => {
              const childCount = kind === "city"
                ? data.districts.filter(row => String(row.city_id) === String(item.id)).length
                : kind === "region"
                  ? data.districts.filter(row => String(row.parent_id || "") === String(item.id)).length +
                    data.villages.filter(row => String(row.district_id) === String(item.id)).length
                  : kind === "neighborhood"
                    ? data.villages.filter(row => String(row.district_id) === String(item.id)).length
                    : 0;
              const counts = kind === "city"
                ? statusCounts.byCity.get(String(item.id))
                : kind === "village"
                  ? statusCounts.villageCounts.get(String(item.id))
                  : statusCounts.byDistrict.get(String(item.id));
              const pathLabel = kind === "neighborhood" && !validParentOf(item) && !statView
                ? "بلا منطقة بعد — من ⋯ ثم تعديل لربطه بمنطقته"
                : !statView || kind === "city"
                ? ""
                : kind === "village"
                  ? (() => { const d = districtById.get(String(item.district_id)); return d ? districtPath(d) : ""; })()
                  : districtPath(item);
              return (
                <LocationCard
                  key={`${kind}-${item.id}`}
                  item={item}
                  kind={kind}
                  childCount={childCount}
                  counts={counts}
                  DC={DC}
                  pathLabel={pathLabel}
                  openable={Boolean(statView)}
                  onOpen={() => kind === "city" ? openCity(item) : kind === "region" ? openRegion(item) : kind === "neighborhood" ? openNeighborhood(item) : openVillage(item)}
                  onEdit={() => openEdit(item, kind)}
                  onDelete={() => askDelete(item, kind)}
                  onToggleRestriction={() => askToggleRestriction(item, kind)}
                  linkedAreas={linkedAreasByRecord.get(`${kind === "village" ? "village" : "district"}-${item.id}`) || []}
                />
              );
            })
          ) : normalizedSearch && globalResults.total ? null : (
            <div style={S.emptyStateCentered}>{error ? "تعذر قراءة الجداول، أعد المحاولة من الزر أعلاه" : search || restrictedOnly ? "لا نتائج مطابقة" : "هذا المستوى فارغ في الجدول، أضف أول سجل من زر الإضافة"}</div>
          )}
        </div>
      </div>
    </div>
  );
}
