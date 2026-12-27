// تصنيف مصدر الزائر وجهازه وتنظيف المسار قبل الحفظ.
// دوال نقية بلا أي اعتماد، تُختبر بـscripts/test-visitor-analytics.mjs.

const SEARCH_PARAMS = ["q", "query", "search", "keyword"];
const KEPT_PARAMS = [...SEARCH_PARAMS, "city", "district", "type", "category"];

// نفس قائمة البوتات في visitorPresence حتى لا يدخل بوت في إحصاء الزوار.
export function isBotUserAgent(userAgent = "") {
  const ua = String(userAgent || "");
  return /bot|crawler|spider|crawling|Googlebot|Google-InspectionTool|HeadlessChrome|Lighthouse|PageSpeed|bingbot|YandexBot|DuckDuckBot|facebookexternalhit|TelegramBot|Slackbot|SemrushBot|AhrefsBot/i.test(
    ua
  );
}

function hostOf(url) {
  try {
    return new URL(String(url || "")).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

// تصنيف مصدر الدخول: utm أولاً ثم نطاق الإحالة. واتساب وفيسبوك
// يحجبان الإحالة أحياناً فيظهر الدخول «مباشر» رغم أنه منهما.
export function classifyVisitorSource(referrer = "", utmSource = "", ownHost = "") {
  const utm = String(utmSource || "").trim().toLowerCase();
  const host = hostOf(referrer);
  const own = String(ownHost || "").toLowerCase().replace(/^www\./, "");

  const byWord = word => {
    if (/facebook|^fb$|meta/.test(word)) return "facebook";
    if (/instagram|^ig$/.test(word)) return "instagram";
    if (/whatsapp|^wa$/.test(word)) return "whatsapp";
    if (/telegram|^tg$/.test(word)) return "telegram";
    if (/google|adwords/.test(word)) return "google";
    if (/youtube/.test(word)) return "youtube";
    if (/tiktok/.test(word)) return "tiktok";
    if (/twitter|^x$/.test(word)) return "twitter";
    return "";
  };

  if (utm) return { source: byWord(utm) || "other", referrerHost: host };
  if (!host || (own && host === own)) return { source: "direct", referrerHost: "" };
  if (/(^|\.)google\./.test(host)) return { source: "google", referrerHost: host };
  if (/(^|\.)(facebook\.com|fb\.com|fb\.me)$/.test(host)) return { source: "facebook", referrerHost: host };
  if (/(^|\.)instagram\.com$/.test(host)) return { source: "instagram", referrerHost: host };
  if (/(^|\.)(whatsapp\.com|wa\.me)$/.test(host)) return { source: "whatsapp", referrerHost: host };
  if (/(^|\.)(t\.me|telegram\.org|telegram\.me)$/.test(host)) return { source: "telegram", referrerHost: host };
  if (/(^|\.)(youtube\.com|youtu\.be)$/.test(host)) return { source: "youtube", referrerHost: host };
  if (/(^|\.)tiktok\.com$/.test(host)) return { source: "tiktok", referrerHost: host };
  if (/(^|\.)(twitter\.com|x\.com|t\.co)$/.test(host)) return { source: "twitter", referrerHost: host };
  return { source: "other", referrerHost: host };
}

// نوع الجهاز والمتصفح ونظام التشغيل والمتصفح الداخلي من وكيل المستخدم.
export function parseVisitorUserAgent(userAgent = "") {
  const ua = String(userAgent || "");

  let inAppBrowser = "";
  if (/FBAN|FBAV|FB_IAB|FBIOS|FB4A/i.test(ua)) inAppBrowser = "facebook";
  else if (/Instagram/i.test(ua)) inAppBrowser = "instagram";
  else if (/Telegram/i.test(ua)) inAppBrowser = "telegram";
  else if (/musical_ly|TikTok|TTWebView/i.test(ua)) inAppBrowser = "tiktok";
  else if (/Snapchat/i.test(ua)) inAppBrowser = "snapchat";
  else if (/Twitter/i.test(ua)) inAppBrowser = "twitter";

  let os = "";
  if (/Android/i.test(ua)) os = "Android";
  else if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Windows/i.test(ua)) os = "Windows";
  else if (/Macintosh|Mac OS/i.test(ua)) os = "macOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  let deviceType = "desktop";
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) {
    deviceType = "tablet";
  } else if (/Mobile|iPhone|iPod|Android|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua)) {
    deviceType = "mobile";
  }

  let browser = "";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera";
  else if (/SamsungBrowser/i.test(ua)) browser = "Samsung Internet";
  else if (/CriOS/i.test(ua)) browser = "Chrome";
  else if (/FxiOS/i.test(ua)) browser = "Firefox";
  else if (/Chrome\//i.test(ua)) browser = "Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Safari\//i.test(ua)) browser = "Safari";

  return { deviceType, browser, os, inAppBrowser };
}

// مسار آمن للحفظ: بلا رموز سرية وبلا أرقام هواتف وبلا معرّفات حسابات.
// تبقى وسائط البحث والفلاتر فقط لأنها ما يريد مصطفى رؤيته.
export function sanitizeVisitorPath(pathname = "/", search = "") {
  let path = String(pathname || "/");
  path = path.replace(
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,
    "•••"
  );
  path = path.replace(/(\/phone-listings\/)[^/]+/i, "$1•••");
  path = path.replace(/\d{9,}/g, "•••");

  const kept = new URLSearchParams();
  try {
    const params = new URLSearchParams(String(search || ""));
    for (const key of KEPT_PARAMS) {
      const value = params.get(key);
      if (value) kept.set(key, value.slice(0, 120));
    }
  } catch {}
  const query = kept.toString();
  return (path + (query ? `?${query}` : "")).slice(0, 300);
}

export function searchTextFromSearch(search = "") {
  try {
    const params = new URLSearchParams(String(search || ""));
    for (const key of SEARCH_PARAMS) {
      const value = String(params.get(key) || "").trim();
      if (value) return value.slice(0, 200);
    }
  } catch {}
  return "";
}
