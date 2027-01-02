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

// وصف التنبيه كاملاً بسطر واحد من حقول alerts نفسها: العملية، النوع،
// الحي، القرية، المدينة، الغرف، السعر الأقصى وعملته — والحقل الناقص
// لا يظهر. نص البحث الحر يظهر إن كان ذا معنى، ولا تظهر تسمية عامة
// مثل «بحث محفوظ» بدل التفاصيل.
const GENERIC_ALERT_QUERIES = ["بحث محفوظ", "تنبيه عقاري", "بحث", "تنبيه"];
export function alertLabel(alert = {}) {
  const currency = alert.currency === "USD" ? "$"
    : alert.currency === "SYP" ? " ل.س"
    : alert.currency ? " " + alert.currency : "";
  const parts = [
    alertOperationLabel(alert.operation_type),
    alert.category,
    alert.district,
    alert.village && alert.village !== alert.district ? alert.village : "",
    alert.city,
    alert.rooms ? `${alert.rooms} غرف` : "",
    alert.max_price ? `حتى ${Number(alert.max_price).toLocaleString("en-US")}${currency}` : "",
  ].filter(Boolean);
  const query = String(alert.query || "").trim();
  if (query && !GENERIC_ALERT_QUERIES.includes(query) &&
      !parts.some(part => query.includes(part) || part.includes(query))) {
    parts.push(`«${query}»`);
  }
  return parts.join(" · ") || "بلا معايير محددة";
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
    alert.operation_type || alert.category || alert.max_price ||
    alert.min_price || alert.rooms;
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
  if (alert.min_price) {
    const price = Number(listing.price);
    if (!Number.isFinite(price) || price < Number(alert.min_price)) return false;
  }
  if (alert.min_area || alert.max_area) {
    const area = Number(listing.area);
    if (Number.isFinite(area) && area > 0) {
      if (alert.min_area && area < Number(alert.min_area)) return false;
      if (alert.max_area && area > Number(alert.max_area)) return false;
    }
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

// سجل إرسال تنبيه واحد للإدارة: يدمج إشعارات الموقع (notifications،
// data.alert_id) مع تسليمات الواتساب (alert_deliveries) باتحاد الإعلان
// المطابق، فيغطي التاريخ قبل وجود سجل تسليم لمن بلا رقم أيضاً.
// whatsapp_status: pending محجوز / sent أُرسل / skipped لم يُرسل مع
// whatsapp_skip_reason (no_number/blocked/whatsapp_disabled) /
// no_number لا رقم في الحساب / none لا رسالة بعد.
export function buildAlertDeliveryLog(alert, notifications = [], deliveries = [], listingTitles = {}, hasNumber = false) {
  const events = new Map();
  const eventFor = listingId => {
    const key = String(listingId ?? "");
    if (!events.has(key)) events.set(key, { listing_id: listingId ?? null });
    return events.get(key);
  };
  for (const n of notifications || []) {
    let data = n?.data;
    if (typeof data === "string") {
      try { data = JSON.parse(data); } catch { data = null; }
    }
    if (!data || String(data.alert_id ?? "") !== String(alert?.id ?? "")) continue;
    const e = eventFor(data.listing_id);
    if (!e.site_at || new Date(n.created_at) > new Date(e.site_at)) {
      e.site_at = n.created_at;
      e.is_read = n.is_read === true;
      e.text = n.text || "";
    }
  }
  let latestDelivery = null;
  for (const d of deliveries || []) {
    if (String(d?.alert_id ?? "") !== String(alert?.id ?? "")) continue;
    const e = eventFor(d.listing_id);
    e.delivery = d;
    if (!latestDelivery ||
        new Date(d.created_at) > new Date(latestDelivery.created_at)) {
      latestDelivery = d;
    }
  }
  const list = [...events.values()].sort((a, b) =>
    new Date(b.site_at || b.delivery?.created_at || 0) -
    new Date(a.site_at || a.delivery?.created_at || 0));
  const last = list[0] || null;
  return {
    count: list.length,
    last_at: last ? (last.site_at || last.delivery?.created_at || null) : null,
    last_listing_id: last?.listing_id ?? null,
    last_listing_title: last
      ? (listingTitles[String(last.listing_id)] || last.text || "")
      : "",
    last_read: last && last.site_at ? !!last.is_read : null,
    whatsapp_status: latestDelivery
      ? latestDelivery.status
      : (hasNumber ? "none" : "no_number"),
    whatsapp_at: latestDelivery
      ? (latestDelivery.sent_at || latestDelivery.created_at || null)
      : null,
    whatsapp_skip_reason: latestDelivery?.skip_reason || null,
    // كل الإشعارات مرتبة من الأحدث: مطابقة واحدة لكل إعلان
    events: list.map(e => ({
      at: e.site_at || e.delivery?.created_at || null,
      listing_id: e.listing_id ?? null,
      listing_title: listingTitles[String(e.listing_id)] || e.text || "",
      is_read: e.site_at ? !!e.is_read : null,
      whatsapp_status: e.delivery
        ? e.delivery.status
        : (hasNumber ? "none" : "no_number"),
      whatsapp_at: e.delivery
        ? (e.delivery.sent_at || e.delivery.created_at || null)
        : null,
      whatsapp_skip_reason: e.delivery?.skip_reason || null,
      // هوية التسليم المحجوز لزرّي الإرسال داخل خلية الواتساب بالجدول
      delivery_id: e.delivery?.id ?? null,
      whatsapp_phone: e.delivery?.phone || "",
      whatsapp_message: e.delivery?.message || "",
      whatsapp_token: e.delivery?.token || "",
    })),
  };
}
