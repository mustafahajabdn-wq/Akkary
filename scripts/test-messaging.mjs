// اختبارات نظام الرسائل — دوال نقية من messagingUtils ومنطق مطابقة المعلّقة.
// التشغيل: node scripts/test-messaging.mjs
import assert from "node:assert/strict";
import {
  normalizeArabicText,
  findBannedWord,
  parseImageMessage,
  buildImageMessage,
  parseVoiceMessage,
  buildVoiceMessage,
  formatVoiceDuration,
  messagePreview,
  createSendRateLimiter,
  dayLabel,
  groupMessagesByDay,
  filterConversations,
  sortConversations,
  mergeMessages,
} from "../src/app/services/messagingUtils.js";

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`✓ ${name}`);
}

// التطبيع العربي
check("normalize: همزات وتشكيل وتطويل ومدّ", () => {
  assert.equal(normalizeArabicText("أَهلاًـــ"), "اهلا");
  assert.equal(normalizeArabicText("مرحباااا"), "مرحبا");
  assert.equal(normalizeArabicText("مدرسة"), "مدرسه");
  assert.equal(normalizeArabicText("على"), "علي");
});

// الكلمات الممنوعة
const banned = ["غبي", "احتيال"];
check("banned: كلمة صريحة تُمنع", () => {
  assert.equal(findBannedWord("أنت غبي", banned), "غبي");
});
check("banned: تشكيل وتطويل ومدّ لا يتجاوز", () => {
  assert.equal(findBannedWord("أنت غَبِي", banned), "غبي");
  assert.equal(findBannedWord("أنت غبـــي", banned), "غبي");
  assert.equal(findBannedWord("أنت غبيييي", banned), "غبي");
});
check("banned: لا إيجابية كاذبة داخل كلمة بريئة", () => {
  assert.equal(findBannedWord("هذا مغبيط جميل", banned), null);
  assert.equal(findBannedWord("سعر الشقة مناسب", banned), null);
});
check("banned: فصل الحروف بمسافات يُلتقط للكلمات الطويلة", () => {
  assert.equal(findBannedWord("هذا ا ح ت ي ا ل واضح", banned), "احتيال");
});
check("banned: قائمة فارغة لا تمنع", () => {
  assert.equal(findBannedWord("أي نص", []), null);
});

// رسائل الصور والمعاينة
check("image message: بناء وقراءة ومعاينة", () => {
  const content = buildImageMessage("https://example.com/a.jpg");
  assert.equal(parseImageMessage(content), "https://example.com/a.jpg");
  assert.equal(parseImageMessage("نص عادي"), null);
  assert.equal(parseImageMessage("📷 ليس رابطاً"), null);
  assert.equal(messagePreview(content), "📷 صورة");
  assert.equal(messagePreview("  مرحبا   بالعالم  "), "مرحبا بالعالم");
});

// الرسائل الصوتية
check("voice message: بناء وقراءة ومعاينة", () => {
  const content = buildVoiceMessage({ url: "https://example.com/a.webm", durationSec: 7, transcript: "هل الشقة متوفرة؟" });
  assert.deepEqual(parseVoiceMessage(content), { url: "https://example.com/a.webm", durationSec: 7, transcript: "هل الشقة متوفرة؟" });
  assert.equal(parseVoiceMessage("🎙️ ليس رابطاً"), null);
  assert.equal(parseVoiceMessage("نص عادي"), null);
  assert.equal(messagePreview(content), "🎙️ هل الشقة متوفرة؟");
  assert.equal(messagePreview(buildVoiceMessage({ url: "https://example.com/a.webm", durationSec: 83 })), "🎙️ رسالة صوتية 1:23");
  assert.equal(formatVoiceDuration(7), "0:07");
});

// حد معدل الإرسال
check("rate limiter: يسمح بالحد ثم يرفض ثم يتعافى", () => {
  const limiter = createSendRateLimiter({ max: 3, windowMs: 1000 });
  assert.equal(limiter.tryAcquire(0).ok, true);
  assert.equal(limiter.tryAcquire(100).ok, true);
  assert.equal(limiter.tryAcquire(200).ok, true);
  const rejected = limiter.tryAcquire(300);
  assert.equal(rejected.ok, false);
  assert.ok(rejected.retryAfterMs > 0);
  assert.equal(limiter.tryAcquire(1100).ok, true);
});

// فواصل الأيام
check("dayLabel/groupMessagesByDay: اليوم وأمس وتاريخ", () => {
  const now = new Date("2026-12-24T15:00:00");
  assert.equal(dayLabel("2026-12-24T10:00:00", now), "اليوم");
  assert.equal(dayLabel("2026-12-23T10:00:00", now), "أمس");
  const items = groupMessagesByDay([
    { id: 1, created_at: "2026-12-23T10:00:00" },
    { id: 2, created_at: "2026-12-24T09:00:00" },
    { id: 3, created_at: "2026-12-24T10:00:00" },
  ], now);
  assert.deepEqual(items.map((i) => i.type), ["day", "message", "day", "message", "message"]);
  assert.equal(items[0].label, "أمس");
  assert.equal(items[2].label, "اليوم");
});

// بحث وترتيب المحادثات
check("filterConversations: بحث مطبّع بالاسم والرسالة والإعلان", () => {
  const convs = [
    { id: 1, name: "أحمد", lastMsg: "مرحبا", property: "شقة في المزة" },
    { id: 2, name: "سارة", lastMsg: "ما السعر؟", property: "محل" },
  ];
  assert.deepEqual(filterConversations(convs, "احمد").map((c) => c.id), [1]);
  assert.deepEqual(filterConversations(convs, "المزه").map((c) => c.id), [1]);
  assert.deepEqual(filterConversations(convs, "").length, 2);
});
check("sortConversations: المثبّتة أولاً ثم الأحدث", () => {
  const convs = [
    { id: 1, lastAt: "2026-12-24T10:00:00" },
    { id: 2, lastAt: "2026-12-20T10:00:00" },
    { id: 3, lastAt: "2026-12-24T12:00:00" },
  ];
  assert.deepEqual(sortConversations(convs, new Set([2])).map((c) => c.id), [2, 3, 1]);
});

// دمج الصفحات
check("mergeMessages: إزالة تكرار وترتيب تصاعدي", () => {
  const merged = mergeMessages(
    [{ id: 2, created_at: "2026-12-24T10:00:00" }],
    [
      { id: 1, created_at: "2026-12-24T09:00:00" },
      { id: 2, created_at: "2026-12-24T10:00:00" },
    ]
  );
  assert.deepEqual(merged.map((m) => m.id), [1, 2]);
});

// مطابقة الرسالة المعلّقة (منسوخة منطقياً من messaging.js دون Supabase)
check("pending match: رسالة واردة بنفس النص لا تبتلع معلّقتي", async () => {
  // messaging.js يستورد supabaseClient الذي يعتمد على متغيرات Vite؛
  // نختبر القاعدة نفسها هنا بمحاكاة المطابقة بمعرّف العميل والمرسل.
  const pending = [{ id: "temp-1", clientId: "c-1", from: "me", text: "تمام", pending: true, created_at: new Date().toISOString() }];
  const incoming = { id: 99, from: "them", text: "تمام" };
  const matchIndex = pending.findIndex((item) =>
    item.pending && item.from === "me" && incoming.from === "me" && item.text === incoming.text
  );
  assert.equal(matchIndex, -1);
});

console.log(`\n${passed} اختباراً ناجحاً`);
