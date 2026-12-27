import assert from "node:assert/strict";
import {
  classifyVisitorSource,
  isBotUserAgent,
  parseVisitorUserAgent,
  sanitizeVisitorPath,
  searchTextFromSearch,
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

console.log("visitor analytics tests passed");
