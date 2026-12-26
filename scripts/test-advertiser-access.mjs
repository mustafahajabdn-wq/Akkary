import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import {
  ADVERTISER_ACCESS_LIMITS,
  adminListingLinkState,
  BLABLADAR_OFFICIAL_ACCOUNT_ID,
  buildAdvertiserAccessWhatsAppMessage,
  canRenewListing,
  canToggleListing,
  chooseListingPhone,
  classifyAdminListingOwner,
  classifyPhoneListings,
  advertiserIdentityUserFromResult,
  authAdminDiagnostic,
  canOpenAdvertiserArea,
  decideAccessRequest,
  ensureAdvertiserIdentityUser,
  isAuthUserAlreadyExists,
  mintAdvertiserIdentitySessionFlow,
  isAuthUserNotFound,
  isVerifiedWhatsAppListingSeller,
  primaryListingAdvertiserPhone,
  decideIdentityState,
  decideLinkConfirmation,
  findOwnershipRisk,
  isActiveLinkToken,
  isExpiredAt,
  isExpiredLinkToken,
  LINK_TOKEN_DURATION_OPTIONS,
  linkTokenDurationLabel,
  linkTokenExpiresAt,
  listingBelongsToPhone,
  normalizeLinkTokenDays,
  parseAdvertiserIdentityLinkResult,
  planAdminRequestDeletion,
  displayAdvertiserPhone,
  normalizeAdvertiserPhone,
  phoneVariants,
  renewedExpiry,
  sessionExpiresAt,
  stripJpegMetadata,
  validateListingPatch,
  verifiedWhatsAppSellerPhone,
} from "../api/_lib/advertiserAccessLogic.js";
import {
  publicSellerName,
  resolveSellerDisplay,
  sellerInitial,
} from "../src/shared/utils/sellerDisplay.js";

const now = new Date("2026-12-26T10:00:00.000Z");

// كبسولة البائع العامة واحدة لغوغل وواتساب: الاسم المعدّل والصورة أو الحرف،
// دون شارة «معلن واتساب»، ودون رجوع لاسم المستورد بعد المطالبة.
assert.deepEqual(
  resolveSellerDisplay({
    user_id: "google-user",
    seller: "اسم قديم",
    profiles: { id: "google-user", name: "BlaBlaDar", avatar_url: "https://example.com/b.png" },
  }),
  { name: "BlaBlaDar", initial: "B", avatarUrl: "https://example.com/b.png" }
);
assert.deepEqual(
  resolveSellerDisplay({
    user_id: "whatsapp-user",
    seller: "طابو أخضر",
    sellerInit: "ط",
    profiles: { id: "whatsapp-user", name: "معلن واتساب", avatar_url: "" },
  }),
  { name: "معلن", initial: "م", avatarUrl: "" }
);
assert.deepEqual(
  resolveSellerDisplay({
    user_id: "whatsapp-user",
    seller: "طابو أخضر",
    profiles: { id: "whatsapp-user", name: "أبو أحمد", avatar_url: "https://example.com/a.jpg" },
  }),
  { name: "أبو أحمد", initial: "أ", avatarUrl: "https://example.com/a.jpg" }
);
assert.deepEqual(
  resolveSellerDisplay({
    user_id: "importer",
    seller: "BlaBlaDar",
    profiles: { id: "importer", name: "BlaBlaDar", avatar_url: "" },
  }),
  { name: "BlaBlaDar", initial: "B", avatarUrl: "" }
);
// phone2 لا يجعل صاحبه بائعاً؛ البائع هو مالك user_id وملفه فقط.
assert.deepEqual(
  resolveSellerDisplay({
    user_id: "real-owner",
    phone: "0933000111",
    phone2: "0944301503",
    seller: "معلن واتساب",
    profiles: { id: "real-owner", name: "صاحب الإعلان", avatar_url: "" },
  }),
  { name: "صاحب الإعلان", initial: "ص", avatarUrl: "" }
);
assert.equal(publicSellerName("معلن برقم واتساب"), "معلن");
assert.equal(sellerInitial("BlaBlaDar"), "B");


// تطبيع سوري ودولي إلى E.164 بلا +.
assert.equal(normalizeAdvertiserPhone("0944 301 503"), "963944301503");
assert.equal(normalizeAdvertiserPhone("+963 944 301 503"), "963944301503");
assert.equal(normalizeAdvertiserPhone("00963944301503"), "963944301503");
assert.equal(normalizeAdvertiserPhone("963944301503"), "963944301503");
assert.equal(normalizeAdvertiserPhone("944301503"), "963944301503");
assert.equal(normalizeAdvertiserPhone("+30 944301503"), "963944301503");
assert.equal(normalizeAdvertiserPhone("٠٩٤٤٣٠١٥٠٣"), "963944301503");
assert.equal(normalizeAdvertiserPhone("۰۹۴۴۳۰۱۵۰۳"), "963944301503");
assert.equal(normalizeAdvertiserPhone("+49 170 1234567"), "491701234567");
assert.equal(normalizeAdvertiserPhone("0049-170-1234567"), "491701234567");
assert.equal(normalizeAdvertiserPhone("491701234567"), "491701234567");
assert.equal(normalizeAdvertiserPhone("+966 50 123 4567"), "966501234567");
assert.equal(normalizeAdvertiserPhone("905301234567"), "905301234567");
assert.equal(normalizeAdvertiserPhone("(0049) 170 1234567"), "491701234567");
assert.equal(normalizeAdvertiserPhone("0170 1234567"), "");
assert.equal(normalizeAdvertiserPhone("0501234567"), "");
assert.equal(normalizeAdvertiserPhone("0999999999"), "");
assert.equal(normalizeAdvertiserPhone("+963999999999"), "");
assert.equal(normalizeAdvertiserPhone("+49 123"), "");
assert.equal(normalizeAdvertiserPhone("+0000000000"), "");
assert.equal(normalizeAdvertiserPhone("4917012345678901"), "");
assert.equal(displayAdvertiserPhone("963944301503"), "0944301503");
assert.equal(displayAdvertiserPhone("+491701234567"), "+491701234567");
assert.deepEqual(phoneVariants("0944301503"), [
  "0944301503",
  "963944301503",
  "00963944301503",
  "+963944301503",
]);
assert.deepEqual(phoneVariants("+49 170 1234567"), [
  "491701234567",
  "00491701234567",
  "+491701234567",
]);
assert.equal(chooseListingPhone({ phone: "0999999999", phone2: "+491701234567" }), "491701234567");
assert.equal(chooseListingPhone({ phone: "01701234567", phone2: "0944301503" }), "963944301503");
assert.equal(listingBelongsToPhone({ phone2: "+963944301503" }, "0944301503"), true);
assert.equal(listingBelongsToPhone({ phone: "0049 170 1234567" }, "+491701234567"), true);
assert.equal(listingBelongsToPhone({ phone: "491701234567" }, "00491701234567"), true);
assert.equal(listingBelongsToPhone({ phone: "0933000111" }, "0944301503"), false);

// حذف الرقم: الأساسي يُحذف إعلانه كله، والثاني فقط يُزال من إعلان غيره.
const classified = classifyPhoneListings(
  [
    { id: 1, phone: "0944301503", phone2: "0933000111" },
    { id: 2, phone: "0933000111", phone2: "+963944301503" },
    { id: 3, phone: "0933000111", phone2: "0944000000" },
    { id: 4, phone: "00963944301503", phone2: "0944301503" },
  ],
  "0944301503"
);
assert.deepEqual(classified.primary.map(row => row.id), [1, 4]);
assert.deepEqual(classified.secondaryOnly.map(row => row.id), [2]);
const classifiedIntl = classifyPhoneListings(
  [
    { id: 11, phone: "+49 170 1234567", phone2: "0933000111" },
    { id: 12, phone: "0933000111", phone2: "00491701234567" },
    { id: 13, phone: "491701234567", phone2: "" },
  ],
  "+491701234567"
);
assert.deepEqual(classifiedIntl.primary.map(row => row.id), [11, 13]);
assert.deepEqual(classifiedIntl.secondaryOnly.map(row => row.id), [12]);

// عمود bumped_at غير موجود في listings الحية؛ لا يعاد إلى الميزة.
const advertiserApiSource = readFileSync(
  new URL("../api/advertiser-access.js", import.meta.url),
  "utf8"
);
assert.equal(advertiserApiSource.includes("bumped_at"), false);

// زر واحد في صفحة الرابط: الصالح يبدل الجلسة، والمستعمل أو المفقود
// مع جلسة يفتح اللوحة، وبلا جلسة يبقى خطأ.
assert.equal(decideLinkConfirmation({ tokenStatus: "valid", hasSession: false }), "exchange");
assert.equal(decideLinkConfirmation({ tokenStatus: "valid", hasSession: true }), "exchange");
assert.equal(decideLinkConfirmation({ tokenStatus: "invalid", hasSession: true }), "open_session");
assert.equal(decideLinkConfirmation({ tokenStatus: "missing", hasSession: true }), "open_session");
assert.equal(decideLinkConfirmation({ tokenStatus: "invalid", hasSession: false }), "error");
assert.equal(decideLinkConfirmation({ tokenStatus: "missing", hasSession: false }), "error");
const advertiserPageSource = readFileSync(
  new URL("../src/app/pages/AdvertiserAccessPage.jsx", import.meta.url),
  "utf8"
);
assert.equal(advertiserPageSource.includes("إعلاناتي مفتوحة أصلاً على هذا الهاتف"), false);
assert.equal(advertiserPageSource.includes("تأكيد الربط وفتح إعلاناتي"), true);
// صفحة الرابط: زر يبقى، لا فتح تلقائي، والرقم يظهر للرابط الصالح فقط بنص قصير.
assert.equal(advertiserPageSource.includes('advertiserAccessRequest("link_preview", { token })'), true);
assert.equal(advertiserPageSource.includes("إعلانك العقاري منشور على تطبيق طابو أخضر برقم واتساب +${linkPhone}"), true);
assert.equal(advertiserPageSource.includes("إعلانك العقاري منشور على تطبيق طابو أخضر برقم واتساب الموجود في الإعلان"), true);
assert.equal(advertiserPageSource.includes("إعلانك على طابو أخضر"), true);
const advertiserLandingSource = advertiserPageSource.slice(
  advertiserPageSource.indexOf('if (mode === "landing")'),
  advertiserPageSource.indexOf("if (deletedPhoneResult)")
);
assert.equal(advertiserLandingSource.includes("دون إيميل أو كلمة مرور"), false);
assert.equal(advertiserApiSource.includes('action === "link_preview"'), true);
assert.equal(advertiserApiSource.includes("valid: false, phone: \"\", phone_local: \"\""), true);
const linkPreviewSource = advertiserApiSource.slice(
  advertiserApiSource.indexOf("async function linkPreview"),
  advertiserApiSource.indexOf("async function exchangeToken")
);
assert.equal(linkPreviewSource.includes("used_at:"), false);
assert.equal(linkPreviewSource.includes("setSessionCookie"), false);

// الرابط قابل لإعادة الاستعمال طوال مدته: المستعمل غير المنتهي
// يعمل بعد تسجيل الخروج، والمنتهي أو الملغى يرفض.
const usedActiveToken = {
  used_at: "2026-12-26T09:00:00.000Z",
  revoked_at: null,
  expires_at: "2027-01-02T10:00:00.000Z",
};
assert.equal(isActiveLinkToken(usedActiveToken, now), true);
assert.equal(isExpiredLinkToken(usedActiveToken, now), false);
assert.equal(
  isActiveLinkToken({ ...usedActiveToken, expires_at: "2026-12-26T09:59:59.000Z" }, now),
  false
);
assert.equal(
  isExpiredLinkToken({ ...usedActiveToken, expires_at: "2026-12-26T09:59:59.000Z" }, now),
  true
);
assert.equal(
  isActiveLinkToken({ ...usedActiveToken, revoked_at: "2026-12-26T09:30:00.000Z" }, now),
  false
);
assert.equal(
  isExpiredLinkToken(
    {
      ...usedActiveToken,
      revoked_at: "2026-12-26T09:30:00.000Z",
      expires_at: "2026-12-26T09:00:00.000Z",
    },
    now
  ),
  false
);
assert.equal(isActiveLinkToken(null, now), false);

// طلب واحد لكل رقم، وقفل 30 يوماً، وتجاهل وحظر وتجميد.
assert.equal(decideAccessRequest({ now }).decision, "create");
assert.equal(
  decideAccessRequest({ existing: { status: "pending" }, now }).decision,
  "existing"
);
assert.equal(
  decideAccessRequest({ existing: { status: "link_ready" }, now }).decision,
  "existing"
);
assert.equal(
  decideAccessRequest({
    existing: { status: "sent", cooldown_until: "2027-01-20T10:00:00.000Z" },
    now,
  }).decision,
  "cooldown"
);
assert.equal(
  decideAccessRequest({
    existing: { status: "sent", cooldown_until: "2026-12-20T10:00:00.000Z" },
    now,
  }).decision,
  "create"
);
assert.equal(
  decideAccessRequest({ existing: { status: "blocked" }, now }).decision,
  "blocked"
);
assert.equal(
  decideAccessRequest({
    existing: { status: "linked", linked_at: "2026-12-25T10:00:00.000Z" },
    now,
  }).decision,
  "cooldown"
);
assert.equal(
  decideAccessRequest({
    existing: { status: "ignored", ignored_at: "2026-12-25T10:00:00.000Z" },
    now,
  }).decision,
  "ignored"
);
assert.equal(
  decideAccessRequest({
    existing: { status: "frozen", frozen_at: "2026-12-25T10:00:00.000Z" },
    now,
  }).decision,
  "existing"
);
// رابط فعّال مستعمل: لا طلب مكرر ولا تنبيه إدارة رغم قفل 30 يوماً.
assert.equal(
  decideAccessRequest({
    existing: {
      status: "linked",
      linked_at: "2026-12-26T09:00:00.000Z",
      cooldown_until: "2027-01-25T10:00:00.000Z",
    },
    hasActiveLink: true,
    now,
  }).decision,
  "active_link"
);
// رابط منتهٍ فعلاً: يعاد فتح الطلب القائم رغم القفل والربط الحديث.
assert.equal(
  decideAccessRequest({
    existing: {
      status: "linked",
      linked_at: "2026-12-26T09:00:00.000Z",
      cooldown_until: "2027-01-25T10:00:00.000Z",
    },
    hasExpiredLink: true,
    now,
  }).decision,
  "reopen"
);
assert.equal(
  decideAccessRequest({
    existing: { status: "sent", cooldown_until: "2027-01-25T10:00:00.000Z" },
    hasExpiredLink: true,
    now,
  }).decision,
  "reopen"
);
assert.equal(
  decideAccessRequest({
    existing: { status: "link_ready" },
    hasExpiredLink: true,
    now,
  }).decision,
  "reopen"
);
// رابط ملغى ليس منتهياً: لا إعادة فتح تتجاوز إلغاء الإدارة/القفل.
assert.equal(
  decideAccessRequest({
    existing: {
      status: "linked",
      linked_at: "2026-12-26T09:00:00.000Z",
      cooldown_until: "2027-01-25T10:00:00.000Z",
    },
    hasActiveLink: false,
    hasExpiredLink: false,
    now,
  }).decision,
  "cooldown"
);
// حدود مكافحة الإزعاج تبقى عند إعادة الفتح بعد الانتهاء.
assert.deepEqual(
  decideAccessRequest({
    existing: { status: "linked", cooldown_until: "2027-01-25T10:00:00.000Z" },
    hasExpiredLink: true,
    deviceDistinctPhones: ADVERTISER_ACCESS_LIMITS.deviceDistinctPhonesPerDay,
    now,
  }),
  { decision: "freeze", reason: "device_phone_limit", reopenCandidate: true }
);
assert.equal(
  decideAccessRequest({
    deviceDistinctPhones: ADVERTISER_ACCESS_LIMITS.deviceDistinctPhonesPerDay,
    now,
  }).decision,
  "freeze"
);
assert.equal(
  decideAccessRequest({
    networkDistinctPhones: ADVERTISER_ACCESS_LIMITS.networkDistinctPhonesPerDay,
    now,
  }).decision,
  "freeze"
);
assert.equal(
  decideAccessRequest({
    deviceDistinctPhones: 99,
    frozenCreatedByNetwork: ADVERTISER_ACCESS_LIMITS.frozenRequestsPerNetworkPerDay,
    now,
  }).decision,
  "rate_limited"
);

// انتهاء الرابط والجلسة، ومدد الرابط الأربع حصراً.
assert.deepEqual(
  LINK_TOKEN_DURATION_OPTIONS.map(option => [option.days, option.label]),
  [[7, "7 أيام"], [30, "شهر"], [180, "6 أشهر"], [365, "سنة"]]
);
assert.equal(normalizeLinkTokenDays(undefined), 7);
assert.equal(normalizeLinkTokenDays("30"), 30);
assert.equal(normalizeLinkTokenDays(180), 180);
assert.equal(normalizeLinkTokenDays(14), null);
assert.equal(normalizeLinkTokenDays(0), null);
assert.equal(normalizeLinkTokenDays(366), null);
assert.equal(normalizeLinkTokenDays("abc"), null);
assert.equal(normalizeLinkTokenDays(7.5), null);
assert.equal(normalizeLinkTokenDays(null), null);
assert.equal(linkTokenDurationLabel(7), "7 أيام");
assert.equal(linkTokenDurationLabel(30), "شهر");
assert.equal(linkTokenDurationLabel(180), "6 أشهر");
assert.equal(linkTokenDurationLabel(365), "سنة");
assert.equal(linkTokenExpiresAt(now).toISOString(), "2027-01-02T10:00:00.000Z");
assert.equal(linkTokenExpiresAt(now, 30).toISOString(), "2027-01-25T10:00:00.000Z");
assert.equal(linkTokenExpiresAt(now, 180).toISOString(), "2027-06-24T10:00:00.000Z");
assert.equal(linkTokenExpiresAt(now, 365).toISOString(), "2027-12-26T10:00:00.000Z");
assert.throws(() => linkTokenExpiresAt(now, 14), /غير مسموحة/);

// حذف الطلب يبطل رابطه فقط، ولا يمس الجلسات أو الإعلانات أو الحساب؛
// حذف سجل الحظر يزيل الحظر.
assert.deepEqual(planAdminRequestDeletion({ status: "pending" }), {
  deleteTokens: true,
  deleteRequest: true,
  preserveSessions: true,
  preserveListings: true,
  preserveAccount: true,
  removesBlock: false,
});
assert.equal(planAdminRequestDeletion({ status: "blocked" }).removesBlock, true);
const adminAccessPageSource = readFileSync(
  new URL("../src/admin/pages/AdminAdvertiserAccessPage.jsx", import.meta.url),
  "utf8"
);
assert.equal(adminAccessPageSource.includes("مدة الرابط"), true);
assert.equal(adminAccessPageSource.includes("🗑 حذف الطلب"), true);
assert.equal(adminAccessPageSource.includes("حذفه يزيل الحظر أيضاً"), true);
assert.equal(adminAccessPageSource.includes("admin_delete_request"), true);
const deleteRequestSource = advertiserApiSource.slice(
  advertiserApiSource.indexOf("async function adminDeleteRequest"),
  advertiserApiSource.indexOf("async function optionalAdvertiserSession")
);
assert.equal(deleteRequestSource.includes("requireFullAdmin"), true);
assert.equal(deleteRequestSource.includes("advertiser_access_tokens?request_id=eq."), true);
assert.equal(deleteRequestSource.includes("advertiser_access_requests?id=eq."), true);
assert.equal(deleteRequestSource.includes("advertiser_access_sessions"), false);
assert.equal(deleteRequestSource.includes("/rest/v1/listings"), false);
assert.equal(advertiserApiSource.includes("الرابط صالح 7 أيام"), false);
assert.equal(advertiserApiSource.includes("linkDurationLabel"), true);
assert.equal(sessionExpiresAt(now).toISOString(), "2027-03-26T10:00:00.000Z");
assert.equal(isExpiredAt("2026-12-26T09:59:59.000Z", now), true);
assert.equal(isExpiredAt("2026-12-26T10:00:01.000Z", now), false);

// قائمة الحقول المسموحة فقط، ولا تحويل عرض إلى طلب، ولا نص ملكية محظور.
const current = {
  title: "شقة في المزة",
  description: "وصف",
  price: 50000,
  currency: "USD",
  type: "sell",
  category: "شقة",
  city: "دمشق",
  district: "المزة",
  village: "",
  location_detail: "",
  rooms: 3,
  salle: 1,
  baths: 1,
  floor: 2,
  total_area: 120,
  net_area: 100,
  land_area: 0,
  build_area: 0,
  phone: "0944301503",
  ownership: "طابو أخضر",
};
const valid = validateListingPatch(
  {
    title: "شقة في المزة بسعر جديد",
    price: "45000",
    rooms: 4,
    phone: "0933000111",
    ownership: "حكم محكمة",
    admin_status: "approved",
    user_id: "someone-else",
  },
  current
);
assert.deepEqual(valid.errors, []);
assert.deepEqual(valid.patch, {
  title: "شقة في المزة بسعر جديد",
  price: 45000,
  rooms: 4,
});
assert.equal(
  validateListingPatch({ type: "want_buy" }, current).errors.length,
  1
);
assert.equal(validateListingPatch({ type: "rent" }, current).patch.type, "rent");
assert.equal(
  validateListingPatch({ description: "البيع وضع يد" }, current).errors.length,
  1
);
assert.equal(findOwnershipRisk("موقف سيارة خاص"), "");
assert.equal(findOwnershipRisk("الأرض وقف"), "وقف/أوقاف");
assert.equal(validateListingPatch({ price: -1 }, current).errors.length, 1);
assert.equal(validateListingPatch({ floor: -1 }, current).patch.floor, -1);

// التجديد والإخفاء بحسب حالة الإدارة.
assert.equal(renewedExpiry("2026-12-01", "sell", now), "2027-03-26");
assert.equal(renewedExpiry("2027-06-01", "sell", now), "2027-06-01");
assert.equal(canToggleListing({ status: "active", admin_status: "approved" }), true);
assert.equal(canToggleListing({ status: "active", admin_status: "hidden_by_reports" }), false);
assert.equal(canRenewListing({ status: "hidden", admin_status: "approved" }), true);
assert.equal(canRenewListing({ status: "active", admin_status: "rejected" }), false);

// نزع EXIF من JPEG في الخادم مع بقاء مقاطع الصورة.
const jpegWithExif = new Uint8Array([
  0xff, 0xd8, // SOI
  0xff, 0xe1, 0x00, 0x08, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, // APP1 Exif
  0xff, 0xdb, 0x00, 0x04, 0x00, 0x01, // DQT
  0xff, 0xda, 0x00, 0x04, 0x01, 0x02, 0x11, 0x22, // SOS + scan
  0xff, 0xd9, // EOI
]);
const strippedJpeg = stripJpegMetadata(jpegWithExif);
assert.ok(strippedJpeg);
assert.equal(new TextDecoder().decode(strippedJpeg).includes("Exif"), false);
assert.equal(strippedJpeg[2], 0xff);
assert.equal(strippedJpeg[3], 0xdb);
assert.equal(stripJpegMetadata(new Uint8Array([1, 2, 3])), null);

// حالات الهوية: زائر، معلن فقط، إيميل فقط، الاثنان.
assert.equal(decideIdentityState({}), "guest");
assert.equal(decideIdentityState({ hasAdvertiserSession: true }), "advertiser");
assert.equal(decideIdentityState({ hasEmailUser: true }), "email");
assert.equal(
  decideIdentityState({ hasEmailUser: true, hasAdvertiserSession: true }),
  "both"
);
assert.equal(canOpenAdvertiserArea({ hasAdvertiserSession: true, allowAdvertiser: true }), true);
assert.equal(canOpenAdvertiserArea({ hasAdvertiserSession: true, allowAdvertiser: false }), false);
assert.equal(canOpenAdvertiserArea({ hasEmailUser: true, allowAdvertiser: false }), true);
assert.equal(canOpenAdvertiserArea({ allowAdvertiser: true }), false);

// الهوية الداخلية والمطالبة الأساسية فقط موجودة في الخادم، والواجهة
// تطبق جلسة Supabase وتفتح الحساب العادي لا لوحة منفصلة.
const apiSource = readFileSync(new URL("../api/advertiser-access.js", import.meta.url), "utf8");
assert.equal(apiSource.includes("mintAdvertiserSupabaseSession"), true);
assert.equal(apiSource.includes("claimPrimaryPhoneListings"), true);
assert.equal(apiSource.includes("advertiser_whatsapp_phone"), true);
assert.equal(apiSource.includes('redirect_to: "/profile"'), true);
const serviceSource = readFileSync(
  new URL("../src/app/services/advertiserAccessService.js", import.meta.url),
  "utf8"
);
assert.equal(serviceSource.includes("auth.setSession"), true);
assert.equal(serviceSource.includes("switch_identity"), true);

// قرار مصطفى الأخير: تسجيل الدخول كما كان Google/إيميل فقط، ولا زر
// «أنا صاحب الإعلان» في الإعلان؛ من يريد تعديل إعلانه ترسل له الإدارة
// رابط جلسة من «كل الإعلانات» أو صفحة طلبات المعلنين وكفى.
assert.equal(serviceSource.includes("AbortController"), true);
assert.equal(serviceSource.includes("advertiserAccessTimeoutMs"), true);
assert.equal(serviceSource.includes("انتهت مهلة الاتصال بالخادم"), true);
assert.equal(serviceSource.includes("requestAdvertiserAccess"), false);
assert.equal(
  existsSync(new URL("../src/app/components/AdvertiserAccessButton.jsx", import.meta.url)),
  false
);
const detailInfoSource = readFileSync(
  new URL("../src/app/pages/DetailInfoTab.jsx", import.meta.url),
  "utf8"
);
assert.equal(detailInfoSource.includes("AdvertiserAccessButton"), false);
assert.equal(detailInfoSource.includes("أنا صاحب الإعلان"), false);
const loginPageSource = readFileSync(
  new URL("../src/app/pages/LoginPage.jsx", import.meta.url),
  "utf8"
);
assert.equal(loginPageSource.includes("المتابعة بحساب Google"), true);
assert.equal(loginPageSource.includes("البريد الإلكتروني"), true);
assert.equal(loginPageSource.includes("تسجيل الدخول بواتساب"), false);
assert.equal(loginPageSource.includes("طلب رابط الدخول بواتساب"), false);
assert.equal(loginPageSource.includes("واتساب"), false);
assert.equal(loginPageSource.includes("advertiserAccessService"), false);
assert.equal(loginPageSource.includes('method === "whatsapp"'), false);
// لا باب خفي: action=request معطّل خادمياً ولا ينشئ طلباً، بينما توليد
// الإدارة وتبادل رابط الجلسة والجلسات الحالية باقية.
assert.equal(advertiserApiSource.includes("async function publicRequest"), false);
assert.equal(advertiserApiSource.includes("login_whatsapp"), false);
assert.equal(
  advertiserApiSource.includes(
    'fail(410, "طلب رابط الجلسة من صفحة الدخول متوقف؛ تواصل مع إدارة طابو أخضر ليرسل لك رابط جلسة.")'
  ),
  true
);
assert.equal(advertiserApiSource.includes('action === "admin_listing_generate_link"'), true);
assert.equal(advertiserApiSource.includes('action === "admin_generate_link"'), true);
assert.equal(advertiserApiSource.includes('action === "exchange"'), true);
assert.equal(advertiserApiSource.includes('action === "session_status"'), true);
assert.equal(advertiserPageSource.includes("أنا صاحب الإعلان"), false);
assert.equal(advertiserPageSource.includes("تسجيل الدخول بواتساب"), false);
assert.equal(
  advertiserPageSource.includes("تواصل مع الإدارة ليرسل لك رابط جلسة جديداً"),
  true
);
const profileSource = readFileSync(
  new URL("../src/app/pages/ProfilePage.jsx", import.meta.url),
  "utf8"
);
assert.equal(profileSource.includes("معلن برقم واتساب"), true);
assert.equal(profileSource.includes("الدخول كمعلن واتساب"), true);
// بطاقة حساب واتساب في الحساب معلومات فقط؛ الحذف في إعدادات منطقة
// الخطر مع تأكيد كتابي، ولا يفتحه النقر على البطاقة أو الرقم.
assert.equal(profileSource.includes("حذف رقمي نهائياً"), false);
assert.equal(profileSource.includes("/my-advertiser-listings#delete-phone"), false);
const settingsSource = readFileSync(
  new URL("../src/app/pages/SettingsPage.jsx", import.meta.url),
  "utf8"
);
assert.equal(settingsSource.includes("user?.isAdvertiserWhatsApp"), true);
assert.equal(settingsSource.includes("منطقة الخطر"), true);
assert.equal(settingsSource.includes("اكتب «حذف رقمي» للتأكيد"), true);
assert.equal(settingsSource.includes('advertiserAccessRequest("delete_phone"'), true);
assert.equal(settingsSource.includes("confirm_text: deletePhoneText.trim()"), true);
assert.equal(settingsSource.includes('deletePhoneText.trim() !== "حذف رقمي"'), true);

// هوية Supabase الداخلية: magiclink لا ينشئ مستخدماً جديداً، فيجب
// إنشاء الهوية عبر Auth Admin عند 404 user_not_found ثم توليد الرابط.
const identityPhone = "491701234567";
const identityEmail = "wa-test@advertisers.blabladar.com";
const notFound = {
  ok: false,
  status: 404,
  data: { code: "user_not_found", msg: "User not found" },
};
assert.equal(isAuthUserNotFound(notFound), true);
assert.equal(
  isAuthUserAlreadyExists({
    ok: false,
    status: 422,
    data: { code: "email_exists", msg: "Email already registered" },
  }),
  true
);
assert.deepEqual(authAdminDiagnostic("generate_link", notFound), {
  stage: "generate_link",
  status: 404,
  code: "user_not_found",
});
assert.deepEqual(
  authAdminDiagnostic("generate_link", {
    ok: false,
    status: 500,
    data: { code: "bad code with spaces" },
  }),
  { stage: "generate_link", status: 500, code: "unknown" }
);

// شكل generate_link الحقيقي حرفياً: حقول المستخدم في المستوى الأعلى،
// وhashed_token داخل properties، ولا يوجد data.user أصلاً.
{
  const realGenerateLinkResult = {
    ok: true,
    status: 200,
    data: {
      id: "real-shape-user",
      email: identityEmail,
      app_metadata: {
        provider: "whatsapp",
        providers: ["whatsapp"],
        advertiser_whatsapp_phone: identityPhone,
        advertiser_identity_version: 1,
      },
      user_metadata: {
        name: "معلن واتساب",
        full_name: "معلن واتساب",
      },
      properties: {
        hashed_token: "hashed-real-shape",
        verification_type: "email",
      },
    },
  };
  assert.equal("user" in realGenerateLinkResult.data, false);
  const parsed = parseAdvertiserIdentityLinkResult(realGenerateLinkResult);
  assert.equal(parsed.user.id, "real-shape-user");
  assert.equal(parsed.user.email, identityEmail);
  assert.equal(
    parsed.user.app_metadata.advertiser_whatsapp_phone,
    identityPhone
  );
  assert.equal(parsed.user.user_metadata.name, "معلن واتساب");
  assert.equal(parsed.hashedToken, "hashed-real-shape");
  assert.equal(parsed.verificationType, "email");
  assert.equal(
    advertiserIdentityUserFromResult(realGenerateLinkResult).id,
    "real-shape-user"
  );
}

// الشكل المغلف القديم data.user ما يزال مقبولاً.
{
  const parsed = parseAdvertiserIdentityLinkResult({
    ok: true,
    status: 200,
    data: {
      user: {
        id: "wrapped-user",
        app_metadata: { advertiser_whatsapp_phone: identityPhone },
        user_metadata: { name: "معلن واتساب" },
      },
      hashed_token: "hashed-wrapped",
    },
  });
  assert.equal(parsed.user.id, "wrapped-user");
  assert.equal(parsed.hashedToken, "hashed-wrapped");
  assert.equal(parsed.verificationType, "magiclink");
}

// أول مرة: إنشاء بعلامة الرقم وكلمة مرور عشوائية، ثم رابط.
{
  const calls = [];
  let createPayload = null;
  const result = await ensureAdvertiserIdentityUser({
    phone: identityPhone,
    email: identityEmail,
    generateLink: async email => {
      calls.push(["generate", email]);
      return calls.length === 1
        ? notFound
        : {
            ok: true,
            status: 200,
            data: {
              id: "new-user",
              email: identityEmail,
              app_metadata: {
                provider: "whatsapp",
                advertiser_whatsapp_phone: identityPhone,
              },
              user_metadata: { name: "معلن واتساب" },
              properties: { hashed_token: "hashed-new" },
            },
          };
    },
    createUser: async payload => {
      calls.push(["create", payload.email]);
      createPayload = payload;
      return {
        ok: true,
        status: 200,
        data: {
          id: "new-user",
          app_metadata: { advertiser_whatsapp_phone: identityPhone },
        },
      };
    },
    randomPassword: () => "random-password-for-test",
  });
  assert.equal(result.created, true);
  assert.equal(result.user.id, "new-user");
  assert.equal(
    result.user.app_metadata.advertiser_whatsapp_phone,
    identityPhone
  );
  assert.equal(result.user.user_metadata.name, "معلن واتساب");
  assert.equal(result.hashedToken, "hashed-new");
  assert.deepEqual(calls.map(call => call[0]), ["generate", "create", "generate"]);
  assert.equal(createPayload.email_confirm, true);
  assert.equal(createPayload.role, "authenticated");
  assert.equal(createPayload.password, "random-password-for-test");
  assert.equal(createPayload.app_metadata.advertiser_whatsapp_phone, identityPhone);
  assert.equal(createPayload.app_metadata.provider, "whatsapp");
}

// موجود موثوق: لا إنشاء جديد.
{
  let creates = 0;
  const result = await ensureAdvertiserIdentityUser({
    phone: identityPhone,
    email: identityEmail,
    generateLink: async () => ({
      ok: true,
      status: 200,
      data: {
        id: "trusted-user",
        email: identityEmail,
        app_metadata: {
          provider: "whatsapp",
          advertiser_whatsapp_phone: identityPhone,
        },
        user_metadata: { name: "معلن واتساب" },
        properties: { hashed_token: "hashed-trusted" },
      },
    }),
    createUser: async () => {
      creates += 1;
      throw new Error("must not create");
    },
    randomPassword: () => "unused",
  });
  assert.equal(result.created, false);
  assert.equal(result.user.id, "trusted-user");
  assert.equal(
    result.user.app_metadata.advertiser_whatsapp_phone,
    identityPhone
  );
  assert.equal(result.user.user_metadata.name, "معلن واتساب");
  assert.equal(result.hashedToken, "hashed-trusted");
  assert.equal(creates, 0);
}

// موجود غير موثوق (إنشاء مسبق بلا علامة الخادم): يعاد كما هو لمسار
// التأمين الذي يدور كلمة المرور ويلغي الجلسات قبل المطالبة.
{
  const result = await ensureAdvertiserIdentityUser({
    phone: identityPhone,
    email: identityEmail,
    generateLink: async () => ({
      ok: true,
      status: 200,
      data: {
        id: "precreated-user",
        email: identityEmail,
        app_metadata: { provider: "email" },
        user_metadata: { name: "Precreated" },
        properties: { hashed_token: "hashed-precreated" },
      },
    }),
    createUser: async () => {
      throw new Error("must not create");
    },
    randomPassword: () => "unused",
  });
  assert.equal(result.created, false);
  assert.equal(result.user.id, "precreated-user");
  assert.equal(result.user.app_metadata.provider, "email");
  assert.equal(result.user.app_metadata.advertiser_whatsapp_phone, undefined);
  assert.equal(result.user.user_metadata.name, "Precreated");
  assert.equal(result.hashedToken, "hashed-precreated");
}

// سباق إنشاء متزامن: create يرد email_exists ثم ينجح الرابط.
{
  let generates = 0;
  const result = await ensureAdvertiserIdentityUser({
    phone: identityPhone,
    email: identityEmail,
    generateLink: async () => {
      generates += 1;
      return generates === 1
        ? notFound
        : {
            ok: true,
            status: 200,
            data: {
              user: {
                id: "race-user",
                app_metadata: { advertiser_whatsapp_phone: identityPhone },
              },
              hashed_token: "hashed-race",
            },
          };
    },
    createUser: async () => ({
      ok: false,
      status: 422,
      data: { code: "email_exists", msg: "Email already registered" },
    }),
    randomPassword: () => "random-password-for-test",
  });
  assert.equal(result.created, false);
  assert.equal(result.user.id, "race-user");
}

// فشل generate_link لسبب غير غياب المستخدم: لا إنشاء، وتشخيص آمن.
await assert.rejects(
  ensureAdvertiserIdentityUser({
    phone: identityPhone,
    email: identityEmail,
    generateLink: async () => ({
      ok: false,
      status: 403,
      data: { code: "not_admin", msg: "not admin" },
    }),
    createUser: async () => {
      throw new Error("must not create");
    },
    randomPassword: () => "unused",
  }),
  error =>
    error.diagnostic.stage === "generate_link" &&
    error.diagnostic.status === 403 &&
    error.diagnostic.code === "not_admin"
);

// فشل إنشاء المستخدم: تشخيص create_user.
await assert.rejects(
  ensureAdvertiserIdentityUser({
    phone: identityPhone,
    email: identityEmail,
    generateLink: async () => notFound,
    createUser: async () => ({
      ok: false,
      status: 500,
      data: { code: "unexpected_failure", msg: "boom" },
    }),
    randomPassword: () => "random-password-for-test",
  }),
  error =>
    error.diagnostic.stage === "create_user" &&
    error.diagnostic.status === 500 &&
    error.diagnostic.code === "unexpected_failure"
);

// فشل الرابط بعد الإنشاء: تشخيص مرحلته الخاصة.
{
  let generates = 0;
  await assert.rejects(
    ensureAdvertiserIdentityUser({
      phone: identityPhone,
      email: identityEmail,
      generateLink: async () => {
        generates += 1;
        return generates === 1
          ? notFound
          : {
              ok: false,
              status: 503,
              data: { code: "links_disabled", msg: "links disabled" },
            };
      },
      createUser: async () => ({
        ok: true,
        status: 200,
        data: { id: "created-user", app_metadata: {} },
      }),
      randomPassword: () => "random-password-for-test",
    }),
    error =>
      error.diagnostic.stage === "generate_link_after_create" &&
      error.diagnostic.status === 503 &&
      error.diagnostic.code === "links_disabled"
  );
}

// تشخيص verify: code الرقمي هو حالة HTTP، والرمز الحقيقي error_code.
assert.deepEqual(
  authAdminDiagnostic("verify_magiclink", {
    ok: false,
    status: 403,
    data: { code: 403, error_code: "otp_expired", msg: "expired" },
  }),
  { stage: "verify_magiclink", status: 403, code: "otp_expired" }
);

// ترتيب إصدار الجلسة: إنشاء/جلب، تأمين، ملف، تذكّر، مطالبة، ثم رابط
// جديد وverify. رابط الجلب الأول لا يصل إلى verify أبداً، ونوع التحقق
// يأتي من verification_type في رد الرابط الجديد.
{
  const events = [];
  const verified = [];
  const result = await mintAdvertiserIdentitySessionFlow({
    ensureIdentity: async () => {
      events.push("ensure");
      return {
        user: { id: "flow-user", app_metadata: {} },
        hashedToken: "first-token-must-not-verify",
        verificationType: "magiclink",
      };
    },
    secureIdentity: async user => {
      events.push("secure");
      return { user, trusted: true };
    },
    ensureProfile: async () => events.push("profile"),
    rememberIdentity: async () => events.push("remember"),
    claimListings: async () => {
      events.push("claim");
      return { claimed_count: 1 };
    },
    generateFreshLink: async () => {
      events.push("generate_fresh");
      return {
        user: { id: "flow-user" },
        hashedToken: "fresh-token",
        verificationType: "email",
      };
    },
    verifyLink: async link => {
      events.push("verify");
      verified.push([link.hashedToken, link.verificationType]);
      return {
        ok: true,
        status: 200,
        data: {
          access_token: "access",
          refresh_token: "refresh",
          user: { id: "flow-user" },
        },
      };
    },
  });
  assert.deepEqual(events, [
    "ensure",
    "secure",
    "profile",
    "remember",
    "claim",
    "generate_fresh",
    "verify",
  ]);
  assert.deepEqual(verified, [["fresh-token", "email"]]);
  assert.equal(result.claim.claimed_count, 1);
  assert.equal(result.session.access_token, "access");
}

// otp_expired على الرابط الجديد: توليد وverify مرة أخيرة فقط.
{
  const events = [];
  let generates = 0;
  let verifies = 0;
  const result = await mintAdvertiserIdentitySessionFlow({
    ensureIdentity: async () => ({
      user: { id: "retry-user" },
      hashedToken: "first-token",
      verificationType: "magiclink",
    }),
    secureIdentity: async user => ({ user, trusted: true }),
    ensureProfile: async () => {},
    rememberIdentity: async () => {},
    claimListings: async () => ({}),
    generateFreshLink: async () => {
      generates += 1;
      events.push(`generate_${generates}`);
      return {
        user: { id: "retry-user" },
        hashedToken: `fresh-${generates}`,
        verificationType: "magiclink",
      };
    },
    verifyLink: async link => {
      verifies += 1;
      events.push(`verify_${link.hashedToken}`);
      return verifies === 1
        ? {
            ok: false,
            status: 403,
            data: { code: 403, error_code: "otp_expired" },
          }
        : {
            ok: true,
            status: 200,
            data: {
              access_token: "access-2",
              refresh_token: "refresh-2",
              user: { id: "retry-user" },
            },
          };
    },
  });
  assert.deepEqual(events, [
    "generate_1",
    "verify_fresh-1",
    "generate_2",
    "verify_fresh-2",
  ]);
  assert.equal(generates, 2);
  assert.equal(verifies, 2);
  assert.equal(result.session.access_token, "access-2");
}

// otp_expired مرتين: لا حلقة، والتشخيص يحمل الرمز الحقيقي.
{
  let generates = 0;
  let verifies = 0;
  await assert.rejects(
    mintAdvertiserIdentitySessionFlow({
      ensureIdentity: async () => ({
        user: { id: "expired-user" },
        hashedToken: "first-token",
        verificationType: "magiclink",
      }),
      secureIdentity: async user => ({ user, trusted: true }),
      ensureProfile: async () => {},
      claimListings: async () => ({}),
      generateFreshLink: async () => {
        generates += 1;
        return {
          user: { id: "expired-user" },
          hashedToken: `fresh-${generates}`,
          verificationType: "magiclink",
        };
      },
      verifyLink: async () => {
        verifies += 1;
        return {
          ok: false,
          status: 403,
          data: { code: 403, error_code: "otp_expired" },
        };
      },
    }),
    error =>
      error.diagnostic.stage === "verify_magiclink" &&
      error.diagnostic.status === 403 &&
      error.diagnostic.code === "otp_expired"
  );
  assert.equal(generates, 2);
  assert.equal(verifies, 2);
}

assert.equal(apiSource.includes("ensureAdvertiserIdentityLink"), true);
assert.equal(
  apiSource.includes("parseAdvertiserIdentityLinkResult(result)"),
  true
);
assert.equal(
  apiSource.includes("advertiserIdentityUserFromResult(result)"),
  true
);
assert.equal(
  apiSource.includes("secureIdentity: user => secureAdvertiserIdentity(phone, user)"),
  true
);
assert.equal(apiSource.includes("mintAdvertiserIdentitySessionFlow"), true);
assert.equal(
  apiSource.includes("generateFreshLink: () => generateAdvertiserIdentityLink(phone)"),
  true
);
assert.equal(apiSource.includes("secured.trusted ? first"), false);
assert.equal(
  apiSource.includes("type: link.verificationType || \"magiclink\""),
  true
);
assert.equal(apiSource.includes("token_hash: link.hashedToken"), true);
assert.equal(apiSource.includes('authAdmin("/admin/users"'), true);
assert.equal(apiSource.includes("advertiser_identity_auth_failure"), true);
assert.equal(apiSource.includes("switch_identity"), true);

// لا يعود قيد «مرة واحدة» في أي استعلام أو نص: used_at آخر استعمال
// فقط، وتوليد جديد يلغي المستعمل أيضاً، والتبادل يحفظ الرابط الحالي،
// وتأكيد الإرسال يقبل الرابط المستعمل الفعّال.
assert.equal(advertiserApiSource.includes("used_at=is.null"), false);
assert.equal(advertiserApiSource.includes("رابط التعديل مستعمل أو منتهٍ"), false);
assert.equal(advertiserApiSource.includes("يُستعمل مرة واحدة"), false);
assert.equal(advertiserApiSource.includes("isActiveLinkToken(tokenRow)"), true);
assert.equal(
  advertiserApiSource.includes("revokeTokensForRequest(request.id, tokenRow.id)"),
  true
);
assert.equal(
  advertiserApiSource.includes('request.status === "linked" ? "linked" : "sent"'),
  true
);
assert.equal(advertiserApiSource.includes("request_reopened_link_expired"), false);
assert.equal(advertiserApiSource.includes("active_link_last_used_at"), true);
const adminAdvertiserPageSource = readFileSync(
  new URL("../src/admin/pages/AdminAdvertiserAccessPage.jsx", import.meta.url),
  "utf8"
);
assert.equal(adminAdvertiserPageSource.includes("يُستعمل مرة واحدة"), false);
assert.equal(
  adminAdvertiserPageSource.includes("إلغاء الجلسات وحده لا يلغيه"),
  true
);
assert.equal(advertiserPageSource.includes("يُستعمل مرة واحدة"), false);
assert.equal(
  advertiserPageSource.includes("يمكن إعادة فتحه بعد تسجيل الخروج"),
  false
);

// بطاقة «كل الإعلانات» الإدارية، ثلاث حالات حرفياً:
// Google/إيميل = لا شيء أبداً، واتساب مرتبط = رقم أخضر و«جلسة
// نشطة»، إعلان حساب الإدارة = رقم أخضر و«إرسال جلسة». الاسم وحده
// لا يصنف، والمجهول لا يعرض شيئاً، وphone2 لا يستعمل.
const whatsappSellerListing = {
  id: 7001,
  user_id: "whatsapp-owner",
  phone: "0944301503",
  phone2: "+491701234567",
};
const whatsappSellerAuth = {
  id: "whatsapp-owner",
  email: "wa-test@advertisers.blabladar.com",
  identities: [{ provider: "email" }],
  app_metadata: {
    provider: "email",
    advertiser_whatsapp_phone: "963944301503",
  },
};
assert.deepEqual(
  classifyAdminListingOwner({
    listing: whatsappSellerListing,
    profile: { id: "whatsapp-owner", name: "معلن", role: "user" },
    authUser: whatsappSellerAuth,
  }),
  { kind: "whatsapp", phone: "963944301503" },
  "حساب واتساب: الرقم الأخضر وشارة جلسة نشطة فقط"
);
assert.deepEqual(
  classifyAdminListingOwner({
    listing: { ...whatsappSellerListing, user_id: "google-owner" },
    profile: { id: "google-owner", name: "معلن", role: "user", whatsapp: "0944301503" },
    authUser: {
      id: "google-owner",
      email: "seller@example.com",
      identities: [{ provider: "google" }],
      app_metadata: { provider: "google", providers: ["google"] },
    },
  }),
  { kind: "google_email", phone: "" },
  "حساب Google ولو اسمه معلن ورقمه في الملف: لا رقم ولا شارة ولا زر"
);
assert.deepEqual(
  classifyAdminListingOwner({
    listing: { ...whatsappSellerListing, user_id: "email-owner" },
    profile: { id: "email-owner", name: "معلن", role: "user" },
    authUser: {
      id: "email-owner",
      email: "seller@example.com",
      identities: [{ provider: "email" }],
      app_metadata: { provider: "email" },
    },
  }),
  { kind: "google_email", phone: "" },
  "حساب إيميل: لا شيء أبداً في البطاقة"
);
assert.deepEqual(
  classifyAdminListingOwner({
    listing: { ...whatsappSellerListing, user_id: "admin-owner" },
    profile: { id: "admin-owner", name: "طابو أخضر", role: "admin" },
    authUser: {
      id: "admin-owner",
      email: "admin@example.com",
      identities: [{ provider: "email" }],
      app_metadata: { provider: "email" },
    },
  }),
  { kind: "admin", phone: "963944301503" },
  "إعلان حساب الإدارة: الرقم الأخضر وزر إرسال جلسة"
);
assert.deepEqual(
  classifyAdminListingOwner({
    listing: { ...whatsappSellerListing, user_id: BLABLADAR_OFFICIAL_ACCOUNT_ID },
    profile: {
      id: BLABLADAR_OFFICIAL_ACCOUNT_ID,
      name: "BlaBlaDar",
      role: "user",
      verified: true,
    },
    authUser: {
      id: BLABLADAR_OFFICIAL_ACCOUNT_ID,
      email: "blabladar@example.com",
      identities: [{ provider: "google" }],
      app_metadata: { provider: "google", providers: ["google"] },
    },
  }),
  { kind: "admin", phone: "963944301503" },
  "إعلان حساب BlaBlaDar الرسمي ولو دوره user: الرقم الأخضر وزر إرسال جلسة"
);
assert.deepEqual(
  classifyAdminListingOwner({
    listing: { ...whatsappSellerListing, user_id: "blabladar-impersonator" },
    profile: {
      id: "blabladar-impersonator",
      name: "BlaBlaDar",
      role: "user",
      verified: true,
    },
    authUser: {
      id: "blabladar-impersonator",
      email: "seller@example.com",
      identities: [{ provider: "google" }],
      app_metadata: { provider: "google", providers: ["google"] },
    },
  }),
  { kind: "google_email", phone: "" },
  "اسم BlaBlaDar وحده من حساب Google آخر: لا رقم ولا زر"
);
assert.equal(
  classifyAdminListingOwner({
    listing: { ...whatsappSellerListing, user_id: "admin-owner", phone: "0999999999" },
    profile: { id: "admin-owner", role: "admin" },
    authUser: { id: "admin-owner", email: "admin@example.com" },
  }),
  null,
  "رقم أساسي وهمي: لا زر إرسال، وphone2 لا يعوضه"
);
assert.equal(
  classifyAdminListingOwner({
    listing: { ...whatsappSellerListing, user_id: "admin-owner", phone: "01701234567" },
    profile: { id: "admin-owner", role: "admin" },
    authUser: { id: "admin-owner", email: "admin@example.com" },
  }),
  null,
  "رقم محلي أجنبي بلا مفتاح دولة: لا إرسال جلسة"
);
assert.equal(
  classifyAdminListingOwner({
    listing: whatsappSellerListing,
    profile: { id: "whatsapp-owner", name: "معلن", role: "user" },
    authUser: null,
  }),
  null,
  "تعذر إثبات نوع المالك: لا يعرض شيئاً"
);
assert.equal(
  classifyAdminListingOwner({
    listing: whatsappSellerListing,
    profile: null,
    authUser: { id: "another-owner", app_metadata: { advertiser_whatsapp_phone: "963944301503" } },
  }),
  null
);
assert.equal(primaryListingAdvertiserPhone(whatsappSellerListing), "963944301503");
assert.equal(
  verifiedWhatsAppSellerPhone({
    listing: whatsappSellerListing,
    authUser: whatsappSellerAuth,
  }),
  "963944301503"
);

const activeListingState = adminListingLinkState({
  request: { status: "linked", linked_at: "2026-12-26T09:00:00.000Z" },
  activeToken: {
    expires_at: "2027-01-02T10:00:00.000Z",
    used_at: "2026-12-26T09:30:00.000Z",
    revoked_at: null,
  },
  activeSessions: 2,
  now,
});
assert.equal(activeListingState.hasActiveLink, true);
assert.equal(activeListingState.warnBeforeGenerate, true);
assert.equal(activeListingState.linked, true);
assert.equal(
  adminListingLinkState({
    request: { status: "blocked" },
    activeToken: null,
    activeSessions: 0,
    now,
  }).blocked,
  true
);
assert.equal(
  adminListingLinkState({ request: null, activeToken: null, now })
    .warnBeforeGenerate,
  false
);

const advertiserWhatsAppMessage = buildAdvertiserAccessWhatsAppMessage({
  accessUrl: "https://www.blabladar.com/advertiser-access?token=TEST_LINK",
});
assert.equal(
  advertiserWhatsAppMessage,
  "السلام عليكم، إعلانك العقاري منشور على تطبيق طابو أخضر.\n" +
    "هذا رابط لتعديل إعلانك أو سعره أو حذفه،\n" +
    "أو حذف رقمك نهائياً من التطبيق:\n" +
    "\n" +
    "https://www.blabladar.com/advertiser-access?token=TEST_LINK",
  "رسالة واتساب الجاهزة حرفياً كما حددها مصطفى، بلا مدة أو تحذير"
);
assert.equal(
  `https://wa.me/963944301503?text=${encodeURIComponent(advertiserWhatsAppMessage)}`
    .startsWith("https://wa.me/963944301503?text="),
  true
);

const listingCardSource = readFileSync(
  new URL("../src/shared/components/common/ListingCard.jsx", import.meta.url),
  "utf8"
);
assert.equal(
  listingCardSource.includes(
    'mode === "admin" ? adminAdvertiserAccess : null'
  ),
  true,
  "الرقم والزر لا يظهران في البطاقات العامة"
);
assert.equal(listingCardSource.includes("AdminAdvertiserLinkButton"), false);
const adminListingsSource = readFileSync(
  new URL("../src/admin/pages/AdminListings.jsx", import.meta.url),
  "utf8"
);
assert.equal(
  adminListingsSource.includes('action: "admin_listing_owner_states"'),
  true
);
assert.equal(
  adminListingsSource.includes('user?.role === "admin" && ownerStates'),
  true,
  "المدير المحدود لا يرى الرقم الأخضر أو الشارة أو زر الإرسال"
);
assert.equal(
  adminListingsSource.includes("kind={ownerStates[String(listing.id)].kind}"),
  true
);
const adminLinkButtonSource = readFileSync(
  new URL("../src/admin/components/AdminAdvertiserLinkButton.jsx", import.meta.url),
  "utf8"
);
assert.equal(adminLinkButtonSource.includes("🟢 جلسة نشطة"), true);
assert.equal(adminLinkButtonSource.includes("💬 إرسال جلسة"), true);
assert.equal(adminLinkButtonSource.includes("💬 إرسال رابط"), false);
assert.equal(
  adminLinkButtonSource.indexOf('if (kind === "whatsapp")') <
    adminLinkButtonSource.indexOf('if (kind !== "admin") return null;'),
  true,
  "واتساب شارة فقط، وغير الإدارة لا زر له"
);
assert.equal(adminLinkButtonSource.includes("useState(7)"), true);
assert.equal(
  adminLinkButtonSource.includes('action: "admin_listing_link_preview"'),
  true
);
assert.equal(
  adminLinkButtonSource.indexOf('action: "admin_listing_link_preview"') <
    adminLinkButtonSource.indexOf('action: "admin_listing_generate_link"'),
  true,
  "المعاينة قبل التوليد، وفتح النافذة لا يولد"
);
assert.equal(
  adminLinkButtonSource.includes("توليد رابط جديد سيبطل الرابط السابق فوراً"),
  true
);
assert.equal(adminLinkButtonSource.includes("✓ أرسلت الرسالة"), true);
assert.equal(
  adminLinkButtonSource.includes('action: "admin_confirm_sent"'),
  true
);
assert.equal(
  advertiserApiSource.includes('action === "admin_listing_owner_states"'),
  true
);
assert.equal(
  advertiserApiSource.includes('state?.kind === "whatsapp" || state?.kind === "admin"'),
  true,
  "Google/إيميل والمجهول لا يدخلان خريطة حالات البطاقة"
);
assert.equal(
  advertiserApiSource.includes('action === "admin_listing_generate_link"'),
  true
);
const adminListingGenerateSource = advertiserApiSource.slice(
  advertiserApiSource.indexOf("async function adminListingGenerateLink"),
  advertiserApiSource.indexOf("async function adminConfirmSent")
);
assert.equal(adminListingGenerateSource.includes("requireFullAdmin(req)"), true);
assert.equal(
  adminListingGenerateSource.includes("adminOwnedListingPhone(listing)"),
  true,
  "إعادة تصنيف المالك عند التوليد: إعلان حساب الإدارة فقط"
);
assert.equal(
  adminListingGenerateSource.includes("هذا الإعلان ليس بحساب الإدارة"),
  true
);
assert.equal(
  advertiserApiSource.includes("advertiser_whatsapp_phone"),
  true
);
assert.equal(
  advertiserApiSource.includes("source: \"admin_listing_card\""),
  true
);

console.log("advertiser access tests passed");
