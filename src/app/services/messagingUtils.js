// دوال نقية لنظام الرسائل — بلا Supabase وبلا React، قابلة للاختبار في Node مباشرة.
// تُستخدم من messaging.js و useMessaging.js وصفحات الرسائل والمحادثة.

export const MAX_MESSAGE_LENGTH = 2000;
// حد معقول ضد الإغراق: 20 رسالة خلال 30 ثانية من نفس المستخدم في نفس المحادثة.
export const SEND_RATE_LIMIT = { max: 20, windowMs: 30000 };
// صفحة الرسائل: نجلب الأحدث أولاً بهذا الحجم ثم «تحميل الأقدم».
export const MESSAGES_PAGE_SIZE = 50;
// بادئة محتوى رسالة الصورة: الرابط وحده بعد البادئة، فيبقى متوافقاً مع عمود content الحالي.
export const IMAGE_MESSAGE_PREFIX = "📷 ";
// بادئة محتوى الرسالة الصوتية: «🎙️ الرابط|المدة_بالثواني» ثم سطر جديد
// يليه التفريغ النصي إن وُجد — متوافق مع عمود content الحالي بلا جدول جديد.
export const VOICE_MESSAGE_PREFIX = "🎙️ ";
export const MAX_VOICE_SECONDS = 120;
export const MAX_VOICE_TRANSCRIPT_LENGTH = 1500;

const ARABIC_DIACRITICS = /[ً-ٰٟۖ-ۭ]/g;
const TATWEEL = /ـ/g;

/**
 * تطبيع عربي للمقارنة والبحث:
 * إزالة التشكيل والتطويل، توحيد الهمزات والألف المقصورة والتاء المربوطة،
 * وطيّ الحروف المكررة (مدّ الحرف) إلى حرف واحد حتى لا يُتجاوز الفحص بالمدّ
 * (يُطبَّق على النص والكلمة الممنوعة معاً فتبقى المقارنة عادلة).
 */
export function normalizeArabicText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(ARABIC_DIACRITICS, "")
    .replace(TATWEEL, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/(.)\1+/g, "$1")
    .trim();
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * فحص الكلمات الممنوعة بحدود كلمات على النص المطبّع:
 * لا إيجابيات كاذبة داخل كلمات بريئة، ولا تجاوز بالتشكيل أو التطويل أو المدّ أو المسافات بين الحروف.
 * يُرجع الكلمة الممنوعة كما هي في القائمة، أو null.
 */
export function findBannedWord(content, bannedWords = []) {
  const normalized = normalizeArabicText(content);
  if (!normalized || !bannedWords?.length) return null;
  // نسخة بلا مسافات لالتقاط فصل حروف الكلمة بمسافات، لكن فقط للكلمات الطويلة بما يكفي
  // حتى لا نلتقط تسلسلات بريئة عبر حدود الكلمات.
  const squashed = normalized.replace(/\s+/g, "");
  for (const raw of bannedWords) {
    const word = normalizeArabicText(raw);
    if (!word) continue;
    const pattern = new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegExp(word)}([^\\p{L}\\p{N}]|$)`, "u");
    if (pattern.test(normalized)) return raw;
    const compactWord = word.replace(/\s+/g, "");
    if (compactWord.length >= 4 && squashed.includes(compactWord)) {
      // تحقق إضافي: لا نعتبرها مخالفة إن ظهرت الكلمة فقط عابرةً لحدود كلمات بريئة
      // (النسخة المضغوطة وحدها قد تصنع كلمة من نهاية كلمة وبداية أخرى).
      // نلتقطها إن كانت داخل كلمة واحدة، أو في سلسلة حروف مفردة مفصولة بمسافات.
      const tokens = normalized.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
      let singleRun = "";
      for (const token of tokens) {
        if (token.includes(compactWord)) return raw;
        if (token.length === 1) {
          singleRun += token;
          if (singleRun.includes(compactWord)) return raw;
        } else {
          singleRun = "";
        }
      }
    }
  }
  return null;
}

/** معرّف عميل فريد لكل محاولة إرسال — لمطابقة الرسالة المعلّقة بنسختها من الخادم بدقة. */
export function createClientId() {
  const rand = Math.random().toString(36).slice(2, 10);
  return `c-${Date.now().toString(36)}-${rand}`;
}

/** هل محتوى الرسالة صورة مرسلة من المحادثة؟ يُرجع رابط الصورة أو null. */
export function parseImageMessage(content) {
  const text = String(content || "").trim();
  if (!text.startsWith(IMAGE_MESSAGE_PREFIX)) return null;
  const url = text.slice(IMAGE_MESSAGE_PREFIX.length).trim();
  return /^https?:\/\/\S+$/.test(url) ? url : null;
}

export function buildImageMessage(url) {
  return `${IMAGE_MESSAGE_PREFIX}${url}`;
}

/** هل محتوى الرسالة صوتية؟ يُرجع { url, durationSec, transcript } أو null. */
export function parseVoiceMessage(content) {
  const text = String(content || "").trim();
  if (!text.startsWith(VOICE_MESSAGE_PREFIX)) return null;
  const rest = text.slice(VOICE_MESSAGE_PREFIX.length);
  const newline = rest.indexOf("\n");
  const head = (newline === -1 ? rest : rest.slice(0, newline)).trim();
  const transcript = newline === -1 ? "" : rest.slice(newline + 1).trim();
  const match = head.match(/^(https?:\/\/\S+?)(?:\|(\d{1,4}))?$/);
  if (!match) return null;
  return {
    url: match[1],
    durationSec: match[2] ? Number(match[2]) : 0,
    transcript,
  };
}

export function buildVoiceMessage({ url, durationSec = 0, transcript = "" } = {}) {
  const seconds = Math.max(0, Math.min(MAX_VOICE_SECONDS, Math.round(Number(durationSec) || 0)));
  const head = `${VOICE_MESSAGE_PREFIX}${url}${seconds ? `|${seconds}` : ""}`;
  const text = String(transcript || "").trim().slice(0, MAX_VOICE_TRANSCRIPT_LENGTH);
  return text ? `${head}\n${text}` : head;
}

/** مدة الرسالة الصوتية بصيغة واتساب: 0:07 أو 1:23. */
export function formatVoiceDuration(totalSeconds) {
  const seconds = Math.max(0, Math.round(Number(totalSeconds) || 0));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** نص معاينة آخر رسالة في القائمة والإشعار. */
export function messagePreview(content, maxLength = 60) {
  if (parseImageMessage(content)) return "📷 صورة";
  const voice = parseVoiceMessage(content);
  if (voice) {
    const label = voice.transcript
      ? `🎙️ ${voice.transcript.replace(/\s+/g, " ").trim()}`
      : `🎙️ رسالة صوتية${voice.durationSec ? ` ${formatVoiceDuration(voice.durationSec)}` : ""}`;
    return label.length > maxLength ? `${label.slice(0, maxLength)}…` : label;
  }
  const text = String(content || "").replace(/\s+/g, " ").trim();
  return text.length > maxLength ? `${text.slice(0, maxLength)}…` : text;
}

/**
 * محدّد معدل إرسال بسيط في الذاكرة.
 * tryAcquire() يُرجع { ok, retryAfterMs }.
 */
export function createSendRateLimiter({ max = SEND_RATE_LIMIT.max, windowMs = SEND_RATE_LIMIT.windowMs } = {}) {
  const stamps = [];
  return {
    tryAcquire(now = Date.now()) {
      while (stamps.length && now - stamps[0] >= windowMs) stamps.shift();
      if (stamps.length >= max) {
        return { ok: false, retryAfterMs: windowMs - (now - stamps[0]) };
      }
      stamps.push(now);
      return { ok: true, retryAfterMs: 0 };
    },
    reset() {
      stamps.length = 0;
    },
  };
}

/** تسمية يوم الرسالة: اليوم / أمس / تاريخ عربي. */
export function dayLabel(isoDate, now = new Date()) {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOfDay(now) - startOfDay(date)) / 86400000);
  if (diffDays === 0) return "اليوم";
  if (diffDays === 1) return "أمس";
  return date.toLocaleDateString("ar", { day: "numeric", month: "long", year: "numeric" });
}

/** وقت نسبي مختصر لقائمة المحادثات: الآن / قبل ٥ دقائق / اليوم ٣:٠٠ / أمس / تاريخ. */
export function relativeTimeLabel(isoDate, now = new Date()) {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  const diffMs = now.getTime() - date.getTime();
  if (diffMs < 60000) return "الآن";
  if (diffMs < 3600000) {
    const minutes = Math.floor(diffMs / 60000);
    return minutes === 1 ? "قبل دقيقة" : `قبل ${minutes} دقيقة`;
  }
  const label = dayLabel(isoDate, now);
  const time = date.toLocaleTimeString("ar", { hour: "2-digit", minute: "2-digit" });
  if (label === "اليوم" || label === "أمس") return `${label} ${time}`;
  return date.toLocaleDateString("ar", { day: "numeric", month: "numeric", year: "numeric" });
}

/**
 * تجميع الرسائل تحت فواصل أيام، مع إبقاء ترتيبها كما هو.
 * يُرجع عناصر { type: 'day', key, label } و { type: 'message', key, message }.
 */
export function groupMessagesByDay(messages = [], now = new Date()) {
  const items = [];
  let lastLabel = null;
  for (const message of messages) {
    const label = dayLabel(message.created_at, now);
    if (label && label !== lastLabel) {
      items.push({ type: "day", key: `day-${label}-${message.id}`, label });
      lastLabel = label;
    }
    items.push({ type: "message", key: String(message.id), message });
  }
  return items;
}

/** بحث في المحادثات بالاسم أو آخر رسالة أو عنوان الإعلان، بتطبيع عربي. */
export function filterConversations(conversations = [], query = "") {
  const q = normalizeArabicText(query);
  if (!q) return conversations;
  return conversations.filter((conv) =>
    [conv.name, conv.lastMsg, conv.property].some((field) =>
      normalizeArabicText(field).includes(q)
    )
  );
}

/**
 * ترتيب القائمة: المثبّتة أولاً، ثم الأحدث نشاطاً.
 * pinnedIds مجموعة معرّفات (Set أو مصفوفة).
 */
export function sortConversations(conversations = [], pinnedIds = []) {
  const pinned = pinnedIds instanceof Set ? pinnedIds : new Set(pinnedIds);
  return [...conversations].sort((a, b) => {
    const pinDiff = (pinned.has(b.id) ? 1 : 0) - (pinned.has(a.id) ? 1 : 0);
    if (pinDiff !== 0) return pinDiff;
    return new Date(b.lastAt || 0) - new Date(a.lastAt || 0);
  });
}

/**
 * دمج صفحات الرسائل وإزالة التكرار بالمعرّف، مرتبة تصاعدياً بالتاريخ.
 * الرسائل المعلّقة/الفاشلة المحلية تبقى في مكانها الزمني.
 */
export function mergeMessages(current = [], incoming = []) {
  const byId = new Map();
  for (const message of current) byId.set(String(message.id), message);
  for (const message of incoming) byId.set(String(message.id), message);
  return [...byId.values()].sort(
    (a, b) => new Date(a.created_at) - new Date(b.created_at)
  );
}
