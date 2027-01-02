import assert from "node:assert";
import {
  parseSmartAlertSettings, alertMatchesListing, alertLabel,
  buildAlertWhatsappMessage, normalizeWhatsappPhone, hasWhatsappNumber,
  buildAlertDeliveryLog,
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
// تفاصيل البحث كاملة: الحقل الناقص لا يظهر، ولا تسمية عامة بدل التفاصيل
assert.equal(alertLabel({ operation_type: "rent", category: "شقة", city: "حلب" }), "للإيجار · شقة · حلب");
assert.equal(alertLabel({ district: "الجميلية", village: "كفر حمرة", city: "حلب", max_price: 5000000, currency: "SYP" }), "الجميلية · كفر حمرة · حلب · حتى 5,000,000 ل.س");
assert.equal(alertLabel({ query: "بحث محفوظ" }), "بلا معايير محددة");
assert.equal(alertLabel({ city: "حمص", query: "قرب الجامعة" }), "حمص · «قرب الجامعة»");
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
// سجل الإرسال: اتحاد إشعار الموقع وتسليم الواتساب بالإعلان المطابق
const logAlert = { id: "a1" };
const log = buildAlertDeliveryLog(logAlert, [
  { text: "قديم", data: { alert_id: "a1", listing_id: 10 }, created_at: "2027-01-01T10:00:00Z", is_read: true },
  { text: "جديد", data: JSON.stringify({ alert_id: "a1", listing_id: 11 }), created_at: "2027-01-02T10:00:00Z", is_read: false },
  { text: "غيره", data: { alert_id: "a2", listing_id: 12 }, created_at: "2027-01-02T11:00:00Z", is_read: false },
], [
  { alert_id: "a1", listing_id: 11, status: "skipped", skip_reason: "no_number", created_at: "2027-01-02T10:00:05Z" },
], { 11: "شقة للإيجار بحلب" }, false);
assert.equal(log.count, 2);
assert.equal(log.last_listing_id, 11);
assert.equal(log.last_listing_title, "شقة للإيجار بحلب");
assert.equal(log.last_read, false);
assert.equal(log.whatsapp_status, "skipped");
assert.equal(log.whatsapp_skip_reason, "no_number");
// بلا أي إرسال: لا رقم يظهر صراحة، وبوجود رقم «لا رسالة بعد»
assert.equal(buildAlertDeliveryLog(logAlert, [], [], {}, false).whatsapp_status, "no_number");
assert.equal(buildAlertDeliveryLog(logAlert, [], [], {}, true).whatsapp_status, "none");
assert.equal(buildAlertDeliveryLog(logAlert, [], [
  { alert_id: "a1", listing_id: 9, status: "sent", created_at: "2027-01-01T09:00:00Z", sent_at: "2027-01-01T09:05:00Z" },
], {}, true).whatsapp_status, "sent");
// قائمة كل الإشعارات: مرتبة من الأحدث مع قراءة وواتساب كل مطابقة
assert.equal(log.events.length, 2);
assert.equal(log.events[0].listing_id, 11);
assert.equal(log.events[0].listing_title, "شقة للإيجار بحلب");
assert.equal(log.events[0].is_read, false);
assert.equal(log.events[0].whatsapp_status, "skipped");
assert.equal(log.events[0].whatsapp_skip_reason, "no_number");
assert.equal(log.events[1].listing_id, 10);
assert.equal(log.events[1].is_read, true);
assert.equal(log.events[1].whatsapp_status, "no_number");
assert.deepEqual(buildAlertDeliveryLog(logAlert, [], [], {}, true).events, []);
// المحجوز بانتظار الإرسال يحمل هويته لزرّي الإرسال داخل الجدول
const pendingLog = buildAlertDeliveryLog(logAlert, [], [
  { id: "d1", alert_id: "a1", listing_id: 11, status: "pending", phone: "963912345678", message: "نص", token: "tok", created_at: "2027-01-02T10:00:05Z" },
], {}, true);
assert.equal(pendingLog.events[0].whatsapp_status, "pending");
assert.equal(pendingLog.events[0].delivery_id, "d1");
assert.equal(pendingLog.events[0].whatsapp_phone, "963912345678");
assert.equal(pendingLog.events[0].whatsapp_message, "نص");
assert.equal(pendingLog.events[0].whatsapp_token, "tok");
console.log("smart-alerts tests ok");
