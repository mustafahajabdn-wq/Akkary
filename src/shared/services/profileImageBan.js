// حرمان مستخدم/مكتب من صور الملف (الغلاف والصورة الشخصية) بقرار إداري.
//
// التخزين: حقول في حساب المستخدم نفسه في profiles:
// image_banned وimage_ban_reason وimage_banned_at وimage_banned_by.
// القراءة العامة تجلب معرّفات المحرومين فقط (id حيث image_banned)
// حتى يخفي الموقع الصور للزوار، دون جلب السبب. التفعيل/الإلغاء
// للإدارة وحدها عبر وكيل الإدارة. قبل لصق SQL الأعمدة لا ينكسر
// شيء: لا حرمان ظاهر، وزر الإدارة يقول إن التفعيل بانتظار SQL.
//
// الحرمان يخفي الصور ويمنع رفع جديد، ولا يحذف شيئاً من التخزين؛
// إلغاء الحرمان يعيد الصور كما كانت.

import { getSupabase } from "./supabaseClient.js";

export const PROFILE_IMAGE_BAN_MESSAGE =
  "منعت الإدارة صور الملف لهذا الحساب، فلا يمكن وضع صورة غلاف أو صورة شخصية.";

let bannedIds = null;
let columnsReady = null;
let loadPromise = null;

export function parseProfileImageBanIds(rows) {
  const list = Array.isArray(rows) ? rows : [];
  return [
    ...new Set(
      list
        .map(row => String(row?.id ?? row?.user_id ?? (typeof row === "string" ? row : "")).trim())
        .filter(Boolean)
    ),
  ];
}

export function isProfileImageBanned(userId) {
  if (!userId || !bannedIds) return false;
  return bannedIds.includes(String(userId));
}

export function isProfileImageBanReady() {
  return columnsReady;
}

export async function loadProfileImageBans({ refresh = false } = {}) {
  if (!refresh && bannedIds) return bannedIds;
  if (!refresh && loadPromise) return loadPromise;
  loadPromise = (async () => {
    const sb = getSupabase();
    if (!sb) {
      bannedIds = bannedIds || [];
      return bannedIds;
    }
    const { data, error } = await sb
      .from("profiles")
      .select("id")
      .eq("image_banned", true);
    if (error) {
      // أعمدة الحرمان لم يُلصق SQLها بعد: لا حرمان، بلا كسر.
      columnsReady = false;
      bannedIds = [];
      return bannedIds;
    }
    columnsReady = true;
    bannedIds = parseProfileImageBanIds(data);
    return bannedIds;
  })()
    .catch(() => {
      columnsReady = false;
      bannedIds = [];
      return bannedIds;
    })
    .finally(() => {
      loadPromise = null;
    });
  return loadPromise;
}

export function setProfileImageBans(ids) {
  bannedIds = parseProfileImageBanIds(ids);
  columnsReady = true;
  return bannedIds;
}

// نسخة من الملف بلا غلاف ولا صورة شخصية إن كان صاحبه محروماً.
export function stripBannedProfileImages(profile, userId = profile?.id) {
  if (!profile || !isProfileImageBanned(userId)) return profile;
  return { ...profile, avatar_url: "", avatar: "", cover_url: "", cover: "" };
}
