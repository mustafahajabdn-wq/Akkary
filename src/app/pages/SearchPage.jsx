import React, { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { C } from "../../shared/constants/colors.js";
import { cities } from "../../shared/utils/geo.js";
import { IslamicPattern, Wave } from "../../shared/components/icons.jsx";
import { ListingCard } from "../../shared/components/common/ListingCard.jsx";
import { BackButton } from "../../shared/components/common/BackButton.jsx";
import { LoadMoreButton } from "../../shared/components/common/LoadMoreButton.jsx";
import { searchListings, getAllDistrictNames } from "../services/searchService.js";
import { getCurrentUserId } from "../services/authService.js";
import { findSavedSearchByQuery, insertSavedSearch } from "../services/savedSearchService.js";
import { S, mergeStyles } from "../../shared/styles/primitives.js";
import { trackSearch } from "../../shared/services/metaPixel.js";
import { trackVisitorSearch } from "../../shared/services/visitorAnalytics.js";
import { getCategoryTypeQueryText } from "../../shared/seo/categoryTypeSlugs.js";
import { normalizeCategoryGroup } from "../../shared/utils/categoryGroups.js";

// ══════════════════════════════════════════════════════════════
//  ثوابت وخرائط
// ══════════════════════════════════════════════════════════════

const AR = "٠١٢٣٤٥٦٧٨٩";
const WE = "0123456789";

// تصحيح أخطاء شائعة في المدن
const CITY_CORRECTIONS = {
  "ريف الشام": "ريف دمشق",
  "دمشك": "دمشق",
  "الشام": "دمشق",
  "شام": "دمشق",
  "لاذقيه": "اللاذقية",
  "لاذقية": "اللاذقية",
  "اللاذقيه": "اللاذقية",
  "حماه": "حماة",
  "ديرالزور": "دير الزور",
  "سويداء": "السويداء",
  "ادلب": "إدلب",
  "إدلب": "إدلب",
  "قنيطره": "القنيطرة",
  "حسكه": "الحسكة",
  "رقه": "الرقة"
};
const CATEGORIES = {
  // «بيت» و«منزل» بمعنى «شقة» بسوريا؛ «بيت عربي» وحده فئة مختلفة.
  "شقة": ["شقه", "شقة", "شقق", "بيت", "بيوت", "منزل", "منازل", "ستوديو", "استوديو"],
  "بيت عربي": ["بيت عربي", "دار عربي", "بيت عربي قديم"],
  "فيلا": ["فيلا", "فلل", "قصر"],
  "فيلا-مزرعة": ["فيلا مزرعه", "فيلا مزرعة"],
  "أرض سكنية": ["ارض سكنيه", "أرض سكنية", "قطعه سكنيه", "ارض سكني"],
  "أرض زراعية": ["ارض زراعيه", "أرض زراعية", "ارض زراعي"],
  "محل تجاري": ["محل", "دكان", "محل تجاري"],
  "مكتب": ["مكتب", "مكاتب"],
  "مستودع": ["مستودع", "مخزن"],
  "شاليه": ["شاليه", "استراحه", "استراحة"],
  "مزرعة": ["مزرعه", "مزرعة"]
};
const LISTING_TYPES = {
  sell: ["للبيع", "بيع", "اشتري", "يبيع", "شراء"],
  rent: ["للايجار", "للإيجار", "ايجار", "إيجار", "للاستئجار", "يؤجر", "استئجار"]
};
const FEATURES = {
  elevator: ["مصعد", "اصنصير", "اسانصير", "أصنصير"],
  parking: ["كراج", "موقف", "موقف سيارات", "مراب", "مرآب", "باركينج"],
  pool: ["مسبح", "سباحه", "حوض سباحه"],
  solar: ["طاقه شمسيه", "طاقة شمسية", "الواح شمسيه", "ألواح شمسية"],
  compound: ["كمباوند", "مجمع سكني", "مجمع"],
  intercom: ["انترفون", "انتركم", "جرس", "إنتركم"],
  security: ["حراسه", "حراسة", "امن", "أمن", "كاميرات"],
  balcony: ["بلكون", "بلكونه", "بلكونة", "شرفه", "شرفة", "شرفات", "برندا", "برنده"],
  terrace: ["تراس", "سطح خاص", "روف", "سطح"],
  furnished_yes: ["مفروش", "مفروشه", "مع العفش", "مع فرش", "مع الاثاث", "مع الأثاث", "نصف مفروش"],
  furnished_no: ["غير مفروش", "غير مفروشه", "بدون فرش", "فارغ", "بدون اثاث"],
  heating_central: ["تدفئه مركزيه", "تدفئة مركزية", "مركزيه", "مركزية"],
  heating_diesel: ["مدفاه ديزل", "مدفأة ديزل", "ديزل"],
  heating_gas: ["مدفاه غاز", "مدفأة غاز", "غاز"],
  heating_electric: ["تدفئه كهرباء", "تدفئة كهربائية", "كهرباء"],
  cond_ready: ["جاهز", "جاهز للسكن", "جاهزه للسكن", "خالي", "تسليم فوري"],
  cond_shell: ["على العضم", "عالعضم", "بدون اكساء", "بدون إكساء", "هيكل"],
  cond_construction: ["قيد الانشاء", "قيد الإنشاء", "تحت الإنشاء", "قيد الإكساء"],
  cond_rented: ["مؤجر", "مأجور", "مستأجر"],
  cond_occupied: ["مسكون", "مسكونه"],
  finish_super: ["سوبر ديلوكس", "سوبر", "ديلوكس deluxe"],
  finish_deluxe: ["ديلوكس", "deluxe"],
  finish_luxury: ["فاخر", "فاخره", "راقي"],
  finish_first: ["نخب اول", "درجة أولى", "ممتاز"],
  finish_modern: ["حديث", "عصري", "مودرن"],
  finish_normal: ["عادي", "متوسط"],
  kitchen_closed: ["مطبخ مغلق", "مطبخ منفصل"],
  kitchen_open: ["مطبخ امريكي", "مطبخ أمريكي", "مطبخ مفتوح", "اوبن سبيس"],
  kitchen_any: ["مطبخ"],
  dir_east: ["شرقي", "شرقيه", "جهة الشرق"],
  dir_west: ["غربي", "غربيه", "جهة الغرب"],
  dir_north: ["شمالي", "شماليه", "جهة الشمال"],
  dir_south: ["جنوبي", "جنوبيه", "قبلي", "جهة الجنوب"],
  multi_facade: ["ثلاث واجهات", "اربع واجهات", "3 واجهات", "4 واجهات"],
  view_open: ["اطلاله مفتوحه", "اطلالة مفتوحة", "اطلاله", "اطلالة", "منظر جميل"],
  own_green: ["طابو اخضر", "طابو أخضر", "طابو نظامي اخضر"],
  own_legal: ["طابو نظامي", "نظامي", "مرخص", "رخصة"],
  own_notary: ["كاتب عدل", "وكاله غير قابله للعزل", "وكالة غير قابلة للعزل"],
  own_court: ["حكم محكمه", "حكم محكمة"],
  own_share: ["سهم", "اسهم", "أسهم", "اكتتاب"],
  price_negotiable: ["قابل للتفاوض", "قابل", "نقاش", "بزار", "تفاوض"]
};

const FEATURE_LABELS = {
  elevator: "مصعد", parking: "موقف سيارات", pool: "مسبح", solar: "طاقة شمسية",
  compound: "مجمع سكني", intercom: "إنتركم", security: "حراسة", balcony: "بلكون",
  terrace: "تراس", furnished_yes: "مفروش", furnished_no: "غير مفروش",
  heating_central: "تدفئة مركزية", heating_diesel: "تدفئة ديزل", heating_gas: "تدفئة غاز",
  heating_electric: "تدفئة كهرباء", cond_ready: "جاهز للسكن", cond_shell: "على العضم",
  cond_construction: "قيد الإنشاء", cond_rented: "مؤجر", cond_occupied: "مسكون",
  finish_super: "سوبر ديلوكس", finish_deluxe: "ديلوكس", finish_luxury: "إكساء فاخر",
  finish_first: "نخب أول", finish_modern: "إكساء حديث", finish_normal: "إكساء عادي",
  kitchen_closed: "مطبخ مغلق", kitchen_open: "مطبخ مفتوح", kitchen_any: "مطبخ",
  dir_east: "شرقي", dir_west: "غربي", dir_north: "شمالي", dir_south: "جنوبي",
  multi_facade: "واجهات متعددة", view_open: "إطلالة مفتوحة", own_green: "طابو أخضر",
  own_legal: "طابو نظامي", own_notary: "كاتب عدل", own_court: "حكم محكمة",
  own_share: "أسهم", price_negotiable: "قابل للتفاوض"
};

// نوادي النفي
const NEG_PREFIXES = ["بدون", "بلا", "غير", "ليس", "مافي", "ما في", "ما فيه", "بدون ما", "لا يوجد", "لا"];

// مؤشرات النية
const INTENT_MARKERS = ["ابحث عن", "اريد", "أريد", "دور على", "فتش على", "بدي", "محتاج", "عندي استفسار عن"];

function decodeAreaSlug(value = "") {
  try {
    return decodeURIComponent(String(value || ""))
      .replace(/-/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  } catch {
    return String(value || "")
      .replace(/-/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
}

function buildAreaQueryFromPath(pathname = "") {
  const parts = String(pathname || "").split("/").filter(Boolean);
  if (parts[0] !== "real-estate") return "";

  const city = decodeAreaSlug(parts[1]);
  const district = decodeAreaSlug(parts[2]);
  const categoryQuery = getCategoryTypeQueryText(parts[3]);

  if (!city) return "";
  const locationText = district ? `${district} ${city}` : city;
  return categoryQuery ? `${categoryQuery} في ${locationText}` : district ? `عقارات في ${locationText}` : `عقارات في ${city}`;
}

// ══════════════════════════════════════════════════════════════
//  دوال التطبيع
// ══════════════════════════════════════════════════════════════

function nd(s = "") {
  return s.replace(/[٠-٩]/g, d => WE[AR.indexOf(d)] || d);
}
function norm(s = "") {
  let x = nd(String(s)).toLowerCase();
  // فواصل الآلاف تُحذف، والفاصلة/النقطة العشرية تبقى حتى لا تصبح 1.5 مليون = 5 ملايين.
  x = x.replace(/(\d),(?=\d{3}(?:\D|$))/g, "$1").replace(/(\d),(?=\d{3}(?:\D|$))/g, "$1");
  x = x.replace(/(\d)[.,](\d)/g, "$1.$2");
  return x.replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/[^\w\s\u0600-\u06FF.]/g, " ").replace(/\.(?=\s|$)/g, " ").replace(/\s+/g, " ").trim();
}
function has(text, phrases) {
  return phrases.some(p => text.includes(norm(p)));
}
function tokenize(text = "") {
  return norm(text).split(" ").filter(t => t.length > 1);
}
function buildBlob(l) {
  return norm([l.title, l.description, l.category, l.type, l.city, l.district, l.village, l.ownership, l.furnished, l.heating, l.condition, l.finishing, l.kitchen, l.facing_dir, l.zone_class, l.water_source, l.location_detail, l.warehouse_type, l.shop_location].filter(Boolean).join(" "));
}

// ══════════════════════════════════════════════════════════════
//  دوال الاستخراج مع دعم المجالات والنفي
// ══════════════════════════════════════════════════════════════

// يعيد { min, max, exact } — null يعني غير محدد
// وحدة المساحة يجب أن تنتهي عند مسافة أو نهاية النص، حتى لا تُقرأ «م» في «مليون»
// مساحةً، ولا تعتمد على \b لأنها حدّ ASCII لا يعمل بعد الحروف العربية.
const AREA_UNIT = "(?:متر مربع|متر|م2|م)(?=$|\\s)";
const AREA_PATTERNS = [
  new RegExp(`بين\\s*(\\d+(?:\\.\\d+)?)\\s*(?:${AREA_UNIT})?\\s*(?:و|الى|حتى)\\s*(\\d+(?:\\.\\d+)?)\\s*${AREA_UNIT}`),
  new RegExp(`(?:اكثر من|فوق|على الاقل)\\s*(\\d+(?:\\.\\d+)?)\\s*${AREA_UNIT}`),
  new RegExp(`(?:اقل من|تحت|حتى)\\s*(\\d+(?:\\.\\d+)?)\\s*${AREA_UNIT}`),
  new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${AREA_UNIT}`)
];
const WRITTEN_NUMBERS = {
  "واحد": 1, "واحدة": 1, "واحده": 1, "اثنين": 2, "اثنتين": 2, "تنين": 2, "تنتين": 2,
  "ثلاث": 3, "ثلاثة": 3, "ثلاثه": 3, "اربع": 4, "أربع": 4, "اربعة": 4, "أربعة": 4, "اربعه": 4,
  "خمس": 5, "خمسة": 5, "خمسه": 5, "ست": 6, "ستة": 6, "سته": 6,
  "سبع": 7, "سبعة": 7, "سبعه": 7, "ثمان": 8, "ثمانية": 8, "ثمانيه": 8,
  "تسع": 9, "تسعة": 9, "تسعه": 9, "عشر": 10, "عشرة": 10, "عشره": 10
};
function normalizeWrittenNumbers(text = "") {
  let x = nd(String(text));
  x = x.replace(/غرفتين/g, "2 غرف").replace(/حمامين/g, "2 حمام")
       .replace(/دونمين/g, "2 دونم").replace(/مترين/g, "2 متر");
  const words = Object.keys(WRITTEN_NUMBERS).sort((a, b) => b.length - a.length).join("|");
  x = x.replace(new RegExp(`(^|\\s)(${words})\\s+(غرف|غرفة|حمام|حمامات|متر|دونم|طابق)(?=$|\\s)`, "g"),
    (m, pre, word, unit) => `${pre}${WRITTEN_NUMBERS[word]} ${unit}`);
  // الدونم 1000 م²
  x = x.replace(/(\d+(?:\.\d+)?)\s*دونم(?=$|\s)/g, (m, v) => `${Number(v) * 1000} متر`);
  return x;
}
function extractArea(text) {
  const n = norm(normalizeWrittenNumbers(text));
  let m = n.match(AREA_PATTERNS[0]);
  if (m) return { min: +m[1], max: +m[2], exact: null, minExclusive: false, maxExclusive: false };
  const lower = n.match(/(اكثر من|فوق|على الاقل)\s*(\d+(?:\.\d+)?)\s*(?:متر مربع|متر|م2|م)(?=$|\s)/);
  const upper = n.match(/(اقل من|تحت|حتى)\s*(\d+(?:\.\d+)?)\s*(?:متر مربع|متر|م2|م)(?=$|\s)/);
  if (lower || upper) return {
    min: lower ? +lower[2] : null,
    max: upper ? +upper[2] : null,
    exact: null,
    minExclusive: !!lower && lower[1] !== "على الاقل",
    maxExclusive: !!upper && upper[1] !== "حتى"
  };
  m = n.match(/(?:مساحتها|مساحته|المساحة|مساحة)\s*(\d+(?:\.\d+)?)(?:\s*(?:متر مربع|متر|م2|م))?(?=$|\s)/);
  if (m) return { min: null, max: null, exact: +m[1], minExclusive: false, maxExclusive: false };
  m = n.match(AREA_PATTERNS[3]);
  if (m) return { min: null, max: null, exact: +m[1], minExclusive: false, maxExclusive: false };
  return { min: null, max: null, exact: null, minExclusive: false, maxExclusive: false };
}
function removeAreaPhrases(text) {
  let n = norm(normalizeWrittenNumbers(text));
  n = n.replace(/(?:مساحتها|مساحته|المساحة|مساحة)\s*\d+(?:\.\d+)?(?:\s*(?:متر مربع|متر|م2|م))?(?=$|\s)/g, " ");
  for (const pattern of AREA_PATTERNS) {
    n = n.replace(new RegExp(pattern.source, "g"), " ");
  }
  return n.replace(/\s+/g, " ").trim();
}
function extractRooms(text) {
  const n = norm(normalizeWrittenNumbers(text));
  let m = n.match(/(?:بين\s*)?(\d+)\s*(?:و|الى|حتى)\s*(\d+)\s*(?:غرف|غرفه|اوض|اوضه)/);
  if (m) return { min: +m[1], max: +m[2], exact: null, minExclusive: false, maxExclusive: false };
  const lower = n.match(/(اكثر من|فوق|على الاقل)\s*(\d+)\s*(?:غرف|غرفه|اوض|اوضه)/);
  const upper = n.match(/(اقل من|تحت|حتى)\s*(\d+)\s*(?:غرف|غرفه|اوض|اوضه)/);
  if (lower || upper) return {
    min: lower ? +lower[2] : null,
    max: upper ? +upper[2] : null,
    exact: null,
    minExclusive: !!lower && lower[1] !== "على الاقل",
    maxExclusive: !!upper && upper[1] !== "حتى"
  };
  m = n.match(/(\d+)\s*(?:غرف|غرفه|اوض|اوضه)/);
  if (m) return { min: null, max: null, exact: +m[1], minExclusive: false, maxExclusive: false };
  return { min: null, max: null, exact: null, minExclusive: false, maxExclusive: false };
}
function extractBaths(text) {
  const m = norm(normalizeWrittenNumbers(text)).match(/(\d+)\s*(?:حمام|حمامات|دورات مياه)/);
  return m ? +m[1] : null;
}
function extractFloor(text) {
  const n = norm(text);
  if (/(?:طابق|الدور)\s*(?:ارضي|الأرضي)/.test(n)) return 0;
  const words = { اول: 1, الاول: 1, تاني: 2, ثاني: 2, الثاني: 2, تالت: 3, ثالث: 3, الثالث: 3, رابع: 4, الخامس: 5, خامس: 5, سادس: 6, سابع: 7, ثامن: 8, تاسع: 9, عاشر: 10 };
  for (const [w, v] of Object.entries(words)) if (n.includes(`طابق ${w}`) || n.includes(`الدور ${w}`)) return v;
  const m = n.match(/(?:طابق|الدور)\s*(\d+)/);
  if (m) return +m[1];
  if (/(?:اخر طابق|آخر طابق|الاخير|الأخير)/.test(n)) return 99; // رمز الطابق الأخير
  return null;
}
function priceUnitMultiplier(token = "") {
  const n = norm(token);
  if (/(?:مليار|مليارات)(?=$|\s)/.test(n)) return 1_000_000_000;
  if (/(?:مليون|ملايين)(?=$|\s)/.test(n) || /\dم$/.test(n) || /(?:^|\s)م$/.test(n)) return 1_000_000;
  if (/(?:الف|k|ك)(?=$|\s)/.test(n)) return 1000;
  return 1;
}
function parseNumberWithUnit(token, inheritedMultiplier = 1) {
  const n = norm(token);
  const m = n.match(/(\d+(?:\.\d+)?)/);
  if (!m) return null;
  const value = +m[1];
  const multiplier = priceUnitMultiplier(n);
  if (multiplier !== 1) return value * multiplier;
  if (inheritedMultiplier !== 1) return value * inheritedMultiplier;
  return value >= 1000 ? value : null;
}
function extractPrice(text) {
  // أرقام المساحة والهاتف والأسهم والسنوات ليست أسعاراً.
  const n = removeAreaPhrases(text)
    .replace(/0\d{3,}/g, " ")
    .replace(/\d+(?:\.\d+)?\s*(?:سهم|اسهم)(?=$|\s)/g, " ")
    .replace(/(?:^|\s)(?:19|20)\d{2}(?=$|\s)/g, " ");
  const token = "([0-9]+(?:\\.[0-9]+)?\\s*(?:مليار|مليارات|مليون|ملايين|الف|k|ك|م)?)";
  let m = n.match(new RegExp(`بين\\s*${token}\\s*(?:و|الى|حتى)\\s*${token}`));
  if (m) {
    const minMultiplier = priceUnitMultiplier(m[1]);
    const maxMultiplier = priceUnitMultiplier(m[2]);
    return {
      min: parseNumberWithUnit(m[1], maxMultiplier),
      max: parseNumberWithUnit(m[2], minMultiplier),
      exact: null, minExclusive: false, maxExclusive: false
    };
  }
  const lower = n.match(new RegExp(`(اكثر من|فوق|على الاقل)\\s*${token}`));
  const upper = n.match(new RegExp(`(اقل من|تحت|حتى)\\s*${token}`));
  if (lower || upper) return {
    min: lower ? parseNumberWithUnit(lower[2]) : null,
    max: upper ? parseNumberWithUnit(upper[2]) : null,
    exact: null,
    minExclusive: !!lower && lower[1] !== "على الاقل",
    maxExclusive: !!upper && upper[1] !== "حتى"
  };
  const withUnit = n.match(new RegExp(token));
  if (withUnit && priceUnitMultiplier(withUnit[1]) !== 1) {
    return { min: null, max: null, exact: parseNumberWithUnit(withUnit[1]), minExclusive: false, maxExclusive: false };
  }
  const plain = n.match(/\d{4,}(?:\.\d+)?/);
  return { min: null, max: null, exact: plain ? +plain[0] : null, minExclusive: false, maxExclusive: false };
}
function detectCurrency(text) {
  if (/دولار|usd|\$/i.test(String(text))) return "USD";
  if (/ليره|syp/i.test(norm(text))) return "SYP";
  return null;
}
function normalizeCurrency(value) {
  const n = norm(value || "");
  if (n === "usd" || n.includes("دولار") || String(value).includes("$")) return "USD";
  if (n === "syp" || n.includes("ليره")) return "SYP";
  return null;
}
function stripIntent(text) {
  let x = text;
  INTENT_MARKERS.forEach(p => { x = x.replace(new RegExp(p, "gi"), " "); });
  return x.trim();
}
function extractCategories(text) {
  const n = norm(text);
  const found = Object.entries(CATEGORIES).filter(([, syns]) => has(n, syns)).map(([cat]) => cat);
  // «بيت عربي» وحده لا يعني «شقة»؛ كلمة «بيت» فيه جزء من اسم الفئة.
  // لا تبقى «شقة» معه إلا إن ذُكرت صراحة أو ذُكر «منزل» منفصلاً.
  if (found.includes("بيت عربي") && found.includes("شقة")) {
    const rest = n.replace(/بيت عربي( قديم)?/g, " ").replace(/دار عربي/g, " ");
    if (!has(rest, CATEGORIES["شقة"])) return found.filter(cat => cat !== "شقة");
  }
  return found;
}
function isNegatedBefore(text, idx) {
  const before = text.slice(0, idx).trim();
  if (!before) return false;
  const tokens = before.split(/\s+/).map(t => t.length > 2 && t.startsWith("و") ? t.slice(1) : t);
  const negPhrases = NEG_PREFIXES.map(norm).filter(Boolean).sort((a, b) => b.length - a.length);
  // النفي يلتصق بالميزة التالية له مباشرة، أو تفصله كلمات وصل قصيرة فقط
  // («بدون وجود مصعد»). هكذا لا تنفي «بدون» في «بدون مصعد مع بلكون» البلكون،
  // ولا تُقرأ «لا» داخل «فيلا» نفياً لأن المقارنة على كلمات كاملة.
  const connectors = new Set(["وجود", "فيه", "فيها", "في", "يكون", "تكون", "به", "بها"]);
  for (const phrase of negPhrases) {
    const phraseTokens = phrase.split(/\s+/);
    for (let gap = 0; gap <= 2; gap++) {
      const end = tokens.length - gap;
      const start = end - phraseTokens.length;
      if (start < 0) continue;
      if (tokens.slice(start, end).join(" ") !== phrase) continue;
      if (tokens.slice(end).every(t => connectors.has(t))) return true;
    }
  }
  return false;
}
function extractFeatures(text) {
  const n = norm(text);
  const events = {};
  for (const [key, syns] of Object.entries(FEATURES)) {
    syns.forEach(syn => {
      const sn = norm(syn);
      if (!sn) return;
      let idx = n.indexOf(sn);
      while (idx !== -1) {
        const neg = isNegatedBefore(n, idx);
        if (!events[key] || idx >= events[key].idx) events[key] = { idx, neg };
        idx = n.indexOf(sn, idx + sn.length);
      }
    });
  }
  const inc = {}, exc = {};
  for (const [key, event] of Object.entries(events)) {
    if (event.neg) exc[key] = true; else inc[key] = true;
  }
  // ميزات متناقضة أو متداخلة لا تُطلب معاً بصيغة AND مستحيلة:
  if (inc.furnished_yes && inc.furnished_no) { delete inc.furnished_yes; delete inc.furnished_no; }
  if (inc.finish_super) delete inc.finish_deluxe;
  if (inc.own_green) delete inc.own_share;
  if (inc.kitchen_open || inc.kitchen_closed) delete inc.kitchen_any;
  return { included: inc, excluded: exc };
}

// تصحيح المدينة
function correctCity(text) {
  const n = norm(text);
  // الأطول أولاً حتى يسبق «ريف الشام» كلمة «الشام».
  const entries = Object.entries(CITY_CORRECTIONS).sort((a, b) => norm(b[0]).length - norm(a[0]).length);
  for (const [wrong, correct] of entries) {
    if (n.includes(norm(wrong))) return correct;
  }
  return null;
}
function detectListingTypes(text) {
  const n = norm(text);
  const tokens = n.split(/\s+/);
  const wantMarker = tokens.some(t => ["مطلوب", "مطلوبه", "مطلوبين", "طلب", "طلبات"].includes(t));
  if (wantMarker) {
    if (has(n, ["للايجار", "ايجار", "استيجار", "للاستيجار", "تاجير"])) {
      return { listingType: "want_rent", listingTypes: ["want_rent"] };
    }
    if (has(n, ["شراء", "للشراء", "اشتري"])) {
      return { listingType: "want_buy", listingTypes: ["want_buy"] };
    }
    return { listingType: null, listingTypes: ["want_buy", "want_rent"] };
  }
  let best = null;
  for (const [type, syns] of Object.entries(LISTING_TYPES)) {
    for (const syn of syns) {
      const idx = n.indexOf(norm(syn));
      if (idx !== -1 && (!best || idx < best.idx)) best = { type, idx };
    }
  }
  if (best) return { listingType: best.type, listingTypes: [best.type] };
  // بلا كلمة عملية: عروض فقط، لا تخلط إعلانات المطلوب معها.
  return { listingType: null, listingTypes: ["sell", "rent"] };
}
function normalizeListingType(value) {
  const n = norm(value || "");
  if (n === "sell" || n === "للبيع") return "sell";
  if (n === "rent" || n === "lease" || n === "للايجار" || n === "تاجير") return "rent";
  if (n === "want_buy" || n === "مطلوب شراء") return "want_buy";
  if (n === "want_rent" || n === "مطلوب للايجار" || n === "مطلوب ايجار") return "want_rent";
  return n;
}

// ══════════════════════════════════════════════════════════════
//  parse الاستعلام الكامل
// ══════════════════════════════════════════════════════════════

function parseQuery(query, allDistrictNames = []) {
  const clean = stripIntent(query);
  const n = norm(clean);
  const feats = extractFeatures(clean);

  // OR للفئات
  const categories = extractCategories(clean);

  // كشف المدينة مع التصحيح
  let city = correctCity(clean);
  if (!city) {
    // الأطول أولاً حتى يسبق «ريف دمشق» كلمة «دمشق».
    city = [...(cities || [])].sort((a, b) => norm(b).length - norm(a).length)
      .find(c => n.includes(norm(c))) || null;
  }

  // كشف الحي من الكاش
  const district = [...allDistrictNames].sort((a, b) => norm(b).length - norm(a).length)
    .find(d => d && n.includes(norm(d))) || null;

  // بحث رقم هاتف جزئي
  const phoneMatch = nd(clean).match(/0\d{3,}/);
  const phoneQuery = phoneMatch ? phoneMatch[0] : null;
  const detectedTypes = detectListingTypes(clean);
  // بحث الرقم يشمل إعلانات «مطلوب» أيضاً ما لم يُذكر نوع صراحة.
  const typeInfo = phoneQuery && !detectedTypes.listingType &&
      detectedTypes.listingTypes.join() === "sell,rent"
    ? { listingType: null, listingTypes: ["sell", "rent", "want_buy", "want_rent"] }
    : detectedTypes;
  return {
    raw: query,
    categories,
    // مصفوفة (OR)
    ...typeInfo,
    currency: detectCurrency(clean),
    city,
    district,
    area: extractArea(clean),
    rooms: extractRooms(clean),
    baths: extractBaths(clean),
    floor: extractFloor(clean),
    price: extractPrice(clean),
    features: feats.included,
    excludedFeatures: feats.excluded,
    phoneQuery,
    tokens: tokenize(clean)
  };
}

// ══════════════════════════════════════════════════════════════
//  الفلترة الصارمة
// ══════════════════════════════════════════════════════════════

function inRange(value, range) {
  const n = Number(value);
  if (!Number.isFinite(n)) return false;
  if (range.min != null && (range.minExclusive ? n <= range.min : n < range.min)) return false;
  if (range.max != null && (range.maxExclusive ? n >= range.max : n > range.max)) return false;
  return true;
}
function listingAreaValue(item) {
  const v = [item?.total_area, item?.land_area, item?.net_area, item?.build_area]
    .map(Number).find(x => Number.isFinite(x) && x > 0);
  return v ?? null;
}
function isExpiredListing(item) {
  if (!item?.expires_at) return false;
  const today = new Date().toISOString().slice(0, 10);
  return String(item.expires_at).slice(0, 10) < today;
}
function featureMatches(item, feat) {
  const blob = buildBlob(item);
  const ownN = norm(item.ownership || "");
  const furN = norm(item.furnished || "");
  const heatN = norm(item.heating || "");
  const condN = norm(item.condition || "");
  const finN = norm(item.finishing || "");
  switch (feat) {
    case "elevator":
    case "parking":
    case "pool":
    case "solar":
    case "compound":
      return !!item[feat];
    case "balcony":
      return has(blob, FEATURES.balcony);
    case "terrace":
      return has(blob, FEATURES.terrace);
    case "intercom":
      return has(blob, FEATURES.intercom);
    case "security":
      return has(blob, FEATURES.security);
    case "furnished_yes":
      return furN.includes("مفروش") && !furN.includes("غير");
    case "furnished_no":
      return furN.includes("غير");
    case "heating_central":
      return heatN.includes("مركزي");
    case "heating_diesel":
      return heatN.includes("ديزل");
    case "heating_gas":
      return heatN.includes("غاز");
    case "heating_electric":
      return heatN.includes("كهرب");
    case "cond_ready":
      return has(condN, FEATURES.cond_ready);
    case "cond_shell":
      return has(condN, FEATURES.cond_shell);
    case "cond_construction":
      return has(condN, FEATURES.cond_construction);
    case "cond_rented":
      return has(condN, FEATURES.cond_rented);
    case "cond_occupied":
      return has(condN, FEATURES.cond_occupied);
    case "finish_super":
      return has(finN, FEATURES.finish_super);
    case "finish_deluxe":
      return has(finN, FEATURES.finish_deluxe);
    case "finish_luxury":
      return has(finN, FEATURES.finish_luxury);
    case "finish_first":
      return has(finN, FEATURES.finish_first);
    case "finish_modern":
      return has(finN, FEATURES.finish_modern);
    case "finish_normal":
      return has(finN, FEATURES.finish_normal);
    case "kitchen_closed":
      return has(blob, FEATURES.kitchen_closed);
    case "kitchen_open":
      return has(blob, FEATURES.kitchen_open);
    case "kitchen_any":
      return has(blob, FEATURES.kitchen_any);
    case "dir_east":
      return has(blob, FEATURES.dir_east);
    case "dir_west":
      return has(blob, FEATURES.dir_west);
    case "dir_north":
      return has(blob, FEATURES.dir_north);
    case "dir_south":
      return has(blob, FEATURES.dir_south);
    case "multi_facade":
      return has(blob, FEATURES.multi_facade);
    case "view_open":
      return has(blob, FEATURES.view_open);
    case "own_green":
      return ownN.includes("اخضر") || ownN.includes("نظامي");
    case "own_legal":
      return ownN.includes("اخضر") || has(ownN, FEATURES.own_legal);
    case "own_notary":
      return has(ownN, FEATURES.own_notary);
    case "own_court":
      return has(ownN, FEATURES.own_court);
    case "own_share":
      return has(ownN, FEATURES.own_share);
    case "price_negotiable":
      return has(blob, FEATURES.price_negotiable);
    default:
      return has(blob, FEATURES[feat] || [feat]);
  }
}
function hardPass(item, pq) {
  if (isExpiredListing(item)) return false;
  // OR للفئات — «شقة»/«بيت»/«منزل» فئة واحدة، و«بيت عربي» مستقل
  if (pq.categories?.length) {
    const lc = normalizeCategoryGroup(item.category || "");
    if (!pq.categories.some(cat => lc === normalizeCategoryGroup(cat))) return false;
  }
  const allowedTypes = pq.listingTypes?.length ? pq.listingTypes : ["sell", "rent"];
  if (!allowedTypes.includes(normalizeListingType(item.type))) return false;
  if (pq.city && norm(item.city || "") !== norm(pq.city)) return false;
  if (pq.currency && normalizeCurrency(item.currency) !== pq.currency) return false;
  if (pq.district && !norm(item.district || "").includes(norm(pq.district))) return false;
  const {
    area,
    rooms,
    price
  } = pq;
  const areaValue = listingAreaValue(item);
  if (area.exact != null && areaValue !== area.exact) return false;
  if ((area.min != null || area.max != null) && !inRange(areaValue, area)) return false;
  if (rooms.exact != null && Number(item.rooms) !== rooms.exact) return false;
  if ((rooms.min != null || rooms.max != null) && !inRange(item.rooms, rooms)) return false;
  if (pq.baths != null && Number(item.baths) !== pq.baths) return false;

  // طابق — صارم، إعلان بدون طابق يُرفض
  if (pq.floor != null) {
    if (item.floor == null) return false;
    if (pq.floor === 99) {
      if (!item.total_floors) return false;
      if (Number(item.floor) !== Number(item.total_floors)) return false;
    } else {
      if (Math.abs(Number(item.floor) - pq.floor) > 1) return false;
    }
  }
  const priceVal = Number(item.priceNum ?? item.price ?? 0);
  // «السعر عند التواصل» (0) لا يمر من أي حد أو سعر دقيق.
  if ((price.min != null || price.max != null || price.exact != null) && priceVal <= 0) return false;
  if (price.exact != null && priceVal !== price.exact) return false;
  if ((price.min != null || price.max != null) && !inRange(priceVal, price)) return false;

  // ميزات مطلوبة
  for (const f of Object.keys(pq.features || {})) {
    if (!featureMatches(item, f)) return false;
  }
  // ميزات مستبعدة
  for (const f of Object.keys(pq.excludedFeatures || {})) {
    if (featureMatches(item, f)) return false;
  }
  return true;
}

// ══════════════════════════════════════════════════════════════
//  حساب النقاط
// ══════════════════════════════════════════════════════════════

function score(listing, pq) {
  let s = 0;
  const blob = buildBlob(listing);
  const descT = norm((listing.title || "") + " " + (listing.description || ""));

  // فئة (OR)
  if (pq.categories?.length) {
    const lc = normalizeCategoryGroup(listing.category || "");
    if (pq.categories.some(cat => lc === normalizeCategoryGroup(cat))) s += 20;
  }

  // نوع العملية
  if (pq.listingType && normalizeListingType(listing.type) === pq.listingType) s += 15;

  // مدينة وحي
  if (pq.city && norm(listing.city || "") === norm(pq.city)) s += 15;
  if (pq.district && norm(listing.district || "").includes(norm(pq.district))) s += 20;

  // مساحة
  const {
    area
  } = pq;
  if (area.exact != null && listing.total_area != null) {
    const d = Math.abs(Number(listing.total_area) - area.exact);
    if (d === 0) s += 20;else if (d <= 10) s += 14;else if (d <= 30) s += 8;else if (d <= 60) s += 3;
  } else if ((area.min != null || area.max != null) && inRange(listing.total_area, area)) s += 12;

  // غرف
  const {
    rooms
  } = pq;
  if (rooms.exact != null && listing.rooms != null) {
    const d = Math.abs(Number(listing.rooms) - rooms.exact);
    if (d === 0) s += 15;else if (d === 1) s += 7;
  } else if ((rooms.min != null || rooms.max != null) && inRange(listing.rooms, rooms)) s += 10;

  // حمامات
  if (pq.baths != null && Number(listing.baths) === pq.baths) s += 10;

  // طابق
  if (pq.floor != null && listing.floor != null) {
    if (pq.floor === 99) {
      if (listing.total_floors && Number(listing.floor) === Number(listing.total_floors)) s += 10;
    } else {
      const d = Math.abs(Number(listing.floor) - pq.floor);
      if (d === 0) s += 10;else if (d === 1) s += 5;
    }
  }

  // سعر
  const priceVal = Number(listing.priceNum ?? listing.price ?? 0);
  const {
    price
  } = pq;
  if (price.exact != null && priceVal) {
    const d = Math.abs(priceVal - price.exact);
    if (d === 0) s += 20;else if (d <= price.exact * 0.1) s += 12;else if (d <= price.exact * 0.2) s += 7;
  } else if ((price.min != null || price.max != null) && inRange(priceVal, price)) s += 12;

  // ميزات بوليانية
  for (const f of ["elevator", "parking", "pool", "solar", "compound"]) {
    if (pq.features?.[f] && listing[f]) s += 12;
  }
  if (pq.features?.balcony && has(descT, FEATURES.balcony)) s += 12;
  if (pq.features?.terrace && has(descT, FEATURES.terrace)) s += 10;
  if (pq.features?.intercom && has(blob, FEATURES.intercom)) s += 6;
  if (pq.features?.security && has(blob, FEATURES.security)) s += 6;
  const furN = norm(listing.furnished || "");
  const heatN = norm(listing.heating || "");
  const condN = norm(listing.condition || "");
  const finN = norm(listing.finishing || "");
  const ownN = norm(listing.ownership || "");
  if (pq.features?.furnished_yes && furN && !furN.includes("غير")) s += 12;
  if (pq.features?.furnished_no && furN && furN.includes("غير")) s += 12;
  if (pq.features?.heating_central && heatN.includes("مركزي")) s += 10;
  if (pq.features?.heating_diesel && heatN.includes("ديزل")) s += 10;
  if (pq.features?.heating_gas && heatN.includes("غاز")) s += 10;
  if (pq.features?.heating_electric && heatN.includes("كهرب")) s += 10;
  if (pq.features?.cond_ready && has(condN, FEATURES.cond_ready)) s += 10;
  if (pq.features?.cond_shell && has(condN, FEATURES.cond_shell)) s += 10;
  if (pq.features?.cond_construction && has(condN, FEATURES.cond_construction)) s += 10;
  if (pq.features?.cond_rented && has(condN, FEATURES.cond_rented)) s += 10;
  if (pq.features?.finish_super && has(finN, FEATURES.finish_super)) s += 10;
  if (pq.features?.finish_deluxe && has(finN, FEATURES.finish_deluxe)) s += 10;
  if (pq.features?.finish_luxury && has(finN, FEATURES.finish_luxury)) s += 10;
  if (pq.features?.finish_first && has(finN, FEATURES.finish_first)) s += 10;
  if (pq.features?.finish_modern && has(finN, FEATURES.finish_modern)) s += 10;
  if (pq.features?.finish_normal && has(finN, FEATURES.finish_normal)) s += 10;
  if (pq.features?.kitchen_closed && has(blob, FEATURES.kitchen_closed)) s += 6;
  if (pq.features?.kitchen_open && has(blob, FEATURES.kitchen_open)) s += 6;
  if (pq.features?.kitchen_any && has(blob, FEATURES.kitchen_any)) s += 4;
  if (pq.features?.dir_east && has(blob, FEATURES.dir_east)) s += 6;
  if (pq.features?.dir_west && has(blob, FEATURES.dir_west)) s += 6;
  if (pq.features?.dir_north && has(blob, FEATURES.dir_north)) s += 6;
  if (pq.features?.dir_south && has(blob, FEATURES.dir_south)) s += 6;
  if (pq.features?.multi_facade && has(blob, FEATURES.multi_facade)) s += 6;
  if (pq.features?.view_open && has(blob, FEATURES.view_open)) s += 5;
  if (pq.features?.own_green && ownN.includes("اخضر")) s += 12;
  if (pq.features?.own_legal && has(ownN, FEATURES.own_legal)) s += 8;
  if (pq.features?.own_notary && has(ownN, FEATURES.own_notary)) s += 8;
  if (pq.features?.own_court && has(ownN, FEATURES.own_court)) s += 8;
  if (pq.features?.own_share && has(ownN, FEATURES.own_share)) s += 5;
  if (pq.features?.price_negotiable && has(blob, FEATURES.price_negotiable)) s += 4;

  // كلمات حرة في العنوان/الوصف
  const tokens = pq.tokens.filter(t => t.length > 2);
  tokens.forEach(t => {
    if (descT.includes(t)) s += 2;
    else if (blob.includes(t)) s += 1;
  });
  return s;
}
function rankSearchRows(rows, pq) {
  return (rows || []).filter(l => hardPass(l, pq)).map(l => ({ ...l, priceNum: Number(l.price || 0), _score: score(l, pq) })).sort((a, b) => b._score - a._score || new Date(b.created_at) - new Date(a.created_at));
}
function mergeUniqueResults(current = [], next = []) {
  const seen = new Set(current.map(item => item?.id).filter(Boolean));
  const merged = [...current];
  next.forEach(item => {
    if (!item?.id || seen.has(item.id)) return;
    seen.add(item.id);
    merged.push(item);
  });
  return merged;
}
function buildTags(pq) {
  const arr = [];
  pq.categories?.forEach(cat => arr.push(cat));
  const typeLabels = { sell: "للبيع", rent: "للإيجار", want_buy: "مطلوب شراء", want_rent: "مطلوب للإيجار" };
  if (pq.listingType) arr.push(typeLabels[pq.listingType] || pq.listingType);
  else if (pq.listingTypes?.includes("want_buy")) arr.push("مطلوب");
  if (pq.currency) arr.push(pq.currency === "USD" ? "دولار" : "ليرة");
  if (pq.city) arr.push(pq.city);
  if (pq.district) arr.push(pq.district);
  if (pq.area.exact) arr.push(pq.area.exact + " م²");
  else if (pq.area.min || pq.area.max) arr.push("مساحة " + (pq.area.min || "0") + "—" + (pq.area.max || "∞"));
  if (pq.rooms.exact) arr.push(pq.rooms.exact + " غرف");
  if (pq.floor != null) arr.push(pq.floor === 0 ? "أرضي" : pq.floor === 99 ? "آخر طابق" : "طابق " + pq.floor);
  if (pq.rooms.min != null || pq.rooms.max != null) arr.push("غرف " + (pq.rooms.min ?? "0") + "—" + (pq.rooms.max ?? "∞"));
  if (pq.baths != null) arr.push(pq.baths + " حمام");
  if (pq.price.exact) arr.push("السعر " + pq.price.exact.toLocaleString("en-US"));
  else if (pq.price.min != null || pq.price.max != null) arr.push("السعر " + (pq.price.min ?? "0") + "—" + (pq.price.max ?? "∞"));
  Object.keys(pq.features || {}).forEach(k => arr.push(FEATURE_LABELS[k] || k));
  Object.keys(pq.excludedFeatures || {}).forEach(k => arr.push("بدون " + (FEATURE_LABELS[k] || k)));
  return arr;
}

// تخزين آخر بحث
const LS_KEY = "aqari_last_search";
function saveLastSearch(q) {
  try { localStorage.setItem(LS_KEY, q); } catch {}
}
function loadLastSearch() {
  try { return localStorage.getItem(LS_KEY) || ""; } catch { return ""; }
}
let searchNoticeTimer = null;

// حالة البحث محفوظة خارج المكوّن بحسب المسار حتى لا تضيع عند فتح إعلان
// والرجوع: الصفحة تُعاد تهيئتها عند كل تنقل، وبدون الحفظ تختفي النتائج
// ويعود المستخدم إلى الأعلى بدل موضع الإعلان الذي فتحه.
const searchStateCache = new Map();

export default function SearchPage({
  setPage,
  setDetail,
  setDetailPrevPage,
  openDetail,
  favs,
  toggleFav,
  DC
}) {
  const sx = {
    s1: DC => ({
      background: DC.bg,
      minHeight: "100vh",
      paddingBottom: 80
    }),
    s2: {
      position: "absolute",
      top: 16,
      right: 16,
      zIndex: 2
    },
    s3: {
      fontSize: 11,
      color: "rgba(255,255,255,0.5)",
      marginBottom: 4,
      letterSpacing: 1
    },
    s4: DC => ({
      fontSize: 20,
      fontWeight: 900,
      color: "#FFFFFF",
      marginBottom: 14
    }),
    s5: DC => ({
      background: DC.white,
      borderRadius: 12,
      overflow: "hidden"
    }),
    s6: DC => ({
      width: "100%",
      padding: "13px 14px",
      border: "none",
      outline: "none",
      fontSize: 14,
      fontFamily: "Tajawal, sans-serif",
      direction: "rtl",
      resize: "none",
      color: DC.text,
      boxSizing: "border-box"
    }),
    s7: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      padding: "6px 12px 10px"
    },
    s8: DC => ({
      fontSize: 11,
      color: DC.text3
    }),
    s9: DC => ({
      background: DC.primaryStrong,
      color: "white",
      border: "none",
      borderRadius: 8,
      padding: "7px 16px",
      fontSize: 13,
      fontWeight: 700,
      fontFamily: "Tajawal, sans-serif",
      cursor: "pointer"
    }),
    s10: DC => ({
      width: "100%",
      background: DC.primarySoft,
      border: "1px solid " + DC.primary,
      borderRadius: 10,
      padding: "11px 14px",
      fontSize: 13,
      color: DC.primary,
      fontFamily: "Tajawal, sans-serif",
      cursor: "pointer",
      textAlign: "right",
      display: "flex",
      alignItems: "center",
      gap: 10,
      marginBottom: 12,
      fontWeight: 700
    }),
    s11: {
      flex: 1,
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap"
    },
    s12: DC => ({
      fontSize: 11,
      color: DC.text3,
      fontWeight: 400,
      flexShrink: 0
    }),
    s13: DC => ({
      textAlign: "center",
      padding: "40px 0",
      color: DC.text3,
      fontSize: 15
    }),
    s14: DC => ({
      background: DC.white,
      borderRadius: 10,
      padding: "10px 12px",
      marginBottom: 12,
      border: "1px solid " + DC.border
    }),
    s15: DC => ({
      fontSize: 11,
      color: DC.text3,
      marginBottom: 6
    }),
    s16: {
      display: "flex",
      flexWrap: "wrap",
      gap: 5
    },
    s17: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 12
    },
    s18: DC => ({
      fontSize: 14,
      fontWeight: 800,
      color: DC.text
    }),
    s19: DC => ({
      fontSize: 11,
      color: DC.primary,
      background: DC.primarySoft,
      border: "1px solid " + DC.primary,
      borderRadius: 8,
      padding: "5px 10px",
      cursor: "pointer",
      fontFamily: "inherit",
      fontWeight: 700
    }),
    s20: DC => ({
      fontSize: 12,
      color: DC.text3,
      background: "none",
      border: "none",
      cursor: "pointer",
      fontFamily: "inherit",
      textDecoration: "underline"
    }),
    s21: DC => ({
      textAlign: "center",
      padding: "30px 0",
      color: DC.text3
    }),
    s22: {
      marginTop: 10,
      fontSize: 14
    }
  };
  if (!DC) DC = C;
  const location = useLocation();
  const cachedSearch = searchStateCache.get(location.pathname);
  const autoSearchPathRef = React.useRef(cachedSearch ? location.pathname : "");
  const [query, setQuery] = useState(cachedSearch?.query || "");
  const [results, setResults] = useState(cachedSearch?.results ?? null);
  const [tags, setTags] = useState(cachedSearch?.tags || []);
  const [loading, setLoading] = useState(false);
  const [visibleCount, setVisibleCount] = useState(cachedSearch?.visibleCount || 20);
  const [allDistricts, setAllDistricts] = useState([]);
  const [lastSearch, setLastSearch] = useState(loadLastSearch);
  const [parsedQuery, setParsedQuery] = useState(cachedSearch?.parsedQuery ?? null);
  const [serverOffset, setServerOffset] = useState(cachedSearch?.serverOffset || 0);
  const [serverHasMore, setServerHasMore] = useState(cachedSearch?.serverHasMore || false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [notice, setNotice] = useState(null);
  const [savingSearch, setSavingSearch] = useState(false);
  const searchSeqRef = React.useRef(0);
  const PAGE_SIZE = 20;
  const SERVER_PAGE_SIZE = 60;
  const AUTO_FETCH_LIMIT = 180;

  // جلب كل الأحياء من الكاش عند التحميل
  useEffect(() => {
    getAllDistrictNames().then(setAllDistricts);
  }, []);

  // مزامنة حالة البحث إلى الحفظ الخارجي لاستعادتها عند الرجوع من إعلان.
  useEffect(() => {
    searchStateCache.set(location.pathname, {
      query,
      results,
      tags,
      visibleCount,
      parsedQuery,
      serverOffset,
      serverHasMore
    });
    if (searchStateCache.size > 5) {
      searchStateCache.delete(searchStateCache.keys().next().value);
    }
  }, [location.pathname, query, results, tags, visibleCount, parsedQuery, serverOffset, serverHasMore]);

  // عند فتح صفحة منطقة من روابط SEO مثل /real-estate/ريف-دمشق/يلدا/apartments-sale
  // نحول الرابط إلى بحث جاهز داخل نفس صفحة البحث دون إنشاء صفحات React كثيرة.
  useEffect(() => {
    const autoQuery = buildAreaQueryFromPath(location.pathname);
    if (!autoQuery) return;
    if (!allDistricts.length) return;
    if (autoSearchPathRef.current === location.pathname) return;

    autoSearchPathRef.current = location.pathname;
    setQuery(autoQuery);
    doSearch(autoQuery, { track: false });
  }, [location.pathname, allDistricts.length]);

  const suggestions = ["شقة للبيع في دمشق بلكون مصعد", "بيت عربي في حلب 3 غرف", "أرض سكنية 500 م في ريف دمشق", "شقة للإيجار في اللاذقية مفروش", "فيلا في ريف دمشق مع مسبح طابو أخضر", "شقة أو فيلا سوبر ديلوكس دمشق بين 150 و 250 متر", "شقة 3 غرف بدون مصعد للإيجار"];
  function showNotice(text, type = "ok") {
    setNotice({ text, type });
    window.clearTimeout(searchNoticeTimer);
    searchNoticeTimer = window.setTimeout(() => setNotice(null), 2500);
  }

  async function doSearch(rawQuery, options = {}) {
    const q = String(rawQuery || "").trim();
    if (!q) return;
    const seq = ++searchSeqRef.current;

    saveLastSearch(q);
    setLastSearch(q);
    setLoading(true);
    setResults(null);
    setVisibleCount(PAGE_SIZE);
    setServerOffset(0);
    setServerHasMore(false);
    setNotice(null);

    try {
      const pq = parseQuery(q, allDistricts);
      setParsedQuery(pq);

      let offset = 0;
      let final = [];
      let hasMore = true;

      while (final.length < PAGE_SIZE && offset < AUTO_FETCH_LIMIT && hasMore) {
        const data = await searchListings(pq, {
          limit: SERVER_PAGE_SIZE,
          offset
        });

        if (seq !== searchSeqRef.current) return;
        const ranked = rankSearchRows(data, pq);
        final = mergeUniqueResults(final, ranked);
        hasMore = data.length === SERVER_PAGE_SIZE;
        offset += SERVER_PAGE_SIZE;
      }

      if (seq !== searchSeqRef.current) return;
      setTags(buildTags(pq));
      setResults(final);
      setServerOffset(offset);
      setServerHasMore(hasMore);
      // عدد النتائج المعروضة؛ الصفر دقيق، والكبير قد يتوقف عند
      // حد الجلب الأول فهو حد أدنى لا مجموع نهائي.
      if (options.track !== false) trackVisitorSearch(q, final.length);
      trackSearch(q, {
        results_count: final.length,
        city: pq.city || "",
        district: pq.district || "",
        content_category: pq.category || "",
        property_type: pq.type || ""
      });
    } catch (err) {
      if (seq !== searchSeqRef.current) return;
      console.error("Search error:", err);
      setResults([]);
      setTags([]);
      setServerHasMore(false);
      showNotice("حدث خطأ أثناء البحث", "error");
    } finally {
      if (seq === searchSeqRef.current) setLoading(false);
    }
  }

  async function handleLoadMore() {
    if (results && results.length > visibleCount) {
      setVisibleCount(p => p + PAGE_SIZE);
      return;
    }

    if (!parsedQuery || !serverHasMore || loadingMore) return;

    const seq = searchSeqRef.current;
    setLoadingMore(true);

    try {
      const data = await searchListings(parsedQuery, {
        limit: SERVER_PAGE_SIZE,
        offset: serverOffset
      });

      if (seq !== searchSeqRef.current) return;
      const ranked = rankSearchRows(data, parsedQuery);

      setResults(prev => mergeUniqueResults(prev || [], ranked));
      setVisibleCount(p => p + PAGE_SIZE);
      setServerOffset(p => p + SERVER_PAGE_SIZE);
      setServerHasMore(data.length === SERVER_PAGE_SIZE);
    } catch (err) {
      if (seq !== searchSeqRef.current) return;
      console.error("Load more search error:", err);
      showNotice("تعذر تحميل المزيد من النتائج", "error");
    } finally {
      if (seq === searchSeqRef.current) setLoadingMore(false);
    }
  }

  async function handleSaveSearch() {
    const text = query.trim();
    if (!text || savingSearch) return;

    setSavingSearch(true);

    try {
      const userId = await getCurrentUserId();
      if (!userId) {
        showNotice("سجّل الدخول أولاً لحفظ البحث", "error");
        return;
      }

      const existing = await findSavedSearchByQuery(userId, text);
      if (existing) {
        showNotice("هذا البحث محفوظ مسبقاً", "ok");
        return;
      }

      await insertSavedSearch({
        user_id: userId,
        query: text,
        notif: true
      });

      showNotice("تم حفظ البحث والتنبيه", "ok");
    } catch (err) {
      console.error("save search error", err);
      showNotice("تعذر حفظ البحث", "error");
    } finally {
      setSavingSearch(false);
    }
  }

  const visibleResults = (results || []).slice(0, visibleCount);
  const canLoadMore = Boolean(
    results &&
      (results.length > visibleCount || serverHasMore)
  );

  return (
    <div style={sx.s1(DC)} dir="rtl">
      <div style={{ background: DC.isDark ? "linear-gradient(160deg,#16241B,#1E3327)" : DC.primary, padding: "48px 16px 34px", position: "relative", overflow: "hidden" }}>
        <IslamicPattern opacity={0.1} color="#FFFFFF" />
        <div style={sx.s2}><BackButton onPress={() => setPage ? setPage("home") : window.history.back()} /></div>
        <div style={{ position: "relative", zIndex: 1 }}>
          <div style={sx.s3}>البحث الذكي</div>
          <div style={sx.s4(DC)}>ابحث بطريقتك</div>
          <div style={sx.s5(DC)}>
            <textarea
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="مثال: شقة للبيع في ركن الدين 3 غرف طابو أخضر"
              rows={2}
              style={sx.s6(DC)}
              onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); doSearch(query); } }}
            />
            <div style={sx.s7}>
              <span style={sx.s8(DC)}>{lastSearch ? "آخر بحث: " + lastSearch : "اكتب وصف العقار المطلوب"}</span>
              <button onClick={() => doSearch(query)} style={sx.s9(DC)} disabled={loading}>{loading ? "..." : "بحث"}</button>
            </div>
          </div>
        </div>
        <Wave fill={DC.bg} />
      </div>

      <div style={{ padding: 16 }}>
        {lastSearch && !query && <button onClick={() => { setQuery(lastSearch); doSearch(lastSearch); }} style={sx.s10(DC)}><span>🔁</span><span style={sx.s11}>إعادة آخر بحث</span><span style={sx.s12(DC)}>{lastSearch}</span></button>}

        {notice && <div style={{ ...sx.s14(DC), color: notice.type === "error" ? DC.danger : DC.primary }}>{notice.text}</div>}

        {!results && <div style={sx.s14(DC)}>
          <div style={sx.s15(DC)}>اقتراحات</div>
          <div style={sx.s16}>{suggestions.map(s => <button key={s} onClick={() => { setQuery(s); doSearch(s); }} style={{ border: "1px solid " + DC.border, background: DC.white, color: DC.text2, borderRadius: 20, padding: "7px 10px", fontSize: 12, fontFamily: "inherit" }}>{s}</button>)}</div>
        </div>}

        {results && <>
          <div style={sx.s17}>
            <div>
              <div style={sx.s18(DC)}>{!results.length ? "لا توجد نتائج" : canLoadMore ? `عرض ${visibleResults.length} من النتائج` : `${results.length} نتيجة`}</div>
              {tags.length > 0 && <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 6 }}>{tags.slice(0, 8).map(t => <span key={t} style={{ background: DC.primarySoft, color: DC.primary, borderRadius: 12, padding: "3px 8px", fontSize: 10, fontWeight: 700 }}>{t}</span>)}</div>}
            </div>
            {query && <button onClick={handleSaveSearch} disabled={savingSearch} style={sx.s19(DC)}>{savingSearch ? "..." : "🔔 حفظ"}</button>}
          </div>

          {visibleResults.length > 0 ? visibleResults.map(item => <ListingCard key={item.id} item={item} favs={favs} toggleFav={toggleFav} DC={DC} highlightViewed onClick={() => { if (openDetail) openDetail(item, "search"); else { setDetail(item); setDetailPrevPage("search"); setPage("detail"); } }} />) : <div style={sx.s13(DC)}>لم نجد إعلاناً مطابقاً. جرّب توسيع البحث أو حذف بعض الشروط.<div style={sx.s22}><button onClick={() => { setQuery(""); setResults(null); setTags([]); }} style={sx.s20(DC)}>بحث جديد</button></div></div>}

          {canLoadMore && <LoadMoreButton loading={loadingMore} onPress={handleLoadMore} label="تحميل المزيد" />}
          {results.length > 0 && !canLoadMore && (
            <div style={{ textAlign: "center", padding: "16px 0", color: DC.text3, fontSize: 13, fontWeight: 700 }}>
              انتهت النتائج
            </div>
          )}
        </>}

        {loading && <div style={sx.s21(DC)}>⏳ جارٍ البحث...</div>}
      </div>
    </div>
  );
}
