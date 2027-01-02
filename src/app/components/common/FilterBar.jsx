import React from "react";
import { C, getListingTypeStyle } from "../../../shared/constants/colors.js";
import { S, mergeStyles } from "../../../shared/styles/primitives.js";
import { setAlertStatus, renewAlert, deleteAlert } from "../../services/alertService.js";
import { CC } from "../../../shared/styles/componentStyles.js";
import ListingsCalendarButton from "../ListingsCalendar.jsx";
import { fetchLocationCounts } from "../../services/listingService.js";
import { APARTMENT_HOUSE_LABEL, categoryDisplayLabel, mergeCategoryOptions, normalizeCategoryGroup } from "../../../shared/utils/categoryGroups.js";

// =====================================================================
//  ثوابت تحويل النوع — مرجع واحد بدل ~4 مواضع متكررة
// =====================================================================
// يقبل المفاتيح الإنكليزية والقيم العربية (passthrough) ويُرجع اسماً عربياً للعرض
const TYPE_AR = {
  sell: "للبيع",
  rent: "للإيجار",
  lease: "للإيجار",
  "تأجير": "للإيجار",
  want_buy: "مطلوب شراء",
  want_rent: "مطلوب للإيجار",
  "مطلوب إيجار": "مطلوب للإيجار",
  "للبيع": "للبيع",
  "للإيجار": "للإيجار",
  "مطلوب شراء": "مطلوب شراء",
  "مطلوب للإيجار": "مطلوب للإيجار"
};

const typeArabicOrNull = t => TYPE_AR[t] || null;

// قيمة مخزّنة في activeType:
//   sell/rent/lease → عربي ("للبيع"/"للإيجار")
//   want_buy/want_rent → مفتاح إنكليزي (للحفاظ على المنطق القائم)
const ACTIVE_TYPE_NORMALIZE = {
  sell: "للبيع",
  rent: "للإيجار",
  lease: "للإيجار",
  "تأجير": "للإيجار",
  want_buy: "want_buy",
  want_rent: "want_rent",
  "للبيع": "للبيع",
  "للإيجار": "للإيجار",
  "مطلوب شراء": "want_buy",
  "مطلوب للإيجار": "want_rent",
  "مطلوب إيجار": "want_rent",
  "الكل": "الكل"
};

const normalizeStoredActiveType = v => ACTIVE_TYPE_NORMALIZE[v] || "الكل";

function getActiveTypeKey(value) {
  if (value === "للبيع" || value === "sell") return "sell";
  if (value === "للإيجار" || value === "rent" || value === "lease" || value === "تأجير") return "rent";
  if (value === "want_buy" || value === "مطلوب شراء") return "want_buy";
  if (value === "want_rent" || value === "مطلوب للإيجار" || value === "مطلوب إيجار") return "want_rent";
  return "all";
}

function normalizeArabicSearch(value) {
  return String(value || "")
    .trim()
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[إأآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي");
}

// «شقة» و«بيت» و«منزل» خيار واحد «شقة/بيت»؛ «بيت عربي» مستقل.
function normalizeCategoryKey(value) {
  return normalizeCategoryGroup(value);
}

const ACTIVE_TYPE_STORAGE_KEY = "aqari_active_type";
const PINNED_LOCATION_KEY = "aqari_pinned_location";

function readPinnedLocation() {
  try {
    const raw = localStorage.getItem(PINNED_LOCATION_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    if (!v || !v.city || v.city === "الكل") return null;
    return { city: v.city, district: v.district || "الكل", village: v.village || "الكل" };
  } catch { return null; }
}
function savePinnedLocation(value) {
  try {
    if (value) localStorage.setItem(PINNED_LOCATION_KEY, JSON.stringify(value));
    else localStorage.removeItem(PINNED_LOCATION_KEY);
  } catch {}
}

function normalizeNumericInput(value) {
  return String(value ?? "")
    .replace(/[٠-٩]/g, d => "0123456789"["٠١٢٣٤٥٦٧٨٩".indexOf(d)])
    .replace(/[۰-۹]/g, d => "0123456789"["۰۱۲۳۴۵۶۷۸۹".indexOf(d)])
    .replace(/[^0-9.]/g, "")
    .replace(/(\..*)\./g, "$1");
}
function swapReversedRange(filters, minKey, maxKey) {
  const min = Number(filters[minKey]);
  const max = Number(filters[maxKey]);
  if (filters[minKey] && filters[maxKey] && Number.isFinite(min) && Number.isFinite(max) && min > max) {
    return { ...filters, [minKey]: filters[maxKey], [maxKey]: filters[minKey] };
  }
  return filters;
}

// =====================================================================
//  بيانات ثابتة للقوائم — استُخرجت من الـ JSX
// =====================================================================
const FLOOR_OPTIONS = [
  ["الكل", "الكل"], ["0", "أرضي"],
  ["1", "1"], ["2", "2"], ["3", "3"], ["4", "4"], ["5", "5"],
  ["6", "6"], ["7", "7"], ["8", "8"], ["9", "9"], ["10", "10"]
];

const FACING_OPTIONS = ["الكل", "شمالي", "جنوبي", "قبلي", "شرقي", "غربي"];

const BEDS_OPTIONS = [
  ["الكل", "الكل"], ["1", "1"], ["2", "2"], ["3", "3"], ["4", "4"], ["5+", "5+"]
];

const SORT_OPTIONS = [
  ["newest", "🕐 الأحدث أولاً"],
  ["oldest", "🕐 الأقدم أولاً"],
  ["price_asc", "💰 السعر: من الأقل"],
  ["price_desc", "💰 السعر: من الأعلى"],
  ["area_desc", "📐 مساحة: الأكبر"],
  ["area_asc", "📐 مساحة: الأصغر"]
];

const SORT_LABELS_SHORT = {
  oldest: "الأقدم",
  price_asc: "سعر↑",
  price_desc: "سعر↓",
  area_desc: "مساحة↓",
  area_asc: "مساحة↑"
};

const OWNERSHIP_OPTIONS = [
  ["الكل", "🏠 الكل"],
  ["طابو نظامي (أخضر)", "✅ طابو نظامي"],
  ["طابو زراعي", "🌱 طابو زراعي"],
  ["حكم محكمة", "⚖️ حكم محكمة"],
  ["كاتب عدل (وكالة غير قابلة للعزل)", "📝 كاتب عدل"]
];

const DEFAULT_HOME_TYPES = [
  [APARTMENT_HOUSE_LABEL, "🏢 " + APARTMENT_HOUSE_LABEL],
  ["بيت عربي", "🏠 بيت عربي"],
  ["فيلا-مزرعة", "🏡 فيلا"],
  ["شاليه", "🏖️ شاليه"],
  ["سكن طلاب", "🎓 سكن طلاب"],
  ["محل تجاري", "🏪 محل"],
  ["مستودع", "📦 مستودع"],
  ["مكتب", "🖥️ مكتب"],
  ["أرض سكنية", "🏗️ أرض سكنية"],
  ["أرض زراعية", "🌾 أرض زراعية"]
];

const PRICE_RANGES_USD = [
  ["", "50000", "< 50k"],
  ["50000", "100000", "50k - 100k"],
  ["100000", "200000", "100k - 200k"],
  ["200000", "", "+200k"]
];

const PRICE_RANGES_SYP = [
  ["", "5000000", "< 5م"],
  ["5000000", "20000000", "5 - 20م"],
  ["20000000", "50000000", "20 - 50م"],
  ["50000000", "", "+50م"]
];

const AREA_RANGES = [
  ["", "50", "< 50"],
  ["50", "100", "50 - 100"],
  ["100", "200", "100 - 200"],
  ["200", "", "+200"]
];

const MORE_BOOLEAN_FIELDS = [
  ["elevator", "مصعد"],
  ["parking", "موقف سيارة"],
  ["furnished", "مفروش/غير"],
  ["heating", "تدفئة"]
];

// مفاتيح الفلاتر التي تجعل بطاقة "مزيد" تظهر مفعّلة
// (أُضيف parking و heating لأنها كانت ناقصة)
const MORE_ACTIVE_KEYS = ["condition", "finishing", "elevator", "parking", "furnished", "heating"];

// =====================================================================
//  أنماط مشتركة (دُمجت s2 و s4 في errorText)
// =====================================================================
export const filterBarStyles = {
  s1: DC => ({ borderTop: "1px solid " + DC.border, paddingTop: 10 }),
  s3: DC => ({ borderTop: "1px solid " + DC.border, paddingTop: 10, marginTop: 8 }),
  s5: DC => ({
    fontSize: 11,
    color: DC.primary,
    fontWeight: 700,
    background: "none",
    border: "none",
    cursor: "pointer",
    fontFamily: "inherit"
  }),
  s9: DC => ({ textAlign: "center", padding: "20px 0", color: DC.text3, fontSize: 13 }),
  s10: { display: "flex", flexDirection: "column", gap: 8 },
  s11: { maxHeight: 420, overflowY: "auto" },
  s15: DC => ({ fontSize: 11, fontWeight: 800, color: DC.text3, marginBottom: 5 }),
  s16: { display: "flex", flexWrap: "wrap", gap: 5 },
  errorText: { fontSize: 11, color: "var(--aq-danger)" }
};

// =====================================================================
//  Helpers عامة (firstSet مرفوعة لمستوى الملف)
// =====================================================================
function toArray(val) {
  if (Array.isArray(val)) return val.map(String);
  if (val === 0) return ["0"];
  if (val === "" || val === null || val === undefined || val === "الكل") return [];
  return [String(val)];
}

function toggleInArray(arr, v) {
  return arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v];
}

function readActiveTypeLocal() {
  try {
    return normalizeStoredActiveType(localStorage.getItem(ACTIVE_TYPE_STORAGE_KEY));
  } catch {
    return "الكل";
  }
}

function saveActiveTypeLocal(value) {
  try {
    localStorage.setItem(ACTIVE_TYPE_STORAGE_KEY, normalizeStoredActiveType(value));
  } catch {}
}

// =====================================================================
//  PILL_SIZES + FilterPill
// =====================================================================
const PILL_SIZES = {
  xs: { padding: "5px 10px", borderRadius: 16, fontSize: 11, borderWidth: 1.5 },
  sm: { padding: "6px 12px", borderRadius: 16, fontSize: 12, borderWidth: 1.5 },
  md: { padding: "8px 14px", borderRadius: 20, fontSize: 13, borderWidth: 1.5 },
  lg: { padding: "10px 14px", borderRadius: 10, fontSize: 13, borderWidth: 1.5 },
  block: { padding: "10px 6px", borderRadius: 12, fontSize: 14, borderWidth: 2 },
  range: { padding: "8px 6px", borderRadius: 16, fontSize: 12, borderWidth: 1.5 }
};

function FilterPill({
  DC, size = "sm", active = false,
  color, bg,
  idleColor, idleBorder, idleBg = "transparent",
  showCheck = false, flex = false, fullWidth = false, wrap = false,
  minHeight, dir, rightSlot, style: extraStyle,
  onClick, title, ariaLabel, children
}) {
  const t = PILL_SIZES[size] || PILL_SIZES.sm;
  const _color = color || (DC && DC.primary) || C.primary;
  const _bg = bg || (DC && DC.primarySoft) || C.primarySoft;
  const _idleBorder = idleBorder || (DC && DC.border) || C.border;
  const _idleColor = idleColor || (DC && DC.text2) || C.text2;
  const useRow = !!rightSlot || fullWidth;

  const baseStyle = {
    padding: t.padding,
    borderRadius: t.borderRadius,
    fontSize: t.fontSize,
    border: t.borderWidth + "px solid " + (active ? _color : _idleBorder),
    background: active ? _bg : idleBg,
    color: active ? _color : _idleColor,
    fontWeight: active ? 800 : 600,
    cursor: "pointer",
    fontFamily: "inherit",
    whiteSpace: wrap ? "normal" : "nowrap",
    flex: flex ? 1 : undefined,
    width: fullWidth ? "100%" : undefined,
    minHeight,
    direction: dir,
    ...(wrap && !useRow
      ? {
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          lineHeight: 1.15,
          wordBreak: "normal"
        }
      : null),
    ...(useRow
      ? { display: "flex", alignItems: "center", gap: 8, textAlign: "right" }
      : null),
    ...extraStyle
  };

  return (
    <button type="button" onClick={onClick} title={title} aria-label={ariaLabel} style={baseStyle}>
      {showCheck && active ? "✓ " : null}
      {useRow ? <span style={{ flex: 1 }}>{children}</span> : children}
      {rightSlot}
    </button>
  );
}

function ApplyButton({ count, onClick, DC = C }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        marginTop: 10,
        width: "100%",
        minHeight: 42,
        borderRadius: 12,
        border: "none",
        background: DC.primaryStrong,
        color: "#fff",
        fontSize: 14,
        fontWeight: 800,
        cursor: "pointer",
        fontFamily: "inherit"
      }}
    >
      تطبيق ({count}) ✓
    </button>
  );
}

function TypeOptionLabel({ icon, text }) {
  return (
    <span
      style={{
        display: "inline-flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 1,
        lineHeight: 1.05
      }}
    >
      <span style={{ display: "block", fontSize: 16, lineHeight: 1, margin: 0, padding: 0 }}>
        {icon}
      </span>
      <span style={{ display: "block", fontSize: 13, lineHeight: 1.12, margin: 0, padding: 0 }}>
        {text}
      </span>
    </span>
  );
}

// =====================================================================
//  TypeDots
// =====================================================================
function TypeDots({ activeType, setActiveType, DC = C }) {
  const activeKey = getActiveTypeKey(activeType);

  const dots = [
    { key: "sell", value: "للبيع", title: "للبيع" },
    { key: "rent", value: "للإيجار", title: "للإيجار" },
    { key: "want_buy", value: "want_buy", title: "مطلوب شراء" },
    { key: "want_rent", value: "want_rent", title: "مطلوب للإيجار" }
  ].map(d => ({ ...d, ...getListingTypeStyle(d.key, DC) }));

  return (
    <div style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 7,
      flexShrink: 0
    }}>
      {dots.map(dot => {
        const active = activeKey === dot.key;
        return (
          <button
            key={dot.key}
            type="button"
            title={dot.title}
            aria-label={dot.title}
            onClick={() => setActiveType(active ? "الكل" : dot.value)}
            style={{
              width: 28,
              height: 28,
              borderRadius: 9,
              border: active ? "2px solid " + dot.color : "1px solid " + DC.border,
              background: active ? dot.bg : DC.white,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 0,
              cursor: "pointer",
              flexShrink: 0,
              boxShadow: active ? "0 2px 6px rgba(0,0,0,.08)" : "none"
            }}
          >
            <span style={{
              width: active ? 13 : 14,
              height: active ? 13 : 14,
              borderRadius: 5,
              background: dot.color,
              display: "block"
            }} />
          </button>
        );
      })}
    </div>
  );
}

// =====================================================================
//  مربعات الفئات — شقة/بيت، محل، ثم بقية الفئات
// =====================================================================
const CATEGORY_ICONS = {
  "محل تجاري": "🏪",
  [APARTMENT_HOUSE_LABEL]: "🏢",
  "بيت عربي": "🏠",
  "فيلا-مزرعة": "🏡",
  "شاليه": "🏖️",
  "سكن طلاب": "🎓",
  "مستودع": "📦",
  "مكتب": "🖥️",
  "أرض سكنية": "🏗️",
  "أرض زراعية": "🌾"
};

function squareButtonStyle(DC, active) {
  return {
    width: 28,
    height: 28,
    borderRadius: 9,
    border: active ? "2px solid " + DC.primary : "1px solid " + DC.border,
    background: active ? DC.primarySoft : DC.white,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 0,
    cursor: "pointer",
    fontSize: 15,
    lineHeight: 1,
    flexShrink: 0,
    boxShadow: active ? "0 2px 6px rgba(0,0,0,.08)" : "none"
  };
}

// مربع «جديد» — من المربعات الثابتة لا الممرَّرة
function NewSquare({ filters = {}, setFilters, DC = C }) {
  const newActive = !!filters._newOnly;
  return (
    <button
      type="button"
      title="جديد"
      aria-label="جديد"
      aria-pressed={newActive}
      onClick={() => setFilters(f => ({ ...f, _newOnly: !f._newOnly, _hirftiOnly: undefined }))}
      style={squareButtonStyle(DC, newActive)}
    >
      ✨
    </button>
  );
}

// مربع «حِرفتي» — فئة عادية في صف الأنواع بالرئيسية: الضغط عليه يعرض
// بطاقات المهنيين المعتمدين فقط في قائمة الرئيسية نفسها (لا انتقال لصفحة
// منفصلة، ولا خلط مع الإعلانات)، والضغط عليه مجدداً أو على فئة أخرى
// يرجع للإعلانات. بلون بطاقة المهني العنابي ليميّزه عن أنواع العقارات.
function HirftiSquare({ filters = {}, setFilters, DC = C }) {
  const active = !!filters._hirftiOnly;
  return (
    <button
      type="button"
      title="حِرفتي — المهنيون المعتمدون"
      aria-label="حِرفتي — المهنيون المعتمدون"
      aria-pressed={active}
      onClick={() => setFilters(f => ({
        ...f,
        _hirftiOnly: !f._hirftiOnly,
        category: !f._hirftiOnly ? undefined : f.category
      }))}
      style={{
        ...squareButtonStyle(DC, active),
        width: "auto",
        padding: "0 9px",
        gap: 5,
        border: active ? "2px solid #7A1F3D" : "1px solid #7A1F3D",
        background: active ? "#7A1F3D" : "rgba(122,31,61,0.08)",
        color: active ? "#fff" : "#7A1F3D",
        whiteSpace: "nowrap"
      }}
    >
      <span aria-hidden="true">🪪</span>
      <span style={{ fontSize: 12, fontWeight: 700, lineHeight: 1 }}>حِرفتي</span>
    </button>
  );
}

function CategorySquares({ activeType, setActiveType, filters = {}, setFilters, homeTypes = [], DC = C }) {
  const fromDb = mergeCategoryOptions(homeTypes || [])
    .map(t => ({ name: normalizeCategoryKey(t.name), icon: (t.icon || "").trim() }))
    .filter(t => t.name);
  const defaults = DEFAULT_HOME_TYPES.map(([name]) => ({ name, icon: CATEGORY_ICONS[name] || "" }));
  const byName = new Map();
  [...defaults, ...fromDb].forEach(t => {
    if (!byName.has(t.name)) byName.set(t.name, t);
    else if (t.icon) byName.set(t.name, { ...byName.get(t.name), icon: t.icon });
  });
  // شقة/بيت ثم محل أولاً، وبقية الفئات بعدهما بترتيبها
  const head = [APARTMENT_HOUSE_LABEL, "محل تجاري"].map(n => byName.get(n)).filter(Boolean);
  const rest = [...byName.values()].filter(t => t.name !== "محل تجاري" && t.name !== APARTMENT_HOUSE_LABEL);
  const categories = [...head, ...rest];

  return (
    <>
      {categories.map(cat => {
        const active = normalizeCategoryKey(filters.category) === cat.name;
        const label = cat.name === "محل تجاري" ? "محل" : cat.name;
        return (
          <button
            key={cat.name}
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={active}
            onClick={() => {
              if (active) {
                setFilters(p => ({ ...p, category: undefined, _hirftiOnly: undefined }));
              } else {
                // لا نفرض «للبيع» على من يتصفح الإيجار أو المطلوب؛
                // الافتراضي للبيع فقط عند عدم اختيار نوع.
                if (getActiveTypeKey(activeType) === "all") setActiveType("للبيع");
                setFilters(p => ({ ...p, category: cat.name, _hirftiOnly: undefined }));
              }
            }}
            style={{
              ...squareButtonStyle(DC, active),
              width: "auto",
              padding: "0 9px",
              gap: 5,
              color: active ? DC.primary : DC.text,
              whiteSpace: "nowrap"
            }}
          >
            <span aria-hidden="true">{cat.icon || CATEGORY_ICONS[cat.name] || "🏠"}</span>
            <span style={{ fontSize: 12, fontWeight: 700, lineHeight: 1 }}>{label}</span>
          </button>
        );
      })}
    </>
  );
}

// ذاكرة أعداد الموقع حتى لا تُجلب من جديد كل فتح للفلتر
const locationCountsCache = new Map();

// =====================================================================
//  FilterBar
// =====================================================================
function FilterBar({
  DC, user,
  activeType, setActiveType,
  activeCity, setActiveCity,
  activeDistrict, setActiveDistrict,
  activeVillage, setActiveVillage,
  filters, setFilters,
  activeSheet, setActiveSheet,
  savedSearches = [], setSavedSearches = () => {},
  filterOpts = { condition: [], finishing: [], heating: [], furnished: [] },
  homeTypes = [],
  filterDistricts = [], filterVillages = [],
  loadingDistricts = false, loadingVillages = false,
  districtsError = "", villagesError = "",
  cityOptions = [], hasFilters = false,
  saveSearch = null, clearFilters = () => {},
  activeSearchId = null, setActiveSearchId = () => {},
  extraRight = null, showQuickFilters = false, showHirftiSquare = false
}) {
  const sx = filterBarStyles;
  if (!DC) DC = C;
  filters = filters || {};

  const [showAllCities, setShowAllCities] = React.useState(false);
  const [showAllDistricts, setShowAllDistricts] = React.useState(false);
  const openSheet = name => { setShowAllCities(false); setShowAllDistricts(false); setActiveSheet(s => s === name ? null : name); };
  const closeSheet = () => { setShowAllCities(false); setShowAllDistricts(false); setActiveSheet(null); };

  // المحفوظة: مصدر الفتح يحدد الواجهة (top/mini)
  const [savedOpenSource, setSavedOpenSource] = React.useState("top");
  const [districtQuery, setDistrictQuery] = React.useState("");
  const [villageQuery, setVillageQuery] = React.useState("");
  // عدّادات كل مستوى مستقلة؛ لا تُستبدل أعداد المدن بأعداد الأحياء أو القرى،
  // وإلا قُرئ عدد حيّ يحمل اسم المدينة نفسه مكان عدد المدينة بعد اختيارها.
  const [locationCounts, setLocationCounts] = React.useState({
    city: {}, districtScope: "", district: {}, villageScope: "", village: {}
  });
  const [pinnedLocation, setPinnedLocation] = React.useState(readPinnedLocation);
  const pinnedAppliedRef = React.useRef(false);

  // الموقع المثبّت بالدبوس يُطبَّق عند فتح الصفحة/الرجوع إليها حتى لا يضيع بالتنقل
  React.useEffect(() => {
    if (pinnedAppliedRef.current) return;
    pinnedAppliedRef.current = true;
    const pin = readPinnedLocation();
    if (!pin) return;
    if (pin.city !== activeCity) setActiveCity(pin.city);
    if (pin.district !== activeDistrict) setActiveDistrict(pin.district);
    if (pin.village !== activeVillage) setActiveVillage(pin.village);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isCurrentPinned = !!pinnedLocation &&
    pinnedLocation.city === activeCity &&
    pinnedLocation.district === activeDistrict &&
    pinnedLocation.village === activeVillage;

  const togglePinLocation = () => {
    if (isCurrentPinned) {
      savePinnedLocation(null);
      setPinnedLocation(null);
      return;
    }
    if (activeCity === "الكل") return;
    const pin = { city: activeCity, district: activeDistrict, village: activeVillage };
    savePinnedLocation(pin);
    setPinnedLocation(pin);
  };

  React.useEffect(() => { setDistrictQuery(""); }, [activeCity]);
  React.useEffect(() => { setVillageQuery(""); }, [activeDistrict]);

  // أعداد الإعلانات لكل مستوى على حدة: المدن دائماً، وأحياء المدينة
  // المختارة، وقرى الحي المختار. تبقى أعداد المستوى الأعلى ظاهرة وصحيحة
  // بعد النزول إلى المستوى التالي، ولا تختلط أسماء المستويات ببعضها.
  React.useEffect(() => {
    if (activeSheet !== "city") return;
    const city = activeCity === "الكل" ? "" : activeCity;
    const district = activeDistrict === "الكل" ? "" : activeDistrict;
    const requests = [
      { level: "city", scope: "", key: "|", args: {} }
    ];
    if (city) requests.push({ level: "district", scope: city, key: city + "|", args: { city } });
    if (city && district) {
      requests.push({
        level: "village", scope: city + "|" + district,
        key: city + "|" + district, args: { city, district }
      });
    }
    let cancelled = false;
    const applyCounts = (level, scope, counts) => {
      if (cancelled) return;
      setLocationCounts(prev => level === "city"
        ? { ...prev, city: counts }
        : { ...prev, [level + "Scope"]: scope, [level]: counts });
    };
    for (const request of requests) {
      if (locationCountsCache.has(request.key)) {
        applyCounts(request.level, request.scope, locationCountsCache.get(request.key));
        continue;
      }
      fetchLocationCounts(request.args).then(counts => {
        locationCountsCache.set(request.key, counts);
        applyCounts(request.level, request.scope, counts);
      }).catch(() => applyCounts(request.level, request.scope, {}));
    }
    return () => { cancelled = true; };
  }, [activeSheet, activeCity, activeDistrict]);

  const cityCounts = locationCounts.city;
  const districtCounts = locationCounts.districtScope === activeCity ? locationCounts.district : {};
  const villageCounts = locationCounts.villageScope === activeCity + "|" + activeDistrict
    ? locationCounts.village : {};
  const countBadge = (counts, name) => counts[name] ? " · " + counts[name] : "";
  const byCountThenName = counts => (a, b) =>
    (counts[b] || 0) - (counts[a] || 0) || a.localeCompare(b, "ar");

  const openSavedSheet = source => {
    const previousSource = savedOpenSource;
    setSavedOpenSource(source);
    setActiveSheet(s => (s === "saved" && previousSource === source) ? null : "saved");
  };

  // إعادة ضبط سلسلة الموقع — استُخرجت لتجنب تكرار 6 مواضع
  const resetCityChain = () => {
    savePinnedLocation(null);
    setPinnedLocation(null);
    setActiveCity("الكل");
    setActiveDistrict("الكل");
    setActiveVillage("الكل");
  };
  const resetDistrictChain = () => {
    setShowAllDistricts(false);
    setActiveDistrict("الكل");
    setActiveVillage("الكل");
  };

  // قيم متعددة الاختيار (تدعم البيانات القديمة كنص)
  const floorList = toArray(filters.floor);
  const facingList = toArray(filters.facing);

  const activeTypeKey = getActiveTypeKey(activeType);

  // السعر
  const priceCurrency = filters.currency || "الكل";
  const priceCurrencyLabel = priceCurrency === "USD" ? "دولار" : priceCurrency === "SYP" ? "ليرة" : "";
  const pricedOnly = filters.pricedOnly === true || filters.pricedOnly === "true" || filters.priceMode === "priced";
  const pricedOnlyLabel = pricedOnly ? "السعر مذكور" : "";
  const hasPriceFilter = !!(filters.minPrice || filters.maxPrice || priceCurrencyLabel || pricedOnlyLabel);
  const pricePillLabel = hasPriceFilter
    ? [
        pricedOnlyLabel,
        filters.minPrice || filters.maxPrice
          ? (filters.minPrice || "0") + "—" + (filters.maxPrice || "∞")
          : "",
        priceCurrencyLabel
      ].filter(Boolean).join(" · ")
    : "السعر";

  const togglePriceCurrency = value => setFilters(f => ({
    ...f,
    priceMode: "",
    // تبديل العملة يصفّر النطاق حتى لا تُقرأ أرقام عملة بعملة أخرى.
    minPrice: "",
    maxPrice: "",
    currency: (f.currency || "الكل") === value ? "الكل" : value
  }));

  const togglePricedOnly = () => setFilters(f => ({
    ...f,
    priceMode: "",
    pricedOnly: !(f.pricedOnly === true || f.pricedOnly === "true" || f.priceMode === "priced")
  }));

  // المساحة
  const hasAreaFilter = !!(filters.minArea || filters.maxArea);
  const areaPillLabel = hasAreaFilter
    ? "مساحة " + (filters.minArea || "0") + "—" + (filters.maxArea || "∞")
    : "المساحة";

  // الطابق
  const hasFloorFilter = floorList.length > 0;
  const floorPillLabel = !hasFloorFilter
    ? "الطابق"
    : floorList.length === 1
      ? (floorList[0] === "0" ? "أرضي" : "طابق " + floorList[0])
      : "الطوابق (" + floorList.length + ")";

  // الجهة
  const hasFacingFilter = facingList.length > 0;
  const facingPillLabel = !hasFacingFilter
    ? "الجهة"
    : facingList.length === 1
      ? facingList[0]
      : "الجهة (" + facingList.length + ")";

  // مزيد — فحص دفاعي يستبعد "" و "الكل"
  const hasMoreFilter = MORE_ACTIVE_KEYS.some(k => filters[k] && filters[k] !== "الكل");

  React.useEffect(() => {
    const saved = readActiveTypeLocal();
    if (saved && saved !== activeType) setActiveType(saved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    saveActiveTypeLocal(activeType);
  }, [activeType]);

  // -----------------------------------------------------------------
  //  بناء قائمة الـ pills العلوية
  // -----------------------------------------------------------------
  const topPills = [
    [
      "city",
      activeCity !== "الكل"
        ? (isCurrentPinned ? "📌 " : "") + (activeDistrict !== "الكل"
          ? activeVillage !== "الكل"
            ? activeCity + " · " + activeDistrict + " · " + activeVillage
            : activeCity + " · " + activeDistrict
          : activeCity)
        : "المدينة",
      activeCity !== "الكل",
      resetCityChain
    ],
    [
      "type",
      activeType !== "الكل" ? (typeArabicOrNull(activeType) || activeType) : "النوع",
      activeType !== "الكل",
      () => setActiveType("الكل")
    ],
    [
      "category",
      filters.category && filters.category !== "الكل" ? categoryDisplayLabel(filters.category) : "الفئة",
      !!(filters.category && filters.category !== "الكل"),
      () => setFilters(f => ({ ...f, category: "الكل" }))
    ],
    [
      "price", pricePillLabel, hasPriceFilter,
      () => setFilters(f => ({ ...f, minPrice: "", maxPrice: "", currency: "الكل", pricedOnly: false, priceMode: "" }))
    ],
    [
      "area", areaPillLabel, hasAreaFilter,
      () => setFilters(f => ({ ...f, minArea: "", maxArea: "" }))
    ],
    [
      "floor", floorPillLabel, hasFloorFilter,
      () => setFilters(f => ({ ...f, floor: [] }))
    ],
    [
      "beds",
      filters.beds && filters.beds !== "الكل" ? filters.beds + " غرف" : "الغرف",
      !!(filters.beds && filters.beds !== "الكل"),
      () => setFilters(f => ({ ...f, beds: "الكل" }))
    ],
    [
      "facing", facingPillLabel, hasFacingFilter,
      () => setFilters(f => ({ ...f, facing: [] }))
    ],
    [
      "ownership",
      filters.ownership && filters.ownership !== "الكل"
        ? "📄 " + filters.ownership.split("(")[0].trim() + " ✓"
        : "📄 الطابو",
      !!(filters.ownership && filters.ownership !== "الكل"),
      () => setFilters(f => ({ ...f, ownership: "" }))
    ],
    [
      "sort",
      filters.sortBy && filters.sortBy !== "newest" ? SORT_LABELS_SHORT[filters.sortBy] : "فرز",
      !!(filters.sortBy && filters.sortBy !== "newest"),
      () => setFilters(f => ({ ...f, sortBy: "newest" }))
    ],
    [
      "more",
      hasMoreFilter ? "⚙️ مزيد ✓" : "⚙️ مزيد",
      hasMoreFilter,
      null
    ]
  ];

  return <div style={CC.filterRoot(DC)}>
    <div style={CC.filterScroll}>
      {topPills.map(([key, label, active, clearFn]) => {
        const typeStyle = key === "type" && active && activeTypeKey !== "all"
          ? getListingTypeStyle(activeTypeKey, DC) : null;
        const pillColor = typeStyle ? typeStyle.color : DC.primary;
        const pillBg = typeStyle ? typeStyle.bg : DC.primarySoft;

        return (
          <button
            key={key}
            onClick={() => openSheet(key)}
            style={CC.filterPill(DC, active, activeSheet === key, pillColor, pillBg)}
          >
            {label}
            {active && clearFn && (
              <span
                onClick={e => { e.stopPropagation(); clearFn(); }}
                style={CC.filterClear(pillColor)}
              >✕</span>
            )}
            {!active && (
              <span style={CC.filterChevron(DC)}>{activeSheet === key ? "▲" : "▼"}</span>
            )}
          </button>
        );
      })}

      {user && (
        <button onClick={() => openSavedSheet("top")} style={CC.savedButton(activeSheet === "saved", DC)}>
          ⭐ محفوظة
          {savedSearches.length > 0 && (
            <span style={CC.savedCount(activeSheet === "saved", DC)}>{savedSearches.length}</span>
          )}
          <span style={CC.savedChevron(activeSheet === "saved", DC)}>
            {activeSheet === "saved" ? "▲" : "▼"}
          </span>
        </button>
      )}

      {hasFilters && saveSearch && user && (
        <button onClick={saveSearch} style={CC.saveButton(DC)}>🔔 حفظ</button>
      )}
      {hasFilters && (
        <button onClick={clearFilters} style={CC.clearButton(DC)}>مسح ✕</button>
      )}
    </div>

    {activeSheet && <div style={CC.filterSheet(DC)}>

      {/* النوع */}
      {activeSheet === "type" && <div style={S.gap8}>
        {[
          ["للبيع", getListingTypeStyle("sell", DC)],
          ["للإيجار", getListingTypeStyle("rent", DC)],
          ["want_buy", getListingTypeStyle("want_buy", DC)],
          ["want_rent", getListingTypeStyle("want_rent", DC)]
        ].map(([v, tc]) => {
          const active = getActiveTypeKey(activeType) === getActiveTypeKey(v);
          return (
            <FilterPill
              key={v}
              DC={DC}
              size="block"
              flex
              wrap
              active={active}
              color={tc.color}
              bg={tc.bg}
              onClick={() => {
                setActiveType(active ? "الكل" : v);
                closeSheet();
              }}
              style={{ minHeight: 54, paddingTop: 7, paddingBottom: 7 }}
            >
              <TypeOptionLabel icon={tc.icon} text={tc.label} />
            </FilterPill>
          );
        })}
      </div>}

      {/* الفئة */}
      {activeSheet === "category" && <div style={CC.filterWrap7}>
        {[
          ["الكل", "🏠 الكل"],
          ...(homeTypes.length
            ? mergeCategoryOptions(homeTypes).map(t => [t.name, (t.icon || "") + categoryDisplayLabel(t.name)])
            : DEFAULT_HOME_TYPES)
        ].map(([v, l]) => (
          <FilterPill
            key={v}
            DC={DC}
            size="md"
            active={normalizeCategoryKey(filters.category || "الكل") === normalizeCategoryKey(v)}
            onClick={() => {
              setFilters(f => ({ ...f, category: v, _hirftiOnly: undefined }));
              closeSheet();
            }}
          >
            {l}
          </FilterPill>
        ))}
      </div>}

      {/* المدينة / الحي / القرية */}
      {activeSheet === "city" && <div>
        {/* خطوات الموقع: مدينة ثم حي ثم قرية، ومسح كل مستوى وحده */}
        {/* بلا أرقام: الاسم فقط، والضغط على اسم مختار يعيد إظهار قائمته للتبديل */}
        <div style={{ display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap", marginBottom: 10, fontSize: 13, fontWeight: 800 }}>
          {activeCity !== "الكل"
            ? <button type="button" title="تبديل المدينة" onClick={() => setShowAllCities(true)} style={{ border: "none", background: DC.primarySoft, color: DC.primary, cursor: "pointer", fontWeight: 800, fontFamily: "inherit", fontSize: 13, padding: "5px 10px", borderRadius: 999 }}>{activeCity}</button>
            : <span style={{ color: DC.primary, padding: "5px 2px" }}>المدينة</span>}
          {activeCity !== "الكل" && <button type="button" aria-label="مسح المدينة" onClick={resetCityChain} style={{ border: "none", background: "transparent", color: DC.danger || "#C0392B", cursor: "pointer", fontWeight: 900, minWidth: 30, minHeight: 30, padding: 2, fontFamily: "inherit" }}>✕</button>}
          <span style={{ color: DC.muted }}>›</span>
          {activeDistrict !== "الكل"
            ? <button type="button" title="تبديل الحي" onClick={() => { setDistrictQuery(""); setShowAllDistricts(true); }} style={{ border: "none", background: DC.primarySoft, color: DC.primary, cursor: "pointer", fontWeight: 800, fontFamily: "inherit", fontSize: 13, padding: "5px 10px", borderRadius: 999 }}>{activeDistrict}</button>
            : <span style={{ color: activeCity !== "الكل" ? DC.primary : DC.muted, padding: "5px 2px" }}>الحي</span>}
          {activeDistrict !== "الكل" && <button type="button" aria-label="مسح الحي" onClick={resetDistrictChain} style={{ border: "none", background: "transparent", color: DC.danger || "#C0392B", cursor: "pointer", fontWeight: 900, minWidth: 30, minHeight: 30, padding: 2, fontFamily: "inherit" }}>✕</button>}
          <span style={{ color: DC.muted }}>›</span>
          {activeVillage !== "الكل"
            ? <span style={{ background: DC.primarySoft, color: DC.primary, padding: "5px 10px", borderRadius: 999 }}>{activeVillage}</span>
            : <span style={{ color: activeDistrict !== "الكل" ? DC.primary : DC.muted, padding: "5px 2px" }}>القرية</span>}
          {activeVillage !== "الكل" && <button type="button" aria-label="مسح القرية" onClick={() => setActiveVillage("الكل")} style={{ border: "none", background: "transparent", color: DC.danger || "#C0392B", cursor: "pointer", fontWeight: 900, minWidth: 30, minHeight: 30, padding: 2, fontFamily: "inherit" }}>✕</button>}
        </div>
        <div style={mergeStyles(CC.filterWrap6, {
          marginBottom: activeCity !== "الكل" ? 10 : 0
        })}>
          {(activeCity !== "الكل" && !showAllCities
            ? ["الكل", activeCity]
            : [...cityOptions].sort((a, b) => a === "الكل" ? -1 : b === "الكل" ? 1 : byCountThenName(cityCounts)(a, b))
          ).map(c => (
            <FilterPill
              key={c}
              DC={DC}
              size="md"
              color={DC.gold}
              bg={DC.goldSoft}
              active={activeCity === c}
              onClick={() => {
                // عند اختيار مدينة تختفي بقية المدن لتوفير مساحة للمناطق،
                // و«كل المدن» يعيد إظهارها؛ والضغط عليها وهي ظاهرة يمسح الاختيار.
                if (c === "الكل") {
                  if (activeCity !== "الكل" && !showAllCities) { setShowAllCities(true); return; }
                  setShowAllCities(false); resetCityChain(); closeSheet(); return;
                }
                setShowAllCities(false);
                if (activeCity === c) { resetDistrictChain(); closeSheet(); return; }
                setActiveCity(c);
                resetDistrictChain();
              }}
            >
              {c === "الكل" ? "كل المدن" : c + countBadge(cityCounts, c)}
            </FilterPill>
          ))}
        </div>

        {activeCity !== "الكل" && <div style={sx.s1(DC)}>
          <div style={S.textMuted11Strong(DC)}>الأحياء في {activeCity}</div>

          {loadingDistricts && <div style={S.textMuted11(DC)}>⏳ جارٍ التحميل...</div>}
          {!loadingDistricts && districtsError && <div style={sx.errorText}>⚠️ {districtsError}</div>}
          {!loadingDistricts && !districtsError && filterDistricts.length === 0 && (
            <div style={S.textMuted11(DC)}>لا توجد أحياء</div>
          )}

          {!loadingDistricts && filterDistricts.length > 0 && <>
            {/* عند اختيار حي تختفي بقية الأحياء لتوفير مساحة للقرى،
                و«كل الأحياء» يعيد إظهارها؛ والضغط عليها وهي ظاهرة يمسح الاختيار. */}
            {!(activeDistrict !== "الكل" && !showAllDistricts) && filterDistricts.length > 12 && <div style={{ position: "relative" }}>
            <input
              value={districtQuery}
              onChange={e => setDistrictQuery(e.target.value)}
              placeholder="🔍 ابحث عن حي بالاسم"
              aria-label="ابحث عن حي بالاسم"
              type="text"
              inputMode="search"
              style={{
                width: "100%", boxSizing: "border-box", minHeight: 42,
                padding: "8px 12px", marginBottom: 8,
                border: "1.7px solid " + DC.border, borderRadius: 14,
                fontSize: 14, fontWeight: 700, fontFamily: "inherit",
                outline: "none", background: DC.bg, color: DC.text
              }}
            />
            {districtQuery && <button type="button" aria-label="مسح بحث الحي" onClick={() => setDistrictQuery("")} style={{ position: "absolute", insetInlineEnd: 6, top: "50%", transform: "translateY(-58%)", border: "none", background: "transparent", color: DC.muted, cursor: "pointer", fontWeight: 900, minWidth: 32, minHeight: 32, fontFamily: "inherit" }}>✕</button>}
            </div>}
            {(() => {
              const collapsed = activeDistrict !== "الكل" && !showAllDistricts;
              const q = collapsed ? "" : normalizeArabicSearch(districtQuery);
              const names = collapsed
                ? [activeDistrict]
                : filterDistricts.map(d => d.name)
                  .filter(name => !q || normalizeArabicSearch(name).includes(q))
                  .sort(byCountThenName(districtCounts));
              if (!names.length) {
                return <div style={S.textMuted11(DC)}>لا توجد أحياء مطابقة لبحثك <button type="button" onClick={() => setDistrictQuery("")} style={{ border: "none", background: "transparent", color: DC.primary, cursor: "pointer", fontWeight: 800, fontFamily: "inherit", padding: 4 }}>مسح البحث</button></div>;
              }
              return (
            <div style={mergeStyles(CC.filterWrap6, { maxHeight: collapsed ? "none" : 260, overflowY: "auto" })}>
              {[...(q ? [] : ["الكل"]), ...names].map(d => (
                <FilterPill
                  key={d}
                  DC={DC}
                  size="sm"
                  active={activeDistrict === d}
                  onClick={() => {
                    if (d === "الكل") {
                      if (activeDistrict !== "الكل" && !showAllDistricts) {
                        setDistrictQuery(""); setShowAllDistricts(true); return;
                      }
                      resetDistrictChain(); closeSheet(); return;
                    }
                    setShowAllDistricts(false);
                    setDistrictQuery("");
                    if (activeDistrict === d) { setActiveVillage("الكل"); closeSheet(); return; }
                    setActiveDistrict(d);
                    setActiveVillage("الكل");
                  }}
                >
                  {d === "الكل" ? "كل الأحياء" : d + countBadge(districtCounts, d)}
                </FilterPill>
              ))}
            </div>
              );
            })()}
          </>}
        </div>}

        {activeDistrict !== "الكل" && <div style={sx.s3(DC)}>
          <div style={S.textMuted11Strong(DC)}>القرى في {activeDistrict}</div>

          {loadingVillages && <div style={S.textMuted11(DC)}>⏳ جارٍ التحميل...</div>}
          {!loadingVillages && villagesError && <div style={sx.errorText}>⚠️ {villagesError}</div>}

          {!loadingVillages && !villagesError && filterVillages.length === 0 && (
            <div style={S.textMuted11(DC)}>لا توجد قرى في هذا الحي</div>
          )}

          {!loadingVillages && filterVillages.length > 0 && <>
            {filterVillages.length > 12 && <div style={{ position: "relative" }}>
            <input
              value={villageQuery}
              onChange={e => setVillageQuery(e.target.value)}
              placeholder="🔍 ابحث عن قرية بالاسم"
              aria-label="ابحث عن قرية بالاسم"
              type="text"
              inputMode="search"
              style={{
                width: "100%", boxSizing: "border-box", minHeight: 42,
                padding: "8px 12px", marginBottom: 8,
                border: "1.7px solid " + DC.border, borderRadius: 14,
                fontSize: 14, fontWeight: 700, fontFamily: "inherit",
                outline: "none", background: DC.bg, color: DC.text
              }}
            />
            {villageQuery && <button type="button" aria-label="مسح بحث القرية" onClick={() => setVillageQuery("")} style={{ position: "absolute", insetInlineEnd: 6, top: "50%", transform: "translateY(-58%)", border: "none", background: "transparent", color: DC.muted, cursor: "pointer", fontWeight: 900, minWidth: 32, minHeight: 32, fontFamily: "inherit" }}>✕</button>}
            </div>}
            {(() => {
              const q = normalizeArabicSearch(villageQuery);
              const names = filterVillages.map(v => v.name)
                .filter(name => !q || normalizeArabicSearch(name).includes(q))
                .sort(byCountThenName(villageCounts));
              if (!names.length) {
                return <div style={S.textMuted11(DC)}>لا توجد قرى مطابقة لبحثك <button type="button" onClick={() => setVillageQuery("")} style={{ border: "none", background: "transparent", color: DC.primary, cursor: "pointer", fontWeight: 800, fontFamily: "inherit", padding: 4 }}>مسح البحث</button></div>;
              }
              return (
            <div style={mergeStyles(CC.filterWrap6, { maxHeight: showAllDistricts ? 180 : 340, overflowY: "auto" })}>
              {[...(q ? [] : ["الكل"]), ...names].map(v => (
                <FilterPill
                  key={v}
                  DC={DC}
                  size="sm"
                  active={activeVillage === v}
                  onClick={() => {
                    if (v === "الكل" || activeVillage === v) {
                      setActiveVillage("الكل"); closeSheet(); return;
                    }
                    setActiveVillage(v);
                    closeSheet();
                  }}
                >
                  {v === "الكل" ? "كل القرى" : v + countBadge(villageCounts, v)}
                </FilterPill>
              ))}
            </div>
              );
            })()}
          </>}
        </div>}

        {/* تطبيق ومسح الموقع كله */}
        <div style={{ display: "flex", gap: 8, marginTop: 12, position: "sticky", bottom: 0, background: DC.white, paddingTop: 8, paddingBottom: 2, zIndex: 2 }}>
          {activeCity !== "الكل" && (
            <button type="button" onClick={togglePinLocation} aria-pressed={isCurrentPinned}
              title={isCurrentPinned ? "إلغاء تثبيت الموقع" : "تثبيت الموقع"}
              style={{
                flex: 1, minHeight: 46, borderRadius: 14,
                border: "1.7px solid " + (isCurrentPinned ? DC.primary : DC.border),
                background: isCurrentPinned ? DC.primarySoft : DC.bg,
                color: isCurrentPinned ? DC.primary : DC.text,
                fontSize: 14, fontWeight: 800, cursor: "pointer", fontFamily: "inherit"
              }}>{isCurrentPinned ? "📌 مثبت" : "📌 تثبيت"}</button>
          )}
          <button type="button" onClick={closeSheet} style={{
            flex: 2, minHeight: 46, borderRadius: 14, border: "none",
            background: DC.primaryStrong, color: "#fff", fontSize: 15,
            fontWeight: 800, cursor: "pointer", fontFamily: "inherit"
          }}>تطبيق ✓</button>
          {activeCity !== "الكل" && (
            <button type="button" onClick={() => { resetCityChain(); }} style={{
              flex: 1, minHeight: 46, borderRadius: 14,
              border: "1.7px solid " + DC.border, background: DC.bg,
              color: DC.text, fontSize: 14, fontWeight: 800,
              cursor: "pointer", fontFamily: "inherit"
            }}>مسح الموقع</button>
          )}
        </div>
      </div>}

      {/* السعر */}
      {activeSheet === "price" && <div style={{ direction: "rtl" }}>
        <div style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr 1fr 1fr",
          gap: 8, alignItems: "stretch", marginBottom: 12
        }}>
          {[["minPrice", "من"], ["maxPrice", "إلى"]].map(([key, label]) => (
            <input
              key={key}
              value={filters[key] || ""}
              onChange={e => setFilters(f => ({
                ...f,
                priceMode: "",
                [key]: normalizeNumericInput(e.target.value)
              }))}
              onBlur={() => setFilters(f => swapReversedRange(f, "minPrice", "maxPrice"))}
              placeholder={label}
              type="text"
              inputMode="numeric"
              style={{
                width: "100%", boxSizing: "border-box", minWidth: 0, minHeight: 48,
                padding: "9px 10px",
                border: "1.7px solid " + DC.border,
                borderRadius: 16,
                fontSize: 15, fontWeight: 800, fontFamily: "inherit",
                outline: "none", background: DC.bg, color: DC.text,
                direction: "ltr", textAlign: "center"
              }}
            />
          ))}

          {[["USD", "دولار"], ["SYP", "ليرة"]].map(([v, l]) => {
            const a = priceCurrency === v;
            return (
              <FilterPill
                key={v}
                DC={DC}
                size="block"
                minHeight={48}
                active={a}
                idleBorder="#E4EBF2"
                idleColor="#8EA0B5"
                idleBg={DC.bg}
                onClick={() => togglePriceCurrency(v)}
                style={{
                  borderRadius: 16,
                  fontSize: 14,
                  fontWeight: 900,
                  boxShadow: a ? "0 2px 8px rgba(26,74,46,0.10)" : "none"
                }}
              >
                {a ? "✓ " : ""}{l}
              </FilterPill>
            );
          })}
        </div>

        <div style={{ marginBottom: 10 }}>
          <FilterPill
            DC={DC}
            size="block"
            minHeight={42}
            idleBg={DC.bg}
            active={pricedOnly}
            onClick={togglePricedOnly}
            style={{
              width: "100%",
              borderRadius: 16,
              fontSize: 14,
              fontWeight: 900
            }}
          >
            {pricedOnly ? "✓ " : ""}إظهار فقط الإعلانات المذكور سعرها
          </FilterPill>
        </div>

        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
          gap: 7
        }}>
          {(priceCurrency === "SYP" ? PRICE_RANGES_SYP : PRICE_RANGES_USD).map(([mn, mx, l]) => {
            const activeRange = (filters.minPrice || "") === mn && (filters.maxPrice || "") === mx;
            return (
              <FilterPill
                key={l}
                DC={DC}
                size="range"
                dir="ltr"
                minHeight={38}
                idleBg={DC.bg}
                active={activeRange}
                onClick={() => {
                  // النطاق الجاهز يثبّت عملته حتى لا تختلط الليرة بالدولار.
                  setFilters(f => ({
                    ...f, priceMode: "", minPrice: mn, maxPrice: mx,
                    currency: priceCurrency === "SYP" ? "SYP" : "USD"
                  }));
                  closeSheet();
                }}
              >
                {l}
              </FilterPill>
            );
          })}
        </div>
      </div>}

      {/* المساحة */}
      {activeSheet === "area" && <div style={{ direction: "rtl" }}>
        <div style={{
          display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12
        }}>
          {[["minArea", "من"], ["maxArea", "إلى"]].map(([key, label]) => (
            <input
              key={key}
              value={filters[key] || ""}
              onChange={e => setFilters(f => ({ ...f, [key]: normalizeNumericInput(e.target.value) }))}
              onBlur={() => setFilters(f => swapReversedRange(f, "minArea", "maxArea"))}
              placeholder={label + " م²"}
              type="text"
              inputMode="numeric"
              style={{
                width: "100%", boxSizing: "border-box", minWidth: 0, minHeight: 48,
                padding: "9px 12px",
                border: "1.7px solid " + DC.border,
                borderRadius: 16,
                fontSize: 15, fontWeight: 800, fontFamily: "inherit",
                outline: "none", background: DC.bg, color: DC.text,
                direction: "ltr", textAlign: "center"
              }}
            />
          ))}
        </div>

        <div style={{
          display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 7
        }}>
          {AREA_RANGES.map(([mn, mx, l]) => {
            const activeRange = (filters.minArea || "") === mn && (filters.maxArea || "") === mx;
            return (
              <FilterPill
                key={l}
                DC={DC}
                size="range"
                dir="ltr"
                minHeight={38}
                idleBg={DC.bg}
                active={activeRange}
                onClick={() => {
                  setFilters(f => ({ ...f, minArea: mn, maxArea: mx }));
                  closeSheet();
                }}
              >
                {l}
              </FilterPill>
            );
          })}
        </div>
      </div>}

      {/* الغرف */}
      {activeSheet === "beds" && <div style={S.gap8}>
        {BEDS_OPTIONS.map(([v, l]) => {
          const a = (filters.beds || "الكل") === v;
          return (
            <FilterPill
              key={v}
              DC={DC}
              size="block"
              flex
              active={a}
              showCheck
              idleBg={DC.bg}
              onClick={() => { setFilters(f => ({ ...f, beds: v })); closeSheet(); }}
              style={{ textAlign: "center" }}
            >
              {l}
            </FilterPill>
          );
        })}
      </div>}

      {/* الطابق (متعدد) */}
      {activeSheet === "floor" && <div style={{ direction: "rtl" }}>
        <div style={{
          display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 7
        }}>
          {FLOOR_OPTIONS.map(([v, l]) => {
            const a = v === "الكل" ? floorList.length === 0 : floorList.includes(v);
            return (
              <FilterPill
                key={v}
                DC={DC}
                size="range"
                minHeight={42}
                idleBg={DC.bg}
                active={a}
                showCheck
                onClick={() => {
                  if (v === "الكل") { setFilters(f => ({ ...f, floor: [] })); return; }
                  setFilters(f => ({ ...f, floor: toggleInArray(toArray(f.floor), v) }));
                }}
                style={{ fontSize: 13 }}
              >
                {l}
              </FilterPill>
            );
          })}
        </div>
        {hasFloorFilter && <ApplyButton count={floorList.length} onClick={closeSheet} DC={DC} />}
      </div>}

      {/* الجهة (متعدد) */}
      {activeSheet === "facing" && <div>
        <div style={CC.filterWrap6}>
          {FACING_OPTIONS.map(v => {
            const a = v === "الكل" ? facingList.length === 0 : facingList.includes(v);
            return (
              <FilterPill
                key={v}
                DC={DC}
                size="md"
                active={a}
                showCheck
                onClick={() => {
                  if (v === "الكل") { setFilters(f => ({ ...f, facing: [] })); return; }
                  setFilters(f => ({ ...f, facing: toggleInArray(toArray(f.facing), v) }));
                }}
              >
                {v}
              </FilterPill>
            );
          })}
        </div>
        {hasFacingFilter && <ApplyButton count={facingList.length} onClick={closeSheet} DC={DC} />}
      </div>}

      {/* الطابو */}
      {activeSheet === "ownership" && <div style={CC.filterWrap7}>
        {OWNERSHIP_OPTIONS.map(([v, l]) => {
          const a = (filters.ownership || "الكل") === v;
          return (
            <FilterPill
              key={v}
              DC={DC}
              size="md"
              active={a}
              showCheck
              bg={DC.primarySoft}
              idleColor={DC.text}
              onClick={() => {
                setFilters(f => ({ ...f, ownership: v === "الكل" ? "" : v }));
                closeSheet();
              }}
            >
              {l}
            </FilterPill>
          );
        })}
      </div>}

      {/* الفرز */}
      {activeSheet === "sort" && <div style={CC.filterColumn6}>
        {SORT_OPTIONS.map(([v, l]) => {
          const a = (filters.sortBy || "newest") === v;
          return (
            <FilterPill
              key={v}
              DC={DC}
              size="lg"
              fullWidth
              idleBg={DC.bg}
              active={a}
              rightSlot={a ? <span>✓</span> : null}
              onClick={() => { setFilters(f => ({ ...f, sortBy: v })); closeSheet(); }}
            >
              {l}
            </FilterPill>
          );
        })}
      </div>}

      {/* الأبحاث المحفوظة */}
      {activeSheet === "saved" && <div>
        {savedSearches.length === 0
          ? <div style={sx.s9(DC)}>لا توجد أبحاث محفوظة</div>
          : <div style={sx.s10}>
              {savedSearches.map(s => {
                const slabel = [
                  typeArabicOrNull(s.type),
                  s.category && s.category !== "الكل" ? categoryDisplayLabel(s.category) : null,
                  s.city && s.city !== "الكل" ? s.city : null,
                  s.district ? s.district : null
                ].filter(Boolean).join(" · ");

                const isActive = activeSearchId === s.id;

                return (
                  <div key={s.id} style={CC.savedSearchRow(DC, isActive)}>
                    <div
                      style={CC.savedSearchText}
                      onClick={() => {
                        setActiveSearchId(s.id);
                        setTimeout(() => setActiveSearchId(null), 1200);

                        if (s.city && s.city !== "الكل") setActiveCity(s.city);
                        else setActiveCity("الكل");

                        if (s.district) setActiveDistrict(s.district);
                        else setActiveDistrict("الكل");

                        setActiveVillage("الكل");

                        // يتعامل مع sell/rent/lease/want_* بشكل موحد
                        setActiveType(s.type ? normalizeStoredActiveType(s.type) : "الكل");

                        // البحث المحفوظ: استبدال كامل للحالة، لا يرث فلاتر «مزيد» الحالية.
                        setFilters({
                          category: s.category || "الكل",
                          minPrice: s.min_price || "",
                          maxPrice: s.max_price || "",
                          currency: s.currency || "الكل",
                          pricedOnly: false,
                          priceMode: "",
                          minArea: s.min_area || "",
                          maxArea: s.max_area || "",
                          floor: toArray(s.floor),
                          facing: toArray(s.facing),
                          beds: s.beds || "الكل",
                          ownership: s.ownership_type || "",
                          condition: "",
                          finishing: "",
                          elevator: "",
                          parking: "",
                          furnished: "",
                          heating: "",
                          sortBy: "newest",
                          _newOnly: false
                        });

                        closeSheet();
                      }}
                    >
                      <div style={CC.savedSearchTitle(DC)}>
                        {isActive ? "✓ " : "⭐ "}{s.query || slabel || "بحث محفوظ"}
                      </div>
                      {slabel && <div style={S.textMuted11(DC)}>{slabel}</div>}
                    </div>

                    <div
                      onClick={async () => {
                        const newNotif = !s.notif;
                        setSavedSearches(p => p.map(x => x.id === s.id ? { ...x, notif: newNotif } : x));
                        // مفتاح النجمة يفعّل/يوقف التنبيه نفسه في alerts،
                        // وإعادة تشغيل منتهٍ تجدّده بمدة الإعدادات.
                        if (newNotif && s.expires_at && new Date(s.expires_at) <= new Date()) {
                          await renewAlert({ id: s.id });
                        } else {
                          await setAlertStatus({ id: s.id }, newNotif ? "active" : "paused");
                        }
                      }}
                      style={CC.toggleSwitch(DC, s.notif)}
                    >
                      <div style={CC.toggleKnob(s.notif)} />
                    </div>

                    {savedOpenSource !== "mini" && (
                      <button
                        onClick={async e => {
                          e.stopPropagation();
                          setSavedSearches(p => p.filter(x => x.id !== s.id));
                          await deleteAlert({ id: s.id });
                        }}
                        style={CC.deleteSavedSearch(DC)}
                      >✕</button>
                    )}
                  </div>
                );
              })}
            </div>}
      </div>}

      {/* المزيد */}
      {activeSheet === "more" && <div style={sx.s11}>
        {[
          ["condition", "حالة العقار", ["الكل", ...filterOpts.condition]],
          ["finishing", "الإكساء", ["الكل", ...filterOpts.finishing]]
        ].map(([key, title, opts]) => (
          <div key={key} style={{ marginBottom: 12 }}>
            <div style={mergeStyles(S.textMuted11(DC), { fontWeight: 800, marginBottom: 6 })}>
              {title}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {opts.map(v => {
                const a = (filters[key] || "الكل") === v;
                return (
                  <FilterPill
                    key={v}
                    DC={DC}
                    size="sm"
                    active={a}
                    showCheck
                    bg={DC.primarySoft}
                    idleColor={DC.text}
                    onClick={() => setFilters(f => ({ ...f, [key]: v === "الكل" ? "" : v }))}
                  >
                    {v}
                  </FilterPill>
                );
              })}
            </div>
          </div>
        ))}

        {MORE_BOOLEAN_FIELDS.map(([key, title]) => {
          const opts = key === "heating" ? ["الكل", ...filterOpts.heating]
            : key === "furnished" ? ["الكل", ...filterOpts.furnished]
            : ["الكل", "يوجد", "لا يوجد"];

          return (
            <div key={key} style={S.mb10}>
              <div style={sx.s15(DC)}>{title}</div>
              <div style={{ display: "flex", gap: 5 }}>
                {opts.map(v => {
                  const a = (filters[key] || "الكل") === v;
                  return (
                    <FilterPill
                      key={v}
                      DC={DC}
                      size="xs"
                      flex
                      active={a}
                      showCheck
                      bg={DC.primarySoft}
                      idleColor={DC.text}
                      onClick={() => setFilters(f => ({ ...f, [key]: v === "الكل" ? "" : v }))}
                      style={{ borderRadius: 10, textAlign: "center", padding: "7px 4px" }}
                    >
                      {v}
                    </FilterPill>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>}
    </div>}

    <div style={{ ...CC.filterFooter(DC), justifyContent: "flex-start" }}>
      {/* المفضلة والملونة وجديد ثابتة، والفئات والتقويم يمرَّران بجانبها */}
      <div style={{
        display: "flex",
        alignItems: "center",
        gap: 7,
        flexWrap: "nowrap",
        maxWidth: "100%",
        width: "100%"
      }}>
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: 7,
          flexWrap: "nowrap",
          flexShrink: 0
        }}>
        {user && (
          <button
            type="button"
            title="المحفوظة"
            aria-label="المحفوظة"
            onClick={() => openSavedSheet("mini")}
            style={{
              width: 28,
              height: 28,
              borderRadius: 9,
              border: activeSheet === "saved" ? "2px solid " + DC.gold : "1px solid " + DC.border,
              background: activeSheet === "saved" ? DC.goldSoft : DC.white,
              color: DC.gold,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 0,
              cursor: "pointer",
              fontSize: 15,
              flexShrink: 0,
              boxShadow: activeSheet === "saved" ? "0 2px 6px rgba(0,0,0,.08)" : "none"
            }}
          >
            ⭐
          </button>
        )}

        <TypeDots activeType={activeType} setActiveType={setActiveType} DC={DC} />

        {showQuickFilters && (
          <NewSquare filters={filters} setFilters={setFilters} DC={DC} />
        )}
        </div>

        <div style={{
          display: "flex",
          alignItems: "center",
          gap: 7,
          flexWrap: "nowrap",
          overflowX: "auto",
          scrollbarWidth: "none",
          flex: 1,
          minWidth: 0
        }}>
          {showQuickFilters && (
            <CategorySquares
              activeType={activeType}
              setActiveType={setActiveType}
              filters={filters}
              setFilters={setFilters}
              homeTypes={homeTypes}
              DC={DC}
            />
          )}

          {showQuickFilters && showHirftiSquare && <HirftiSquare filters={filters} setFilters={setFilters} DC={DC} />}

          {extraRight}

          <ListingsCalendarButton DC={DC} />
        </div>
      </div>
    </div>
  </div>;
}

export { FilterBar };
