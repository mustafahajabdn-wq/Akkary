import assert from "node:assert/strict";
import {
  classifyVisitorSource,
  isBotUserAgent,
  isIndexingBotClient,
  isIndexingBotSession,
  parseVisitorUserAgent,
  sanitizeVisitorPath,
  searchTextFromSearch,
  visitorIdentity,
} from "../src/shared/utils/visitorClassify.js";

// المصدر: utm أولاً، ثم نطاق الإحالة، والمباشر عند غيابهما.
assert.equal(classifyVisitorSource("https://www.google.com/", "", "blabladar.com").source, "google");
assert.equal(classifyVisitorSource("https://l.facebook.com/l.php?u=x", "", "blabladar.com").source, "facebook");
assert.equal(classifyVisitorSource("https://m.facebook.com/", "", "blabladar.com").source, "facebook");
assert.equal(classifyVisitorSource("https://www.instagram.com/", "", "blabladar.com").source, "instagram");
assert.equal(classifyVisitorSource("https://wa.me/9639", "", "blabladar.com").source, "whatsapp");
assert.equal(classifyVisitorSource("https://t.me/channel", "", "blabladar.com").source, "telegram");
assert.equal(classifyVisitorSource("", "", "blabladar.com").source, "direct");
assert.equal(classifyVisitorSource("https://www.blabladar.com/listing/1", "", "blabladar.com").source, "direct");
assert.equal(classifyVisitorSource("", "facebook", "blabladar.com").source, "facebook");
assert.equal(classifyVisitorSource("", "wa", "blabladar.com").source, "whatsapp");
const other = classifyVisitorSource("https://www.bing.com/search", "", "blabladar.com");
assert.equal(other.source, "other");
assert.equal(other.referrerHost, "bing.com");

// الجهاز والمتصفح والمتصفح الداخلي.
const androidChrome = parseVisitorUserAgent(
  "Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36"
);
assert.deepEqual(androidChrome, {
  deviceType: "mobile",
  browser: "Chrome",
  os: "Android",
  inAppBrowser: "",
});
const facebookApp = parseVisitorUserAgent(
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/440.0.0.0.0;]"
);
assert.equal(facebookApp.inAppBrowser, "facebook");
assert.equal(facebookApp.deviceType, "mobile");
const iphoneSafari = parseVisitorUserAgent(
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
);
assert.deepEqual(iphoneSafari, {
  deviceType: "mobile",
  browser: "Safari",
  os: "iOS",
  inAppBrowser: "",
});
const ipad = parseVisitorUserAgent(
  "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/604.1"
);
assert.equal(ipad.deviceType, "tablet");
const windows = parseVisitorUserAgent(
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36 Edg/120.0"
);
assert.deepEqual(windows, {
  deviceType: "desktop",
  browser: "Edge",
  os: "Windows",
  inAppBrowser: "",
});
assert.equal(
  parseVisitorUserAgent("Mozilla/5.0 (iPhone) Instagram 300.0.0.0").inAppBrowser,
  "instagram"
);

// البوتات لا تدخل الإحصاء.
assert.equal(isBotUserAgent("Mozilla/5.0 (compatible; Googlebot/2.1)"), true);
assert.equal(isBotUserAgent("facebookexternalhit/1.1"), true);
assert.equal(isBotUserAgent(androidChrome.browser), false);

// تنظيف المسار: لا رموز سرية ولا أرقام هواتف ولا معرّفات حسابات.
assert.equal(
  sanitizeVisitorPath("/advertiser-access", "?token=SECRET123&utm_source=facebook"),
  "/advertiser-access"
);
assert.equal(sanitizeVisitorPath("/phone-listings/0933123456", ""), "/phone-listings/•••");
assert.equal(
  sanitizeVisitorPath("/seller/37c6a844-36cd-4d0e-9ad4-1303d6a76508", ""),
  "/seller/•••"
);
assert.equal(sanitizeVisitorPath("/listing/10998", "?utm_source=google"), "/listing/10998");
assert.equal(
  sanitizeVisitorPath("/search", "?q=شقة+في+حلب&access_token=SECRET"),
  "/search?q=%D8%B4%D9%82%D8%A9+%D9%81%D9%8A+%D8%AD%D9%84%D8%A8"
);
assert.equal(searchTextFromSearch("?q=بيت+عربي"), "بيت عربي");
assert.equal(searchTextFromSearch("?utm_source=google"), "");

// علامة الفهرسة: المجموعة الصارمة مجتمعة فقط، والمرمّزة عند التسجيل.
const indexingBot = {
  device_type: "desktop",
  os: "Linux",
  screen_width: 800,
  screen_height: 600,
  page_count: 1,
  duration_seconds: 0,
  language: "en-US",
  display_mode: "browser",
};
assert.equal(isIndexingBotSession(indexingBot), true);
assert.equal(isIndexingBotSession({ ...indexingBot, duration_seconds: 30 }), false);
assert.equal(isIndexingBotSession({ ...indexingBot, page_count: 4 }), false);
assert.equal(isIndexingBotSession({ ...indexingBot, screen_width: 1920 }), false);
assert.equal(isIndexingBotSession({ ...indexingBot, os: "Windows" }), false);
assert.equal(isIndexingBotSession({ display_mode: "indexing_bot" }), true);
assert.equal(isIndexingBotClient("Mozilla/5.0 Chrome/120", true), true);
assert.equal(isIndexingBotClient("Mozilla/5.0 HeadlessChrome/120", false), true);
assert.equal(isIndexingBotClient("Mozilla/5.0 Chrome/120", false), false);

// الهوية: الوسم اليدوي يتقدم، وutm muse، والفهرسة، ثم الاستنتاج الضيق.
assert.equal(
  visitorIdentity({ device_id: "dev-1", ...indexingBot }, ["dev-1"]).label,
  "أنت"
);
assert.equal(visitorIdentity({ utm_source: "muse" }, []).label, "موسى");
assert.equal(visitorIdentity(indexingBot, []).label, "🤖 علامة فهرسة");
const inferredYou = visitorIdentity(
  { user_id: "u1", display_mode: "standalone", language: "ar-SY" },
  []
);
assert.deepEqual([inferredYou.label, inferredYou.inferred], ["أنت", true]);
const inferredMuse = visitorIdentity(
  { user_id: "u1", language: "en-DE", screen_width: 384, screen_height: 832 },
  []
);
assert.deepEqual([inferredMuse.label, inferredMuse.inferred], ["موسى", true]);
// حالة 27 Dec 10:53 بالضبط: جلسة Muse السحابية بلا utm، مباشرة
// إلى إعلان، حاسوب Chrome Linux ‏1920×1080، مسجلة بالحساب الرسمي.
const cloudMuse = visitorIdentity(
  {
    device_id: "dev-cloud",
    user_id: "official",
    is_official_account: true,
    source: "direct",
    landing_path: "/listing/11029",
    device_type: "desktop",
    browser: "Chrome",
    os: "Linux",
    screen_width: 1920,
    screen_height: 1080,
    page_count: 2,
    duration_seconds: 49 * 60,
    display_mode: "browser",
  },
  []
);
assert.deepEqual([cloudMuse.label, cloudMuse.inferred], ["موسى", true]);
// وسم «هذا جهازي» يتقدم على استنتاج Muse دائماً.
assert.equal(
  visitorIdentity(
    {
      device_id: "dev-cloud",
      is_official_account: true,
      device_type: "desktop",
      os: "Linux",
    },
    ["dev-cloud"]
  ).label,
  "أنت"
);
// لا توسع: Linux مجهول أو مسجل عادي غير رسمي لا يُوسم Muse.
assert.equal(
  visitorIdentity({ device_type: "desktop", os: "Linux" }, []),
  null
);
assert.equal(
  visitorIdentity(
    {
      user_id: "u2",
      is_official_account: false,
      device_type: "desktop",
      os: "Linux",
    },
    []
  ),
  null
);
assert.equal(visitorIdentity({ language: "ar", device_type: "mobile" }, []), null);

console.log("visitor analytics tests passed");
