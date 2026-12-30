import assert from "node:assert";
import { matchScore, matchCounterpartTypes, isWantListingType, isShowWantMatchesEnabled, isGlobalMatchEnabled } from "../src/shared/utils/wantMatching.js";
// عرض شقة للبيع يطابق طلب شراء شقة بنفس المدينة والحي والسعر والمساحة
const supply = { id: 1, type: "sell", category: "شقة", title: "شقة سكنية للبيع في الفرقان", city: "حلب", district: "الفرقان", price: 30000, currency: "USD", total_area: 120 };
const demand = { id: 2, type: "want_buy", category: "شقة", title: "مطلوب شقة سكنية في الفرقان", city: "حلب", district: "الفرقان", price: 30000, currency: "USD", total_area: 120 };
assert.ok(matchScore(demand, supply), "supply should match want");
// مدينة مختلفة لا تطابق
assert.equal(matchScore({ ...demand, city: "حمص" }, supply), null);
// نوع العملية يُفلتر في الاستعلام (want_buy للبيع وwant_rent للإيجار)
// كما في قسم مطابقة المطلوب الحالي، لا في درجة التوافق.
// الاتجاهان: عرض←طلب وطلب←عرض، ولكل اتجاه خيار منفصل
assert.deepEqual(matchCounterpartTypes("sell"), ["want_buy"]);
assert.deepEqual(matchCounterpartTypes("rent"), ["want_rent"]);
assert.deepEqual(matchCounterpartTypes("want_buy"), ["sell", "للبيع"]);
assert.deepEqual(matchCounterpartTypes("want_rent"), ["rent", "للإيجار", "للايجار"]);
assert.equal(matchCounterpartTypes("unknown"), null);
assert.equal(isWantListingType("want_buy"), true);
assert.equal(isWantListingType("sell"), false);
// الافتراضي غير مفعّل، والخياران منفصلان: تفعيل أحدهما لا يفعّل الآخر
assert.equal(isShowWantMatchesEnabled({ show_supply_want_matches: true, show_want_supply_matches: false }, false), true);
assert.equal(isShowWantMatchesEnabled({ show_supply_want_matches: true, show_want_supply_matches: false }, true), false);
assert.equal(isShowWantMatchesEnabled({ show_supply_want_matches: false, show_want_supply_matches: true }, false), false);
assert.equal(isShowWantMatchesEnabled({ show_supply_want_matches: false, show_want_supply_matches: true }, true), true);
assert.equal(isShowWantMatchesEnabled({}, false), false);
assert.equal(isShowWantMatchesEnabled({}, true), false);
assert.equal(isShowWantMatchesEnabled(null, false), false);
assert.equal(isShowWantMatchesEnabled(undefined, true), false);
// قبل لصق SQL الجديد: الحقل القديم وحده يبقى مرجعاً مؤقتاً
assert.equal(isShowWantMatchesEnabled({ show_want_matches: true }, false), true);
assert.equal(isShowWantMatchesEnabled({ show_want_matches: true }, true), true);
// المفتاحان العامان للموقع كله: الافتراضي مفعّل، وإطفاء أحدهما لا يطفئ الآخر
assert.equal(isGlobalMatchEnabled({}, false), true);
assert.equal(isGlobalMatchEnabled({}, true), true);
assert.equal(isGlobalMatchEnabled({ supply_match_section_enabled: "false" }, false), false);
assert.equal(isGlobalMatchEnabled({ supply_match_section_enabled: "false" }, true), true);
assert.equal(isGlobalMatchEnabled([{ key: "want_match_section_enabled", value: "false" }], true), false);
assert.equal(isGlobalMatchEnabled([{ key: "want_match_section_enabled", value: "false" }], false), true);
console.log("supply-want-match tests passed");
