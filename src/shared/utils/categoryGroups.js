// دمج «بيت» و«شقة» (و«منزل») في خيار واحد «شقة/بيت» دون تغيير قاعدة البيانات.
// بسوريا «بيت» و«شقة» بالمعنى نفسه تقريباً، أما «بيت عربي» فمختلف ويبقى مستقلاً.
// القيم المخزنة في listings.category تبقى كما هي؛ الدمج في الفلترة والعرض فقط،
// والإعلان الجديد يُحفظ بالفئة الموحدة «شقة».

export const APARTMENT_HOUSE_LABEL = "شقة/بيت";
export const APARTMENT_HOUSE_CANONICAL = "شقة";
export const APARTMENT_HOUSE_VALUES = ["شقة", "بيت", "منزل"];

const GROUP_SET = new Set([...APARTMENT_HOUSE_VALUES, APARTMENT_HOUSE_LABEL]);

export function isApartmentHouseCategory(value) {
  return GROUP_SET.has(String(value || "").trim());
}

// توسيع قيمة فلتر الفئة إلى كل القيم المخزنة التي يجب أن يجلبها.
export function expandCategoryFilterValues(value) {
  const v = String(value || "").trim();
  if (!v || v === "الكل") return [];
  if (isApartmentHouseCategory(v)) return [...APARTMENT_HOUSE_VALUES];
  if (v === "محل" || v === "محل تجاري") return ["محل تجاري", "محل"];
  return [v];
}

// تطبيع فئة إعلان أو فلتر لمقارنة موحدة: أعضاء المجموعة كلهم «شقة/بيت».
export function normalizeCategoryGroup(value) {
  const v = String(value || "").trim();
  if (!v || v === "الكل") return "";
  if (isApartmentHouseCategory(v)) return APARTMENT_HOUSE_LABEL;
  if (v === "محل") return "محل تجاري";
  return v;
}

export function sameCategoryGroup(a, b) {
  const nb = normalizeCategoryGroup(b);
  if (!nb) return true;
  return normalizeCategoryGroup(a) === nb;
}

// اسم العرض لفئة مخزنة أو قيمة فلتر.
export function categoryDisplayLabel(value) {
  const v = String(value || "").trim();
  if (isApartmentHouseCategory(v)) return APARTMENT_HOUSE_LABEL;
  if (v === "محل تجاري") return "محل";
  return v;
}

// دمج قائمة فئات قادمة من قاعدة البيانات: «شقة» و«بيت» و«منزل»
// تصير خياراً واحداً «شقة/بيت» في موضع أول ظهور لها، وبقية الفئات كما هي.
export function mergeCategoryOptions(types = []) {
  const out = [];
  let merged = null;
  for (const t of types || []) {
    const name = String(t?.name || "").trim();
    if (!name) continue;
    if (isApartmentHouseCategory(name)) {
      if (!merged) {
        merged = { ...t, name: APARTMENT_HOUSE_LABEL, icon: t.icon || "🏢" };
        out.push(merged);
      } else if (!merged.icon && t.icon) {
        merged.icon = t.icon;
      }
      continue;
    }
    if (name === "محل") {
      if (!out.some(x => x.name === "محل تجاري")) out.push({ ...t, name: "محل تجاري" });
      continue;
    }
    if (!out.some(x => x.name === name)) out.push(t);
  }
  return out;
}
