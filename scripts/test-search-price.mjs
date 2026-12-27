import assert from "node:assert/strict";
import { extractSearchPrice } from "../src/shared/utils/searchPrice.js";

// حالة مصطفى من صفحة الزوار: «بحدود» نطاق تقريبي ±20%،
// و«25000 الف» رقم كامل بوحدة مكررة فلا يُضرب بألف.
assert.deepEqual(extractSearchPrice("حلب شقة للبيع بحدود 25000 الف"), {
  min: 20000, max: 30000, exact: null, minExclusive: false, maxExclusive: false,
});
assert.deepEqual(extractSearchPrice("بحدود 25 الف"), {
  min: 20000, max: 30000, exact: null, minExclusive: false, maxExclusive: false,
});
assert.deepEqual(extractSearchPrice("حوالي 30000 دولار"), {
  min: 24000, max: 36000, exact: null, minExclusive: false, maxExclusive: false,
});
assert.deepEqual(extractSearchPrice("تقريباً 5 مليون"), {
  min: 4000000, max: 6000000, exact: null, minExclusive: false, maxExclusive: false,
});
assert.deepEqual(extractSearchPrice("شقة بنحو 25000"), {
  min: 20000, max: 30000, exact: null, minExclusive: false, maxExclusive: false,
});
// سعر تقريبي صغير بلا وحدة (إيجار) يبقى كما هو.
assert.deepEqual(extractSearchPrice("إيجار بحدود 500 دولار"), {
  min: 400, max: 600, exact: null, minExclusive: false, maxExclusive: false,
});

// سعر دقيق وحيد بلا «بحدود» يبقى مساواة تامة كما كان.
assert.equal(extractSearchPrice("25 الف").exact, 25000);
assert.equal(extractSearchPrice("5 مليون").exact, 5000000);
assert.equal(extractSearchPrice("شقة بسعر 25000").exact, 25000);

// وحدة مكررة مع رقم مكتوب كاملاً لا تُضرب.
assert.equal(extractSearchPrice("25000 الف").exact, 25000);
assert.equal(extractSearchPrice("5000000 مليون").exact, 5000000);

// نطاق وحد أعلى كما كانا.
assert.deepEqual(extractSearchPrice("بين 20 و30 الف"), {
  min: 20000, max: 30000, exact: null, minExclusive: false, maxExclusive: false,
});
assert.deepEqual(extractSearchPrice("تحت 25000"), {
  min: null, max: 25000, exact: null, minExclusive: false, maxExclusive: true,
});
assert.deepEqual(extractSearchPrice("فوق 25 الف"), {
  min: 25000, max: null, exact: null, minExclusive: true, maxExclusive: false,
});

// بلا سعر: لا شيء.
assert.deepEqual(extractSearchPrice("شقة للبيع في حلب"), {
  min: null, max: null, exact: null, minExclusive: false, maxExclusive: false,
});

console.log("search price tests passed");
