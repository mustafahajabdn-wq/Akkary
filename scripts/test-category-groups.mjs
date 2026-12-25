import assert from "node:assert";
import {
  expandCategoryFilterValues,
  normalizeCategoryGroup,
  sameCategoryGroup,
  categoryDisplayLabel,
  mergeCategoryOptions
} from "../src/shared/utils/categoryGroups.js";

// الفلتر «شقة/بيت» يجلب الفئات الثلاث المخزنة
assert.deepEqual(expandCategoryFilterValues("شقة/بيت"), ["شقة", "بيت", "منزل"]);
assert.deepEqual(expandCategoryFilterValues("شقة"), ["شقة", "بيت", "منزل"]);
assert.deepEqual(expandCategoryFilterValues("بيت"), ["شقة", "بيت", "منزل"]);
assert.deepEqual(expandCategoryFilterValues("منزل"), ["شقة", "بيت", "منزل"]);
// «بيت عربي» مستقل لا يدخل الدمج
assert.deepEqual(expandCategoryFilterValues("بيت عربي"), ["بيت عربي"]);
assert.deepEqual(expandCategoryFilterValues("محل"), ["محل تجاري", "محل"]);
assert.deepEqual(expandCategoryFilterValues("الكل"), []);

assert.equal(normalizeCategoryGroup("منزل"), "شقة/بيت");
assert.equal(normalizeCategoryGroup("بيت عربي"), "بيت عربي");
assert.ok(sameCategoryGroup("منزل", "شقة/بيت"));
assert.ok(sameCategoryGroup("بيت", "شقة"));
assert.ok(!sameCategoryGroup("بيت عربي", "شقة/بيت"));
assert.ok(!sameCategoryGroup("شقة", "بيت عربي"));

assert.equal(categoryDisplayLabel("شقة"), "شقة/بيت");
assert.equal(categoryDisplayLabel("بيت عربي"), "بيت عربي");

const merged = mergeCategoryOptions([
  { name: "شقة", icon: "🏢" },
  { name: "بيت عربي", icon: "🏠" },
  { name: "منزل", icon: "🏡" },
  { name: "بيت", icon: "" },
  { name: "محل", icon: "🏪" }
]);
assert.deepEqual(merged.map(t => t.name), ["شقة/بيت", "بيت عربي", "محل تجاري"]);

console.log("category-groups tests passed");
