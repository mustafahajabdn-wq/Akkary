// منطق نقي لميزة «تعديل المعلن إعلاناته برقم واتساب دون حساب».
// لا شبكة ولا قاعدة بيانات هنا؛ api/advertiser-access.js يطبق القرارات
// على الصفوف الفعلية، والاختبارات تغطي هذه الدوال مباشرة.

export const ADVERTISER_ACCESS_LIMITS = Object.freeze({
  deviceDistinctPhonesPerDay: 3,
  networkDistinctPhonesPerDay: 10,
  deviceAttemptsPerDay: 20,
  networkAttemptsPerDay: 60,
  frozenRequestsPerNetworkPerDay: 20,
  cooldownDays: 30,
  ignoredRetryDays: 7,
  frozenRetryDays: 7,
  linkTokenDays: 7,
  sessionDays: 90,
  maxImages: 10,
});

const DAY_MS = 24 * 60 * 60 * 1000;
export const DUMMY_PHONE = "963999999999";

// مدد رابط التعديل التي يختارها المدير حصراً. الافتراضي 7 أيام كما كان،
// وأي قيمة خارج القائمة ترفض خادمياً قبل إلغاء أي رابط سابق.
export const LINK_TOKEN_DURATION_OPTIONS = Object.freeze([
  Object.freeze({ days: 7, label: "7 أيام" }),
  Object.freeze({ days: 30, label: "شهر" }),
  Object.freeze({ days: 180, label: "6 أشهر" }),
  Object.freeze({ days: 365, label: "سنة" }),
]);

export function normalizeLinkTokenDays(value) {
  if (value === undefined) return ADVERTISER_ACCESS_LIMITS.linkTokenDays;
  if (typeof value === "boolean" || value === null || value === "") return null;
  const days = Number(value);
  return LINK_TOKEN_DURATION_OPTIONS.some(option => option.days === days)
    ? days
    : null;
}

export function linkTokenDurationLabel(days) {
  const normalized = normalizeLinkTokenDays(days);
  return LINK_TOKEN_DURATION_OPTIONS.find(option => option.days === normalized)?.label || "";
}

// حذف طلب إداري واحد: يزيل سجل الطلب وروابطه السرية فقط. لا يمس
// إعلانات المعلن أو حسابه أو جلساته القائمة؛ إلغاء الجلسات إجراء منفصل.
// إن كان الطلب نفسه سجل الحظر، فحذفه يزيل ذلك الحظر.
export function planAdminRequestDeletion(request) {
  return {
    deleteTokens: true,
    deleteRequest: true,
    preserveSessions: true,
    preserveListings: true,
    preserveAccount: true,
    removesBlock: request?.status === "blocked",
  };
}

function toLatinDigits(value) {
  return String(value ?? "")
    .replace(/[٠-٩]/g, digit => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[۰-۹]/g, digit => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)));
}

// يوحد رقم واتساب إلى E.164 بلا +:
// - السوري 09xxxxxxxx و9xxxxxxxx و9639xxxxxxxx و00963/+963 يتوحد
//   إلى 9639xxxxxxxx، مع إبقاء معالجة خطأ +30 قبل الرقم السوري الوطني.
// - الدولي الصريح +... أو 00... يقبل بطول 7-15 رقماً وأول رقم غير صفر.
// - الرقم المكتوب برمز دولة دون + أو 00 يقبل من 11 إلى 15 رقماً؛
//   الأقصر من ذلك قد يكون رقماً محلياً أجنبياً مجهول البلد فلا نخمنه،
//   وكذلك أي رقم محلي يبدأ بصفر غير السوري 09.
export function normalizeAdvertiserPhone(value) {
  const text = toLatinDigits(value).trim();
  let digits = text.replace(/\D/g, "");
  if (!digits) return "";
  const explicitInternational = /^\s*\+/.test(text) || digits.startsWith("00");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (!digits || digits.startsWith("0") && !/^09\d{8}$/.test(digits)) return "";
  // خطأ معروف في بعض الإعلانات: +30 قبل الرقم السوري الوطني.
  if (digits.startsWith("30") && /^9\d{8}$/.test(digits.slice(2))) {
    digits = "963" + digits.slice(2);
  }
  if (digits.startsWith("9630")) digits = "963" + digits.slice(4);
  if (/^09\d{8}$/.test(digits)) digits = "963" + digits.slice(1);
  else if (/^9\d{8}$/.test(digits)) digits = "963" + digits;

  if (digits === DUMMY_PHONE || /^(\d)\1+$/.test(digits)) return "";
  if (/^9639\d{8}$/.test(digits)) return digits;
  if (explicitInternational) {
    return /^[1-9]\d{6,14}$/.test(digits) ? digits : "";
  }
  return /^[1-9]\d{10,14}$/.test(digits) ? digits : "";
}

// اسم قديم محفوظ للتوافق؛ لم يعد مقصوراً على السوري.
export const normalizeSyrianPhone = normalizeAdvertiserPhone;

export function isSyrianAdvertiserPhone(value) {
  return /^9639\d{8}$/.test(normalizeAdvertiserPhone(value));
}

// عرض الرقم: السوري محلياً 09...، وغيره دولياً +...
export function displayAdvertiserPhone(value) {
  const phone = normalizeAdvertiserPhone(value);
  if (!phone) return "";
  return phone.startsWith("9639") && phone.length === 12
    ? "0" + phone.slice(3)
    : "+" + phone;
}

export const localSyrianPhone = displayAdvertiserPhone;

export function phoneVariants(value) {
  const phone = normalizeAdvertiserPhone(value);
  if (!phone) return [];
  const variants = [phone, "00" + phone, "+" + phone];
  if (phone.startsWith("9639") && phone.length === 12) {
    variants.unshift("0" + phone.slice(3));
  }
  return variants;
}

export function listingBelongsToPhone(listing, phone) {
  const normalized = normalizeAdvertiserPhone(phone);
  if (!normalized || !listing) return false;
  return (
    normalizeAdvertiserPhone(listing.phone) === normalized ||
    normalizeAdvertiserPhone(listing.phone2) === normalized
  );
}

export function chooseListingPhone(listing) {
  return normalizeAdvertiserPhone(listing?.phone) || normalizeAdvertiserPhone(listing?.phone2);
}

// إرسال جلسة من بطاقة الإدارة مقصور على الرقم الأساسي فقط؛ phone2
// قد يخص شخصاً آخر فلا يتحول أبداً إلى هوية صاحب الإعلان الحالي.
export function primaryListingAdvertiserPhone(listing) {
  return normalizeAdvertiserPhone(listing?.phone);
}

// إثبات أن مالك الإعلان الحالي معلن واتساب مرتبط فعلاً: علامة
// app_metadata التي يكتبها الخادم وحده يجب أن تطابق الرقم الأساسي.
// اسم «معلن» أو حقل whatsapp في الملف وحدهما لا يكفيان، لذلك لا
// يظهر الرقم الأخضر لبائع Google/إيميل أو لإعلان مستورد باسم الإدارة.
export function verifiedWhatsAppSellerPhone({ listing, authUser } = {}) {
  const phone = primaryListingAdvertiserPhone(listing);
  if (!phone || !listing?.user_id || !authUser?.id) return "";
  if (String(listing.user_id) !== String(authUser.id)) return "";
  const marker = normalizeAdvertiserPhone(
    authUser?.app_metadata?.advertiser_whatsapp_phone
  );
  return marker && marker === phone ? phone : "";
}

export function isVerifiedWhatsAppListingSeller(input) {
  return !!verifiedWhatsAppSellerPhone(input);
}

// حساب النشر الرسمي الثاني «BlaBlaDar» دوره في profiles هو user
// لا admin، وهو موثّق verified ومثبّت مع «طابو أخضر» في قائمة
// «نشر باسم» بالمستورد. لذلك لا يكفي الاسم وحده (قد ينتحله حساب
// Google/إيميل): نشترط معرّف الحساب الفعلي نفسه مع الاسم والتوثيق.
export const BLABLADAR_OFFICIAL_ACCOUNT_ID =
  "841674c3-ebc5-453d-971b-1e7e56c35342";

function isOfficialBlaBlaDarProfile(profile, ownerId) {
  return (
    !!profile?.id &&
    String(profile.id) === ownerId &&
    String(profile.id) === BLABLADAR_OFFICIAL_ACCOUNT_ID &&
    String(profile.name ?? "").trim().replace(/\s+/g, "").toLowerCase() ===
      "blabladar" &&
    profile.verified === true
  );
}

// تصنيف مالك الإعلان لبطاقة «كل الإعلانات» الإدارية فقط:
// - whatsapp: علامة app_metadata الخادمية تثبت حساب واتساب؛ الرقم
//   المعروض هو رقم الهوية الأساسي نفسه، لا phone2 ولا اسم البائع.
// - admin: ملف المالك دوره admin، أو هو حساب BlaBlaDar الرسمي
//   المثبت بالمعرّف أعلاه، ولا علامة واتساب؛ الرقم المعروض
//   والمرسل إليه هو رقم الإعلان الأساسي الصالح فقط.
// - google_email: حساب Google/إيميل مثبت من Auth؛ الواجهة لا تعرض
//   له رقماً أخضر ولا جلسة نشطة ولا زر إرسال أبداً.
// - null: تعذر إثبات النوع (Auth أو الملف مفقود/غير مطابق)، فلا
//   تعرض البطاقة شيئاً.
export function classifyAdminListingOwner({ listing, profile, authUser } = {}) {
  const ownerId = listing?.user_id ? String(listing.user_id) : "";
  if (!ownerId || !authUser?.id || String(authUser.id) !== ownerId) return null;

  const whatsappPhone = normalizeAdvertiserPhone(
    authUser?.app_metadata?.advertiser_whatsapp_phone
  );
  if (whatsappPhone) return { kind: "whatsapp", phone: whatsappPhone };

  if (
    profile?.id &&
    String(profile.id) === ownerId &&
    (profile.role === "admin" || isOfficialBlaBlaDarProfile(profile, ownerId))
  ) {
    const phone = primaryListingAdvertiserPhone(listing);
    return phone ? { kind: "admin", phone } : null;
  }

  const providers = new Set([
    ...(Array.isArray(authUser.identities)
      ? authUser.identities.map(identity => identity?.provider)
      : []),
    ...(Array.isArray(authUser.app_metadata?.providers)
      ? authUser.app_metadata.providers
      : []),
    authUser.app_metadata?.provider,
  ].filter(Boolean).map(provider => String(provider).toLowerCase()));
  const email = String(authUser.email || "").trim().toLowerCase();
  if (
    providers.has("google") ||
    providers.has("email") ||
    (email && !email.endsWith("@advertisers.blabladar.com"))
  ) {
    return { kind: "google_email", phone: "" };
  }

  return null;
}

// نص رسالة واتساب الجاهزة كما حدده مصطفى حرفياً، بلا مدة صلاحية
// ولا تحذير مشاركة ولا أي سطر إضافي. تستعمله كل مواضع إرسال
// الجلسة من الإدارة (بطاقة «كل الإعلانات» وصفحة طلبات المعلنين)
// لأنه يُبنى في الخادم مرة واحدة.
export function buildAdvertiserAccessWhatsAppMessage({ accessUrl } = {}) {
  return (
    "السلام عليكم، إعلانك العقاري منشور على تطبيق طابو أخضر.\n" +
    "هذا رابط لتعديل إعلانك أو سعره أو حذفه،\n" +
    "أو حذف رقمك نهائياً من التطبيق:\n" +
    "\n" +
    `${accessUrl}`
  );
}

export function adminListingLinkState({
  request = null,
  activeToken = null,
  activeSessions = 0,
  now = new Date(),
} = {}) {
  const hasActiveLink = isActiveLinkToken(activeToken, now);
  const sessions = Math.max(0, Number(activeSessions || 0));
  return {
    blocked: request?.status === "blocked",
    hasActiveLink,
    activeLinkExpiresAt: hasActiveLink ? activeToken.expires_at : null,
    activeLinkLastUsedAt: hasActiveLink ? activeToken.used_at || null : null,
    activeSessions: sessions,
    linked:
      request?.status === "linked" || !!request?.linked_at || sessions > 0,
    // توليد رابط جديد يلغي السابق دائماً؛ التحذير واجب إن وجد رابط
    // فعّال أو جلسة مرتبطة قد يعتمد صاحبها على الرابط السابق.
    warnBeforeGenerate: hasActiveLink || sessions > 0 || !!request?.linked_at,
  };
}

// تصنيف حذف الرقم نهائياً: الإعلان الذي رقمه الأساسي هو رقم الجلسة
// يُحذف كله، أما ظهور الرقم phone2 فقط في إعلان غيره فيُزال منه فقط.
export function classifyPhoneListings(listings = [], phone) {
  const normalized = normalizeAdvertiserPhone(phone);
  const primary = [];
  const secondaryOnly = [];
  if (!normalized) return { primary, secondaryOnly };
  for (const listing of listings || []) {
    if (normalizeAdvertiserPhone(listing?.phone) === normalized) primary.push(listing);
    else if (normalizeAdvertiserPhone(listing?.phone2) === normalized) {
      secondaryOnly.push(listing);
    }
  }
  return { primary, secondaryOnly };
}

function timeOf(value) {
  const time = value instanceof Date ? value.getTime() : new Date(value || 0).getTime();
  return Number.isFinite(time) ? time : 0;
}

export function addDays(value, days) {
  return new Date(timeOf(value) + Number(days || 0) * DAY_MS);
}

export function isExpiredAt(expiresAt, now = new Date()) {
  const expiry = timeOf(expiresAt);
  return expiry > 0 && expiry <= timeOf(now);
}

// رابط الإدارة قابل لإعادة الاستعمال طوال مدته المختارة. used_at هو
// آخر استعمال فقط ولا يبطل الرابط؛ يبطله انتهاء expires_at أو
// revoked_at (حظر/تجاهل/حذف الطلب/توليد رابط جديد).
export function isActiveLinkToken(token, now = new Date()) {
  return !!token && !token.revoked_at && !isExpiredAt(token.expires_at, now);
}

export function isExpiredLinkToken(token, now = new Date()) {
  return !!token && !token.revoked_at && isExpiredAt(token.expires_at, now);
}

export function sessionExpiresAt(now = new Date()) {
  return addDays(now, ADVERTISER_ACCESS_LIMITS.sessionDays);
}

export function linkTokenExpiresAt(now = new Date(), days = ADVERTISER_ACCESS_LIMITS.linkTokenDays) {
  const normalized = normalizeLinkTokenDays(days);
  if (!normalized) throw new RangeError("مدة رابط التعديل غير مسموحة.");
  return addDays(now, normalized);
}

// قرار طلب عام جديد. existing هو أحدث طلب للرقم نفسه إن وجد،
// وhasActiveLink/hasExpiredLink يصفان أحدث رابط لذلك الطلب.
// - رابط فعّال غير منتهٍ، ولو استُعمل من قبل: لا طلب مكرر ولا
//   تنبيه جديد للإدارة؛ المعلن يفتح رابطه نفسه بعد تسجيل الخروج.
// - رابط منتهٍ فعلاً: يعاد فتح الطلب القائم نفسه بانتظار رابط جديد،
//   رغم قفل 30 يوماً، مع بقاء حدود مكافحة الإزعاج.
// - رابط ملغى (revoked_at) ليس منتهياً، فلا يعيد فتح الطلب وحده.
// لا يعيد القرار أي معلومة للزائر؛ الواجهة العامة ترد دائماً برد عام.
export function decideAccessRequest({
  existing = null,
  hasActiveLink = false,
  hasExpiredLink = false,
  deviceDistinctPhones = 0,
  networkDistinctPhones = 0,
  deviceAttempts = 0,
  networkAttempts = 0,
  frozenCreatedByNetwork = 0,
  now = new Date(),
} = {}) {
  const nowMs = timeOf(now);
  const status = String(existing?.status || "");

  if (status === "blocked") {
    const until = timeOf(existing?.blocked_until);
    if (!until || until > nowMs) return { decision: "blocked", reason: "phone_blocked" };
  }

  if (
    hasActiveLink &&
    ["pending", "link_ready", "sent", "linked"].includes(status)
  ) {
    return { decision: "active_link", reason: "active_link_exists" };
  }

  if (status === "pending") {
    return { decision: "existing", reason: "open_request_exists" };
  }
  if (status === "link_ready" && !hasExpiredLink) {
    return { decision: "existing", reason: "open_request_exists" };
  }

  if (status === "frozen") {
    const frozenAt = timeOf(existing?.frozen_at || existing?.created_at);
    if (frozenAt && nowMs - frozenAt < ADVERTISER_ACCESS_LIMITS.frozenRetryDays * DAY_MS) {
      return { decision: "existing", reason: "frozen_request_exists" };
    }
  }

  if (status === "ignored") {
    const ignoredAt = timeOf(existing?.ignored_at || existing?.updated_at || existing?.created_at);
    if (ignoredAt && nowMs - ignoredAt < ADVERTISER_ACCESS_LIMITS.ignoredRetryDays * DAY_MS) {
      return { decision: "ignored", reason: "recently_ignored" };
    }
  }

  const reopenCandidate =
    !!existing &&
    hasExpiredLink &&
    ["link_ready", "sent", "linked", "expired"].includes(status);

  if (!reopenCandidate) {
    const cooldownUntil = timeOf(existing?.cooldown_until);
    if (cooldownUntil > nowMs && ["sent", "linked", "link_ready"].includes(status)) {
      return { decision: "cooldown", reason: "link_sent_recently", cooldownUntil: new Date(cooldownUntil) };
    }
    // إن ربط المعلن قبل تأكيد المدير الإرسال، يبدأ القفل من الربط نفسه.
    if (status === "linked") {
      const linkedAt = timeOf(existing?.linked_at);
      if (linkedAt && nowMs - linkedAt < ADVERTISER_ACCESS_LIMITS.cooldownDays * DAY_MS) {
        return { decision: "cooldown", reason: "recently_linked" };
      }
    }
  }

  if (
    deviceAttempts >= ADVERTISER_ACCESS_LIMITS.deviceAttemptsPerDay ||
    networkAttempts >= ADVERTISER_ACCESS_LIMITS.networkAttemptsPerDay
  ) {
    return { decision: "rate_limited", reason: "attempt_limit", reopenCandidate };
  }

  const overDevice =
    deviceDistinctPhones >= ADVERTISER_ACCESS_LIMITS.deviceDistinctPhonesPerDay;
  const overNetwork =
    networkDistinctPhones >= ADVERTISER_ACCESS_LIMITS.networkDistinctPhonesPerDay;
  if (overDevice || overNetwork) {
    if (frozenCreatedByNetwork >= ADVERTISER_ACCESS_LIMITS.frozenRequestsPerNetworkPerDay) {
      return { decision: "rate_limited", reason: "frozen_limit", reopenCandidate };
    }
    return {
      decision: "freeze",
      reason: overDevice ? "device_phone_limit" : "network_phone_limit",
      reopenCandidate,
    };
  }

  return reopenCandidate
    ? { decision: "reopen", reason: "link_expired", reopenCandidate: true }
    : { decision: "create", reason: "allowed", reopenCandidate: false };
}

// زر واحد في صفحة الرابط:
// - رابط صالح ضمن مدته، ولو استُعمل من قبل، ينشئ جلسة جديدة ويبدل
//   الجلسة إلى رقم الرابط؛ لذلك يعمل بعد تسجيل الخروج.
// - رابط منتهٍ/ملغى/مفقود مع جلسة صالحة على المتصفح يفتح لوحة
//   الجلسة الحالية فقط، ولا ينشئ جلسة جديدة.
// - بلا رابط صالح وبلا جلسة يبقى الخطأ كما هو.
export function decideLinkConfirmation({ tokenStatus = "missing", hasSession = false } = {}) {
  if (tokenStatus === "valid") return "exchange";
  if (hasSession) return "open_session";
  return "error";
}

// هوية الواجهة: جلسة واتساب دخول معلن مستقل، ولا تدمج تلقائياً
// مع حساب الإيميل/غوغل إن وجدا معاً.
export function decideIdentityState({
  hasEmailUser = false,
  hasAdvertiserSession = false,
} = {}) {
  if (hasEmailUser && hasAdvertiserSession) return "both";
  if (hasAdvertiserSession) return "advertiser";
  if (hasEmailUser) return "email";
  return "guest";
}

export function canOpenAdvertiserArea({
  hasEmailUser = false,
  hasAdvertiserSession = false,
  allowAdvertiser = false,
} = {}) {
  return !!hasEmailUser || (!!allowAdvertiser && !!hasAdvertiserSession);
}

// ── هوية Supabase الداخلية ───────────────────────────────────────────
// generate_link من نوع magiclink لا ينشئ مستخدماً جديداً في Supabase
// Auth؛ المستخدم يجب أن يوجد أولاً، وإلا يرد 404 user_not_found.
// لذلك: جرّب الرابط، وإن غاب المستخدم أنشئه عبر Auth Admin بعلامة
// الرقم في app_metadata وكلمة مرور عشوائية، ثم ولّد الرابط. إن سبقنا
// طلب متزامن أو وُجد الحساب الاصطناعي مسبقاً، أعد توليد الرابط واترك
// فحص الثقة/تدوير كلمة المرور لمسار التأمين في API.
export function authAdminErrorCode(result) {
  const data = result?.data && typeof result.data === "object" ? result.data : {};
  // رد verify الفاشل قد يحمل code رقمياً هو حالة HTTP نفسها، بينما
  // الرمز الحقيقي مثل otp_expired موجود في error_code. قدّمه دائماً،
  // ولا تعرض رقم الحالة كأنه رمز خطأ.
  const candidates = [data.error_code, data.code, data.error];
  for (const raw of candidates) {
    const code = String(raw || "").trim();
    if (/^[A-Za-z][A-Za-z0-9_.-]{0,79}$/.test(code)) return code;
  }
  return "";
}

export function authAdminDiagnostic(stage, result) {
  return {
    stage: String(stage || "auth_admin"),
    status: Number(result?.status || 0),
    code: authAdminErrorCode(result) || (result?.status ? "unknown" : "network_error"),
  };
}

export function isAuthUserNotFound(result) {
  const code = authAdminErrorCode(result);
  const message = String(result?.data?.msg || result?.data?.message || "");
  return (
    Number(result?.status || 0) === 404 &&
    (code === "user_not_found" || /user not found/i.test(message))
  );
}

export function isAuthUserAlreadyExists(result) {
  const code = authAdminErrorCode(result);
  const message = String(result?.data?.msg || result?.data?.message || "");
  return (
    ["email_exists", "user_already_exists", "identity_already_exists"].includes(code) ||
    /already (been )?registered|already exists/i.test(message)
  );
}

// شكل رد Supabase Auth Admin generate_link الفعلي يضع حقول المستخدم
// في المستوى الأعلى (id/email/app_metadata/user_metadata) ويضع
// hashed_token داخل properties. نقبل أيضاً الشكل المغلف data.user
// حتى لا ينكسر المسار إن اختلف إصدار Auth أو وسيط الرد.
export function advertiserIdentityUserFromResult(result) {
  const data =
    result?.data && typeof result.data === "object" ? result.data : null;
  if (data?.user?.id) return data.user;
  if (data?.id) return data;
  return null;
}

const ADVERTISER_IDENTITY_VERIFICATION_TYPES = new Set([
  "signup",
  "magiclink",
  "recovery",
  "invite",
  "email_change",
  "email",
]);

export function parseAdvertiserIdentityLinkResult(result) {
  const user = advertiserIdentityUserFromResult(result);
  const hashedToken =
    result?.data?.hashed_token || result?.data?.properties?.hashed_token || "";
  // generate_link يعيد verification_type مع hashed_token؛ قد يكون في
  // المستوى الأعلى أو داخل properties بحسب شكل الرد. مرّره كما هو إلى
  // POST /verify، ولا تفترض magiclink إن قال الخادم نوعاً آخر صالحاً.
  const rawVerificationType = String(
    result?.data?.verification_type ||
      result?.data?.properties?.verification_type ||
      ""
  ).trim();
  const verificationType = ADVERTISER_IDENTITY_VERIFICATION_TYPES.has(
    rawVerificationType
  )
    ? rawVerificationType
    : "magiclink";
  return result?.ok && user?.id && hashedToken
    ? { user, hashedToken, verificationType }
    : null;
}

function identityFailure(stage, result) {
  const diagnostic = authAdminDiagnostic(stage, result);
  const error = new Error(
    `Advertiser identity Auth failure at ${diagnostic.stage}: ` +
      `${diagnostic.status} ${diagnostic.code}`
  );
  error.diagnostic = diagnostic;
  return error;
}

export async function ensureAdvertiserIdentityUser({
  phone,
  email,
  generateLink,
  createUser,
  randomPassword,
} = {}) {
  const firstResult = await generateLink(email);
  const first = parseAdvertiserIdentityLinkResult(firstResult);
  if (first) return { ...first, created: false };
  if (!isAuthUserNotFound(firstResult)) {
    throw identityFailure("generate_link", firstResult);
  }

  const createResult = await createUser({
    email,
    password: randomPassword(),
    email_confirm: true,
    role: "authenticated",
    app_metadata: {
      provider: "whatsapp",
      providers: ["whatsapp"],
      advertiser_whatsapp_phone: phone,
      advertiser_identity_version: 1,
    },
    user_metadata: {
      name: "معلن واتساب",
      full_name: "معلن واتساب",
    },
  });

  const createdUser = advertiserIdentityUserFromResult(createResult);
  const created = !!(createResult?.ok && createdUser?.id);
  if (!created && !isAuthUserAlreadyExists(createResult)) {
    throw identityFailure("create_user", createResult);
  }

  const secondResult = await generateLink(email);
  const second = parseAdvertiserIdentityLinkResult(secondResult);
  if (!second) throw identityFailure("generate_link_after_create", secondResult);
  return { ...second, created };
}

function advertiserIdentitySessionFromVerifyResult(result, expectedUserId) {
  const session = result?.ok && result?.data && typeof result.data === "object"
    ? result.data
    : null;
  if (!session?.access_token || !session?.refresh_token) return null;
  if (session.user?.id && session.user.id !== expectedUserId) return null;
  return session;
}

// ترتيب إصدار الجلسة ملزم: إنشاء/جلب الهوية، تأمينها بتحديث Auth
// Admin، الملف، تذكّر الربط، مطالبة الإعلانات، ثم فقط توليد رابط
// magiclink جديد والتحقق منه فوراً. رابط الجلب الأول لا يُستعمل أبداً
// في verify، لأن تحديث المستخدم بعده قد يبطل رمزه فيرد 403. إن رد
// verify بـ403 otp_expired رغم الرابط الجديد، نولّد رابطاً آخر مرة
// واحدة فقط ونحاول أخيراً، دون حلقة.
export async function mintAdvertiserIdentitySessionFlow({
  ensureIdentity,
  secureIdentity,
  ensureProfile,
  rememberIdentity,
  claimListings,
  generateFreshLink,
  verifyLink,
} = {}) {
  const first = await ensureIdentity();
  const secured = await secureIdentity(first.user);
  await ensureProfile(secured);
  if (rememberIdentity) await rememberIdentity(secured);
  const claim = await claimListings(secured);

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const link = await generateFreshLink();
    if (!link?.hashedToken || link.user?.id !== secured.user.id) {
      throw identityFailure("generate_link_fresh", {
        ok: false,
        status: 0,
        data: { error_code: "identity_link_user_mismatch" },
      });
    }
    const verifyResult = await verifyLink(link);
    const session = advertiserIdentitySessionFromVerifyResult(
      verifyResult,
      secured.user.id
    );
    if (session) return { secured, claim, session };
    const expired =
      Number(verifyResult?.status || 0) === 403 &&
      authAdminErrorCode(verifyResult) === "otp_expired";
    if (!expired || attempt === 1) {
      throw identityFailure("verify_magiclink", verifyResult);
    }
  }
  throw identityFailure("verify_magiclink", {
    ok: false,
    status: 0,
    data: { error_code: "unknown" },
  });
}

export function normalizeArabicForRisk(value) {
  return toLatinDigits(value)
    .normalize("NFKD")
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
    .replace(/ـ/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ؤ/g, "و")
    .replace(/[ئىي]/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const OWNERSHIP_RISK_PHRASES = [
  "وضع يد",
  "حيازه",
  "املاك دوله",
  "ارض دوله",
  "طابو ابيض",
  "حكر",
  "فروغ",
  "كاتب عدل",
  "اقرار وشطب",
  "عقد بيع",
  "تسلسل عقود",
  "تنازل",
  "وكاله",
  "حجز احتياطي",
  "مصادره",
  "استملاك",
  "اسهم تنظيميه",
  "سكن بديل",
  "مرسوم 66",
  "قانون 10",
  "ماروتا",
  "باسيليا",
  "مزه 86",
  "عش الورور",
  "السومريه",
  "اصلاح زراعي",
  "ارض انتفاع",
];

// وقف/أوقاف كلمات مستقلة فقط حتى لا يلتقط «موقف».
export function findOwnershipRisk(value) {
  const normalized = ` ${normalizeArabicForRisk(value)} `;
  if (normalized.includes(" وقف ") || normalized.includes(" اوقاف ")) return "وقف/أوقاف";
  for (const phrase of OWNERSHIP_RISK_PHRASES) {
    if (normalized.includes(` ${phrase} `)) return phrase;
  }
  return "";
}

export function findBannedWord(value, bannedWords = []) {
  const normalized = ` ${normalizeArabicForRisk(value)} `;
  for (const raw of bannedWords || []) {
    const word = normalizeArabicForRisk(raw);
    if (word && normalized.includes(` ${word} `)) return String(raw);
  }
  return "";
}

const TEXT_FIELDS = {
  title: { max: 180, required: true, label: "العنوان" },
  description: { max: 5000, label: "الوصف" },
  category: { max: 80, required: true, label: "الفئة" },
  city: { max: 80, required: true, label: "المدينة" },
  district: { max: 100, label: "الحي أو المنطقة" },
  village: { max: 100, label: "القرية" },
  location_detail: { max: 240, label: "تفاصيل الموقع" },
};

const INTEGER_FIELDS = {
  rooms: { min: 0, max: 50, label: "الغرف" },
  salle: { min: 0, max: 20, label: "الصالة" },
  baths: { min: 0, max: 30, label: "الحمامات" },
  floor: { min: -3, max: 100, label: "الطابق" },
};

const NUMBER_FIELDS = {
  total_area: { min: 0, max: 10000000, label: "المساحة الكلية" },
  net_area: { min: 0, max: 10000000, label: "المساحة الصافية" },
  land_area: { min: 0, max: 10000000, label: "مساحة الأرض" },
  build_area: { min: 0, max: 10000000, label: "مساحة البناء" },
};

export const ADVERTISER_EDITABLE_FIELDS = Object.freeze([
  ...Object.keys(TEXT_FIELDS),
  "price",
  "currency",
  "type",
  ...Object.keys(INTEGER_FIELDS),
  ...Object.keys(NUMBER_FIELDS),
]);

function cleanText(value, max) {
  return String(value ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, max);
}

function parseNumber(value) {
  if (value === "" || value === null || value === undefined) return 0;
  const normalized = toLatinDigits(value).replace(/,/g, "").trim();
  const number = Number(normalized);
  return Number.isFinite(number) ? number : NaN;
}

function sameValue(a, b) {
  return String(a ?? "") === String(b ?? "");
}

// تحقق نقي من قائمة الحقول المسموحة. الفئة والمدينة والحي والقرية
// تُفحص أيضاً مقابل جداول الموقع والفئات في الخادم قبل الحفظ.
export function validateListingPatch(input = {}, current = {}) {
  const patch = {};
  const errors = [];

  for (const [field, rule] of Object.entries(TEXT_FIELDS)) {
    if (!Object.prototype.hasOwnProperty.call(input, field)) continue;
    const value = cleanText(input[field], rule.max + 1);
    if (value.length > rule.max) errors.push(`${rule.label} طويل جداً.`);
    else if (rule.required && !value) errors.push(`${rule.label} مطلوب.`);
    else if (!sameValue(value, current[field])) patch[field] = value;
  }

  if (Object.prototype.hasOwnProperty.call(input, "price")) {
    const price = parseNumber(input.price);
    if (!Number.isFinite(price) || price < 0 || price > 1000000000000) {
      errors.push("السعر غير صحيح.");
    } else if (Number(current.price || 0) !== price) {
      patch.price = Math.round(price);
    }
  }

  if (Object.prototype.hasOwnProperty.call(input, "currency")) {
    const currency = cleanText(input.currency, 3).toUpperCase();
    if (!["USD", "SYP"].includes(currency)) errors.push("العملة يجب أن تكون USD أو SYP.");
    else if (currency !== String(current.currency || "USD").toUpperCase()) patch.currency = currency;
  }

  if (Object.prototype.hasOwnProperty.call(input, "type")) {
    const type = cleanText(input.type, 20);
    const currentType = String(current.type || "");
    const allowed =
      type === currentType ||
      (["sell", "rent"].includes(currentType) && ["sell", "rent"].includes(type)) ||
      (["want_buy", "want_rent"].includes(currentType) &&
        ["want_buy", "want_rent"].includes(type));
    if (!allowed) errors.push("لا يمكن تحويل الإعلان بين عرض وطلب من هنا.");
    else if (type !== currentType) patch.type = type;
  }

  for (const [field, rule] of Object.entries(INTEGER_FIELDS)) {
    if (!Object.prototype.hasOwnProperty.call(input, field)) continue;
    const value = parseNumber(input[field]);
    if (!Number.isInteger(value) || value < rule.min || value > rule.max) {
      errors.push(`${rule.label} غير صحيح.`);
    } else if (Number(current[field] || 0) !== value) {
      patch[field] = value;
    }
  }

  for (const [field, rule] of Object.entries(NUMBER_FIELDS)) {
    if (!Object.prototype.hasOwnProperty.call(input, field)) continue;
    const value = parseNumber(input[field]);
    if (!Number.isFinite(value) || value < rule.min || value > rule.max) {
      errors.push(`${rule.label} غير صحيحة.`);
    } else if (Number(current[field] || 0) !== value) {
      patch[field] = value;
    }
  }

  for (const field of ["title", "description", "location_detail"]) {
    if (patch[field] && findOwnershipRisk(patch[field])) {
      errors.push("النص الجديد يحمل وصف ملكية أو منطقة لا يقبلها طابو أخضر؛ عدّله أو تواصل مع الإدارة.");
      break;
    }
  }

  return { patch, errors };
}

export function renewalDaysForType(type) {
  return { sell: 90, rent: 60, want_buy: 30, want_rent: 30 }[type] || 60;
}

export function renewedExpiry(currentExpiry, type, now = new Date()) {
  const candidate = addDays(now, renewalDaysForType(type));
  const current = timeOf(currentExpiry);
  return new Date(Math.max(candidate.getTime(), current)).toISOString().slice(0, 10);
}

export function canToggleListing(listing) {
  return listing?.admin_status === "approved" && ["active", "hidden"].includes(listing?.status);
}

export function canRenewListing(listing) {
  return listing?.admin_status === "approved" && ["active", "hidden"].includes(listing?.status);
}

// نزع مقاطع بيانات JPEG الوصفية في الخادم أيضاً، لا في المتصفح فقط:
// EXIF/GPS في APP1، وXMP، وICC في APP2، والتعليقات COM. تبقى
// مقاطع الصورة نفسها كما هي. يعيد null إن لم تكن بنية JPEG سليمة.
export function stripJpegMetadata(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input || []);
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  if (bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) return null;

  const chunks = [bytes.slice(0, 2)];
  let offset = 2;
  while (offset < bytes.length - 2) {
    if (bytes[offset] !== 0xff) return null;
    let markerAt = offset + 1;
    while (markerAt < bytes.length && bytes[markerAt] === 0xff) markerAt += 1;
    if (markerAt >= bytes.length) return null;
    const marker = bytes[markerAt];
    const segmentStart = markerAt - 1;

    // SOS: بعدها بيانات الصورة المضغوطة حتى النهاية، تُنسخ كما هي.
    if (marker === 0xda) {
      chunks.push(bytes.slice(segmentStart));
      const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
      const output = new Uint8Array(total);
      let writeAt = 0;
      for (const chunk of chunks) {
        output.set(chunk, writeAt);
        writeAt += chunk.length;
      }
      return output;
    }
    // علامات بلا طول: RSTn وSOI وEOI وTEM.
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) {
      chunks.push(bytes.slice(segmentStart, markerAt + 1));
      offset = markerAt + 1;
      continue;
    }
    if (markerAt + 3 > bytes.length) return null;
    const length = (bytes[markerAt + 1] << 8) | bytes[markerAt + 2];
    if (length < 2 || markerAt + 1 + length > bytes.length) return null;
    const segmentEnd = markerAt + 1 + length;
    const isMetadata =
      marker === 0xe1 || // APP1: EXIF وXMP
      marker === 0xe2 || // APP2: ICC
      marker === 0xed || // APP13: Photoshop/IPTC
      marker === 0xfe; // COM
    if (!isMetadata) chunks.push(bytes.slice(segmentStart, segmentEnd));
    offset = segmentEnd;
  }
  return null;
}
