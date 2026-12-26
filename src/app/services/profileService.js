/**
 * profileService.js
 * طبقة البيانات للملف الشخصي والمصادقة
 */

import { getSupabase } from "../../shared/services/supabaseClient.js";
import { shouldStartUserBadgeRealtime } from "../../shared/utils/realtimePolicy.js";
import { loadRolePermissions } from "../../shared/services/appConfigService.js";

const PROFILE_CACHE_TTL_MS = 60 * 1000;
const profileCache = new Map();
const profilePromises = new Map();
const sellerProfileCache = new Map();
const sellerProfilePromises = new Map();

function now() {
  return Date.now();
}

function isFresh(entry, ttl = PROFILE_CACHE_TTL_MS) {
  return !!entry && now() - entry.ts < ttl;
}

function setProfileCache(userId, data) {
  if (!userId || !data) return;
  profileCache.set(userId, { ts: now(), data });
}

function setSellerProfileCache(userId, data) {
  if (!userId || !data) return;
  sellerProfileCache.set(userId, { ts: now(), data });
}

export function invalidateProfileCache(userId = null) {
  if (!userId) {
    profileCache.clear();
    sellerProfileCache.clear();
    profilePromises.clear();
    sellerProfilePromises.clear();
    return;
  }

  profileCache.delete(userId);
  sellerProfileCache.delete(userId);
  profilePromises.delete(userId);
  sellerProfilePromises.delete(userId);
}

/**
 * جلب الملف الشخصي للمستخدم
 */
export async function fetchProfile(userId, { refresh = false } = {}) {
  if (!userId) return null;

  if (!refresh) {
    const cached = profileCache.get(userId);
    if (isFresh(cached)) return cached.data;

    const pending = profilePromises.get(userId);
    if (pending) return pending;
  }

  const sb = getSupabase();
  if (!sb) return null;

  const promise = sb
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle()
    .then(({ data, error }) => {
      if (error) {
        console.error("fetchProfile error:", error);
        return null;
      }

      if (data) setProfileCache(userId, data);
      return data || null;
    })
    .finally(() => {
      profilePromises.delete(userId);
    });

  profilePromises.set(userId, promise);
  return promise;
}

/**
 * جلب الملف الشخصي الكامل للبائع
 */
export async function fetchSellerProfile(userId, { refresh = false } = {}) {
  if (!userId) return null;

  if (!refresh) {
    const cached = sellerProfileCache.get(userId);
    if (isFresh(cached)) return cached.data;

    const pending = sellerProfilePromises.get(userId);
    if (pending) return pending;
  }

  const sb = getSupabase();
  if (!sb) return null;

  const promise = sb
    .from("profiles")
    .select(
      "id,name,verified,account_type,avatar_url,cover_url,phone,phone2,whatsapp,whatsapp2,messenger_id,shamcash_code,shamcash_visible,created_at"
    )
    .eq("id", userId)
    .single()
    .then(({ data, error }) => {
      if (error) {
        console.error("fetchSellerProfile error:", error);
        return null;
      }

      const normalized = {
        ...data,

        // قيم افتراضية للتوافق مع أي واجهة قديمة كانت تتوقع هذه الحقول
        bio: null,
        rating_avg: 0,
        rating_count: 0,
      };

      setSellerProfileCache(userId, normalized);
      return normalized;
    })
    .finally(() => {
      sellerProfilePromises.delete(userId);
    });

  sellerProfilePromises.set(userId, promise);
  return promise;
}

/**
 * تحديث جزئي لحقول الملف الشخصي
 */
export async function updateProfile(userId, patch) {
  if (!userId || !patch) {
    return {
      data: null,
      error: new Error("Missing userId or patch"),
    };
  }

  const sb = getSupabase();

  if (!sb) {
    return {
      data: null,
      error: new Error("Supabase client unavailable"),
    };
  }

  const { data, error } = await sb
    .from("profiles")
    .update(patch)
    .eq("id", userId)
    .select("*")
    .single();

  if (error) {
    console.error("updateProfile error:", error);
  } else if (data) {
    setProfileCache(userId, data);
    sellerProfileCache.delete(userId);
  }

  return { data, error };
}

export const PROFILE_NAME_UPDATED_EVENT = "tabu:profile-name-updated";

export function publishProfileName(userId, name, profile = null) {
  if (profile) setProfileCache(userId, profile);
  const cachedSeller = sellerProfileCache.get(userId)?.data;
  if (cachedSeller) {
    setSellerProfileCache(userId, { ...cachedSeller, name });
  } else {
    sellerProfileCache.delete(userId);
  }
  sellerProfilePromises.delete(userId);
  try {
    window.dispatchEvent(
      new CustomEvent(PROFILE_NAME_UPDATED_EVENT, { detail: { userId, name } })
    );
  } catch {}
}

/**
 * مزامنة اسم Auth user_metadata مع الاسم المحفوظ في profiles.
 * لا نغيّر بيانات حساب آخر مفتوح في المتصفح.
 */
export async function syncAuthProfileName(userId, rawName) {
  const name = String(rawName || "").trim().replace(/\s+/g, " ");
  if (!userId || !name) return { data: null, error: new Error("Missing userId or name") };
  const sb = getSupabase();
  if (!sb) return { data: null, error: new Error("Supabase client unavailable") };

  const { data: sessionData, error: sessionError } = await sb.auth.getSession();
  if (sessionError) return { data: null, error: sessionError };
  if (sessionData?.session?.user?.id !== userId) {
    return { data: null, error: new Error("Current session belongs to another account") };
  }

  const { data, error } = await sb.auth.updateUser({
    data: { name, full_name: name },
  });
  return { data, error };
}

/**
 * تغيير الاسم كعملية واحدة من منظور الواجهة:
 * profiles أولاً، ثم Auth metadata. إن فشلت المزامنة نعيد الاسم السابق
 * في profiles حتى لا تعرض الواجهة نجاحاً كاذباً أو اسمين مختلفين.
 */
export async function updateProfileName(userId, rawName) {
  const name = String(rawName || "").trim().replace(/\s+/g, " ").slice(0, 80);
  if (!userId || !name) {
    return { data: null, error: new Error("أدخل الاسم أولاً.") };
  }

  const previousProfile = await fetchProfile(userId, { refresh: true });
  const previousName = String(previousProfile?.name || "").trim();
  const { data, error } = await updateProfile(userId, { name });
  if (error || !data) {
    return {
      data: null,
      error: error || new Error("تعذر حفظ الاسم في الملف الشخصي."),
    };
  }

  const authResult = await syncAuthProfileName(userId, name);
  if (authResult.error) {
    if (previousName && previousName !== name) {
      await updateProfile(userId, { name: previousName });
    }
    return { data: null, error: authResult.error };
  }

  publishProfileName(userId, name, data);
  return { data, error: null };
}

/**
 * رفع التعليق تلقائياً إذا انتهت المدة
 */
export async function liftSuspensionIfExpired(userId, suspendedUntil) {
  if (!userId || !suspendedUntil || new Date(suspendedUntil) >= new Date()) return;

  const sb = getSupabase();
  if (!sb) return;

  const { error } = await sb
    .from("profiles")
    .update({
      is_suspended: false,
      suspended_until: null,
    })
    .eq("id", userId);

  if (error) {
    console.error("liftSuspensionIfExpired error:", error);
  } else {
    const cached = profileCache.get(userId);
    if (cached?.data) {
      setProfileCache(userId, {
        ...cached.data,
        is_suspended: false,
        suspended_until: null,
      });
    }
  }
}

/**
 * جلب صلاحيات الأدوار من كاش app_settings الموحد.
 */
export async function fetchRolePermissions(role) {
  return (await loadRolePermissions(role)) || [];
}

/**
 * إنشاء profile فقط إذا لم يكن موجودًا.
 * لا تستخدم upsert هنا حتى لا نعيد الاسم أو نوع الحساب إلى قيم افتراضية
 * عند فشل جلب مؤقت أو تجديد جلسة TOKEN_REFRESHED.
 */
export async function createProfileIfMissing(userId, data = {}) {
  if (!userId) return null;

  const sb = getSupabase();
  if (!sb) return null;

  const existing = await fetchProfile(userId, { refresh: true });
  if (existing) return existing;

  const { data: result, error } = await sb
    .from("profiles")
    .insert({
      id: userId,
      ...data,
    })
    .select("*")
    .single();

  if (error) {
    // إذا كان البروفايل أُنشئ في نفس اللحظة من جلسة/تبويب آخر، لا نكتب فوقه.
    if (error.code === "23505") {
      return await fetchProfile(userId, { refresh: true });
    }

    console.error("createProfileIfMissing error:", error);
    return null;
  }

  setProfileCache(userId, result);
  sellerProfileCache.delete(userId);
  return result;
}

/**
 * إنشاء أو تحديث profile للمستخدم الجديد
 */
export async function upsertProfile(userId, data) {
  if (!userId) return null;

  const sb = getSupabase();
  if (!sb) return null;

  const { data: result, error } = await sb
    .from("profiles")
    .upsert(
      {
        id: userId,
        ...data,
      },
      {
        onConflict: "id",
      }
    )
    .select("*")
    .single();

  if (error) {
    console.error("upsertProfile error:", error);
    return null;
  }

  setProfileCache(userId, result);
  sellerProfileCache.delete(userId);
  return result;
}

/**
 * عدد الإشعارات غير المقروءة
 */
export async function fetchUnreadNotificationsCount(userId) {
  if (!userId) return 0;

  const sb = getSupabase();
  if (!sb) return null;

  const { count, error } = await sb
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("is_read", false);

  if (error) {
    console.error("fetchUnreadNotificationsCount error:", error);
    return null;
  }

  return count || 0;
}

/**
 * عدد الرسائل غير المقروءة
 */
export async function fetchUnreadMessagesCount(userId) {
  if (!userId) return 0;

  const sb = getSupabase();
  if (!sb) return null;

  const { count, error } = await sb
    .from("messages")
    .select("id", { count: "exact" })
    .eq("receiver_id", userId)
    .eq("is_read", false);

  if (error) {
    console.error("fetchUnreadMessagesCount error:", error);
    return null;
  }

  return count || 0;
}

/**
 * الاشتراك في تغييرات الإشعارات realtime
 */
export function subscribeToNotifications(userId, onChange) {
  if (!userId) return () => {};
  if (!shouldStartUserBadgeRealtime()) return () => {};

  const sb = getSupabase();
  if (!sb) return () => {};

  const ch = sb
    .channel(`unread-notifs-${userId}-${Math.random().toString(36).slice(2, 8)}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "notifications",
        filter: "user_id=eq." + userId,
      },
      onChange
    )
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "notifications",
        filter: "user_id=eq." + userId,
      },
      onChange
    )
    .on(
      "postgres_changes",
      {
        event: "DELETE",
        schema: "public",
        table: "notifications",
        filter: "user_id=eq." + userId,
      },
      onChange
    )
    .subscribe();

  return () => sb.removeChannel(ch);
}

/**
 * الاشتراك في تغييرات الرسائل غير المقروءة realtime
 */
export function subscribeToUnreadMessages(userId, onChange) {
  if (!userId) return () => {};
  if (!shouldStartUserBadgeRealtime()) return () => {};

  const sb = getSupabase();
  if (!sb) return () => {};

  const ch = sb
    .channel(`unread-msgs-${userId}-${Math.random().toString(36).slice(2, 8)}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: "receiver_id=eq." + userId,
      },
      onChange
    )
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "messages",
        filter: "receiver_id=eq." + userId,
      },
      onChange
    )
    .on(
      "postgres_changes",
      {
        event: "DELETE",
        schema: "public",
        table: "messages",
        filter: "receiver_id=eq." + userId,
      },
      onChange
    )
    .subscribe();

  return () => sb.removeChannel(ch);
}

/**
 * تحديث بيانات شام كاش
 */
export async function updateShamcash(userId, code, visible) {
  if (!userId) {
    return {
      data: null,
      error: new Error("Missing userId"),
    };
  }

  const sb = getSupabase();

  if (!sb) {
    return {
      data: null,
      error: new Error("Supabase client unavailable"),
    };
  }

  const { data, error } = await sb
    .from("profiles")
    .update({
      shamcash_code: code,
      shamcash_visible: visible,
    })
    .eq("id", userId)
    .select("*")
    .single();

  if (error) {
    console.error("updateShamcash error:", error);
  } else if (data) {
    setProfileCache(userId, data);
    sellerProfileCache.delete(userId);
  }

  return { data, error };
}
