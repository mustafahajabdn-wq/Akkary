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

// كشف بوت الفهرسة عند التسجيل: متصفح آلي يقوده webdriver أو
// Headless في وكيل المستخدم. يُرمّز في display_mode بقيمة
// indexing_bot حتى يظهر في الإدارة «علامة فهرسة» لا زائراً عادياً.
export function isIndexingBotClient(userAgent = "", webdriver = false) {
  return webdriver === true || /headless/i.test(String(userAgent || ""));
}

// وسم جلسة محفوظة بأنها علامة فهرسة من حقولها فقط، بمجموعة صارمة
// مجتمعة حتى لا يُوسم زائر Linux حقيقي تصفح فعلاً: حاسوب + Linux +
// شاشة 800×600 الافتراضية للآلي + صفحة واحدة + مدة 0. لغة en-US
// عامل مساعد يقوّي الوسم ولا يُشترط وحده. والمرمّزة عند التسجيل
// بـdisplay_mode=indexing_bot موسومة قطعاً.
export function isIndexingBotSession(session = {}) {
  if (String(session.display_mode || "") === "indexing_bot") return true;
  const strictCombo =
    String(session.device_type || "") === "desktop" &&
    String(session.os || "") === "Linux" &&
    Number(session.screen_width || 0) === 800 &&
    Number(session.screen_height || 0) === 600 &&
    Number(session.page_count || 0) <= 1 &&
    Number(session.duration_seconds || 0) === 0;
  if (!strictCombo) return false;
  const language = String(session.language || "").toLowerCase();
  return !language || language.startsWith("en");
}

// تمييز الأشخاص في صفحة الزوار: جهاز موسوم يدوياً بزر «هذا جهازي»
// هو «أنت» ويتقدم على كل استنتاج، وutm_source=muse هو «موسى»،
// وبوت الفهرسة «علامة فهرسة». وقبل الوسم استنتاج ضيق لجلسات اليوم:
// التطبيق المثبت المسجل بالعربية «أنت»، والمتصفح المسجل en-DE
// بشاشة 384×832 «موسى»، وجلسة الحساب الرسمي «طابو أخضر» من حاسوب
// Linux «موسى» لأن متصفح Muse السحابي كذلك، ويُعرض معها أنه
// استنتاج حتى يصححه الوسم. زائر Linux المجهول أو مسجل عادي لا
// يدخل هذا الاستنتاج أبداً.
export function visitorIdentity(session = {}, ownerDeviceIds = []) {
  const owners = new Set((ownerDeviceIds || []).map(id => String(id || "")));
  if (session.device_id && owners.has(String(session.device_id))) {
    return { key: "you", label: "أنت", inferred: false };
  }
  if (String(session.utm_source || "").trim().toLowerCase() === "muse") {
    return { key: "muse", label: "موسى", inferred: false };
  }
  if (isIndexingBotSession(session)) {
    return { key: "indexing_bot", label: "🤖 علامة فهرسة", inferred: false };
  }
  const language = String(session.language || "").toLowerCase();
  if (
    session.user_id &&
    String(session.display_mode || "") === "standalone" &&
    language.startsWith("ar")
  ) {
    return { key: "you", label: "أنت", inferred: true };
  }
  if (
    session.user_id &&
    language === "en-de" &&
    Number(session.screen_width || 0) === 384 &&
    Number(session.screen_height || 0) === 832
  ) {
    return { key: "muse", label: "موسى", inferred: true };
  }
  if (
    session.is_official_account === true &&
    String(session.device_type || "") === "desktop" &&
    String(session.os || "") === "Linux"
  ) {
    return { key: "muse", label: "موسى", inferred: true };
  }
  return null;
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

// تجميع عمليات البحث داخل الموقع: أهم الكلمات بعدد مراتها ومتوسط
// نتائجها، وقائمة منفصلة للبحث بلا نتائج. النص يُوحّد بمسافات
// مفردة حتى لا تتفرق الصيغ المتطابقة عملياً.
export function aggregateVisitorSearches(rows) {
  const byText = new Map();
  for (const row of rows || []) {
    const text = String(row?.search_text || "").trim().replace(/\s+/g, " ");
    if (!text) continue;
    const key = text.toLowerCase();
    const entry = byText.get(key) || {
      key: text,
      count: 0,
      zeroCount: 0,
      resultsTotal: 0,
      resultsKnown: 0,
    };
    entry.count += 1;
    const results = Number(row?.results_count);
    if (Number.isFinite(results) && results >= 0) {
      entry.resultsTotal += results;
      entry.resultsKnown += 1;
      if (results === 0) entry.zeroCount += 1;
    }
    byText.set(key, entry);
  }
  const all = [...byText.values()].map(entry => ({
    ...entry,
    averageResults: entry.resultsKnown
      ? Math.round((entry.resultsTotal / entry.resultsKnown) * 10) / 10
      : null,
  }));
  return {
    topSearches: [...all]
      .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
      .slice(0, 15),
    zeroSearches: all
      .filter(entry => entry.zeroCount > 0)
      .sort((a, b) => b.zeroCount - a.zeroCount || b.count - a.count)
      .slice(0, 15),
    totalSearches: all.reduce((sum, entry) => sum + entry.count, 0),
    zeroTotal: all.reduce((sum, entry) => sum + entry.zeroCount, 0),
  };
}

