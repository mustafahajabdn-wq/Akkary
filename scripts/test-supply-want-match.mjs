import assert from "node:assert";
import { matchScore } from "../src/shared/utils/wantMatching.js";
// عرض شقة للبيع يطابق طلب شراء شقة بنفس المدينة والحي والسعر والمساحة
const supply = { id: 1, type: "sell", category: "شقة", title: "شقة سكنية للبيع في الفرقان", city: "حلب", district: "الفرقان", price: 30000, currency: "USD", total_area: 120 };
const demand = { id: 2, type: "want_buy", category: "شقة", title: "مطلوب شقة سكنية في الفرقان", city: "حلب", district: "الفرقان", price: 30000, currency: "USD", total_area: 120 };
assert.ok(matchScore(demand, supply), "supply should match want");
// مدينة مختلفة لا تطابق
assert.equal(matchScore({ ...demand, city: "حمص" }, supply), null);
// نوع العملية يُفلتر في الاستعلام (want_buy للبيع وwant_rent للإيجار)
// كما في قسم مطابقة المطلوب الحالي، لا في درجة التوافق.
console.log("supply-want-match tests passed");
