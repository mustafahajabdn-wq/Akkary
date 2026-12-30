// منطق مطابقة الطلب (want_buy/want_rent) مع العرض (sell/rent).
// مشترك بين صفحة الفرص الاستثمارية وقسم المطابقة في صفحة الإعلان.

const STOP_WORDS = new Set(["في", "من", "على", "الى", "إلى", "عن", "مع", "لل", "ال", "مطلوب", "ابحث", "عن", "عقار", "عقارات", "عندي", "لدينا"]);
function norm(value) {
  return String(value ?? "").toLowerCase().replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
    .replace(/ؤ/g, "و").replace(/ئ/g, "ي")
    .replace(/[^\u0600-\u06FFa-z0-9.]+/g, " ").trim();
}
function words(value) {
  return norm(value).split(/\s+/).filter(word => word.length > 1 && !STOP_WORDS.has(word));
}
function textOf(item) {
  return norm([item.title, item.category, item.type, item.city, item.district].filter(Boolean).join(" "));
}
function includesAny(text, list) {
  return list.some(word => text.includes(norm(word)));
}
function safeObject(value) {
  if (value && typeof value === "object" && !Array.isArray(value)) return value;
  if (typeof value === "string") {
    try { const parsed = JSON.parse(value); return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {}; }
    catch { return {}; }
  }
  return {};
}
function numeric(value) {
  if (value == null || value === "") return null;
  const raw = String(value).replace(/[٬,،]/g, "").replace(/[^0-9.]/g, "");
  const number = Number(raw);
  return Number.isFinite(number) && number > 0 ? number : null;
}
function amountOf(item) {
  return numeric(item.price ?? safeObject(item.extra_fields).price ?? safeObject(item.extra_fields).budget);
}
function areaOf(item) {
  const extra = safeObject(item.extra_fields);
  return numeric(item.total_area ?? item.area ?? item.land_area ?? extra.total_area ?? extra.area ?? extra.land_area ?? extra.space);
}
function transactionOf(item) {
  const type = norm(item.type);
  if (["want_rent", "rent", "lease", "للايجار", "تاجير"].includes(type)) return "rent";
  if (["want_buy", "sell", "للبيع"].includes(type)) return "sale";
  const text = textOf(item);
  if (includesAny(text, ["ايجار", "استئجار", "للايجار", "للتأجير", "تاجير"])) return "rent";
  if (includesAny(text, ["للبيع", "بيع", "شراء"])) return "sale";
  return "unknown";
}
function categoryTokens(item) {
  return new Set(words([item.category, item.type, item.title].join(" ")).filter(w => w.length > 2));
}
// تصنيف نوع الأصل العقاري بشكل مستقل عن نوع العملية (بيع/إيجار).
// لا ننشئ مطابقة تلقائية إذا كان النوع مجهولاً أو ملتبساً.
const ASSET_TYPE_GROUPS = [
  ["residential", ["منزل", "منازل", "بيت", "بيوت", "دار", "شقة", "شقق", "فيلا", "فلل", "قصر", "استديو", "استوديو", "سكني", "سكن"]],
  ["shop", ["محل", "محلات", "متجر", "متاجر", "دكان", "دكاكين", "تجاري", "معرض", "معارض"]],
  ["office", ["مكتب", "مكاتب", "عيادة", "عيادات", "مقر اداري"]],
  ["warehouse", ["مستودع", "مستودعات", "مخزن", "مخازن", "هنغار", "هناغر"]],
  ["land", ["ارض", "اراضي", "قطعة ارض", "ارض زراعية", "ارض سكنية"]],
  ["farm", ["مزرعة", "مزارع", "استراحة زراعية"]],
  ["industrial", ["مصنع", "مصانع", "معمل", "معامل", "ورشة", "ورش", "صناعي"]],
  ["building", ["بناء", "مبنى", "عمارة", "ابراج", "برج"]],
  ["hotel", ["فندق", "فنادق", "شاليه", "شاليهات", "منتجع", "منتجعات"]],
];
function assetTypeFromText(value) {
  const text = norm(value);
  const matches = new Set();
  for (const [group, terms] of ASSET_TYPE_GROUPS) {
    if (terms.some(term => text.includes(norm(term)))) matches.add(group);
  }
  return matches.size === 1 ? [...matches][0] : matches.size > 1 ? "ambiguous" : null;
}
function assetTypeOf(item) {
  const extra = safeObject(item.extra_fields);
  const explicit = assetTypeFromText([
    item.category, item.property_type, item.asset_type,
    extra.category, extra.property_type, extra.asset_type,
  ].filter(Boolean).join(" "));
  const title = assetTypeFromText(item.title);

  if (explicit === "ambiguous" || title === "ambiguous") return null;
  if (explicit && title && explicit !== title) return null;
  return explicit || title;
}
function matchScore(demand, supply) {
  const assetA = assetTypeOf(demand);
  const assetB = assetTypeOf(supply);
  if (!assetA || !assetB || assetA !== assetB) return null;

  const reasons = [];
  let score = 0;
  const warnings = [];
  const cityA = norm(demand.city);
  const cityB = norm(supply.city);
  const districtA = norm(demand.district);
  const districtB = norm(supply.district);

  if (cityA && cityB) {
    if (cityA !== cityB) return null;
    score += 30;
    reasons.push("المدينة متطابقة");
  } else warnings.push("المدينة غير مكتملة في أحد الإعلانين");

  if (districtA && districtB) {
    if (districtA === districtB) { score += 15; reasons.push("المنطقة/الحي متطابق"); }
    else warnings.push("المنطقة مختلفة؛ يلزم التأكد من نطاق الطلب");
  }

  const categoryA = categoryTokens(demand);
  const categoryB = categoryTokens(supply);
  const overlap = [...categoryA].filter(token => categoryB.has(token));
  const union = new Set([...categoryA, ...categoryB]);
  const categoryRatio = union.size ? overlap.length / union.size : 0;
  if (categoryRatio >= 0.45) {
    score += Math.round(25 * categoryRatio);
    reasons.push("تقارب نوع العقار: " + overlap.slice(0, 4).join("، "));
  } else if (categoryA.size && categoryB.size) {
    warnings.push("نوع العقار غير متطابق بما يكفي");
  }

  const demandArea = areaOf(demand);
  const supplyArea = areaOf(supply);
  if (demandArea && supplyArea) {
    const ratio = Math.min(demandArea, supplyArea) / Math.max(demandArea, supplyArea);
    if (ratio < 0.4) return null;
    score += ratio >= 0.8 ? 15 : 8;
    reasons.push("المساحة متقاربة (" + Math.round(ratio * 100) + "%)");
  }

  const demandPrice = amountOf(demand);
  const supplyPrice = amountOf(supply);
  if (demandPrice && supplyPrice) {
    const ratio = Math.min(demandPrice, supplyPrice) / Math.max(demandPrice, supplyPrice);
    if (ratio < 0.35) return null;
    score += ratio >= 0.8 ? 15 : 7;
    reasons.push("السعر/الميزانية متقاربان");
    if (demand.currency && supply.currency && norm(demand.currency) !== norm(supply.currency)) warnings.push("العملتان مختلفتان");
  }

  const demandTransaction = transactionOf(demand);
  const supplyTransaction = transactionOf(supply);
  if (demandTransaction !== "unknown" && supplyTransaction !== "unknown") {
    if (demandTransaction !== supplyTransaction) return null;
    score += 15;
    reasons.push(demandTransaction === "rent" ? "الطلب والعرض للإيجار" : "الطلب والعرض للبيع");
  } else warnings.push("نوع العملية غير واضح في أحد الإعلانين");

  if (score < 55 || !cityA || !cityB || categoryRatio < 0.25) return null;
  return { score: Math.min(99, score), reasons, warnings };
}

// أنواع الطرف المقابل في المطابقة، باتجاهيها: عرض←طلب وطلب←عرض.
const MATCH_COUNTERPART_TYPES = {
  sell: ["want_buy"], "للبيع": ["want_buy"],
  rent: ["want_rent"], "للإيجار": ["want_rent"], "للايجار": ["want_rent"],
  want_buy: ["sell", "للبيع"],
  want_rent: ["rent", "للإيجار", "للايجار"]
};
function matchCounterpartTypes(type) {
  return MATCH_COUNTERPART_TYPES[type] || null;
}
function isWantListingType(type) {
  return type === "want_buy" || type === "want_rent";
}
// خيارا الإدارة لكل حساب، منفصلان وكل واحد ميزة: الافتراضي غير مفعّل.
// expectedWant=false: إعلان عرض يعرض الطلبات (show_supply_want_matches).
// expectedWant=true: إعلان طلب يعرض العروض (show_want_supply_matches).
// قبل لصق SQL الجديد يعود للحقل القديم show_want_matches إن وُجد.
function isShowWantMatchesEnabled(profile, expectedWant = false) {
  const field = expectedWant ? "show_want_supply_matches" : "show_supply_want_matches";
  if (profile && field in profile) return profile[field] === true;
  return profile?.show_want_matches === true;
}

// المفتاحان العامان للموقع كله، منفصلان لكل اتجاه والافتراضي مفعّل
// (حتى يعمل خيار اليوزر)؛ إطفاء العام يخفي المطابقة مهما كان خيار اليوزر.
// يقبل خريطة إعدادات أو صفوف app_settings.
const GLOBAL_MATCH_KEYS = { want: "want_match_section_enabled", supply: "supply_match_section_enabled" };
function isGlobalMatchEnabled(settings, expectedWant = false) {
  const key = expectedWant ? GLOBAL_MATCH_KEYS.want : GLOBAL_MATCH_KEYS.supply;
  let value;
  if (Array.isArray(settings)) value = settings.find(row => row?.key === key)?.value;
  else value = settings?.[key];
  return String(value ?? "true") !== "false";
}

export { norm, words, textOf, includesAny, safeObject, areaOf, transactionOf, assetTypeOf, matchScore, matchCounterpartTypes, isWantListingType, isShowWantMatchesEnabled, isGlobalMatchEnabled, GLOBAL_MATCH_KEYS };
