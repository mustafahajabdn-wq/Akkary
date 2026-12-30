import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  assertListingAreaAllowed,
  buildRestrictedAreaIndex,
  findListingAreaStatus,
  findRestrictedArea,
  findSuspiciousAreaDetail,
  findRestrictedAreaDetail,
  injusticeAreaAliases,
  matchInjusticeAreaLocation,
  normalizeArabicText,
  partitionRestrictedListings,
  setRestrictedAreaIndex,
  withAreaReview,
} from "../src/shared/utils/restrictedAreas.js";
import { INJUSTICE_AREAS } from "../src/shared/data/injusticeAreas.js";

const restrictionIndex = buildRestrictedAreaIndex({
  cities: [
    { id: 1, name: "دمشق" },
    { id: 2, name: "ريف دمشق" },
    { id: 3, name: "الحسكة" },
    { id: 4, name: "حلب" },
    { id: 5, name: "اللاذقية" },
  ],
  districts: [
    { id: 10, name: "معضمية الشام", city_id: 2, is_restricted: false },
    { id: 11, name: "المعضمية", city_id: 2, is_restricted: false },
    { id: 12, name: "المزة جبل", city_id: 1, is_restricted: false },
    { id: 13, name: "دمر", city_id: 1, is_restricted: false },
    { id: 14, name: "كفرسوسة", city_id: 1, is_restricted: false },
    // الحظر على أدنى مستوى فقط: منطقة/حي بعلم حظر قديم مشبوه لا محظور.
    { id: 19, name: "عفرين", city_id: 4, is_restricted: true, restriction_reason: "استيلاء" },
    { id: 20, name: "الكيلانية", city_id: 1, is_restricted: true, restriction_reason: "استملاك" },
    { id: 15, name: "المزة", city_id: 1, is_restricted: false },
    { id: 16, name: "القامشلي", city_id: 3, is_restricted: false },
    { id: 17, name: "حي الزهراء", city_id: 4, is_restricted: false },
    { id: 18, name: "جبلة", city_id: 5, is_restricted: false },
  ],
  villages: [
    { id: 100, name: "القحطانية", district_id: 16, is_restricted: true, restriction_reason: "قرية تحتاج إلى مراجعة" },
    { id: 101, name: "الشراشير", district_id: 18, is_restricted: true, restriction_reason: "قرية تحتاج إلى مراجعة" },
    { id: 102, name: "السومرية", district_id: 11, is_restricted: true, restriction_reason: "مراجعة الملكية" },
    { id: 103, name: "المزة 86", district_id: 12, is_restricted: true, restriction_reason: "مراجعة الملكية" },
    { id: 104, name: "حي الورود", district_id: 13, is_restricted: true, restriction_reason: "مراجعة الملكية" },
    { id: 105, name: "ماروتا سيتي", district_id: 14, is_restricted: true, restriction_reason: "مراجعة الملكية" },
    { id: 106, name: "جنديرس", district_id: 19, is_restricted: true, restriction_reason: "استيلاء" },
  ],
});

setRestrictedAreaIndex(restrictionIndex);

function assertAllowed(listing, label) {
  assert.equal(findRestrictedArea(listing), null, label);
}

function assertRestricted(listing, expected, label) {
  assert.equal(findRestrictedArea(listing), expected, label);
}

assert.equal(
  normalizeArabicText("  المَزَّة ٨٦  "),
  "المزه 86"
);

assertAllowed(
  { city: "ريف دمشق", district: "معضمية الشام" },
  "معضمية الشام العادية يجب أن تبقى مسموحة"
);

assertRestricted(
  { city: "ريف دمشق", district: "السومرية" },
  "السومرية",
  "السومرية يجب أن تُحظر من سجل قرية/حي في أدنى مستوى"
);

assertRestricted(
  { city: "دمشق", district: "المزة ٨٦" },
  "المزة 86",
  "الأرقام العربية والإنجليزية يجب أن تتطابق"
);

assertRestricted(
  { city: "دمشق", district: "حي الورود" },
  "حي الورود",
  "حي الورود بدمشق يجب أن يُحظر"
);

assertAllowed(
  { city: "حلب", district: "حي الورود" },
  "الاسم نفسه خارج دمشق لا يُحظر"
);

assertRestricted(
  { city: "دمشق", district: "ماروتا سيتي" },
  "ماروتا سيتي",
  "ماروتا سيتي يجب أن تُحظر"
);

assertAllowed(
  { city: "دمشق", district: "المزة" },
  "المزة العادية يجب أن تبقى مسموحة"
);

assertAllowed(
  { city: "الحسكة", district: "القامشلي" },
  "القامشلي ليست محظورة كاملة"
);

// عفرين والكيلانية: مشبوهتان لا محظورتان كاملتين، وفروعهما محظورة.
assert.equal(findListingAreaStatus({ city: "حلب", district: "عفرين" }, restrictionIndex).status, "review");
assert.equal(findListingAreaStatus({ city: "دمشق", district: "الكيلانية" }, restrictionIndex).status, "review");
assertRestricted(
  { city: "حلب", district: "عفرين", village: "جنديرس" },
  "جنديرس",
  "فرع عفرين المحظور في أدنى مستوى يُحظر"
);

assertRestricted(
  {
    city: "الحسكة",
    district: "القامشلي",
    village: "القحطانية",
  },
  "القحطانية",
  "القرية المحظورة يجب أن تُحظر من حقل village"
);

assertRestricted(
  {
    city: "الحسكة",
    district: "القامشلي",
    location_detail: "العقار ضمن قرية القحطانية",
  },
  "القحطانية",
  "تُقبل صيغة قرية واضحة داخل location_detail"
);

assertAllowed(
  { city: "حلب", district: "حي الزهراء" },
  "حي الزهراء في حلب يجب أن يبقى مسموحًا"
);

assertAllowed(
  {
    city: "دمشق",
    district: "المزة",
    title: "إطلالة باتجاه السومرية",
    description: "ذُكرت ماروتا سيتي ضمن وصف عابر",
  },
  "العنوان والوصف لا يدخلان في الفحص"
);

// مدينة فارغة أو رقعة تعديل جزئية لا تُلغي الحظر
assertRestricted(
  { district: "المزة 86" },
  "المزة 86",
  "بلا مدينة يبقى اسم الحي المحظور محظوراً"
);
assertRestricted(
  { location_detail: "قرب المزة 86" },
  "المزة 86",
  "تفصيل موقع وحده بلا مدينة يُحظر، وبأل التعريف أيضاً"
);
// دمشق وريفها سياق واحد
assertRestricted(
  { city: "دمشق", district: "السومرية" },
  "السومرية",
  "إعلان ريف دمشق موسوم بدمشق لا يفلت"
);
// اسم القرية المحظورة داخل عبارة في حقل الحي
assertRestricted(
  { city: "الحسكة", district: "قرية القحطانية" },
  "القحطانية",
  "اسم القرية داخل عبارة في حقل الحي يُحظر"
);
assertRestricted(
  { city: "دمشق", district: "حي الورود", village: "" },
  "حي الورود",
  "حي الورود بصيغة العبارة يُحظر"
);
// الاسم نفسه في محافظة بعيدة يبقى مسموحاً
assertAllowed(
  { city: "اللاذقية", district: "حي الورود" },
  "حي الورود خارج دمشق مسموح"
);

const batch = partitionRestrictedListings([
  { title: "مسموح 1", city: "ريف دمشق", district: "معضمية الشام" },
  { title: "مسموح 2", city: "دمشق", district: "المزة" },
  { title: "محظور 1", city: "دمشق", district: "المزة 86" },
  { title: "محظور 2", city: "الحسكة", district: "القامشلي", village: "القحطانية" },
]);

assert.equal(batch.allowedListings.length, 2);
assert.equal(batch.restrictedListings.length, 2);
assert.deepEqual(
  batch.restrictedListings.map((item) => item.area),
  ["المزة 86", "القحطانية"]
);

let insertCalled = false;
try {
  assertListingAreaAllowed(
    { title: "اختبار", city: "دمشق", district: "المزة 86" },
    "add"
  );
  insertCalled = true;
} catch (error) {
  assert.equal(error.code, "RESTRICTED_AREA");
  assert.equal(error.area, "المزة 86");
}
assert.equal(insertCalled, false);

const rulesServiceSource = readFileSync(
  new URL("../src/shared/services/restrictedAreaRulesService.js", import.meta.url),
  "utf8"
);
const userGuardSource = readFileSync(
  new URL("../src/shared/utils/installRestrictedAreaGuards.js", import.meta.url),
  "utf8"
);
const importerServiceSource = readFileSync(
  new URL("../src/admin/services/importerService.js", import.meta.url),
  "utf8"
);
const adminServiceSource = readFileSync(
  new URL("../src/admin/services/adminService.js", import.meta.url),
  "utf8"
);

assert.match(rulesServiceSource, /restricted_aliases/);
assert.match(rulesServiceSource, /is_restricted,restriction_reason/);
assert.match(userGuardSource, /await assertListingAreaAllowedAsync/);
assert.match(importerServiceSource, /await assertListingAreaAllowedAsync/);
assert.match(adminServiceSource, /assertListingPublishableById/);

// المصدر الموحد: مناطق الظلم إلى جانب أعلام جداول المواقع.
const unifiedIndex = buildRestrictedAreaIndex({
  cities: [
    { id: 1, name: "دمشق" },
    { id: 2, name: "ريف دمشق" },
    { id: 5, name: "اللاذقية" },
    { id: 6, name: "حلب" },
  ],
  districts: [
    { id: 20, name: "حرستا", city_id: 2, is_restricted: false, is_suspicious: true, suspicion_reason: "مختلطة" },
  ],
  villages: [],
  injusticeAreas: INJUSTICE_AREAS,
  injusticeSource: "fallback",
});
setRestrictedAreaIndex(unifiedIndex);

// محظورة بلا سجل في جداول المواقع تُمنع بالاسم من المصدر الموحد.
assert.equal(
  findRestrictedArea({ city: "اللاذقية", district: "جبلة", location_detail: "عرب الملك" }),
  "أرض وقفية ساحلية في عرب الملك / جبلة"
);
// جبلة كلها لا تُحظر باسم الأم.
assert.equal(findRestrictedArea({ city: "اللاذقية", district: "جبلة" }), null);
// جمعية الزهراء لا تُحظر كاملة قبل قرار مصطفى؛ موقع سرايا مول وحده محظور.
assert.equal(findRestrictedArea({ city: "حلب", district: "جمعية الزهراء" }), null);
assert.ok(findRestrictedArea({ city: "حلب", district: "جمعية الزهراء", location_detail: "سرايا مول" }));
// المشبوه يُكتشف ولا يُمنع كالمحظور، ويوسم معلقاً.
const review = findSuspiciousAreaDetail({ city: "ريف دمشق", district: "حرستا" });
assert.ok(review);
assert.equal(findRestrictedArea({ city: "ريف دمشق", district: "حرستا" }), null);
const annotated = withAreaReview({ title: "x", admin_status: "approved", extra_fields: {} }, review);
assert.equal(annotated.admin_status, "pending");
assert.ok(annotated.extra_fields.area_review.includes("حرستا"));
assert.equal(annotated.extra_fields.visibility.area_review, "admin");
// إحداثيات داخل دائرة محظورة صغيرة تحظر ولو غاب الاسم.
const kiwan = INJUSTICE_AREAS.find((a) => a.id === "kiwan");
assert.equal(
  findListingAreaStatus({ city: "دمشق", district: "المالكي", lat: kiwan.lat, lng: kiwan.lng }).status,
  "banned"
);
// مرادفات الاشتقاق لا تصنع اسم أمّ ولا عمومية.
for (const area of INJUSTICE_AREAS) {
  const aliases = injusticeAreaAliases(area).map(normalizeArabicText);
  assert.ok(!aliases.includes("جبله"), area.name);
  assert.ok(!aliases.includes("ريفها"), area.name);
}

// ربط صريح بمعرّف: مطابقة مؤكدة داخل المحافظة، والعنقود بلا رابط.
const linkCities = [{ id: 1, name: "حمص" }, { id: 2, name: "دمشق" }];
const linkDistricts = [
  { id: 10, name: "القصير", city_id: 1, is_restricted: false, is_suspicious: true },
  { id: 11, name: "القدم", city_id: 2, is_restricted: false, is_suspicious: true },
];
const linkVillages = [
  { id: 20, name: "القصير", district_id: 10, is_restricted: true, is_suspicious: false },
  { id: 21, name: "العسالي", district_id: 11, is_restricted: true, is_suspicious: false },
  { id: 22, name: "اللوان", district_id: 11, is_restricted: true, is_suspicious: false },
];
const qusayrLink = matchInjusticeAreaLocation(
  { name: "القصير وغرب العاصي", governorate: "حمص", level: "banned", aliases: ["القصير"] },
  { cities: linkCities, districts: linkDistricts, villages: linkVillages }
);
assert.equal(qusayrLink.village_id, 20);
assert.equal(qusayrLink.district_id, null);
const basiliaLink = matchInjusticeAreaLocation(
  { name: "باسيليا سيتي / اللوان والقدم والعسالي", governorate: "دمشق", level: "banned", aliases: ["اللوان", "القدم", "العسالي"] },
  { cities: linkCities, districts: linkDistricts, villages: linkVillages }
);
assert.equal(basiliaLink.district_id, null);
assert.equal(basiliaLink.village_id, null);
assert.match(basiliaLink.location_link_note, /واسعة/);
// الإنفاذ يستعمل الرابط أولاً: اسم السجل المرتبط يحسم ولو اختلف اسم المنطقة.
const linkedIndex = buildRestrictedAreaIndex({
  cities: linkCities,
  districts: linkDistricts,
  villages: linkVillages,
  injusticeAreas: [{ slug: "x", name: "اسم مختلف تماماً", governorate: "حمص", level: "banned", aliases: [], district_id: null, village_id: 20, lat: 0, lng: 0, radius: 0 }],
  injusticeSource: "database",
});
const linkedHit = findRestrictedAreaDetail({ city: "حمص", district: "القصير" }, linkedIndex);
assert.equal(linkedHit?.village_id, 20);

// أسماء مشتركة بين محافظات: الاسم وحده لا يحظر ولا ينشر.
// حسينية وادي بردى (إحداثيات قرب دمشق) ليست حسينية تل حميس المحظورة بالحسكة
// ولا حسينية دمشق المشبوهة، فهي نظيفة.
assert.equal(
  findListingAreaStatus({
    city: "وادي بردى",
    district: "الحسينية – وادي بردى",
    location_detail: "مشروع توسع شيخ زايد، الحسينية، وادي بردى",
    lat: 33.635,
    lng: 36.115,
  }, unifiedIndex).status,
  "clean"
);
// الاسم المشترك بلا سياق محافظة ولا إحداثيات: مراجعة معلّقة لا حظر ولا نشر.
for (const sharedName of ["الحسينية", "الحميدية", "المرجة", "الرميلة", "الكورنيش الجنوبي"]) {
  const status = findListingAreaStatus({ city: "", district: sharedName }, unifiedIndex);
  assert.equal(status.status, "review", sharedName);
  assert.equal(status.ambiguous_shared_name, true, sharedName);
}
// سياق المحافظة يحسم: حسينية تل حميس حُذفت من الخريطة (حيازة فقط)،
// فحسينية الحسكة نظيفة، وحسينية ريف دمشق مشبوهة.
assert.equal(
  findListingAreaStatus({ city: "الحسكة", district: "الحسينية" }, unifiedIndex).status,
  "clean"
);
assert.equal(
  findListingAreaStatus({ city: "ريف دمشق", district: "الحسينية" }, unifiedIndex).status,
  "review"
);
// إحداثيات قرب الدائرة تحسم ولو غاب سياق المحافظة.
const husainiyaBanned = INJUSTICE_AREAS.find((a) => a.id === "review-25");
assert.equal(
  findListingAreaStatus({
    city: "وادي بردى",
    district: "الحسينية",
    lat: husainiyaBanned.lat,
    lng: husainiyaBanned.lng,
  }, unifiedIndex).status,
  "review"
);

console.log("restricted area tests passed: location flags + unified injustice source + explicit links + shared names");
