// التنبيهات الذكية — مصدر واحد للضوابط والتسمية والمطابقة والرسالة.
// الضوابط كلها من app_settings (الإعدادات العامة في الإدارة)، لا ثوابت.
export const SMART_ALERT_SETTING_KEYS = [
  "smart_alerts_enabled",
  "smart_alerts_duration_days",
  "smart_alerts_max_per_user",
  "smart_alerts_daily_limit",
  "smart_alerts_whatsapp_enabled",
];

// enabled افتراضياً false قصداً (إغلاق آمن): غياب المفتاح من القراءة
// العامة — كما حدث حياً لأن سياسة RLS على app_settings قائمة بيضاء
// لا تشمل مفاتيح التنبيهات — يجب أن يُخفي الميزة لا أن يُظهرها.
// الإظهار يتطلب قيمة true صريحة مخزنة يقرأها الخادم.
export const SMART_ALERT_DEFAULTS = {
  enabled: false,
  durationDays: 30,
  maxPerUser: 5,
  dailyLimit: 3,
  whatsappEnabled: true,
};

function boolSetting(value, fallback) {
  if (value === true || value === 1) return true;
  if (value === false || value === 0) return false;
  if (typeof value === "string") {
    // القيمة قد تعود كنص أو JSON مُقتبس ("false") من app_settings
    const v = value.trim().replace(/^"+|"+$/g, "").toLowerCase();
    if (v === "true" || v === "1") return true;
    if (v === "false" || v === "0") return false;
  }
  return fallback;
}
function intSetting(value, fallback, min, max) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n >= min && n <= max ? n : fallback;
}

// map: {key: value} من app_settings
export function parseSmartAlertSettings(map = {}) {
  return {
    enabled: boolSetting(map.smart_alerts_enabled, SMART_ALERT_DEFAULTS.enabled),
    durationDays: intSetting(map.smart_alerts_duration_days, SMART_ALERT_DEFAULTS.durationDays, 1, 365),
    maxPerUser: intSetting(map.smart_alerts_max_per_user, SMART_ALERT_DEFAULTS.maxPerUser, 1, 50),
    dailyLimit: intSetting(map.smart_alerts_daily_limit, SMART_ALERT_DEFAULTS.dailyLimit, 1, 50),
    whatsappEnabled: boolSetting(map.smart_alerts_whatsapp_enabled, SMART_ALERT_DEFAULTS.whatsappEnabled),
  };
}

export function alertOperationLabel(type) {
  if (type === "sell") return "للبيع";
  if (type === "rent") return "للإيجار";
  return "";
}

export function alertLabel(alert = {}) {
  const parts = [
    alertOperationLabel(alert.operation_type),
    alert.category,
    alert.district || alert.village,
    alert.city,
    alert.rooms ? `${alert.rooms} غرف` : "",
    alert.max_price ? `حتى ${Number(alert.max_price).toLocaleString("en-US")}${alert.currency === "USD" ? "$" : alert.currency ? " " + alert.currency : ""}` : "",
  ].filter(Boolean);
  return parts.join(" · ") || alert.query || "تنبيه عقاري";
}

function normText(v) {
  return String(v || "").trim().toLowerCase()
    .replace(/[إأآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
    .replace(/\s+/g, " ");
}

// مطابقة تنبيه مع إعلان معتمد نظيف فقط (يُفحص الاعتماد قبل الاستدعاء).
export function alertMatchesListing(alert, listing) {
  if (!alert?.user_id || !listing?.id) return false;
  if (alert.status && alert.status !== "active") return false;
  if (alert.expires_at && new Date(alert.expires_at) <= new Date()) return false;
  if (listing.user_id && listing.user_id === alert.user_id) return false;
  const hasCriteria = alert.city || alert.district || alert.village ||
    alert.operation_type || alert.category || alert.max_price || alert.rooms;
  if (!hasCriteria) return false;
  if (alert.city && normText(alert.city) !== normText(listing.city)) return false;
  const place = alert.district || alert.village;
  if (place && !normText(listing.district).includes(normText(place)) &&
      !normText(listing.village).includes(normText(place))) return false;
  if (alert.operation_type && alert.operation_type !== listing.type) return false;
  if (alert.category && normText(alert.category) !== normText(listing.category)) return false;
  if (alert.max_price) {
    const price = Number(listing.price);
    if (!Number.isFinite(price) || price <= 0 || price > Number(alert.max_price)) return false;
    if (alert.currency && listing.currency &&
        normText(alert.currency) !== normText(listing.currency)) return false;
  }
  if (alert.rooms) {
    const rooms = Number(listing.rooms);
    if (!Number.isFinite(rooms) || rooms !== Number(alert.rooms)) return false;
  }
  return true;
}

export function normalizeWhatsappPhone(value) {
  let d = String(value || "").replace(/\D/g, "");
  if (!d || d === "0999999999" || d === "963999999999") return "";
  if (d.startsWith("00963")) d = d.slice(2);
  else if (d.startsWith("09")) d = "963" + d.slice(1);
  else if (/^9\d{8}$/.test(d)) d = "963" + d;
  return /^\d{10,15}$/.test(d) ? d : "";
}

// هل في الحساب رقم واتساب يصلح للإرسال؟ نفس مصدر قائمة الإرسال:
// profiles.whatsapp ثم profiles.phone، والرقم الوهمي لا يُحتسب.
export function hasWhatsappNumber(profile) {
  return !!(normalizeWhatsappPhone(profile?.whatsapp) ||
            normalizeWhatsappPhone(profile?.phone) ||
            normalizeWhatsappPhone(profile?.advertiserPhone));
}

export function buildAlertWhatsappMessage(alert, listing, links = {}) {
  const price = Number(listing.price) > 0
    ? `${Number(listing.price).toLocaleString("en-US")} ${listing.currency === "USD" ? "$" : listing.currency || ""}`.trim()
    : "";
  const lines = [
    "🔔 إعلان جديد يطابق تنبيهك في طابو أخضر",
    alertLabel(alert),
    "",
    listing.title || "إعلان جديد",
    [listing.district, listing.city].filter(Boolean).join(" — "),
    price ? `السعر: ${price}` : "",
    `https://www.blabladar.com/listing/${listing.id}`,
  ].filter(Boolean);
  if (links.more || links.stop || links.delete) {
    lines.push("", "خياراتك:",
      links.more ? `المزيد: ${links.more}` : "",
      links.stop ? `إيقاف: ${links.stop}` : "",
      links.delete ? `احذف رقمي: ${links.delete}` : "");
  }
  return lines.filter((l, i, a) => l !== "" || a[i - 1] !== "").join("\n");
}
