/**
 * storyService.js
 * طبقة البيانات للحالات (الستوري).
 *
 * قواعد الإشراف والصلاحيات (انظر supabase/stories.sql):
 * - النشر والحذف لصاحب الحالة فقط (RLS)، والانتهاء بعد 24 ساعة
 *   يفرضه الخادم بمشغّل، فلا يرسل المتصفح expires_at ولا views.
 * - المشاهدات تزداد عبر RPC فقط (increment_story_views)،
 *   ولا تحديث مباشر لعمود views من المتصفح.
 * - حد يومي لعدد الحالات، وفحص الكلمات المحظورة قبل النشر
 *   في AddStoryModal بنفس قائمة الرسائل.
 */

import { getSupabase } from "../../shared/services/supabaseClient.js";
import { processImageFile } from "./listingImageUpload.js";
import { uploadToListingImages } from "./mediaService.js";
import { insertNotificationRows } from "./notificationService.js";

// حد الإغراق: أقصى حالات للمستخدم الواحد خلال 24 ساعة.
export const MAX_STORIES_PER_DAY = 10;
// أقصى طول لرد على حالة.
export const MAX_STORY_REPLY_LENGTH = 300;
// حد الجلب الأقصى في كل مرة (شريط الحالات).
const STORIES_FETCH_LIMIT = 300;

// أعمدة لازمة فقط، لا select("*").
// image_url وlisting_id يضيفهما supabase/stories.sql؛ قبل تشغيله
// نرجع للأعمدة الأساسية حتى لا ينكسر الشريط.
const STORY_COLUMNS =
  "id,user_id,type,text,bg,image_url,listing_id,views,created_at,expires_at";
const STORY_COLUMNS_BASE =
  "id,user_id,type,text,bg,views,created_at,expires_at";

function isMissingStoryColumnError(error) {
  const msg = String(error?.message || error?.details || "");
  return /image_url|listing_id/.test(msg) && /column|schema cache/i.test(msg);
}

/**
 * إضافة حالة جديدة. يُرجع { data, error }.
 * لا نرسل expires_at ولا views: الخادم يفرضهما.
 */
export async function insertStory(storyData) {
  const sb = getSupabase();
  const payload = { ...storyData };
  delete payload.expires_at;
  delete payload.views;

  const result = await sb.from("stories").insert(payload).select("id").single();
  if (!result.error) return result;

  // عمودا الصورة/الإعلان غير موجودين بعد (SQL لم يُشغَّل):
  // إن لم يختر المستخدم صورة ولا إعلاناً ننشر النص وحده،
  // وإلا نُظهر خطأ واضحاً بدل إسقاط اختياره بصمت.
  if (isMissingStoryColumnError(result.error)) {
    if (payload.image_url || payload.listing_id) {
      return {
        data: null,
        error: new Error(
          "صورة الحالة وربطها بإعلان يحتاجان تشغيل ملف supabase/stories.sql في Supabase أولاً"
        ),
      };
    }
    const { image_url, listing_id, ...basePayload } = payload;
    return sb.from("stories").insert(basePayload).select("id").single();
  }
  return result;
}

/**
 * حذف حالة صاحبها. يُرجع { error } ويتحقق أن صفاً حُذف فعلاً،
 * حتى لا يظهر الحذف ناجحاً وهو لم يحدث (صلاحيات/شبكة).
 */
export async function deleteStory(storyId) {
  const sb = getSupabase();
  const { data, error } = await sb
    .from("stories")
    .delete()
    .eq("id", storyId)
    .select("id");
  if (error) return { error };
  if (!data?.length) {
    return { error: new Error("لم تُحذف الحالة — قد لا تملك صلاحية حذفها") };
  }
  return { error: null };
}

/**
 * جلب الحالات غير المنتهية:
 * - مسجّل: حالاته + من يتابعهم.
 * - زائر (بلا معرّفات): أحدث الحالات العامة ليرى الشريط.
 * بأعمدة لازمة فقط وحد أقصى للجلب.
 */
export async function fetchStories(followedIds, currentUserId) {
  const sb = getSupabase();
  const ids = [...new Set([...(followedIds || []), currentUserId].filter(Boolean))];
  const nowIso = new Date().toISOString();

  const buildQuery = (columns) => {
    let query = sb
      .from("stories")
      .select(columns)
      .gte("expires_at", nowIso)
      .order("created_at", { ascending: false })
      .limit(STORIES_FETCH_LIMIT);
    if (ids.length) query = query.in("user_id", ids);
    return query;
  };

  let { data, error } = await buildQuery(STORY_COLUMNS);
  if (error && isMissingStoryColumnError(error)) {
    ({ data, error } = await buildQuery(STORY_COLUMNS_BASE));
  }
  if (error) throw error;
  if (!data?.length) return [];

  // جلب الملفات الشخصية بشكل منفصل
  const uids = [...new Set(data.map((s) => s.user_id))];
  const { data: profiles } = await sb
    .from("profiles")
    .select("id,name,account_type")
    .in("id", uids);

  const profMap = {};
  (profiles || []).forEach((p) => {
    profMap[p.id] = p;
  });

  return data.map((s) => ({ ...s, profiles: profMap[s.user_id] || null }));
}

/**
 * زيادة مشاهدة حالة عبر RPC فقط.
 * لا بديل بتحديث مباشر: عمود views لا يكتبه المتصفح.
 */
export async function incrementStoryViews(storyId) {
  if (!storyId) return;
  const sb = getSupabase();
  const { error } = await sb.rpc("increment_story_views", { story_id: String(storyId) });
  if (error) throw error;
}

/** عدد حالات المستخدم خلال آخر 24 ساعة (لفرض الحد اليومي). */
export async function countMyStoriesLastDay(userId) {
  if (!userId) return 0;
  const sb = getSupabase();
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count, error } = await sb
    .from("stories")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", since);
  if (error) throw error;
  return count || 0;
}

/**
 * رفع صورة حالة: تُضغط وتُجرَّد من EXIF/GPS بنفس معالج صور
 * الإعلانات، وتُرفع إلى مجلد المستخدم في حاوية listing-images.
 * يُرجع الرابط العام.
 */
export async function uploadStoryImage(userId, file) {
  if (!userId || !file) throw new Error("الصورة غير موجودة");
  const processed = await processImageFile(file);
  const path = `${userId}/stories/${Date.now()}.jpg`;
  return uploadToListingImages(path, processed, { contentType: "image/jpeg" });
}

/** إعلانات المستخدم النشطة المعتمدة لربط الحالة بأحدها. */
export async function fetchMyActiveListingsForStory(userId) {
  if (!userId) return [];
  const sb = getSupabase();
  const { data, error } = await sb
    .from("listings")
    .select("id,title,city,district,price,currency")
    .eq("user_id", userId)
    .eq("status", "active")
    .eq("admin_status", "approved")
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw error;
  return data || [];
}

/**
 * إبلاغ عن حالة: بلاغ في جدول reports نفسه (source = story)
 * يظهر في صفحة البلاغات وفي صفحة إدارة الحالات.
 * بلاغ واحد لكل مستخدم على الحالة نفسها.
 */
export async function reportStory({ reporterId, ownerId, story, reason }) {
  const sb = getSupabase();
  if (!reporterId || !story?.id) throw new Error("يجب تسجيل الدخول للإبلاغ");

  const { data: existing } = await sb
    .from("reports")
    .select("id,details")
    .eq("reporter_id", reporterId)
    .eq("source", "story")
    .limit(50);
  const already = (existing || []).some((row) =>
    String(row.details || "").includes(`story_id:${story.id}`)
  );
  if (already) return { alreadyReported: true };

  const { error } = await sb.from("reports").insert({
    reporter_id: reporterId,
    reported_user_id: ownerId || null,
    source: "story",
    reason: reason || "حالة مخالفة",
    details: `story_id:${story.id} — ${String(story.text || "").slice(0, 180)}`,
    status: "pending",
  });
  if (error) throw error;
  return { alreadyReported: false };
}

/**
 * إشعار متابِعي صاحب الحالة بحالة جديدة (إشعار داخل الموقع).
 * فشله لا يُفشل نشر الحالة نفسها.
 */
export async function notifyFollowersOfStory({ authorId, authorName, storyId = null }) {
  if (!authorId) return { notified: 0, error: null };
  const sb = getSupabase();
  const followerIds = new Set();
  const PAGE = 500;
  for (let offset = 0; offset < 50000; offset += PAGE) {
    const { data: followers, error } = await sb
      .from("follows")
      .select("follower_id")
      .eq("seller_id", authorId)
      .order("follower_id", { ascending: true })
      .range(offset, offset + PAGE - 1);
    if (error) throw error;
    (followers || []).forEach(f => {
      if (f.follower_id && f.follower_id !== authorId) followerIds.add(f.follower_id);
    });
    if (!followers || followers.length < PAGE) break;
  }
  const ids = [...followerIds];
  if (!ids.length) return { notified: 0, error: null };

  const text = `📸 ${authorName || "مستخدم"} نشر حالة جديدة`;
  let notified = 0;
  let firstError = null;
  for (let i = 0; i < ids.length; i += 500) {
    const rows = ids.slice(i, i + 500).map(id => ({
      user_id: id,
      type: "story",
      text,
      is_read: false,
      data: {
        story_author_id: authorId,
        ...(storyId ? { story_id: storyId } : {}),
        url: `/?story_author=${encodeURIComponent(authorId)}`,
      },
    }));
    const { error } = await insertNotificationRows(rows, { supabase: sb });
    if (error) {
      firstError = firstError || error;
      console.error("[stories] follower notification batch failed", error);
    } else {
      notified += rows.length;
    }
  }
  return { notified, error: firstError };
}
