import assert from "node:assert/strict";
import {
  analyzePrice,
  formatPricePerMeterBadge,
  listingLocationClass,
  pricePerMeter,
  trimPriceOutliers,
} from "../src/shared/utils/priceAnalysis.js";

const base = {
  id: 1,
  title: "شقة على الشارع الرئيسي",
  description: "",
  price: 85000,
  currency: "USD",
  type: "sell",
  category: "شقة",
  city: "حماة",
  district: "جنوب الملعب",
  total_area: 100,
};

assert.equal(pricePerMeter(base), 850);
assert.equal(pricePerMeter({ price: 0, total_area: 100 }), null);
assert.equal(pricePerMeter({ price: 1000, total_area: 0, net_area: 50 }), 20);
assert.equal(formatPricePerMeterBadge(base), "850 $/م²");
assert.equal(
  formatPricePerMeterBadge({ ...base, type: "rent", price: 250 }),
  "2.5 $/م²/شهر"
);
assert.equal(formatPricePerMeterBadge({ ...base, type: "want_buy" }), null);

// تصنيف الموقع
assert.equal(listingLocationClass(base), "main");
assert.equal(listingLocationClass({ title: "بيت خلفي بدخلة" }), "back");
assert.equal(listingLocationClass({ title: "محل على شارع فرعي" }), "side");
assert.equal(listingLocationClass({ title: "شقة قرب الشارع الرئيسي" }), null);
assert.equal(listingLocationClass({ title: "شقة بلكون خلفي على الشارع الرئيسي" }), "main");
assert.equal(listingLocationClass({ title: "واجهة على الشارع الفرعي" }), "side");
assert.equal(listingLocationClass({ title: "شقة عادية" }), null);

// استبعاد الشاذ جداً
assert.deepEqual(trimPriceOutliers([800, 850, 900, 950, 20000]), [800, 850, 900, 950]);

function sample(id, perMeter, extra = {}) {
  return {
    id,
    title: "شقة على الشارع الرئيسي",
    description: "",
    price: perMeter * 100,
    currency: "USD",
    type: "sell",
    category: "شقة",
    city: "حماة",
    district: "جنوب الملعب",
    total_area: 100,
    ...extra,
  };
}

// عيّنات فئة الموقع كافية: الوسيط منها لا من الحي كله
const classResult = analyzePrice(base, [
  sample(2, 1000),
  sample(3, 1100),
  sample(4, 1200),
  sample(5, 400, { title: "شقة خلفية" }),
  sample(6, 450, { title: "شقة خلفية" }),
  sample(7, 500, { title: "شقة خلفية" }),
  // مستبعدات: حي آخر، عملة أخرى، فئة أخرى، نوع آخر، الإعلان نفسه
  sample(8, 100, { district: "حي آخر" }),
  sample(9, 100, { currency: "SYP" }),
  sample(10, 100, { category: "محل" }),
  sample(11, 100, { type: "rent" }),
  sample(1, 100),
]);
assert.equal(classResult.scope, "class");
assert.equal(classResult.count, 3);
assert.equal(classResult.median, 1100);
assert.equal(classResult.min, 1000);
assert.equal(classResult.max, 1200);
assert.ok(classResult.diffPct < 0); // أرخص من الوسيط
assert.equal(classResult.fewSamples, false);

// عيّنات الفئة قليلة: رجوع لمتوسط الحي مع تنبيه
const fallback = analyzePrice(base, [
  sample(2, 700),
  sample(3, 400, { title: "شقة خلفية" }),
  sample(4, 450, { title: "شقة خلفية" }),
  sample(5, 500, { title: "شقة عادية" }),
]);
assert.equal(fallback.scope, "district");
assert.equal(fallback.fewSamples, true);
assert.equal(fallback.count, 4);

// عيّنات الحي أقل من 3: لا حساب، لكن نتيجة موسومة للعرض غير الفعّال
const insufficient = analyzePrice(base, [sample(2, 1000), sample(3, 1100)]);
assert.equal(insufficient.insufficient, true);
assert.equal(insufficient.count, 2);
assert.equal(insufficient.district, "جنوب الملعب");
assert.equal(analyzePrice(base, []).count, 0);
const missingDistrict = analyzePrice({ ...base, district: "" }, [sample(2, 1000), sample(3, 1100), sample(4, 1200)]);
assert.equal(missingDistrict.unavailable, true);
assert.deepEqual(missingDistrict.missing, ["district"]);

// بلا سعر: الوسيط والنطاق التقديري يظهران والمقارنة معطّلة
const unpriced = analyzePrice({ ...base, price: 0 }, [sample(2, 1000), sample(3, 1100), sample(4, 1200)]);
assert.equal(unpriced.comparisonAvailable, false);
assert.equal(unpriced.comparisonReason, "no_price");
assert.equal(unpriced.diffPct, null);
assert.equal(unpriced.median, 1100);
assert.equal(unpriced.estimatedPrice, 110000);
assert.equal(unpriced.estimatedMin, 100000);
assert.equal(unpriced.estimatedMax, 120000);

// بلا سعر وعيّنات الحي بالليرة فقط: تُختار عملة العيّنات الكافية
const unpricedSyp = analyzePrice({ ...base, price: 0 }, [
  sample(2, 100000, { currency: "SYP" }),
  sample(3, 110000, { currency: "SYP" }),
  sample(4, 120000, { currency: "SYP" }),
]);
assert.equal(unpricedSyp.currency, "SYP");
assert.equal(unpricedSyp.median, 110000);

// بسعر وبلا مساحة: الوسيط يظهر ولا تقدير لمساحة مجهولة
const noArea = analyzePrice({ ...base, total_area: 0 }, [sample(2, 1000), sample(3, 1100), sample(4, 1200)]);
assert.equal(noArea.comparisonReason, "no_area");
assert.equal(noArea.median, 1100);
assert.equal(noArea.estimatedPrice, null);

// طلب شراء: وسيط سوق البيع وتقدير، والميزانية لا تُعامل كسعر عرض
const want = analyzePrice({ ...base, type: "want_buy" }, [sample(2, 1000), sample(3, 1100), sample(4, 1200)]);
assert.equal(want.isWant, true);
assert.equal(want.comparisonReason, "want_budget");
assert.equal(want.median, 1100);
assert.equal(analyzePrice({ ...base, type: "unknown" }, []), null);

// الفئة بمجموعتها: شقة تقارن ببيت/منزل، لا بمحل أو أرض أو بيت عربي
const apartmentGroup = analyzePrice(base, [
  sample(2, 1000, { category: "بيت" }),
  sample(3, 1100, { category: "منزل" }),
  sample(4, 1200),
  sample(5, 100, { category: "محل تجاري" }),
  sample(6, 100, { category: "أرض" }),
  sample(7, 100, { category: "بيت عربي" }),
]);
assert.equal(apartmentGroup.count, 3);
assert.equal(apartmentGroup.median, 1100);
assert.equal(apartmentGroup.category, "شقة/بيت");

// محل تجاري يقارن بمحل، لا بشقة
const shopGroup = analyzePrice({ ...base, category: "محل تجاري" }, [
  sample(2, 2000, { category: "محل" }),
  sample(3, 2100, { category: "محل تجاري" }),
  sample(4, 2200, { category: "محل" }),
  sample(5, 100, { category: "شقة" }),
  sample(6, 100, { category: "أرض" }),
]);
assert.equal(shopGroup.count, 3);
assert.equal(shopGroup.median, 2100);
assert.equal(shopGroup.category, "محل");

console.log("price-analysis tests passed");
