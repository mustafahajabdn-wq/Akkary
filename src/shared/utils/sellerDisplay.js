// عرض البائع العام واحد لكل مستخدم، سواء دخل بغوغل أو برقم واتساب.
// الاسم الافتراضي الداخلي لمعلن واتساب لا يظهر كشارة تميّزه في الإعلان؛
// إن عدّل اسمه في ملفه يظهر اسمه المعدّل كما هو.

import { isProfileImageBanned } from "../services/profileImageBan.js";

const GENERIC_NAMES = new Set(["مستخدم", "user", "unknown"]);
const WHATSAPP_DEFAULT_NAMES = new Set(["معلن واتساب", "معلن برقم واتساب"]);

export function publicSellerName(value) {
  const name = String(value || "").trim().replace(/\s+/g, " ");
  if (!name || GENERIC_NAMES.has(name.toLowerCase())) return "";
  if (WHATSAPP_DEFAULT_NAMES.has(name)) return "معلن";
  return name;
}

export function sellerInitial(name) {
  const clean = publicSellerName(name) || "مستخدم";
  return Array.from(clean)[0]?.toUpperCase() || "م";
}

function firstPublicName(values) {
  for (const value of values) {
    const name = publicSellerName(value);
    if (name) return name;
  }
  return "";
}

export function resolveSellerDisplay(listing = {}, profile = listing?.profiles || listing?.profile) {
  const hasProfile = Boolean(profile && Object.keys(profile).length);
  // عند وجود ملف البائع الحالي لا نرجع إلى اسم قديم محفوظ في الإعلان
  // أو نسخته المخزنة؛ هذا ما كان يبقي اسم المستورد بعد مطالبة المعلن.
  const name = hasProfile
    ? firstPublicName([
        profile?.name,
        profile?.full_name,
        profile?.display_name,
        profile?.username,
      ])
    : firstPublicName([
        listing?.sellerName,
        listing?.seller_name,
        listing?.seller,
        listing?.name,
      ]);

  const sellerId = profile?.id || listing?.user_id || listing?.sellerId || listing?.seller_id;
  const avatarUrl = isProfileImageBanned(sellerId) ? "" : String(
    profile?.avatar_url ||
      profile?.avatar ||
      listing?.sellerAvatar ||
      listing?.avatar_url ||
      ""
  ).trim();

  const displayName = name || "مستخدم";
  return {
    name: displayName,
    initial: sellerInitial(displayName),
    avatarUrl,
  };
}
