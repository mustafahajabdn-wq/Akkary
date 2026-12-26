import { getSupabase } from "../../shared/services/supabaseClient.js";
import {
  getNotificationConversationId,
  getNotificationListingId,
  isMissingNotificationDataColumnError,
  parseNotificationData,
  resolveNotificationDestination,
} from "../../shared/utils/notificationUtils.js";

export {
  getNotificationConversationId,
  getNotificationListingId,
  resolveNotificationDestination,
};

function getNotificationText(notification) {
  return notification?.text || notification?.body || notification?.title || "";
}

function unavailableError() {
  return new Error("Supabase client unavailable");
}

/**
 * إدراج إشعار/إشعارات بالشكل المثبت في الجدول: text/is_read/data.
 * لا نعيد الإدراج بعد أي خطأ؛ الإعادة فقط إن ثبت غياب عمود data،
 * حتى لا يتكرر إشعار نجح إدراجه وفشل شيء آخر بعده.
 */
export async function insertNotificationRows(rows, { supabase = null } = {}) {
  const list = (Array.isArray(rows) ? rows : [rows]).filter(Boolean);
  if (!list.length) return { data: [], error: null };
  const sb = supabase || getSupabase();
  if (!sb) return { data: null, error: unavailableError() };

  const normalized = list.map(row => ({
    user_id: row.user_id,
    type: row.type || "general",
    text: String(row.text || row.body || row.title || "").trim(),
    is_read: !!row.is_read,
    ...(row.data && typeof row.data === "object" ? { data: row.data } : {}),
  }));

  let result = await sb.from("notifications").insert(normalized);
  if (
    result.error &&
    normalized.some(row => "data" in row) &&
    isMissingNotificationDataColumnError(result.error)
  ) {
    const withoutData = normalized.map(({ data, ...row }) => row);
    result = await sb.from("notifications").insert(withoutData);
  }
  if (result.error) {
    console.error("[notifications] insert failed", result.error);
  }
  return { data: result.data || null, error: result.error || null };
}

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

export async function fetchNotifications(userId, { limit = 50, offset = 0 } = {}) {
  if (!userId) return { rows: [], error: null, hasMore: false };
  const sb = getSupabase();
  if (!sb) return { rows: [], error: unavailableError(), hasMore: false };
  const safeLimit = Math.max(1, Math.min(200, Number(limit) || 50));
  const safeOffset = Math.max(0, Number(offset) || 0);
  const { data, error } = await sb
    .from("notifications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(safeOffset, safeOffset + safeLimit);
  if (error) {
    console.error("fetchNotifications error:", error);
    return { rows: [], error, hasMore: false };
  }
  const rows = data || [];
  return {
    rows: rows.slice(0, safeLimit),
    error: null,
    hasMore: rows.length > safeLimit,
  };
}

export async function fetchNotificationConversationMap(userId, notifications = []) {
  const msgNotifs = (notifications || []).filter(
    n => n.type === "message" && getNotificationConversationId(n)
  );
  if (!msgNotifs.length || !userId) return { map: {}, error: null };
  const sb = getSupabase();
  if (!sb) return { map: {}, error: unavailableError() };
  const convIds = [
    ...new Set(msgNotifs.map(n => getNotificationConversationId(n)).filter(Boolean)),
  ];
  const map = {};
  for (let i = 0; i < convIds.length; i += 100) {
    const batch = convIds.slice(i, i + 100);
    const { data, error } = await sb
      .from("conversations")
      .select(
        "id, buyer_id, seller_id, listing_id, listings(title), buyer:profiles!buyer_id(name,account_type), seller:profiles!seller_id(name,account_type)"
      )
      .in("id", batch);
    if (error) {
      console.error("fetchNotificationConversationMap error:", error);
      return { map, error };
    }
    (data || []).forEach(c => {
      if (c.buyer_id !== userId && c.seller_id !== userId) return;
      const other = c.buyer_id === userId ? c.seller : c.buyer;
      const otherId = c.buyer_id === userId ? c.seller_id : c.buyer_id;
      map[c.id] = {
        id: c.id,
        buyer_id: c.buyer_id,
        seller_id: c.seller_id,
        sellerId: otherId,
        otherId,
        name: other?.name || "مستخدم",
        otherName: other?.name || "مستخدم",
        otherType: other?.account_type || "individual",
        accountType: other?.account_type || "individual",
        property: c.listings?.title || "",
        listing_id: c.listing_id,
      };
    });
  }
  return { map, error: null };
}

export async function listNotificationsWithContext(
  userId,
  { limit = 50, offset = 0 } = {}
) {
  const page = await fetchNotifications(userId, { limit, offset });
  if (page.error) {
    return { notifications: [], error: page.error, hasMore: false };
  }
  const { map: convMap, error: convError } =
    await fetchNotificationConversationMap(userId, page.rows);
  const notifications = page.rows.map(n => {
    const data = parseNotificationData(n.data);
    const conversationId = getNotificationConversationId(n);
    return {
      id: n.id,
      text: getNotificationText(n),
      time: n.created_at ? new Date(n.created_at).toLocaleDateString("ar") : "",
      created_at: n.created_at || null,
      read: !!n.is_read,
      type: n.type || "general",
      listing_id: getNotificationListingId(n),
      conversation_id: conversationId,
      data,
      destination: resolveNotificationDestination(n),
      conv: conversationId ? convMap[conversationId] || null : null,
    };
  });
  return {
    notifications,
    error: convError || null,
    hasMore: page.hasMore,
  };
}

export function subscribeToNotificationChanges(userId, onChange) {
  if (!userId) return () => {};
  const sb = getSupabase();
  if (!sb) return () => {};
  const channel = sb
    .channel(`notifs-page-${userId}-${Math.random().toString(36).slice(2, 8)}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "notifications",
        filter: `user_id=eq.${userId}`,
      },
      onChange
    )
    .subscribe();
  return () => {
    try {
      sb.removeChannel(channel);
    } catch {}
  };
}

export async function deleteNotification(id, userId) {
  if (!id || !userId) return { error: new Error("Missing notification or user") };
  const sb = getSupabase();
  if (!sb) return { error: unavailableError() };
  const { data, error } = await sb
    .from("notifications")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("id");
  if (!error && !data?.length) {
    return { error: new Error("Notification was not deleted") };
  }
  return { error: error || null };
}

export async function deleteAllNotifications(userId) {
  if (!userId) return { error: new Error("Missing user") };
  const sb = getSupabase();
  if (!sb) return { error: unavailableError() };
  const { error } = await sb.from("notifications").delete().eq("user_id", userId);
  return { error: error || null };
}

export async function markNotificationRead(id, userId) {
  if (!id || !userId) return { error: new Error("Missing notification or user") };
  const sb = getSupabase();
  if (!sb) return { error: unavailableError() };
  const { data, error } = await sb
    .from("notifications")
    .update({ is_read: true })
    .eq("id", id)
    .eq("user_id", userId)
    .select("id,is_read");
  if (!error && !data?.length) {
    return { error: new Error("Notification was not updated") };
  }
  return { error: error || null };
}

export async function markAllNotificationsRead(userId) {
  if (!userId) return { error: new Error("Missing user") };
  const sb = getSupabase();
  if (!sb) return { error: unavailableError() };
  const { error } = await sb
    .from("notifications")
    .update({ is_read: true })
    .eq("user_id", userId)
    .eq("is_read", false);
  return { error: error || null };
}
