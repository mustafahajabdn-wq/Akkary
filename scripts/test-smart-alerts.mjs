import assert from "node:assert";
import {
  parseSmartAlertSettings, alertMatchesListing, alertLabel,
  buildAlertWhatsappMessage, normalizeWhatsappPhone, hasWhatsappNumber,
} from "../src/shared/services/smartAlerts.js";

const s = parseSmartAlertSettings({
  smart_alerts_enabled: "false", smart_alerts_duration_days: "14",
  smart_alerts_max_per_user: "3", smart_alerts_daily_limit: "2",
  smart_alerts_whatsapp_enabled: "true",
});
assert.deepEqual(s, { enabled: false, durationDays: 14, maxPerUser: 3, dailyLimit: 2, whatsappEnabled: true });
assert.equal(parseSmartAlertSettings({}).durationDays, 30);
// الإخفاء بكل صيغ القيمة الممكنة من app_settings، والافتراضات كما هي
for (const v of ["false", false, "0", 0, '"false"', " False "]) {
  assert.equal(parseSmartAlertSettings({ smart_alerts_enabled: v }).enabled, false, String(v));
}
for (const v of ["true", true, "1", 1]) {
  assert.equal(parseSmartAlertSettings({ smart_alerts_enabled: v }).enabled, true, String(v));
}
// غياب المفتاح (RLS تحجب الصف عن القراءة العامة) = إخفاء، لا إظهار:
// هذا هو الخلل الحي الذي جعل false في الإدارة لا تُخفي شيئاً.
assert.deepEqual(parseSmartAlertSettings({}),
  { enabled: false, durationDays: 30, maxPerUser: 5, dailyLimit: 3, whatsappEnabled: true });
assert.equal(parseSmartAlertSettings({ smart_alerts_enabled: undefined }).enabled, false);

const alert = {
  user_id: "u1", status: "active", city: "حلب", district: "الجميلية",
  operation_type: "sell", category: "شقة", max_price: 25000, currency: "USD", rooms: 3,
  expires_at: new Date(Date.now() + 86400000).toISOString(),
};
const listing = {
  id: 1, user_id: "u2", city: "حلب", district: "الجميلية", type: "sell",
  category: "شقة", price: 24000, currency: "USD", rooms: 3, title: "شقة بالجميلية",
};
assert.equal(alertMatchesListing(alert, listing), true);
assert.equal(alertMatchesListing(alert, { ...listing, price: 26000 }), false);
assert.equal(alertMatchesListing(alert, { ...listing, district: "الفرقان" }), false);
assert.equal(alertMatchesListing(alert, { ...listing, user_id: "u1" }), false);
assert.equal(alertMatchesListing({ ...alert, status: "paused" }, listing), false);
assert.equal(alertMatchesListing({ ...alert, expires_at: "2020-01-01" }, listing), false);
assert.equal(alertLabel(alert), "للبيع · شقة · الجميلية · حلب · 3 غرف · حتى 25,000$");
assert.equal(normalizeWhatsappPhone("0999999999"), "");
assert.equal(normalizeWhatsappPhone("0912345678"), "963912345678");
const msg = buildAlertWhatsappMessage(alert, listing, { more: "M", stop: "S", delete: "D" });
assert.ok(msg.includes("https://www.blabladar.com/listing/1"));
assert.ok(msg.includes("المزيد: M") && msg.includes("إيقاف: S") && msg.includes("احذف رقمي: D"));
// زر الإعلان: بلا رقم واتساب في الحساب = غير فعّال
assert.equal(hasWhatsappNumber({ whatsapp: "0912345678" }), true);
assert.equal(hasWhatsappNumber({ phone: "+963912345678" }), true);
assert.equal(hasWhatsappNumber({ whatsapp: "", phone: "" }), false);
assert.equal(hasWhatsappNumber({ phone: "0999999999" }), false);
assert.equal(hasWhatsappNumber(null), false);
console.log("smart-alerts tests ok");
