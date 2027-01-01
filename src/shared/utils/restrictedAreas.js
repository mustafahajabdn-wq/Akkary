export const RESTRICTED_AREA_MESSAGE =
  "لا يمكن نشر إعلان عقاري في هذه المنطقة.";

let activeRestrictionIndex = {
  restrictedDistricts: [],
  restrictedVillages: [],
  suspiciousDistricts: [],
  suspiciousVillages: [],
  injusticeAreas: [],
  injusticeSource: "fallback",
};

export function normalizeArabicText(value) {
  const arabicDigits = "٠١٢٣٤٥٦٧٨٩";
  const persianDigits = "۰۱۲۳۴۵۶۷۸۹";

  return String(value ?? "")
    .replace(/[٠-٩]/g, (digit) => String(arabicDigits.indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String(persianDigits.indexOf(digit)))
    .normalize("NFKD")
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
    .replace(/ـ/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ؤ/g, "و")
    .replace(/[ئىي]/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

// عنقود في أدنى مستوى: اسم يجمع أكثر من قرية/حي في سجل واحد، أو منطقة
// ظلم واسعة بلا سجل مفرد. يُوسم للإدارة «عنقود» ولا يُحظر بسببه ما حوله:
// الحظر على السجل نفسه بالاسم/الدائرة فقط، وما فوقه مشبوه.
export function isClusterAreaName(name) {
  const text = String(name || "");
  return /[/،:]/.test(text) || /\sو(?=[\u0621-\u064A])/.test(text) || /\s–\s|\s-\s/.test(text);
}

export function isClusterInjusticeArea(area = {}) {
  return Number(area.radius ?? area.radius_m ?? 0) > 3000 || isClusterAreaName(area.name);
}

function exactMatch(value, expected) {
  const normalizedValue = normalizeArabicText(value);
  const normalizedExpected = normalizeArabicText(expected);
  return Boolean(normalizedValue && normalizedExpected) && normalizedValue === normalizedExpected;
}

function phraseMatch(value, expected) {
  const normalizedValue = normalizeArabicText(value);
  const normalizedExpected = normalizeArabicText(expected);
  if (!normalizedValue || !normalizedExpected) return false;
  return ` ${normalizedValue} `.includes(` ${normalizedExpected} `);
}

// صيغ الاسم بأل التعريف وبدونها: «مزة 86» و«المزة 86» اسم واحد.
function nameVariants(name) {
  const normalized = normalizeArabicText(name);
  if (!normalized) return [];
  const variants = new Set([normalized]);
  const words = normalized.split(" ");
  if (words[0].startsWith("ال") && words[0].length > 3) {
    variants.add([words[0].slice(2), ...words.slice(1)].join(" "));
  } else {
    variants.add([`ال${words[0]}`, ...words.slice(1)].join(" "));
  }
  return [...variants];
}

function fieldMatchesName(value, name) {
  return nameVariants(name).some(
    (variant) => exactMatch(value, variant) || phraseMatch(value, variant)
  );
}

function matchesLocationContext(listing, cityName) {
  // مدينة فارغة في الإعلان أو في رقعة التعديل لا تُلغي الحظر: الاسم وحده يكفي.
  // ودمشق وريفها سياق واحد، فإعلان ريف موسوم بدمشق لا يفلت من حظر قريته.
  if (!cityName || !normalizeArabicText(listing?.city)) return true;
  if (exactMatch(listing.city, cityName)) return true;
  const damascusPair = ["دمشق", "ريف دمشق"];
  return damascusPair.some((name) => exactMatch(listing.city, name)) &&
    damascusPair.some((name) => exactMatch(cityName, name));
}


const GOVERNORATES = [
  "دمشق", "ريف دمشق", "حلب", "حمص", "حماة", "اللاذقية", "طرطوس",
  "إدلب", "درعا", "السويداء", "القنيطرة", "الحسكة", "دير الزور", "الرقة",
];

// أسماء أمّ تصف موقع المنطقة لا المنطقة نفسها، فلا تصير مرادفاً وحدها
// («جبلة» في «عرب الملك / جبلة» لا تحظر جبلة كلها). إن كان الاسم كله
// هو اسم المنطقة نفسه (حرستا، دوما) يبقى مرادفاً.
const PARENT_PLACE_NAMES = new Set([
  ...GOVERNORATES, "جبلة", "شهبا", "منبج", "عفرين", "القامشلي", "الميادين",
  "البوكمال", "الطبقة", "التل", "قدسيا", "حرستا", "دوما", "المعضمية",
  "معضمية الشام", "دمر", "سلوك", "تل حميس", "عامودا", "ديريك", "القحطانية",
  "المالكية", "الجوادية", "جل آغا", "جسر الشغور", "كوباني", "السويداء",
].map(normalizeArabicText));

const GENERIC_ALIASES = new Set([
  "ريفها", "محيطها", "بساتين", "أرض", "الكبيرة", "العمالي", "نوس", "الوادي",
  "قرى البدو", "قرى الغمر", "مزاد الأراضي", "البيوع القسرية",
].map(normalizeArabicText));

// مرادفات يدوية للمناطق التي يضلّل اشتقاقها الآلي أو لم يُحسم نطاقها:
// جمعية الزهراء: الحظر الموثق لموقع سرايا مول، فلا يُحظر اسم الجمعية كله
// قبل قرار مصطفى. عرب الملك: الوقفية فيها لا في جبلة كلها.
const ALIAS_OVERRIDES = {
  "zahraa-aleppo-mall": ["سرايا مول", "موقع سرايا مول", "حي المعلمين – موقع سرايا مول"],
  "arab-mulk-waqf": ["عرب الملك", "أرض وقفية ساحلية في عرب الملك"],
  "kiwan": ["أرض كيوان", "كيوان"],
  "qaboun-industrial": ["القابون الصناعية", "القابون الصناعي", "مدخل دمشق الشمالي"],
  "qaboun-residential": ["القابون السكني", "القابون"],
  "barzeh-balad": ["برزة البلد", "برزة"],
  "mazzeh-regular": ["المزة النظامية", "المزة"],
  "qudsaya-balad": ["قدسيا البلد", "قدسيا"],
  "muadamiya": ["المعضمية", "معضمية الشام"],
  "jableh-coast": ["ساحل جبلة"],
};

function splitConjunctionPhrases(segment) {
  const words = String(segment || "").trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return words.length ? [words.join(" ")] : [];
  const phrases = [];
  let current = [words[0]];
  for (let i = 1; i < words.length; i += 1) {
    const word = words[i];
    // واو العطف ملتصقة بالكلمة التالية (والقدم، وبسيمة، ووادي المشاريع).
    // «وقفية» واوها أصلية فلا تُفصل.
    const isConjunction =
      word.startsWith("و") && word.length > 2 &&
      !["وقفية", "وقفيةً", "وادي"].includes(word);
    if (isConjunction) {
      phrases.push(current.join(" "));
      current = [word.slice(1)];
    } else {
      current.push(word);
    }
  }
  phrases.push(current.join(" "));
  return phrases.map((phrase) => phrase.trim()).filter(Boolean);
}

// مرادفات منطقة ظلم من اسمها: الاسم الكامل، وأجزاؤه المفصولة بـ/ أو ، أو :،
// وكل اسم معطوف داخل الجزء، دون أسماء الأمّ والعموميات. المرادفات الصريحة
// المخزنة في الجدول (aliases) تتقدم وتُستعمل كما هي مع الاسم الكامل.
export function injusticeAreaAliases(area = {}) {
  const slug = String(area.slug || area.id || "");
  if (ALIAS_OVERRIDES[slug]) {
    return [...new Set([String(area.name || "").trim(), ...ALIAS_OVERRIDES[slug]].filter(Boolean))];
  }
  const explicit = Array.isArray(area.aliases)
    ? area.aliases.map((alias) => String(alias || "").trim()).filter(Boolean)
    : [];
  if (explicit.length) {
    // بوابة مصطفى 2027-01-01: لا حظر ولا تعليق باسم مدينة/منطقة عليا
    // وحدها أبداً («الرقة» علّقت مدينة كاملة بسبب أرض المطار الزراعي).
    return [...new Set([String(area.name || "").trim(), ...explicit].filter(Boolean))]
      .filter((alias) => {
        const normalized = normalizeArabicText(alias);
        return !PARENT_PLACE_NAMES.has(normalized) && !GENERIC_ALIASES.has(normalized);
      });
  }

  const fullName = String(area.name || "").trim();
  const aliases = new Set(fullName ? [fullName] : []);
  const withoutParens = fullName.replace(/\([^)]*\)/g, " ");
  const segments = withoutParens.split(/[/،:]/).map((part) => part.trim()).filter(Boolean);

  for (const segment of segments) {
    const candidates = [segment, ...splitConjunctionPhrases(segment), ...segment.split(/\s*[–-]\s*/).flatMap((part) => [part, ...splitConjunctionPhrases(part)])];
    for (const candidate of candidates) {
      const cleaned = candidate.trim();
      const normalized = normalizeArabicText(cleaned);
      if (!normalized || normalized.length < 3) continue;
      if (GENERIC_ALIASES.has(normalized)) continue;
      if (/^مدينة /.test(cleaned) && normalized !== normalizeArabicText(fullName)) continue;
      if (/^ريف /.test(cleaned) && PARENT_PLACE_NAMES.has(normalizeArabicText(cleaned.slice(4)))) continue;
      if (normalized !== normalizeArabicText(fullName) && PARENT_PLACE_NAMES.has(normalized)) continue;
      aliases.add(cleaned);
    }
  }
  return [...aliases].filter((alias) => {
    const normalized = normalizeArabicText(alias);
    return !PARENT_PLACE_NAMES.has(normalized) && !GENERIC_ALIASES.has(normalized);
  });
}

function governorateContextState(listing, governorate) {
  const city = normalizeArabicText(listing?.city);
  if (!city || !governorate) return "unknown";
  // مدينة ليست محافظة (وادي بردى أو جبلة مثلاً) سياق غير حاسم وحده.
  if (!GOVERNORATES.some((name) => exactMatch(city, name))) return "unknown";
  if (phraseMatch(governorate, city)) return "match";
  const damascusPair = ["دمشق", "ريف دمشق"];
  const damascusMatch = damascusPair.some((name) => exactMatch(city, name)) &&
    damascusPair.some((name) => phraseMatch(governorate, name));
  return damascusMatch ? "match" : "mismatch";
}

function matchesGovernorateContext(listing, governorate) {
  return governorateContextState(listing, governorate) !== "mismatch";
}

// أسماء مشتركة بين محافظات مختلفة (الحسينية، الحميدية، المرجة، الرميلة،
// الكورنيش الجنوبي): الاسم وحده لا يحسم أيّها المقصود.
const sharedAliasCache = new WeakMap();
function sharedInjusticeAliases(areas) {
  const list = Array.isArray(areas) ? areas : [];
  if (sharedAliasCache.has(list)) return sharedAliasCache.get(list);
  const byAlias = new Map();
  for (const area of list) {
    for (const alias of injusticeAreaAliases(area)) {
      const key = normalizeArabicText(alias);
      if (!key) continue;
      if (!byAlias.has(key)) byAlias.set(key, new Set());
      byAlias.get(key).add(normalizeArabicText(area?.governorate));
    }
  }
  const shared = new Set(
    [...byAlias.entries()].filter(([, govs]) => govs.size > 1).map(([alias]) => alias)
  );
  // أسماء أماكن معروفة التكرار في سوريا ولو بقيت منطقة واحدة منها في
  // الخريطة بعد حذف أخرى (حسينية وادي بردى ليست حسينية دمشق): الاسم
  // وحده لا يحسم، يلزمه سياق محافظة أو قرب إحداثيات.
  for (const name of ["الحسينية", "الحميدية", "المرجة", "الرميلة", "الكورنيش الجنوبي"]) {
    shared.add(normalizeArabicText(name));
  }
  sharedAliasCache.set(list, shared);
  return shared;
}

function listingCoords(listing = {}) {
  const lat = Number(listing.lat ?? listing.map_lat);
  const lng = Number(listing.lng ?? listing.map_lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return null;
  return { lat, lng };
}

// قاعدة مصطفى 2026-12-30: المرصد السوري (syriahr) لا يُعتمد وحده أبداً للحظر؛
// مصدره الوحيد/الأساسي يخفض الثقة إلى low (ومتوسطة كحد أقصى إن بقي محظوراً
// بتأكيد آخر)، ولا يرفع منطقة إلى محظورة بلا مصدر مستقل.
export function isSohRSoleSource(area = {}) {
  const src = String(area.source || "");
  const url = String(area.sourceUrl || area.source_url || "");
  if (!/syriahr\.com/.test(url) && !src.includes("المرصد السوري")) return false;
  // مصدر مستقل مذكور قبل المرصد أو برابط غيره = ليس وحيداً
  if (url && !/syriahr\.com/.test(url)) return false;
  const others = src.split(/[؛;]/).map((s) => s.trim()).filter((s) => s && !s.includes("المرصد السوري"));
  return others.length === 0;
}
export function injusticeConfidence(area = {}) {
  if (isSohRSoleSource(area)) return area.level === "banned" ? "medium" : "low";
  if (["high","medium","low"].includes(area.confidence)) return area.confidence;
  const text = `${area.reason || ""} ${area.source || ""}`;
  if (!area.sourceUrl && !area.source_url) return "low";
  if (/غير مؤكد|ضعيف|احتياط|يحتاج تحقق|مختلط/.test(text)) return area.level === "banned" ? "medium" : "low";
  return area.level === "banned" ? "high" : "medium";
}
export function pointInGeoJson(coords, geojson) {
  if (!coords || !geojson) return false;
  const rings = geojson.type === "Polygon" ? [geojson.coordinates]
    : geojson.type === "MultiPolygon" ? geojson.coordinates : [];
  const inRing = (ring) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i]; const [xj, yj] = ring[j];
      if (((yi > coords.lat) !== (yj > coords.lat)) &&
          coords.lng < ((xj - xi) * (coords.lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  return rings.some((poly) => poly?.[0] && inRing(poly[0]) && !poly.slice(1).some(inRing));
}
export function distanceMeters(a, b) {
  const toRad = (value) => (value * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

// ربط صريح بمعرّف: مطابقة مؤكدة بالاسم التام (أو مرادف تام) داخل
// المحافظة نفسها. إن تعددت السجلات بأسماء مختلفة فالمنطقة عنقود واسع
// يبقى بلا رابط، وإن كان التعدد سجل منطقة/حي وسجل قرية بالاسم نفسه
// حسمه علم الحظر/الاشتباه الموافق لمستوى المنطقة.
export function matchInjusticeAreaLocation(area = {}, { cities = [], districts = [], villages = [] } = {}) {
  const cityById = new Map(cities.map((city) => [String(city?.id), String(city?.name || "").trim()]));
  const districtById = new Map(districts.map((district) => [String(district?.id), district]));
  const names = new Set(injusticeAreaAliases(area).map(normalizeArabicText));
  const governorate = String(area.governorate || "");
  const inGovernorate = (cityName) =>
    Boolean(cityName) &&
    (governorate.includes(cityName) ||
      (governorate.includes("دمشق") && cityName.includes("دمشق")));
  const candidates = [];
  for (const district of districts) {
    const cityName = cityById.get(String(district?.city_id)) || "";
    if (inGovernorate(cityName) && names.has(normalizeArabicText(district?.name))) {
      candidates.push({
        location_type: "district",
        location_id: district.id,
        district_id: district.id,
        village_id: null,
        location_name: String(district.name || "").trim(),
        city_name: cityName,
        is_restricted: district.is_restricted === true,
        is_suspicious: district.is_suspicious === true,
      });
    }
  }
  for (const village of villages) {
    const parent = districtById.get(String(village?.district_id));
    const cityName = parent ? cityById.get(String(parent.city_id)) || "" : "";
    if (inGovernorate(cityName) && names.has(normalizeArabicText(village?.name))) {
      candidates.push({
        location_type: "village",
        location_id: village.id,
        district_id: null,
        village_id: village.id,
        location_name: String(village.name || "").trim(),
        city_name: cityName,
        is_restricted: village.is_restricted === true,
        is_suspicious: village.is_suspicious === true,
      });
    }
  }
  const unlinked = (note) => ({
    location_type: null,
    location_id: null,
    district_id: null,
    village_id: null,
    location_name: "",
    city_name: "",
    location_link_note: note,
  });
  if (!candidates.length) {
    return unlinked("بلا رابط: لا سجل موقع مطابق مؤكد بالاسم داخل المحافظة (عنقود واسع أو موقع بلا سجل)");
  }
  // الحظر على أدنى مستوى فقط: منطقة ظلم محظورة لا تُربط بسجل منطقة/حي
  // في districts أبداً، بل بسجل قرية/حي في villages، وما فوقه مشبوه.
  const eligible = area.level === "banned"
    ? candidates.filter((c) => c.location_type === "village")
    : candidates;
  if (!eligible.length) {
    return unlinked("بلا رابط: لا سجل قرية/حي في أدنى مستوى مطابق مؤكد، والحظر لا يوضع على منطقة/حي فوقه (عنقود أو موقع بلا سجل مفرد)");
  }
  // سجل العنقود نفسه باسمه الكامل يفوز على مفرداته بعد التفكيك،
  // وإلا صارت المطابقة غامضة وسقط رابط صريح كان قائماً.
  const aliasLengths = new Map(
    injusticeAreaAliases(area).map((alias) => [
      normalizeArabicText(alias),
      normalizeArabicText(alias).length,
    ])
  );
  const longest = Math.max(
    ...eligible.map((c) => aliasLengths.get(normalizeArabicText(c.location_name)) || 0)
  );
  const clusterRecords = eligible.filter(
    (c) =>
      (aliasLengths.get(normalizeArabicText(c.location_name)) || 0) === longest &&
      longest > 0 &&
      /\sو|،|\//.test(c.location_name)
  );
  let chosen =
    eligible.length === 1
      ? eligible[0]
      : clusterRecords.length === 1
        ? clusterRecords[0]
        : null;
  if (!chosen) {
    const distinctNames = new Set(eligible.map((c) => normalizeArabicText(c.location_name)));
    if (distinctNames.size === 1) {
      const flag = area.level === "banned" ? "is_restricted" : "is_suspicious";
      const flagged = eligible.filter((c) => c[flag]);
      if (flagged.length === 1) chosen = flagged[0];
      else {
        const villagesOnly = eligible.filter((c) => c.location_type === "village");
        if (villagesOnly.length === 1) chosen = villagesOnly[0];
      }
    }
  }
  if (!chosen) {
    return unlinked("بلا رابط: منطقة واسعة تضم أكثر من سجل موقع، فلا يصح ربطها بسجل واحد");
  }
  const { is_restricted, is_suspicious, ...link } = chosen;
  return { ...link, location_link_note: "مرتبطة بسجل الموقع المطابق بالاسم داخل المحافظة" };
}

// "match" حاسمة، "ambiguous" اسم مشترك بلا سياق يحسمه فمراجعة إدارة،
// "none" لا مطابقة. الاسم المشترك بين محافظات لا يحظر ولا يعلّق وحده:
// يلزمه سياق محافظة موافق أو إحداثيات قرب الدائرة، وإن بعدت الإحداثيات
// فهو مكان آخر بالاسم نفسه (حسينية وادي بردى ليست حسينية تل حميس).
function injusticeAreaMatchState(listing, area, allAreas) {
  const context = governorateContextState(listing, area.governorate);
  if (context === "mismatch") return "none";
  const radius = Number(area.radius ?? area.radius_m ?? 0);
  const coords = listingCoords(listing);
  const center = { lat: Number(area.lat), lng: Number(area.lng) };
  const distance = coords && Number.isFinite(center.lat) && Number.isFinite(center.lng)
    ? distanceMeters(coords, center)
    : null;
  // الإحداثيات وحدها تحسم في الدوائر الصغيرة فقط (قاعدة السحب نفسها):
  // الدوائر الواسعة عناقيد يلزمها تطابق اسمي.
  if (coords && pointInGeoJson(coords, area.polygon_geojson || area.polygon)) return "match";
  if (distance !== null && radius > 0 && radius <= 3000 && distance <= radius) {
    return "match";
  }
  // الرابط الصريح أولاً: اسم سجل الموقع المرتبط بمعرّفه، والمطابقة
  // بالمرادفات احتياطاً لما لا رابط له أو لاسم فرعي.
  const names = [
    ...(area.linkedName ? [area.linkedName] : []),
    ...injusticeAreaAliases(area),
  ];
  const matchedNames = names.filter(
    (name) =>
      fieldMatchesName(listing?.district, name) ||
      fieldMatchesName(listing?.village, name) ||
      fieldMatchesName(listing?.location_detail, name)
  );
  if (!matchedNames.length) return "none";
  // إحداثيات بعيدة جداً عن الدائرة وسياق محافظة غير حاسم: مكان آخر
  // بالاسم نفسه (حسينية وادي بردى ليست حسينية دمشق المشبوهة).
  if (distance !== null && context !== "match") {
    const farLimit = Math.max(radius * 2, radius + 5000);
    if (distance > farLimit) return "none";
  }
  const shared = sharedInjusticeAliases(allAreas);
  const onlySharedNames = matchedNames.every((name) =>
    shared.has(normalizeArabicText(name))
  );
  if (!onlySharedNames || context === "match") return "match";
  // اسم مشترك وسياق محافظة غير حاسم: القرب من الدائرة يحسم، والبعد
  // عنها ينفي، وغياب الإحداثيات يتركها لمراجعة الإدارة معلّقة.
  if (distance === null) return "ambiguous";
  const nearLimit = Math.max(radius * 2, radius + 2000);
  return distance <= nearLimit ? "match" : "none";
}

function injusticeAreaMatches(listing, area, allAreas) {
  return injusticeAreaMatchState(listing, area, allAreas) === "match";
}

export function buildRestrictedAreaIndex({
  cities = [],
  districts = [],
  villages = [],
  injusticeAreas = [],
  injusticeSource = "fallback",
} = {}) {
  const cityById = new Map(
    cities.map((city) => [String(city?.id), String(city?.name || "").trim()])
  );

  const districtById = new Map();
  for (const district of districts) {
    districtById.set(String(district?.id), {
      name: String(district?.name || "").trim(),
      cityName: cityById.get(String(district?.city_id)) || "",
    });
  }

  // الحظر على أدنى مستوى فقط (مصطفى 2026-12-29): لا مدينة ولا منطقة
  // ولا حي في districts محظور كاملاً. علم is_restricted القديم على منطقة
  // كعفرين أو حي كالكيلانية يُقرأ مشبوهاً، والحظر في villages وحدها.
  const restrictedDistricts = [];

  const restrictedVillages = villages
    .filter((village) => village?.is_restricted === true)
    .map((village) => {
      const parent = districtById.get(String(village?.district_id)) || {};

      return {
        id: village?.id,
        name: String(village?.name || "").trim(),
        cityName: parent.cityName || "",
        districtName: parent.name || "",
        reason: String(village?.restriction_reason || "").trim(),
        aliases: Array.isArray(village?.restricted_aliases) ? village.restricted_aliases : [],
        level: "village",
      };
    })
    .filter((village) => village.name);

  const suspiciousDistricts = districts
    .filter((district) => district?.is_suspicious === true || district?.is_restricted === true)
    .map((district) => ({
      id: district?.id,
      name: String(district?.name || "").trim(),
      cityName: cityById.get(String(district?.city_id)) || "",
      reason: String(district?.suspicion_reason || district?.restriction_reason || "").trim(),
      aliases: [],
      level: "district",
    }))
    .filter((district) => district.name);

  const suspiciousVillages = villages
    .filter((village) => village?.is_suspicious === true && village?.is_restricted !== true)
    .map((village) => {
      const parent = districtById.get(String(village?.district_id)) || {};
      return {
        id: village?.id,
        name: String(village?.name || "").trim(),
        cityName: parent.cityName || "",
        districtName: parent.name || "",
        reason: String(village?.suspicion_reason || "").trim(),
        aliases: [],
        level: "village",
      };
    })
    .filter((village) => village.name);

  // حلّ الرابط الصريح إلى اسم سجل الموقع ومدينته، فيُستعمل المعرّف أولاً
  // وتبقى المطابقة بالاسم احتياطاً للمناطق بلا رابط.
  const villageById = new Map(villages.map((village) => [String(village?.id), village]));
  const enrichedAreas = (Array.isArray(injusticeAreas) ? injusticeAreas : []).map((area) => {
    if (area?.district_id != null) {
      const district = districts.find((row) => String(row?.id) === String(area.district_id));
      if (district) {
        return {
          ...area,
          linkedName: String(district.name || "").trim(),
          linkedCityName: cityById.get(String(district.city_id)) || "",
          linkedType: "district",
        };
      }
    }
    if (area?.village_id != null) {
      const village = villageById.get(String(area.village_id));
      if (village) {
        const parent = districtById.get(String(village.district_id)) || {};
        return {
          ...area,
          linkedName: String(village.name || "").trim(),
          linkedCityName: parent.cityName || "",
          linkedType: "village",
        };
      }
    }
    return area;
  });

  return {
    restrictedDistricts,
    restrictedVillages,
    suspiciousDistricts,
    suspiciousVillages,
    injusticeAreas: enrichedAreas,
    injusticeSource,
  };
}

export function setRestrictedAreaIndex(index = {}) {
  activeRestrictionIndex = {
    restrictedDistricts: Array.isArray(index?.restrictedDistricts)
      ? index.restrictedDistricts
      : [],
    restrictedVillages: Array.isArray(index?.restrictedVillages)
      ? index.restrictedVillages
      : [],
    suspiciousDistricts: Array.isArray(index?.suspiciousDistricts)
      ? index.suspiciousDistricts
      : [],
    suspiciousVillages: Array.isArray(index?.suspiciousVillages)
      ? index.suspiciousVillages
      : [],
    injusticeAreas: Array.isArray(index?.injusticeAreas) ? index.injusticeAreas : [],
    injusticeSource: index?.injusticeSource || "fallback",
  };
}

export function getRestrictedAreaIndex() {
  return activeRestrictionIndex;
}

export function findRestrictedAreaDetail(
  listing = {},
  index = activeRestrictionIndex
) {
  for (const district of index?.restrictedDistricts || []) {
    if (!matchesLocationContext(listing, district.cityName)) continue;

    const names = [district.name, ...(district.aliases || [])];
    const matched = names.some(
      (name) =>
        fieldMatchesName(listing?.district, name) ||
        fieldMatchesName(listing?.village, name) ||
        fieldMatchesName(listing?.location_detail, name)
    );

    if (matched) {
      return {
        area: district.name,
        reason: district.reason,
        level: district.level,
        source: "database",
        district_id: district.id ?? null,
        village_id: null,
      };
    }
  }

  for (const village of index?.restrictedVillages || []) {
    if (!matchesLocationContext(listing, village.cityName)) continue;

    const names = [village.name, ...(village.aliases || [])];
    // الإعلانات المستوردة تضع اسم القرية في حقل الحي غالباً، فتُطابَق الحقول كلها،
    // وبصيغة العبارة أيضاً: «حي مساكن برزة» و«قرية القحطانية» لا تفلتان.
    const directVillageMatch = names.some(
      (name) =>
        fieldMatchesName(listing?.village, name) ||
        fieldMatchesName(listing?.district, name)
    );
    const explicitLocationMatch = names.some((name) =>
      fieldMatchesName(listing?.location_detail, name)
    );

    if (directVillageMatch || explicitLocationMatch) {
      return {
        area: village.name,
        reason: village.reason,
        level: village.level,
        source: "database",
        district_id: null,
        village_id: village.id ?? null,
      };
    }
  }

  // مناطق الظلم المحظورة من المصدر الموحد (جدول injustice_areas، وقبل
  // لصق SQL ملف injusticeAreas.js احتياطاً) إلى جانب علم is_restricted.
  for (const area of index?.injusticeAreas || []) {
    if (area?.level !== "banned") continue;
    if (!injusticeAreaMatches(listing, area, index?.injusticeAreas)) continue;
    return {
      area: area.name,
      reason: area.reason || "",
      level: "injustice",
      source: index?.injusticeSource === "database" ? "injustice_areas" : "injustice_fallback",
      slug: area.slug || area.id || "",
      district_id: area.district_id ?? null,
      village_id: area.village_id ?? null,
    };
  }

  return null;
}

// المشبوه لا يُمنع كالمحظور: يُوسم area_review ويدخل معلقاً لمراجعة الإدارة
// قبل أي نشر، كما في قواعد السحب. المحظور يتقدم دائماً على المشبوه.
export function findSuspiciousAreaDetail(
  listing = {},
  index = activeRestrictionIndex
) {
  if (findRestrictedAreaDetail(listing, index)) return null;

  for (const district of index?.suspiciousDistricts || []) {
    if (!matchesLocationContext(listing, district.cityName)) continue;
    if (
      fieldMatchesName(listing?.district, district.name) ||
      fieldMatchesName(listing?.village, district.name) ||
      fieldMatchesName(listing?.location_detail, district.name)
    ) {
      return { area: district.name, reason: district.reason, level: district.level, source: "database", district_id: district.id ?? null, village_id: null };
    }
  }

  for (const village of index?.suspiciousVillages || []) {
    if (!matchesLocationContext(listing, village.cityName)) continue;
    if (
      fieldMatchesName(listing?.village, village.name) ||
      fieldMatchesName(listing?.district, village.name) ||
      fieldMatchesName(listing?.location_detail, village.name)
    ) {
      return { area: village.name, reason: village.reason, level: village.level, source: "database", district_id: null, village_id: village.id ?? null };
    }
  }

  // اسم مشترك مع منطقة محظورة بلا سياق محافظة ولا إحداثيات تحسمه:
  // لا حظر بالاسم وحده ولا نشر، بل مراجعة إدارة معلّقة.
  for (const area of index?.injusticeAreas || []) {
    if (injusticeAreaMatchState(listing, area, index?.injusticeAreas) !== "ambiguous") continue;
    return {
      area: area.name,
      reason: `اسم مشترك بين محافظات بلا سياق يحسمه، يحتاج تحقق الإدارة قبل النشر. ${area.reason || ""}`.trim(),
      level: "injustice",
      source: index?.injusticeSource === "database" ? "injustice_areas" : "injustice_fallback",
      slug: area.slug || area.id || "",
      district_id: area.district_id ?? null,
      village_id: area.village_id ?? null,
      ambiguous_shared_name: true,
    };
  }

  for (const area of index?.injusticeAreas || []) {
    if (area?.level !== "review") continue;
    if (!injusticeAreaMatches(listing, area, index?.injusticeAreas)) continue;
    return {
      area: area.name,
      reason: area.reason || "",
      level: "injustice",
      source: index?.injusticeSource === "database" ? "injustice_areas" : "injustice_fallback",
      slug: area.slug || area.id || "",
      district_id: area.district_id ?? null,
      village_id: area.village_id ?? null,
    };
  }

  return null;
}

export function findListingAreaStatus(listing = {}, index = activeRestrictionIndex) {
  const restricted = findRestrictedAreaDetail(listing, index);
  if (restricted) return { status: "banned", ...restricted };
  const suspicious = findSuspiciousAreaDetail(listing, index);
  if (suspicious) return { status: "review", ...suspicious };
  return { status: "clean", area: "", reason: "", level: "", source: "" };
}

export function findRestrictedArea(listing = {}) {
  return findRestrictedAreaDetail(listing)?.area || null;
}

export function isRestrictedArea(listing = {}) {
  return Boolean(findRestrictedArea(listing));
}

export function partitionRestrictedListings(listings = []) {
  const allowedListings = [];
  const restrictedListings = [];

  (Array.isArray(listings) ? listings : []).forEach((listing, index) => {
    const restriction = findRestrictedAreaDetail(listing);

    if (restriction) {
      restrictedListings.push({
        listing,
        index,
        area: restriction.area,
        reason: restriction.reason,
      });
    } else {
      allowedListings.push({ listing, index });
    }
  });

  return { allowedListings, restrictedListings };
}

export class RestrictedAreaError extends Error {
  constructor(listing, area, source = "add") {
    const title = String(listing?.title || "إعلان بلا عنوان").trim();
    super(`تم تجاوز الإعلان «${title}» × لعدم إمكان نشره في موقعه: ${area}`);
    this.name = "RestrictedAreaError";
    this.code = "RESTRICTED_AREA";
    this.area = area;
    this.listing = listing;
    this.source = source;
  }
}

export function dispatchRestrictedAreaEvent(detail) {
  if (typeof window === "undefined") return;

  window.dispatchEvent(
    new CustomEvent("restricted-area-event", {
      detail,
    })
  );
}

export function assertListingAreaAllowed(listing, source = "add") {
  const restriction = findRestrictedAreaDetail(listing);
  if (!restriction) {
    const suspicious = findSuspiciousAreaDetail(listing);
    if (suspicious) {
      dispatchRestrictedAreaEvent({
        kind: "review",
        source,
        listing,
        area: suspicious.area,
        reason: suspicious.reason || "",
        restrictionLevel: suspicious.level,
        restrictionSource: suspicious.source,
      });
    }
    return suspicious;
  }

  dispatchRestrictedAreaEvent({
    kind: "restricted",
    source,
    listing,
    area: restriction.area,
    reason: restriction.reason || RESTRICTED_AREA_MESSAGE,
    restrictionLevel: restriction.level,
    restrictionSource: restriction.source,
  });

  const error = new RestrictedAreaError(listing, restriction.area, source);
  error.reason = restriction.reason || RESTRICTED_AREA_MESSAGE;
  throw error;
}

export function reportImportedListingSuccess(listing) {
  dispatchRestrictedAreaEvent({
    kind: "import-success",
    source: "import",
    listing,
  });
}

// وسم المشبوه على الإعلان نفسه: area_review بظهور admin، ويدخل معلقاً
// لمراجعة الإدارة. لا يُكتب شرح تدقيقي في حقول الإعلان العامة.
export function withAreaReview(listing = {}, review = null) {
  if (!review?.area) return listing;
  const extra = listing.extra_fields && typeof listing.extra_fields === "object"
    ? listing.extra_fields
    : {};
  return {
    ...listing,
    admin_status: "pending",
    extra_fields: {
      ...extra,
      area_review: review.reason ? `${review.area} — ${review.reason}` : review.area,
      visibility: { ...(extra.visibility || {}), area_review: "admin" },
    },
  };
}
