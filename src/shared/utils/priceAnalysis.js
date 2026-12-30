// تحليل السعر: سعر المتر ومقارنته بوسيط عيّنات من الحي نفسه.
// منطق نقي بلا جلب بيانات، حتى يُختبر وحده ويُستخدم في البطاقة وصفحة الإعلان.
//
// قواعد الحساب المتفق عليها:
// - سعر المتر = السعر ÷ المساحة، فقط عند وجود سعر ومساحة موجبتين.
// - العيّنات من النوع وفئة العقار والعملة والحي والمدينة نفسها، مع
//   استبعاد الأسعار الشاذة جداً قبل حساب الوسيط والنطاق. الفئة بمجموعتها:
//   شقة/بيت/منزل معاً (بيت عربي مستقل)، ومحل = محل تجاري، ولا تُقارن
//   شقة بمحل أو أرض أبداً.
// - الموقع يقسّم العيّنات: شارع رئيسي / شارع فرعي / خلفي، لأن بيتاً على
//   الشارع لا يقارن ببيت خلفي. إن قلّت عيّنات فئة الموقع عن 3 نرجع
//   لمتوسط الحي العام مع تنبيه «عيّنات قليلة»، وإن قلّ العام عن 3
//   لا حساب أصلاً، لكن القسم يبقى ظاهراً غير فعّال مع ذكر ذلك وعدد
//   العيّنات المتوفرة (insufficient) بدل إخفائه.
// - يظهر القسم لكل إعلان، حتى بلا سعر أو مساحة أو عيّنات كافية؛ عندها
//   تُعرض بيانات الحي المتاحة وتُعطّل المقارنة مع ذكر السبب. إعلانات
//   الطلب تُقارن بسوق العرض المقابل، لكن ميزانيتها لا تُعامل كسعر عرض.

import { categoryDisplayLabel, sameCategoryGroup } from "./categoryGroups.js";

export const MIN_PRICE_SAMPLES = 3;

export const LOCATION_CLASS_LABELS = {
  main: "شارع رئيسي",
  side: "شارع فرعي",
  back: "خلفي",
};

// صيغ النوع كما قد تكون محفوظة في قاعدة البيانات.
export const LISTING_TYPE_VARIANTS = {
  sell: ["sell", "للبيع"],
  rent: ["rent", "lease", "للإيجار", "للايجار"],
};

export function normalizeArabicText(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseListingNumber(value) {
  if (value === null || value === undefined || value === "") return 0;
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const western = String(value)
    .replace(/[٠-٩]/g, digit => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[۰-۹]/g, digit => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٬,،\s]/g, "")
    .replace(/[^0-9.]/g, "");
  const number = Number(western);
  return Number.isFinite(number) ? number : 0;
}

// المساحة المعروضة في البطاقة أولاً (الكلية)، ثم الصافية، ثم الأرض.
export function listingArea(item) {
  for (const value of [item?.total_area, item?.net_area, item?.land_area, item?.area]) {
    const area = parseListingNumber(value);
    if (area > 0) return area;
  }
  return 0;
}

export function listingPrice(item) {
  return parseListingNumber(item?.price ?? item?.priceNum ?? item?.price_num);
}

export function pricePerMeter(item) {
  const price = listingPrice(item);
  const area = listingArea(item);
  if (price <= 0 || area <= 0) return null;
  return price / area;
}

// "sell" | "rent" | "want" | null
export function listingTypeKey(item) {
  const type = normalizeArabicText(item?.type);
  if (!type) return null;
  if (type.startsWith("want") || type.includes("مطلوب")) return "want";
  if (["sell", "sale", "للبيع", "بيع"].includes(type)) return "sell";
  if (["rent", "lease", "للايجار", "للتاجير", "ايجار"].includes(type)) return "rent";
  return null;
}

// العملة الافتراضية دولار كما تعرضها البطاقة عند غيابها.
export function listingCurrencyKey(item) {
  const currency = normalizeArabicText(item?.currency);
  if (!currency || ["usd", "$", "دولار", "دولار امريكي"].includes(currency)) return "USD";
  if (["syp", "ل.س", "ليره", "ليره سوريه", "سوري"].includes(currency)) return "SYP";
  return String(item.currency).trim().toUpperCase();
}

function listingText(item) {
  return normalizeArabicText(
    [item?.title, item?.description, item?.desc, item?.location_detail, item?.shop_location]
      .filter(Boolean)
      .join(" ")
  );
}

// تصنيف موقع العقار من نص الإعلان: "main" | "side" | "back" | null.
// القرب من شارع رئيسي ليس إطلالة عليه، وبلكون خلفي لا يجعل البيت خلفياً،
// وذكر فئتين مختلفتين يجعل التصنيف مجهولاً بدل التخمين.
export function listingLocationClass(item) {
  let text = listingText(item);
  if (!text) return null;

  text = text
    .replace(/(قرب|قريب من|بجانب|جانب|يبعد عن)\s+(ال)?(شارع|طريق)\s+(ال)?(رييسي|عام|فرعي|جانبي)/g, " ")
    .replace(/(بلكون|شرفه|تراس|غرفه|غرفة)\s+خلفي[هة]?/g, " ");

  const classes = new Set();
  if (/(شارع|طريق)\s+(ال)?(رييسي|عام)/.test(text) || /علي\s+(ال)?رييسي/.test(text) || /اوتوستراد/.test(text)) {
    classes.add("main");
  }
  if (/(شارع|طريق)\s+(ال)?(فرعي|جانبي)/.test(text) || /علي\s+(ال)?فرعي/.test(text)) {
    classes.add("side");
  }
  if (
    /خلفي/.test(text) ||
    /دخله/.test(text) ||
    /زقاق/.test(text) ||
    /مدخل\s+ضيق/.test(text) ||
    /لا\s+يطل\s+علي/.test(text) ||
    /بعيد\s+عن\s+(ال)?شارع/.test(text)
  ) {
    classes.add("back");
  }

  if (classes.size > 1) return null;
  if (classes.size === 1) return [...classes][0];

  // واجهة أو إطلالة مباشرة على الشارع دون تحديد نوعه: تُعامل كرئيسي،
  // لأن الفرق الجوهري عند المقارنة هو على الشارع مقابل خلفي.
  if (/واجهه\s+(علي\s+)?(ال)?شارع/.test(text) || /يطل\s+علي\s+(ال)?شارع/.test(text) || /مباشره\s+علي\s+(ال)?شارع/.test(text)) {
    return "main";
  }
  return null;
}

function quantile(sorted, q) {
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  return sorted[base + 1] !== undefined
    ? sorted[base] + rest * (sorted[base + 1] - sorted[base])
    : sorted[base];
}

export function medianOf(values) {
  if (!values.length) return null;
  return quantile([...values].sort((a, b) => a - b), 0.5);
}

// استبعاد الشاذ جداً: أبعد من أربعة أضعاف الوسيط أو رُبعه، ثم سياج
// الربيعين المعتاد (1.5×IQR) عند توفر أربع عيّنات فأكثر.
export function trimPriceOutliers(values) {
  const sorted = [...values].filter(v => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  if (sorted.length < MIN_PRICE_SAMPLES) return sorted;

  const median = quantile(sorted, 0.5);
  let kept = sorted.filter(v => v >= median / 4 && v <= median * 4);

  if (kept.length >= 4) {
    const q1 = quantile(kept, 0.25);
    const q3 = quantile(kept, 0.75);
    const iqr = q3 - q1;
    if (iqr > 0) {
      kept = kept.filter(v => v >= q1 - 1.5 * iqr && v <= q3 + 1.5 * iqr);
    }
  }
  return kept;
}

function summarize(values) {
  const kept = trimPriceOutliers(values);
  if (kept.length < MIN_PRICE_SAMPLES) return null;
  return {
    count: kept.length,
    median: quantile(kept, 0.5),
    min: kept[0],
    max: kept[kept.length - 1],
  };
}

// سياق الإعلان للتحليل من حقوله وحده، قبل أي جلب. لا يشترط سعراً
// أو مساحة: غيابهما يعطّل المقارنة فقط، ولا يخفي القسم أو وسيط الحي.
export function priceAnalysisEligibility(item) {
  const rawTypeKey = listingTypeKey(item);
  if (!rawTypeKey) return null;
  const isWant = rawTypeKey === "want";
  const normalizedType = normalizeArabicText(item?.type);
  const typeKey = isWant
    ? (normalizedType.includes("rent") || normalizedType.includes("ايجار") ? "rent" : "sell")
    : rawTypeKey;
  const ownPrice = listingPrice(item);
  const ownArea = listingArea(item);
  const ownPerMeter = !isWant && ownPrice > 0 && ownArea > 0 ? ownPrice / ownArea : null;
  const missing = [];
  if (!String(item?.city || "").trim()) missing.push("city");
  if (!String(item?.district || "").trim()) missing.push("district");
  if (!String(item?.category || "").trim()) missing.push("category");
  return {
    typeKey,
    isWant,
    currency: listingCurrencyKey(item),
    ownPrice,
    ownPerMeter,
    ownArea,
    locationClass: listingLocationClass(item),
    missing,
    comparisonAvailable: Boolean(ownPerMeter),
    comparisonReason: isWant ? "want_budget" : ownPrice <= 0 ? "no_price" : ownArea <= 0 ? "no_area" : null,
  };
}

function districtRows(item, samples, eligibility, currency) {
  const district = normalizeArabicText(item.district);
  const city = normalizeArabicText(item.city);
  const rows = [];
  for (const sample of samples) {
    if (!sample || String(sample.id) === String(item.id)) continue;
    if (listingTypeKey(sample) !== eligibility.typeKey) continue;
    if (listingCurrencyKey(sample) !== currency) continue;
    if (normalizeArabicText(sample.city) !== city) continue;
    if (normalizeArabicText(sample.district) !== district) continue;
    if (!sameCategoryGroup(sample.category, item.category)) continue;
    const perMeter = pricePerMeter(sample);
    if (!perMeter) continue;
    rows.push({ perMeter, locationClass: listingLocationClass(sample) });
  }
  return rows;
}

// samples: إعلانات عامة الحقول من المدينة نفسها (الجلب في listingService).
// هنا تُصفّى بدقة: النوع والفئة والعملة والحي، ويُستبعد الإعلان نفسه.
// بلا سعر معلن نختار عملة العيّنات الكافية في الحي (المذكورة أولاً إن
// كفت)، حتى يظهر الوسيط والتقدير بدل قسم فارغ.
export function analyzePrice(item, samples) {
  const eligibility = priceAnalysisEligibility(item);
  if (!eligibility || !Array.isArray(samples)) return null;
  const base = {
    ...eligibility,
    district: String(item.district || "").trim(),
    category: categoryDisplayLabel(item.category),
    city: String(item.city || "").trim(),
  };
  if (eligibility.missing.length) {
    return { ...base, unavailable: true, insufficient: true, count: 0 };
  }

  const currencies = eligibility.comparisonAvailable
    ? [eligibility.currency]
    : [...new Set([eligibility.currency, "USD", "SYP"])];
  const candidates = currencies.map(currency => {
    const rows = districtRows(item, samples, eligibility, currency);
    return { currency, rows, general: summarize(rows.map(row => row.perMeter)) };
  });
  const chosen = candidates.find(candidate => candidate.general)
    || candidates.sort((a, b) => b.rows.length - a.rows.length)[0];
  const { rows, general } = chosen;

  if (!general) {
    return {
      ...base,
      currency: chosen.currency,
      insufficient: true,
      count: trimPriceOutliers(rows.map(row => row.perMeter)).length,
    };
  }

  let summary = general;
  let scope = "district";
  let fewSamples = false;

  if (eligibility.locationClass) {
    const classSummary = summarize(
      rows.filter(row => row.locationClass === eligibility.locationClass).map(row => row.perMeter)
    );
    if (classSummary) {
      summary = classSummary;
      scope = "class";
    } else {
      fewSamples = true;
    }
  }

  const diffPct = eligibility.ownPerMeter
    ? ((eligibility.ownPerMeter - summary.median) / summary.median) * 100
    : null;
  return {
    ...base,
    currency: chosen.currency,
    scope,
    fewSamples,
    count: summary.count,
    median: summary.median,
    min: summary.min,
    max: summary.max,
    diffPct,
    estimatedPrice: eligibility.ownArea > 0 ? summary.median * eligibility.ownArea : null,
    estimatedMin: eligibility.ownArea > 0 ? summary.min * eligibility.ownArea : null,
    estimatedMax: eligibility.ownArea > 0 ? summary.max * eligibility.ownArea : null,
  };
}

function formatAdaptiveNumber(value) {
  const abs = Math.abs(value);
  const digits = abs >= 100 ? 0 : abs >= 10 ? 1 : 2;
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });
}

export function currencyLabel(currency) {
  if (currency === "USD") return "دولار";
  if (currency === "SYP") return "ل.س";
  return currency;
}

export function formatMoney(value, currency) {
  if (!Number.isFinite(value)) return "";
  return `${Math.round(value).toLocaleString("en-US")} ${currencyLabel(currency)}`;
}

export function formatPerMeter(value, currency, typeKey) {
  if (!Number.isFinite(value) || value <= 0) return "";
  const suffix = typeKey === "rent" ? "/م²/شهر" : "/م²";
  return `${formatAdaptiveNumber(value)} ${currencyLabel(currency)}${suffix}`;
}

// شارة سعر المتر الصغيرة بجانب السعر في البطاقة وصفحة الإعلان.
export function formatPricePerMeterBadge(item) {
  const typeKey = listingTypeKey(item);
  if (typeKey !== "sell" && typeKey !== "rent") return null;
  const perMeter = pricePerMeter(item);
  if (!perMeter) return null;
  const currency = listingCurrencyKey(item);
  const symbol = currency === "USD" ? "$" : currency === "SYP" ? "ل.س" : currency;
  const suffix = typeKey === "rent" ? "/م²/شهر" : "/م²";
  return `${formatAdaptiveNumber(perMeter)} ${symbol}${suffix}`;
}
