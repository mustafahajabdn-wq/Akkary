import { getSupabase } from "../../shared/services/supabaseClient.js";
import { shouldStartRealtime } from "../../shared/utils/realtimePolicy.js";
import { insertNotificationRows } from "./notificationService.js";
import {
  MAX_MESSAGE_LENGTH,
  MESSAGES_PAGE_SIZE,
  findBannedWord,
  messagePreview,
  parseImageMessage,
  parseVoiceMessage,
  relativeTimeLabel,
} from "./messagingUtils.js";

const MESSAGING_EVENTS = {
  conversationsChanged: 'messaging:conversations-changed',
};

// رسالة موحّدة عند منع الإرسال بسبب حظر بأي اتجاه — لا تكشف من حظر من.
export const BLOCKED_SEND_MESSAGE = "تعذر إرسال الرسالة إلى هذا المستخدم";
export const SELF_MESSAGE_MESSAGE = "لا يمكنك مراسلة نفسك";

function getBus() {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    return window;
  }
  return null;
}

function handleError(error, context) {
  if (error) {
    console.error(`[messaging] ${context}`, error);
    throw new Error(error.message || context);
  }
}

export function emitConversationsChanged() {
  const bus = getBus();
  if (!bus) return;
  bus.dispatchEvent(new CustomEvent(MESSAGING_EVENTS.conversationsChanged));
}

export function subscribeConversationsChanged(handler) {
  const bus = getBus();
  if (!bus) return () => {};
  bus.addEventListener(MESSAGING_EVENTS.conversationsChanged, handler);
  return () => bus.removeEventListener(MESSAGING_EVENTS.conversationsChanged, handler);
}

export function mapConversationRow(row, userId, unreadCount = 0) {
  const other = row.buyer_id === userId ? row.seller : row.buyer;
  const otherId = row.buyer_id === userId ? row.seller_id : row.buyer_id;

  return {
    id: row.id,
    buyer_id: row.buyer_id,
    seller_id: row.seller_id,
    sellerId: otherId,
    otherId,
    listing_id: row.listing_id,
    name: other?.name || 'مستخدم',
    init: (other?.name || 'م')[0],
    accountType: other?.account_type || 'individual',
    lastMsg: messagePreview(row.last_message || ''),
    lastAt: row.last_at || null,
    time: row.last_at ? relativeTimeLabel(row.last_at) : '',
    unread: unreadCount || 0,
    property: row.listings?.title || '',
    online: false,
  };
}

export function mapMessageRow(row, userId) {
  const imageUrl = parseImageMessage(row.content);
  return {
    id: row.id,
    from: row.sender_id === userId ? 'me' : 'them',
    text: row.content,
    imageUrl,
    voice: parseVoiceMessage(row.content),
    time: new Date(row.created_at).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' }),
    created_at: row.created_at,
    sender_id: row.sender_id,
    receiver_id: row.receiver_id,
    is_read: !!row.is_read,
    pending: false,
    failed: false,
  };
}

export async function fetchConversationRows(sb, userId) {
  const { data, error } = await sb
    .from('conversations')
    .select('*,buyer:profiles!buyer_id(name, account_type),seller:profiles!seller_id(name, account_type), listings(title)')
    .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`)
    .order('last_at', { ascending: false })
    .limit(200);

  if (error) throw error;
  return data || [];
}

/**
 * عدد غير المقروء لكل محادثة بعدّ دقيق من الخادم، لا بجلب الصفوف
 * (الجلب كان يُقتطع عند 1000 صف فيُعدّ ناقصاً).
 */
export async function fetchUnreadMap(sb, userId, conversationIds = null) {
  let ids = conversationIds;
  if (!ids) {
    const { data, error } = await sb
      .from('messages')
      .select('conversation_id')
      .eq('receiver_id', userId)
      .eq('is_read', false)
      .limit(1000);
    if (error) throw error;
    ids = [...new Set((data || []).map((row) => row.conversation_id))];
  }
  if (!ids.length) return {};
  const counts = await Promise.all(ids.map(async (conversationId) => {
    const { count, error } = await sb
      .from('messages')
      .select('id', { count: 'exact', head: true })
      .eq('conversation_id', conversationId)
      .eq('receiver_id', userId)
      .eq('is_read', false);
    if (error) throw error;
    return [conversationId, count || 0];
  }));
  return Object.fromEntries(counts.filter(([, count]) => count > 0));
}

export async function fetchConversationSummaries(sb, userId) {
  const rows = await fetchConversationRows(sb, userId);
  // المحادثات الفارغة (فُتحت ولم تُرسل فيها رسالة) لا تلوّث القائمة.
  const nonEmpty = rows.filter((row) => String(row.last_message || '').trim() !== '');
  const unreadMap = await fetchUnreadMap(sb, userId, nonEmpty.map((row) => row.id));
  return nonEmpty.map((row) => mapConversationRow(row, userId, unreadMap[row.id] || 0));
}

/**
 * صفحة رسائل من الأحدث: بلا beforeCreatedAt تُجلب أحدث صفحة،
 * وبها تُجلب الصفحة الأقدم منها. تُرجع مرتبة تصاعدياً للعرض.
 */
export async function fetchMessages(sb, conversationId, userId, { beforeCreatedAt = null, limit = MESSAGES_PAGE_SIZE } = {}) {
  let query = sb
    .from('messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (beforeCreatedAt) query = query.lt('created_at', beforeCreatedAt);
  const { data, error } = await query;
  if (error) throw error;
  const rows = (data || []).slice().reverse();
  return {
    messages: rows.map((row) => mapMessageRow(row, userId)),
    hasMore: (data || []).length === limit,
    oldestCreatedAt: rows[0]?.created_at || null,
  };
}

export async function markConversationRead(sb, conversationId, userId) {
  if (!conversationId || !userId) return;
  const { error } = await sb
    .from('messages')
    .update({ is_read: true })
    .eq('conversation_id', conversationId)
    .eq('receiver_id', userId)
    .eq('is_read', false);
  handleError(error, 'markConversationRead');
  // إشعارات هذه المحادثة تُعلَّم مقروءة أيضاً حتى لا تُحسب الرسالة في شارتين.
  await markConversationNotificationsRead(sb, conversationId, userId);
}

async function markConversationNotificationsRead(sb, conversationId, userId) {
  const PAGE = 500;
  try {
    for (let offset = 0; offset < 20000; offset += PAGE) {
      const { data, error } = await sb
        .from('notifications')
        .select('id, data')
        .eq('user_id', userId)
        .eq('type', 'message')
        .eq('is_read', false)
        .order('created_at', { ascending: true })
        .range(offset, offset + PAGE - 1);
      if (error) {
        console.error('[messaging] markConversationNotificationsRead load', error);
        return;
      }
      const rows = data || [];
      const ids = rows
        .filter((row) => {
          const data = typeof row.data === 'string'
            ? (() => { try { return JSON.parse(row.data); } catch { return {}; } })()
            : (row.data || {});
          return String(data.conversation_id || data.conversationId || '') === String(conversationId);
        })
        .map((row) => row.id);
      for (let i = 0; i < ids.length; i += 200) {
        const { error: updateError } = await sb
          .from('notifications')
          .update({ is_read: true })
          .eq('user_id', userId)
          .in('id', ids.slice(i, i + 200));
        if (updateError) {
          console.error('[messaging] markConversationNotificationsRead update', updateError);
          return;
        }
      }
      if (rows.length < PAGE) break;
      // الصفوف التي عُلّمت مقروءة تخرج من نتيجة is_read=false؛
      // إن عُلّم شيء نعيد من البداية حتى لا نتجاوز صفوفاً انزاحت.
      if (ids.length) offset -= PAGE;
    }
  } catch (error) {
    console.error('[messaging] markConversationNotificationsRead', error);
  }
}

/**
 * جلب كلمات الفلترة الممنوعة في الدردشة.
 * عند فشل الجلب تُرجع null (لا قائمة فارغة صامتة) حتى يعرف المستدعي أن الفحص غير مكتمل.
 */
let bannedWordsCache = null;
let bannedWordsCacheAt = 0;
export async function fetchBannedWords({ force = false } = {}) {
  if (!force && bannedWordsCache && Date.now() - bannedWordsCacheAt < 5 * 60 * 1000) {
    return bannedWordsCache;
  }
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb.from("banned_words").select("word").limit(1000);
  if (error) {
    console.error('[messaging] fetchBannedWords', error);
    return bannedWordsCache;
  }
  bannedWordsCache = (data || []).map((row) => String(row.word || "")).filter(Boolean);
  bannedWordsCacheAt = Date.now();
  return bannedWordsCache;
}

/**
 * هل يوجد حظر بين الطرفين بأي اتجاه؟ يُستخدم قبل الإنشاء والإرسال في كل المسارات.
 * عند فشل الفحص نسمح بالإرسال (لا نعطّل المراسلة بسبب خطأ شبكة)،
 * والحظر الصارم خادمياً يحتاج سياسات RLS — انظر supabase/messaging_hardening.sql.
 */
export async function isBlockedEitherWay(sb, userA, userB) {
  if (!sb || !userA || !userB || userA === userB) return false;
  const { data, error } = await sb
    .from('blocked_users')
    .select('id')
    .or(`and(blocker_id.eq.${userA},blocked_id.eq.${userB}),and(blocker_id.eq.${userB},blocked_id.eq.${userA})`)
    .limit(1);
  if (error) {
    console.error('[messaging] isBlockedEitherWay', error);
    return false;
  }
  return (data || []).length > 0;
}

function assertCanMessage(currentUserId, otherUserId) {
  if (!currentUserId || !otherUserId) throw new Error("تعذر فتح المحادثة");
  if (currentUserId === otherUserId) throw new Error(SELF_MESSAGE_MESSAGE);
}

// قفل إنشاء داخل الجلسة: نقرة مزدوجة أو مساران متزامنان لا ينشئان محادثتين.
const conversationLocks = new Map();
function withConversationLock(key, task) {
  if (conversationLocks.has(key)) return conversationLocks.get(key);
  const promise = (async () => {
    try {
      return await task();
    } finally {
      conversationLocks.delete(key);
    }
  })();
  conversationLocks.set(key, promise);
  return promise;
}

async function findExistingConversation(sb, userA, userB, listingId = null) {
  let query = sb
    .from("conversations")
    .select("*")
    .or(`and(buyer_id.eq.${userA},seller_id.eq.${userB}),and(buyer_id.eq.${userB},seller_id.eq.${userA})`)
    .order('last_at', { ascending: false })
    .limit(10);
  if (listingId) query = query.eq("listing_id", listingId);
  const { data, error } = await query;
  if (error) throw error;
  const rows = data || [];
  if (!rows.length) return null;
  if (!listingId) {
    // المحادثة العامة تفضّل محادثة بلا إعلان، وإلا الأحدث نشاطاً —
    // لا محادثة إعلان عشوائية كما كان يحدث بلا ترتيب.
    return rows.find((row) => !row.listing_id) || rows[0];
  }
  return rows[0];
}

async function findOrCreateConversationInternal(currentUserId, otherUserId, listingId = null) {
  assertCanMessage(currentUserId, otherUserId);
  const sb = getSupabase();
  if (!sb) throw new Error("تعذر فتح المحادثة الآن");
  if (await isBlockedEitherWay(sb, currentUserId, otherUserId)) {
    throw new Error(BLOCKED_SEND_MESSAGE);
  }
  const existing = await findExistingConversation(sb, currentUserId, otherUserId, listingId);
  if (existing) return { conv: existing, isNew: false };

  const payload = {
    buyer_id: currentUserId,
    seller_id: otherUserId,
    last_message: "",
    last_at: new Date().toISOString(),
  };
  if (listingId) payload.listing_id = listingId;
  const { data: newConv, error } = await sb
    .from("conversations")
    .insert(payload)
    .select()
    .single();
  if (error) {
    // تعارض قيد فريد (إنشاء متزامن من جهاز آخر): أعد البحث وافتح الموجودة.
    const raced = await findExistingConversation(sb, currentUserId, otherUserId, listingId).catch(() => null);
    if (raced) return { conv: raced, isNew: false };
    throw error;
  }
  return { conv: newConv, isNew: true };
}

/**
 * البحث عن محادثة موجودة بين مستخدمين أو إنشاء واحدة.
 * يرمي خطأ برسالة عربية واضحة عند مراسلة النفس أو وجود حظر.
 */
export async function findOrCreateConversation(buyerId, sellerId) {
  const key = `general:${[buyerId, sellerId].sort().join(':')}`;
  return withConversationLock(key, () => findOrCreateConversationInternal(buyerId, sellerId, null));
}

export async function findOrCreateConversationForListing(currentUserId, sellerId, listingId) {
  if (!listingId) throw new Error("تعذر فتح المحادثة");
  const key = `listing:${listingId}:${[currentUserId, sellerId].sort().join(':')}`;
  return withConversationLock(key, () => findOrCreateConversationInternal(currentUserId, sellerId, listingId));
}

/**
 * «حذف» المحادثة من جهة المستخدم الحالي فقط:
 * تُخفى من قائمته محلياً وتُعلَّم رسائلها مقروءة، دون حذف فعلي يفقد الطرف الآخر
 * تاريخه أو يمحو دليل بلاغ. تظهر مجدداً عند وصول رسالة جديدة فيها.
 * الحذف الناعم الحقيقي لكل طرف يحتاج أعمدة جديدة — انظر supabase/messaging_hardening.sql.
 */
const HIDDEN_CONVERSATIONS_KEY = (userId) => `hidden_conversations:${userId}`;

export function getHiddenConversations(userId) {
  if (!userId || typeof localStorage === 'undefined') return {};
  try {
    return JSON.parse(localStorage.getItem(HIDDEN_CONVERSATIONS_KEY(userId)) || '{}') || {};
  } catch {
    return {};
  }
}

export function hideConversationForUser(userId, conversationId) {
  if (!userId || !conversationId || typeof localStorage === 'undefined') return;
  const hidden = getHiddenConversations(userId);
  hidden[conversationId] = new Date().toISOString();
  try {
    localStorage.setItem(HIDDEN_CONVERSATIONS_KEY(userId), JSON.stringify(hidden));
  } catch {}
  emitConversationsChanged();
}

/** تصفية المحادثات المخفية محلياً ما لم يصل نشاط أحدث من وقت الإخفاء. */
export function filterHiddenConversations(conversations, userId) {
  const hidden = getHiddenConversations(userId);
  if (!Object.keys(hidden).length) return conversations;
  return conversations.filter((conv) => {
    const hiddenAt = hidden[conv.id];
    if (!hiddenAt) return true;
    return conv.lastAt && new Date(conv.lastAt) > new Date(hiddenAt);
  });
}

export async function removeMessage(sb, messageId, conversationId = null) {
  const { error } = await sb.from('messages').delete().eq('id', messageId);
  handleError(error, 'removeMessage');
  if (conversationId) await refreshConversationLastMessage(sb, conversationId);
}

/** بعد حذف رسالة: آخر رسالة في القائمة تعكس أحدث رسالة باقية فعلاً. */
export async function refreshConversationLastMessage(sb, conversationId) {
  const { data, error } = await sb
    .from('messages')
    .select('content, created_at')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: false })
    .limit(1);
  if (error) {
    console.error('[messaging] refreshConversationLastMessage', error);
    return;
  }
  const last = data?.[0];
  await sb
    .from('conversations')
    .update({
      last_message: last ? messagePreview(last.content, 200) : '',
      last_at: last?.created_at || new Date().toISOString(),
    })
    .eq('id', conversationId);
}

export async function createMessage(sb, payload) {
  const { data, error } = await sb.from('messages').insert(payload).select('*').single();
  if (error) throw error;
  return data;
}

export async function touchConversation(sb, conversationId, content) {
  const { error } = await sb
    .from('conversations')
    .update({ last_message: messagePreview(content, 200), last_at: new Date().toISOString() })
    .eq('id', conversationId);
  if (error) throw error;
}

export async function createMessageNotification(sb, receiverId, senderName, content, conversationId, messageId = null) {
  if (!receiverId) return { error: null };
  const result = await insertNotificationRows({
    user_id: receiverId,
    type: 'message',
    text: `${senderName || 'مستخدم'}: ${messagePreview(content)}`,
    is_read: false,
    data: {
      conversation_id: conversationId || null,
      ...(messageId ? { message_id: messageId } : {}),
      url: conversationId ? `/chat/${conversationId}` : '/messages',
    },
  }, { supabase: sb });
  if (result.error) console.error('[messaging] createMessageNotification', result.error);
  return result;
}

/**
 * استبدال الرسالة المعلّقة بنسختها من الخادم.
 * المطابقة بمعرّف العميل (client_id) أولاً، ثم — للتوافق — بنصّ رسالتي أنا فقط
 * وضمن نافذة زمنية، فلا تبتلع رسالة واردة بنفس النص رسالتي المعلّقة.
 */
export function replacePendingWithServerMessage(currentMessages, serverMessage, userId) {
  const mapped = mapMessageRow(serverMessage, userId);
  if (currentMessages.some((item) => String(item.id) === String(mapped.id))) {
    return currentMessages;
  }
  const serverCreatedAt = new Date(serverMessage.created_at).getTime();
  const pendingIndex = currentMessages.findIndex((item) => {
    if (!item?.pending && !item?.failed) return false;
    if (item.from !== 'me' || mapped.from !== 'me') return false;
    if (item.clientId && serverMessage.client_id) return item.clientId === serverMessage.client_id;
    if (item.text !== mapped.text) return false;
    const pendingTime = item.created_at ? new Date(item.created_at).getTime() : 0;
    return Math.abs(serverCreatedAt - pendingTime) < 60000;
  });
  if (pendingIndex >= 0) {
    const next = [...currentMessages];
    next[pendingIndex] = { ...mapped, clientId: currentMessages[pendingIndex].clientId };
    return next;
  }
  return [...currentMessages, mapped].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
}

/**
 * إرسال رسالة واحدة بكل خطواتها، بترتيب لا يكرّر الرسالة عند الفشل:
 * الحظر والكلمات الممنوعة والطول تُفحص قبل الإدراج، وبعد حفظ الرسالة
 * لا يُعتبر فشل تحديث المحادثة أو الإشعار فشلَ إرسال (كان يسبب تكراراً عند إعادة المحاولة).
 */
async function sendMessageInternal({ conversationId, senderId, receiverId, content, senderName, clientId = null, bannedWords = undefined }) {
  const sb = getSupabase();
  if (!sb || !conversationId || !senderId || !receiverId) throw new Error("تعذر إرسال الرسالة الآن");
  assertCanMessage(senderId, receiverId);
  const msg = String(content || "").trim();
  if (!msg) throw new Error("الرسالة فارغة");
  if (msg.length > MAX_MESSAGE_LENGTH && !parseImageMessage(msg)) {
    throw new Error(`الرسالة طويلة جداً — الحد الأقصى ${MAX_MESSAGE_LENGTH} حرف`);
  }
  if (await isBlockedEitherWay(sb, senderId, receiverId)) {
    throw new Error(BLOCKED_SEND_MESSAGE);
  }
  const words = bannedWords === undefined ? await fetchBannedWords() : bannedWords;
  if (words && findBannedWord(msg, words)) {
    throw new Error("⚠️ رسالتك تحتوي على كلام غير لائق");
  }

  const payload = {
    conversation_id: conversationId,
    sender_id: senderId,
    receiver_id: receiverId,
    content: msg,
    is_read: false,
  };
  let saved;
  try {
    saved = await createMessage(sb, clientId ? { ...payload, client_id: clientId } : payload);
  } catch (error) {
    // عمود client_id غير موجود بعد في القاعدة: أعد الإدراج بدونه.
    if (clientId && /client_id/i.test(error?.message || '')) {
      saved = await createMessage(sb, payload);
    } else {
      throw error;
    }
  }
  try {
    await touchConversation(sb, conversationId, msg);
  } catch (error) {
    console.error('[messaging] touchConversation after send', error);
  }
  await createMessageNotification(sb, receiverId, senderName, msg, conversationId, saved?.id || null);
  emitConversationsChanged();
  return saved;
}

export async function sendConversationText(args) {
  return sendMessageInternal(args);
}

export async function sendMessageInConversation(args) {
  return sendMessageInternal(args);
}

export async function fetchConversationSummariesForUser(userId) {
  const sb = getSupabase();
  if (!sb || !userId) return [];
  const summaries = await fetchConversationSummaries(sb, userId);
  return filterHiddenConversations(summaries, userId);
}

export async function fetchMessagesForConversation(conversationId, userId, options = {}) {
  const sb = getSupabase();
  if (!sb || !conversationId || !userId) return { messages: [], hasMore: false, oldestCreatedAt: null };
  return fetchMessages(sb, conversationId, userId, options);
}

export async function markConversationReadForUser(conversationId, userId) {
  const sb = getSupabase();
  if (!sb || !conversationId || !userId) return;
  return markConversationRead(sb, conversationId, userId);
}

/** إخفاء المحادثة من قائمة المستخدم الحالي فقط (لا حذف للطرفين). */
export async function deleteConversationById(conversationId, userId = null) {
  if (!conversationId) return false;
  const sb = getSupabase();
  if (userId) {
    hideConversationForUser(userId, conversationId);
    if (sb) {
      try {
        await markConversationRead(sb, conversationId, userId);
      } catch (error) {
        console.error('[messaging] mark read on hide', error);
      }
    }
    emitConversationsChanged();
    return true;
  }
  return false;
}

export async function deleteMessageById(messageId, conversationId = null) {
  const sb = getSupabase();
  if (!sb || !messageId) return false;
  await removeMessage(sb, messageId, conversationId);
  emitConversationsChanged();
  return true;
}

export function subscribeToConversationList(userId, onChange) {
  const unsubscribeLocal = subscribeConversationsChanged(() => onChange?.());
  if (!shouldStartRealtime({ requireRealtimePage: true })) return unsubscribeLocal;

  const sb = getSupabase();
  if (!sb || !userId) return unsubscribeLocal;
  const refresh = () => onChange?.();
  const channel = sb
    .channel(`conversations-${userId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `receiver_id=eq.${userId}` }, refresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `sender_id=eq.${userId}` }, refresh)
    .subscribe();
  return () => {
    unsubscribeLocal();
    sb.removeChannel(channel);
  };
}

export function subscribeToChatMessages(conversationId, handlers = {}) {
  if (!shouldStartRealtime({ requireRealtimePage: true })) return () => {};

  const sb = getSupabase();
  if (!sb || !conversationId) return () => {};
  const channel = sb
    .channel(`chat-${conversationId}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` }, (payload) => handlers.onInsert?.(payload))
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` }, (payload) => handlers.onDelete?.(payload))
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` }, (payload) => handlers.onUpdate?.(payload))
    .subscribe();
  return () => sb.removeChannel(channel);
}

/**
 * مؤشر «يكتب الآن» عبر Broadcast على قناة المحادثة — بلا أي جدول أو عمود جديد.
 * يُرجع { sendTyping, unsubscribe }.
 */
export function subscribeToTyping(conversationId, userId, onTyping) {
  if (!shouldStartRealtime({ requireRealtimePage: true })) {
    return { sendTyping: () => {}, unsubscribe: () => {} };
  }
  const sb = getSupabase();
  if (!sb || !conversationId || !userId) return { sendTyping: () => {}, unsubscribe: () => {} };
  const channel = sb.channel(`typing-${conversationId}`, {
    config: { broadcast: { self: false } },
  });
  channel
    .on('broadcast', { event: 'typing' }, ({ payload }) => {
      if (payload?.userId && payload.userId !== userId) onTyping?.(payload.userId);
    })
    .subscribe();
  let lastSentAt = 0;
  return {
    sendTyping() {
      const now = Date.now();
      if (now - lastSentAt < 2000) return;
      lastSentAt = now;
      channel.send({ type: 'broadcast', event: 'typing', payload: { userId } }).catch(() => {});
    },
    unsubscribe() {
      sb.removeChannel(channel);
    },
  };
}
