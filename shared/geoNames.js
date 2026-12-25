// توحيد صيغ أسماء المدن والأحياء والقرى مقابل جداول
// cities/districts/villages، حتى لا تنفصل صيغة إملائية مختلفة
// (ادلب/إدلب، حماه/حماة، اللاذقيه/اللاذقية) عن الفلتر والعدّادات وSEO.
// يستعمله الاستيراد في المتصفح ودوال api على الخادم معاً.

export function normalizeArabicName(value = "") {
  return String(value || "")
    .trim()
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

// أسماء ملتصقة أو مختصرة لا يلتقطها التطبيع وحده.
const NAME_ALIASES = {
  "ديرالزور": "دير الزور",
  "ريفدمشق": "ريف دمشق",
  "حسكه": "الحسكة",
  "لاذقيه": "اللاذقية",
  "قنيطره": "القنيطرة",
};

export function buildNameIndex(names = []) {
  const index = new Map();
  for (const name of names) {
    const clean = String(name || "").trim();
    if (!clean) continue;
    const key = normalizeArabicName(clean);
    if (!index.has(key)) index.set(key, clean);
  }
  return index;
}

// يعيد الاسم الرسمي من الجدول إن وُجدت صيغة مطابقة بعد التطبيع،
// وإلا يعيد النص كما هو (قرية صغيرة غير مسجلة مثلاً) فلا يضيع.
export function canonicalGeoName(value, index) {
  const clean = String(value || "").trim().replace(/\s+/g, " ");
  if (!clean) return clean;
  if (index?.has(normalizeArabicName(clean))) {
    return index.get(normalizeArabicName(clean));
  }
  const alias = NAME_ALIASES[normalizeArabicName(clean).replace(/\s+/g, "")];
  if (alias && (!index || index.has(normalizeArabicName(alias)))) return alias;
  return clean;
}
