// منطق نقي مشترك للإشعارات داخل الموقع وPush وService Worker.
// لا يعتمد على DOM حتى يمكن اختباره مباشرة واستعماله في كل الأسطح.

export function parseNotificationData(value) {
  if (!value) return {};
  if (typeof value === "object" && !Array.isArray(value)) return value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? parsed
        : {};
    } catch {
      return {};
    }
  }
  return {};
}

function firstValue(...values) {
  return values.find(value => value !== undefined && value !== null && value !== "") ?? null;
}

export function getNotificationListingId(notification) {
  const data = parseNotificationData(notification?.data);
  return firstValue(
    notification?.listing_id,
    notification?.listingId,
    data.listing_id,
    data.listingId
  );
}

export function getNotificationConversationId(notification) {
  const data = parseNotificationData(notification?.data);
  return firstValue(
    notification?.conversation_id,
    notification?.conversationId,
    data.conversation_id,
    data.conversationId
  );
}

export function getNotificationStoryAuthorId(notification) {
  const data = parseNotificationData(notification?.data);
  return firstValue(
    notification?.story_author_id,
    notification?.author_id,
    data.story_author_id,
    data.storyAuthorId,
    data.author_id,
    data.authorId
  );
}

/**
 * يقبل مساراً داخلياً فقط. الرابط المطلق يُقبل فقط إن طابق origin
 * الممرر (في Service Worker هو origin الموقع نفسه)، ويُحوَّل لمسار.
 */
export function safeInternalPath(value, origin = "") {
  const raw = String(value || "").trim();
  if (!raw || raw.includes("\\") || /[\u0000-\u001F\u007F]/.test(raw)) return null;

  if (raw.startsWith("/")) {
    if (raw.startsWith("//")) return null;
    try {
      const parsed = new URL(raw, "https://tabu.invalid");
      if (parsed.origin !== "https://tabu.invalid") return null;
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch {
      return null;
    }
  }

  if (!origin) return null;
  try {
    const parsed = new URL(raw);
    const expected = new URL(origin);
    if (parsed.origin !== expected.origin) return null;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

const PAGE_BY_PATH = new Map([
  ["/", "home"],
  ["/home", "home"],
  ["/search", "search"],
  ["/favorites", "favs"],
  ["/messages", "messages"],
  ["/profile", "profile"],
  ["/my-listings", "myListings"],
  ["/saved-searches", "savedSearches"],
  ["/map", "mapView"],
  ["/notifications", "notifications"],
  ["/settings", "settings"],
  ["/wanted", "want"],
  ["/add-listing", "add"],
]);

export function destinationFromInternalPath(value, origin = "") {
  const path = safeInternalPath(value, origin);
  if (!path) return null;
  const pathname = path.split(/[?#]/)[0];

  const listing = pathname.match(/^\/listing\/([^/]+)$/);
  if (listing) {
    return { kind: "listing", listingId: decodeURIComponent(listing[1]), url: path };
  }
  const chat = pathname.match(/^\/chat\/([^/]+)$/);
  if (chat) {
    return { kind: "chat", conversationId: decodeURIComponent(chat[1]), url: path };
  }
  const seller = pathname.match(/^\/seller\/([^/]+)$/);
  if (seller) {
    return { kind: "seller", sellerId: decodeURIComponent(seller[1]), url: path };
  }
  const page = PAGE_BY_PATH.get(pathname);
  if (page) return { kind: "page", page, url: path };
  // مسار داخلي معروف الشكل لكن لا تعرفه صفحة الإشعارات: التنقل
  // بالرابط نفسه آمن لأنه اجتاز safeInternalPath.
  return { kind: "url", url: path };
}

export function resolveNotificationDestination(notification, origin = "") {
  const data = parseNotificationData(notification?.data);
  const type = String(notification?.type || "general");
  const listingId = getNotificationListingId(notification);
  const conversationId = getNotificationConversationId(notification);
  const storyAuthorId = getNotificationStoryAuthorId(notification);
  const explicitUrl = firstValue(notification?.url, data.url, data.link, data.href);
  const explicit = explicitUrl ? destinationFromInternalPath(explicitUrl, origin) : null;

  if (type === "support") {
    return {
      kind: "support",
      supportConversationId: firstValue(
        data.support_conversation_id,
        data.supportConversationId
      ),
      url: "/notifications",
    };
  }
  if (type === "message") {
    return conversationId
      ? { kind: "chat", conversationId, url: `/chat/${conversationId}` }
      : { kind: "page", page: "messages", url: "/messages" };
  }
  if (type === "story") {
    return {
      kind: "story",
      authorId: storyAuthorId,
      url: storyAuthorId ? `/?story_author=${encodeURIComponent(storyAuthorId)}` : "/",
    };
  }
  if (["question", "answer"].includes(type)) {
    return listingId
      ? {
          kind: "listing",
          listingId,
          scrollToQA: true,
          url: `/listing/${listingId}`,
        }
      : { kind: "page", page: "notifications", url: "/notifications" };
  }
  if (
    ["listing_match", "saved_search", "ad_approved", "ad_rejected"].includes(type) &&
    listingId
  ) {
    return { kind: "listing", listingId, url: `/listing/${listingId}` };
  }
  if (explicit) return explicit;
  if (listingId) return { kind: "listing", listingId, url: `/listing/${listingId}` };
  if (conversationId) {
    return { kind: "chat", conversationId, url: `/chat/${conversationId}` };
  }
  if (type === "ad_rejected") {
    return { kind: "page", page: "myListings", url: "/my-listings" };
  }
  return { kind: "page", page: "notifications", url: "/notifications" };
}

export function isMissingNotificationDataColumnError(error) {
  const code = String(error?.code || error?.payload?.code || "");
  const message = String(
    error?.message || error?.details || error?.hint || error?.payload?.message || ""
  ).toLowerCase();
  return (
    code === "PGRST204" ||
    code === "42703" ||
    ((message.includes("'data'") ||
      message.includes('"data"') ||
      message.includes("notifications.data") ||
      message.includes("data column")) &&
      (message.includes("column") ||
        message.includes("schema cache") ||
        message.includes("does not exist")))
  );
}

export function normalizePushPayload(payload, origin = "") {
  const root = payload && typeof payload === "object" ? payload : {};
  const nested = parseNotificationData(root.data);
  const notification = parseNotificationData(root.notification);
  const merged = { ...notification, ...nested, ...root };
  delete merged.data;
  delete merged.notification;

  const title = String(merged.title || "طابو أخضر").trim() || "طابو أخضر";
  const body = String(merged.body || merged.text || merged.message || "").trim();
  const rawUrl = firstValue(
    merged.url,
    merged.link,
    merged.href,
    nested.url,
    notification.url
  );
  let url = safeInternalPath(rawUrl, origin);
  if (!url) {
    const destination = resolveNotificationDestination(
      { ...merged, data: nested },
      origin
    );
    url = destination.url || "/notifications";
  }

  const id = firstValue(
    merged.notification_id,
    merged.notificationId,
    merged.id,
    nested.notification_id,
    nested.id
  );
  const type = String(merged.type || nested.type || "general");
  const conversationId = getNotificationConversationId({ ...merged, data: nested });
  const listingId = getNotificationListingId({ ...merged, data: nested });
  const tag = String(
    merged.tag ||
      (id
        ? `tabu-notification-${id}`
        : conversationId
          ? `tabu-message-${conversationId}`
          : listingId
            ? `tabu-listing-${listingId}-${type}`
            : `tabu-${type}-${Date.now()}`)
  ).slice(0, 120);

  const unreadCountRaw = firstValue(
    merged.unread_count,
    merged.unreadCount,
    merged.badge_count,
    merged.badgeCount,
    nested.unread_count
  );
  const unreadCount =
    unreadCountRaw === null || unreadCountRaw === undefined
      ? null
      : Math.max(0, Number(unreadCountRaw) || 0);

  return {
    title,
    body,
    icon: safeInternalPath(merged.icon, origin) || "/icons/icon-192.png",
    badge: safeInternalPath(merged.badge, origin) || "/icons/icon-192.png",
    url,
    tag,
    type,
    notificationId: id,
    unreadCount,
  };
}

export function isPushSubscriptionExpired(subscription, now = Date.now()) {
  const expirationTime = subscription?.expirationTime;
  return (
    typeof expirationTime === "number" &&
    Number.isFinite(expirationTime) &&
    expirationTime <= now
  );
}

export function supportIdentityMismatch(conversation, authUserId) {
  if (!conversation) return false;
  const ownerId = conversation.user_id || null;
  if (!ownerId) return false;
  return ownerId !== (authUserId || null);
}
