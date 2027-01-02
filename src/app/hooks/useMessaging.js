import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BLOCKED_SEND_MESSAGE,
  deleteConversationById as deleteConversationByIdService,
  deleteMessageById as deleteMessageByIdService,
  emitConversationsChanged,
  fetchConversationSummariesForUser,
  fetchMessagesForConversation,
  mapMessageRow,
  markConversationReadForUser,
  replacePendingWithServerMessage,
  sendMessageInConversation,
  subscribeToChatMessages,
  subscribeToConversationList,
  subscribeToTyping,
} from "../services/messaging.js";
import {
  MAX_MESSAGE_LENGTH,
  createClientId,
  createSendRateLimiter,
  findBannedWord,
  mergeMessages,
  buildVoiceMessage,
  MAX_VOICE_TRANSCRIPT_LENGTH,
} from "../services/messagingUtils.js";
import { uploadToListingImages } from "../services/mediaService.js";

export function useConversations(userId) {
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const reloadTimerRef = useRef(null);
  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);
  const hasLoadedRef = useRef(false);

  const loadConversations = useCallback(async ({ silent = false } = {}) => {
    if (!userId) {
      if (mountedRef.current) {
        setConversations([]);
        setLoading(false);
        setError("");
      }
      return;
    }

    const requestId = ++requestIdRef.current;
    // التحديث الحي لا يعيد إظهار «جاري التحميل» فوق قائمة موجودة.
    if (mountedRef.current && !silent && !hasLoadedRef.current) setLoading(true);

    try {
      const next = await fetchConversationSummariesForUser(userId);
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setConversations(next);
      setError("");
      hasLoadedRef.current = true;
    } catch (loadError) {
      console.error("load conversations failed", loadError);
      if (mountedRef.current && requestId === requestIdRef.current) {
        // خطأ التحميل لا يظهر كأنه «لا توجد رسائل».
        if (!hasLoadedRef.current) setError("تعذر تحميل المحادثات — تحقق من الاتصال وحاول مجدداً");
      }
    } finally {
      if (mountedRef.current && requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [userId]);

  const scheduleReload = useCallback(() => {
    clearTimeout(reloadTimerRef.current);
    reloadTimerRef.current = setTimeout(() => {
      loadConversations({ silent: true });
    }, 150);
  }, [loadConversations]);

  const openConversation = useCallback(async (conversation, setChat, setPage) => {
    setChat?.(conversation);
    setPage?.("chat");

    if (!userId || !conversation?.id) return;

    setConversations((prev) => prev.map((item) => (
      item.id === conversation.id ? { ...item, unread: 0 } : item
    )));

    try {
      await markConversationReadForUser(conversation.id, userId);
      emitConversationsChanged();
    } catch (markError) {
      console.error("mark conversation read failed", markError);
      scheduleReload();
    }
  }, [scheduleReload, userId]);

  // «حذف» من قائمة المستخدم الحالي فقط — لا حذف فعلي للطرفين.
  const deleteConversationById = useCallback(async (conversationId) => {
    if (!conversationId || !userId) return false;

    const previous = conversations;
    setConversations((prev) => prev.filter((item) => item.id !== conversationId));

    try {
      await deleteConversationByIdService(conversationId, userId);
      return true;
    } catch (deleteError) {
      console.error("delete conversation failed", deleteError);
      setConversations(previous);
      return false;
    }
  }, [conversations, userId]);

  useEffect(() => {
    mountedRef.current = true;
    hasLoadedRef.current = false;
    loadConversations();

    if (!userId) {
      return () => {
        mountedRef.current = false;
        clearTimeout(reloadTimerRef.current);
      };
    }

    const unsubscribe = subscribeToConversationList(userId, scheduleReload);

    return () => {
      mountedRef.current = false;
      clearTimeout(reloadTimerRef.current);
      unsubscribe();
    };
  }, [loadConversations, scheduleReload, userId]);

  return {
    conversations,
    loading,
    error,
    reloadConversations: loadConversations,
    openConversation,
    deleteConversationById,
  };
}

export function useChatMessages({ conversation, user, bannedWords = [] }) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMoreOlder, setHasMoreOlder] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [warnMsg, setWarnMsg] = useState("");
  const [otherTyping, setOtherTyping] = useState(false);
  const warnTimerRef = useRef(null);
  const typingTimerRef = useRef(null);
  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);
  const oldestRef = useRef(null);
  const rateLimiterRef = useRef(createSendRateLimiter());
  const typingRef = useRef({ sendTyping: () => {}, unsubscribe: () => {} });

  const userId = user?.id;
  const conversationId = conversation?.id;

  const showWarning = useCallback((message) => {
    clearTimeout(warnTimerRef.current);
    setWarnMsg(message);
    warnTimerRef.current = setTimeout(() => {
      if (mountedRef.current) setWarnMsg("");
    }, 3500);
  }, []);

  const loadMessages = useCallback(async () => {
    if (!conversationId || !userId) {
      if (mountedRef.current) {
        setMessages([]);
        setLoading(false);
      }
      return;
    }

    // رقم طلب يمنع سباق تبديل المحادثات: رد محادثة سابقة لا يعرض رسائلها في الحالية.
    const requestId = ++requestIdRef.current;
    if (mountedRef.current) {
      setLoading(true);
      setLoadError("");
    }
    try {
      const page = await fetchMessagesForConversation(conversationId, userId);
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setMessages(page.messages);
      setHasMoreOlder(page.hasMore);
      oldestRef.current = page.oldestCreatedAt;
      await markConversationReadForUser(conversationId, userId);
      emitConversationsChanged();
    } catch (loadErr) {
      console.error("load messages failed", loadErr);
      if (mountedRef.current && requestId === requestIdRef.current) {
        setLoadError("تعذر تحميل الرسائل — تحقق من الاتصال وحاول مجدداً");
      }
    } finally {
      if (mountedRef.current && requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [conversationId, userId]);

  const loadOlderMessages = useCallback(async () => {
    if (!conversationId || !userId || loadingOlder || !hasMoreOlder || !oldestRef.current) return;
    const requestId = requestIdRef.current;
    setLoadingOlder(true);
    try {
      const page = await fetchMessagesForConversation(conversationId, userId, {
        beforeCreatedAt: oldestRef.current,
      });
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setMessages((prev) => mergeMessages(prev, page.messages));
      setHasMoreOlder(page.hasMore);
      if (page.oldestCreatedAt) oldestRef.current = page.oldestCreatedAt;
    } catch (loadErr) {
      console.error("load older messages failed", loadErr);
      showWarning("تعذر تحميل الرسائل الأقدم");
    } finally {
      if (mountedRef.current) setLoadingOlder(false);
    }
  }, [conversationId, hasMoreOlder, loadingOlder, showWarning, userId]);

  const receiverId = conversation?.seller_id === userId ? conversation?.buyer_id : conversation?.seller_id;

  const performSend = useCallback(async (content, clientId) => {
    const saved = await sendMessageInConversation({
      conversationId,
      senderId: userId,
      receiverId,
      content,
      senderName: user?.name,
      clientId,
      // قائمة فارغة قد تعني فشل الجلب في الواجهة؛ دع الخدمة تجلبها بنفسها عندها.
      bannedWords: bannedWords?.length ? bannedWords : undefined,
    });
    setMessages((prev) => replacePendingWithServerMessage(prev, saved, userId));
    return saved;
  }, [bannedWords, conversationId, receiverId, user?.name, userId]);

  const sendMessage = useCallback(async (rawText) => {
    const content = rawText?.trim();
    if (!content) return { ok: false, reason: "empty" };

    if (user?.isSuspended) {
      showWarning("🚫 حسابك موقوف — لا يمكنك إرسال رسائل");
      return { ok: false, reason: "suspended" };
    }
    if (content.length > MAX_MESSAGE_LENGTH) {
      showWarning(`الرسالة طويلة جداً — الحد الأقصى ${MAX_MESSAGE_LENGTH} حرف`);
      return { ok: false, reason: "too-long" };
    }
    if (findBannedWord(content, bannedWords)) {
      showWarning("⚠️ رسالتك تحتوي على كلام غير لائق");
      return { ok: false, reason: "banned-word" };
    }
    if (!conversationId || !userId || !receiverId) {
      showWarning("تعذر إرسال الرسالة الآن");
      return { ok: false, reason: "missing-dependencies" };
    }
    const rate = rateLimiterRef.current.tryAcquire();
    if (!rate.ok) {
      showWarning("ترسل بسرعة كبيرة — انتظر لحظات ثم حاول مجدداً");
      return { ok: false, reason: "rate-limited" };
    }

    const clientId = createClientId();
    const nowIso = new Date().toISOString();
    const pendingMessage = {
      id: `temp-${clientId}`,
      clientId,
      from: "me",
      text: content,
      imageUrl: null,
      time: new Date(nowIso).toLocaleTimeString("ar", { hour: "2-digit", minute: "2-digit" }),
      created_at: nowIso,
      sender_id: userId,
      is_read: false,
      pending: true,
      failed: false,
    };
    setMessages((prev) => [...prev, pendingMessage]);

    try {
      await performSend(content, clientId);
      return { ok: true };
    } catch (sendError) {
      console.error("send message failed", sendError);
      const blocked = sendError?.message === BLOCKED_SEND_MESSAGE;
      setMessages((prev) => prev.map((item) => (
        item.clientId === clientId ? { ...item, pending: false, failed: true } : item
      )));
      showWarning(blocked ? BLOCKED_SEND_MESSAGE : (sendError?.message || "فشل إرسال الرسالة — حاول مرة أخرى"));
      return { ok: false, reason: blocked ? "blocked" : "send-failed" };
    }
  }, [bannedWords, conversationId, performSend, receiverId, showWarning, user?.isSuspended, userId]);

  // إعادة إرسال رسالة فاشلة بنفس معرّف العميل — لا تكرار عند نجاحها.
  const retryMessage = useCallback(async (message) => {
    if (!message?.failed || !message.clientId || !message.text) return { ok: false };
    setMessages((prev) => prev.map((item) => (
      item.clientId === message.clientId ? { ...item, pending: true, failed: false } : item
    )));
    try {
      await performSend(message.text, message.clientId);
      return { ok: true };
    } catch (sendError) {
      console.error("retry message failed", sendError);
      setMessages((prev) => prev.map((item) => (
        item.clientId === message.clientId ? { ...item, pending: false, failed: true } : item
      )));
      showWarning(sendError?.message || "فشل إرسال الرسالة — حاول مرة أخرى");
      return { ok: false };
    }
  }, [performSend, showWarning]);

  const sendImage = useCallback(async (file) => {
    if (!file || !conversationId || !userId || !receiverId) return { ok: false };
    if (user?.isSuspended) {
      showWarning("🚫 حسابك موقوف — لا يمكنك إرسال رسائل");
      return { ok: false, reason: "suspended" };
    }
    if (!String(file.type || "").startsWith("image/")) {
      showWarning("اختر صورة صالحة");
      return { ok: false, reason: "not-image" };
    }
    if (file.size > 8 * 1024 * 1024) {
      showWarning("الصورة كبيرة جداً — الحد الأقصى 8 ميغابايت");
      return { ok: false, reason: "too-large" };
    }
    const rate = rateLimiterRef.current.tryAcquire();
    if (!rate.ok) {
      showWarning("ترسل بسرعة كبيرة — انتظر لحظات ثم حاول مجدداً");
      return { ok: false, reason: "rate-limited" };
    }
    const clientId = createClientId();
    const nowIso = new Date().toISOString();
    const localUrl = typeof URL !== "undefined" && URL.createObjectURL ? URL.createObjectURL(file) : null;
    setMessages((prev) => [...prev, {
      id: `temp-${clientId}`,
      clientId,
      from: "me",
      text: "",
      imageUrl: localUrl,
      time: new Date(nowIso).toLocaleTimeString("ar", { hour: "2-digit", minute: "2-digit" }),
      created_at: nowIso,
      sender_id: userId,
      is_read: false,
      pending: true,
      failed: false,
    }]);
    try {
      const ext = (file.name?.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const path = `chat/${userId}/${Date.now()}-${clientId}.${ext}`;
      const url = await uploadToListingImages(path, file, { contentType: file.type });
      await performSend(`📷 ${url}`, clientId);
      return { ok: true };
    } catch (sendError) {
      console.error("send image failed", sendError);
      setMessages((prev) => prev.map((item) => (
        item.clientId === clientId ? { ...item, pending: false, failed: true } : item
      )));
      showWarning(sendError?.message || "فشل إرسال الصورة — حاول مرة أخرى");
      return { ok: false, reason: "send-failed" };
    }
  }, [conversationId, performSend, receiverId, showWarning, user?.isSuspended, userId]);


  // رسالة صوتية: تُرفع كملف صوت إلى نفس حاوية الصور، ويُحفظ رابطها
  // ومدتها وتفريغها النصي في محتوى الرسالة نفسه (بلا جدول جديد).
  const sendVoice = useCallback(async ({ blob, transcript = "", durationSec = 0 } = {}) => {
    if (!blob || !conversationId || !userId || !receiverId) return { ok: false };
    if (user?.isSuspended) {
      showWarning("🚫 حسابك موقوف — لا يمكنك إرسال رسائل");
      return { ok: false, reason: "suspended" };
    }
    if (!String(blob.type || "").startsWith("audio/")) {
      showWarning("تعذّر تسجيل الصوت — حاول مجدداً");
      return { ok: false, reason: "not-audio" };
    }
    if (blob.size > 8 * 1024 * 1024) {
      showWarning("الرسالة الصوتية كبيرة جداً — الحد الأقصى 8 ميغابايت");
      return { ok: false, reason: "too-large" };
    }
    const cleanTranscript = String(transcript || "").trim().slice(0, MAX_VOICE_TRANSCRIPT_LENGTH);
    if (cleanTranscript && findBannedWord(cleanTranscript, bannedWords)) {
      showWarning("⚠️ رسالتك تحتوي على كلام غير لائق");
      return { ok: false, reason: "banned-word" };
    }
    const rate = rateLimiterRef.current.tryAcquire();
    if (!rate.ok) {
      showWarning("ترسل بسرعة كبيرة — انتظر لحظات ثم حاول مجدداً");
      return { ok: false, reason: "rate-limited" };
    }
    const clientId = createClientId();
    const nowIso = new Date().toISOString();
    const localUrl = typeof URL !== "undefined" && URL.createObjectURL ? URL.createObjectURL(blob) : null;
    setMessages((prev) => [...prev, {
      id: `temp-${clientId}`,
      clientId,
      from: "me",
      text: "",
      imageUrl: null,
      voice: { url: localUrl, durationSec, transcript: cleanTranscript },
      time: new Date(nowIso).toLocaleTimeString("ar", { hour: "2-digit", minute: "2-digit" }),
      created_at: nowIso,
      sender_id: userId,
      is_read: false,
      pending: true,
      failed: false,
    }]);
    let builtContent = "";
    try {
      const ext = blob.type.includes("mp4") ? "m4a"
        : blob.type.includes("ogg") ? "ogg"
        : blob.type.includes("mpeg") ? "mp3" : "webm";
      const path = `chat/${userId}/voice-${Date.now()}-${clientId}.${ext}`;
      const url = await uploadToListingImages(path, blob, { contentType: blob.type });
      builtContent = buildVoiceMessage({ url, durationSec, transcript: cleanTranscript });
      await performSend(builtContent, clientId);
      return { ok: true };
    } catch (sendError) {
      console.error("send voice failed", sendError);
      setMessages((prev) => prev.map((item) => (
        item.clientId === clientId
          ? { ...item, pending: false, failed: true, text: builtContent || item.text }
          : item
      )));
      showWarning(sendError?.message || "فشل إرسال الرسالة الصوتية — حاول مرة أخرى");
      return { ok: false, reason: "send-failed" };
    }
  }, [bannedWords, conversationId, performSend, receiverId, showWarning, user?.isSuspended, userId]);

  const deleteMessageById = useCallback(async (messageId) => {
    if (!messageId) return false;
    const previous = messages;
    setMessages((prev) => prev.filter((item) => item.id !== messageId));
    try {
      await deleteMessageByIdService(messageId, conversationId);
      return true;
    } catch (deleteError) {
      console.error("delete message failed", deleteError);
      setMessages(previous);
      showWarning("تعذر حذف الرسالة");
      return false;
    }
  }, [conversationId, messages, showWarning]);

  const deleteConversationAndLeave = useCallback(async () => {
    if (!conversationId || !userId) return false;
    try {
      await deleteConversationByIdService(conversationId, userId);
      return true;
    } catch (deleteError) {
      console.error("delete conversation failed", deleteError);
      showWarning("تعذر حذف المحادثة");
      return false;
    }
  }, [conversationId, showWarning, userId]);

  const notifyTyping = useCallback(() => {
    typingRef.current.sendTyping();
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    setMessages([]);
    setOtherTyping(false);
    oldestRef.current = null;
    loadMessages();

    if (!conversationId || !userId) {
      return () => {
        mountedRef.current = false;
        clearTimeout(warnTimerRef.current);
      };
    }

    const unsubscribe = subscribeToChatMessages(conversationId, {
      onInsert: (payload) => {
        if (!payload?.new) return;
        setMessages((prev) => replacePendingWithServerMessage(prev, payload.new, userId));
        if (payload.new.receiver_id === userId && !payload.new.is_read) {
          markConversationReadForUser(conversationId, userId).then(() => emitConversationsChanged());
        }
      },
      onDelete: (payload) => {
        const deletedId = payload?.old?.id;
        if (!deletedId) return;
        setMessages((prev) => prev.filter((item) => String(item.id) !== String(deletedId)));
      },
      onUpdate: (payload) => {
        if (!payload?.new?.id) return;
        setMessages((prev) => prev.map((item) => (
          String(item.id) === String(payload.new.id)
            ? { ...mapMessageRow(payload.new, userId), clientId: item.clientId }
            : item
        )));
      },
    });

    typingRef.current = subscribeToTyping(conversationId, userId, () => {
      if (!mountedRef.current) return;
      setOtherTyping(true);
      clearTimeout(typingTimerRef.current);
      typingTimerRef.current = setTimeout(() => {
        if (mountedRef.current) setOtherTyping(false);
      }, 3500);
    });

    return () => {
      mountedRef.current = false;
      clearTimeout(warnTimerRef.current);
      clearTimeout(typingTimerRef.current);
      unsubscribe();
      typingRef.current.unsubscribe();
    };
  }, [conversationId, loadMessages, userId]);

  const hasFailedMessages = useMemo(() => messages.some((item) => item.failed), [messages]);

  return {
    messages,
    loading,
    loadingOlder,
    hasMoreOlder,
    loadError,
    warnMsg,
    otherTyping,
    hasFailedMessages,
    sendMessage,
    retryMessage,
    sendImage,
    sendVoice,
    notifyTyping,
    loadOlderMessages,
    deleteMessageById,
    deleteConversationAndLeave,
    reloadMessages: loadMessages,
  };
}
