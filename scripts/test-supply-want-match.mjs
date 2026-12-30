import assert from "node:assert";
import { matchScore, matchCounterpartTypes, isWantListingType, isShowWantMatchesEnabled } from "../src/shared/utils/wantMatching.js";
// عرض شقة للبيع يطابق طلب شراء شقة بنفس المدينة والحي والسعر والمساحة
const supply = { id: 1, type: "sell", category: "شقة", title: "شقة سكنية للبيع في الفرقان", city: "حلب", district: "الفرقان", price: 30000, currency: "USD", total_area: 120 };
const demand = { id: 2, type: "want_buy", category: "شقة", title: "مطلوب شقة سكنية في الفرقان", city: "حلب", district: "الفرقان", price: 30000, currency: "USD", total_area: 120 };
assert.ok(matchScore(demand, supply), "supply should match want");
// مدينة مختلفة لا تطابق
assert.equal(matchScore({ ...demand, city: "حمص" }, supply), null);
// نوع العملية يُفلتر في الاستعلام (want_buy للبيع وwant_rent للإيجار)
// كما في قسم مطابقة المطلوب الحالي، لا في درجة التوافق.
// الاتجاهان: عرض←طلب وطلب←عرض، والخيار نفسه للاثنين
assert.deepEqual(matchCounterpartTypes("sell"), ["want_buy"]);
assert.deepEqual(matchCounterpartTypes("rent"), ["want_rent"]);
assert.deepEqual(matchCounterpartTypes("want_buy"), ["sell", "للبيع"]);
assert.deepEqual(matchCounterpartTypes("want_rent"), ["rent", "للإيجار", "للايجار"]);
assert.equal(matchCounterpartTypes("unknown"), null);
assert.equal(isWantListingType("want_buy"), true);
assert.equal(isWantListingType("sell"), false);
// الافتراضي غير مفعّل: لا يفتح إلا true صريحة (قبل SQL/غياب الحقل = معطّل)
assert.equal(isShowWantMatchesEnabled({ show_want_matches: true }), true);
assert.equal(isShowWantMatchesEnabled({ show_want_matches: false }), false);
assert.equal(isShowWantMatchesEnabled({}), false);
assert.equal(isShowWantMatchesEnabled(null), false);
assert.equal(isShowWantMatchesEnabled(undefined), false);
console.log("supply-want-match tests passed");
