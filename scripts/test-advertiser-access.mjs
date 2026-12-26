import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ADVERTISER_ACCESS_LIMITS,
  canRenewListing,
  canToggleListing,
  chooseListingPhone,
  classifyPhoneListings,
  canOpenAdvertiserArea,
  decideAccessRequest,
  decideIdentityState,
  decideLinkConfirmation,
  findOwnershipRisk,
  isExpiredAt,
  linkTokenExpiresAt,
  listingBelongsToPhone,
  displayAdvertiserPhone,
  normalizeAdvertiserPhone,
  phoneVariants,
  renewedExpiry,
  sessionExpiresAt,
  stripJpegMetadata,
  validateListingPatch,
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

// انتهاء الرابط والجلسة.
assert.equal(linkTokenExpiresAt(now).toISOString(), "2027-01-02T10:00:00.000Z");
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
const profileSource = readFileSync(
  new URL("../src/app/pages/ProfilePage.jsx", import.meta.url),
  "utf8"
);
assert.equal(profileSource.includes("معلن برقم واتساب"), true);
assert.equal(profileSource.includes("الدخول كمعلن واتساب"), true);
assert.equal(profileSource.includes("حذف رقمي نهائياً"), true);

console.log("advertiser access tests passed");
