// اختبار تصنيف/دمج خدمات الخريطة بلا شبكة.
import assert from "node:assert";
import { dedupe, normalizeName } from "./collect-poi-syria.mjs";

assert.equal(normalizeName("مدرسة الأمل"), normalizeName("مدرسه الامل"));

const base = {
  subtype: "school", name_ar: "", name_en: "", source_url: "",
  source_dataset_date: "2026-12-30", governorate: "", district_adm2: "", subdistrict_adm3: "",
};
const { kept, merged } = dedupe([
  // نفس عنصر OSM من مصدرين
  { ...base, category: "school", name: "مدرسة الأمل", lat: 33.5, lng: 36.3, source: "osm", source_id: "node/1" },
  { ...base, category: "school", name: "مدرسة الأمل", lat: 33.5, lng: 36.3, source: "hotosm", source_id: "node/1", governorate: "Damascus" },
  // مبنى بلا اسم قرب مدرسة مسماة: نفس المكان
  { ...base, category: "school", name: "", lat: 33.5004, lng: 36.3004, source: "osm", source_id: "way/2" },
  // مدرسة أخرى بعيدة بنفس الاسم: لا تُدمج
  { ...base, category: "school", name: "مدرسة الأمل", lat: 33.52, lng: 36.32, source: "osm", source_id: "node/3" },
  // فئة مختلفة بنفس المكان: لا تُدمج
  { ...base, category: "mosque", subtype: "place_of_worship", name: "جامع الأمل", lat: 33.5, lng: 36.3, source: "osm", source_id: "node/4" },
]);

assert.equal(kept.length, 3, `expected 3 kept, got ${kept.length}`);
assert.equal(merged, 2);
const damascusSchool = kept.find((r) => r.source_id === "node/1");
assert.equal(damascusSchool.governorate, "Damascus");
assert.deepEqual(damascusSchool.sources.sort(), ["hotosm", "osm"]);

console.log("poi collect tests ok");
