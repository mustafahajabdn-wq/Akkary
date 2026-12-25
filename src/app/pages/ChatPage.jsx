import React, { useEffect, useMemo, useRef, useState } from "react";
import { C } from "../../shared/constants/colors.js";
import { useChatMessages } from "../hooks/useMessaging.js";
import { ReportModal } from "../components/modals.jsx";
import { blockUser, unblockUser, isUserBlocked } from "../services/blockService.js";
import { fetchBannedWords } from "../services/messaging.js";
import { fetchListingDetail } from "../services/listingService.js";
import { MAX_MESSAGE_LENGTH, groupMessagesByDay } from "../services/messagingUtils.js";
const reportStorageKey = (userId, itemType, itemId) => userId && itemId ? `report_sent:${userId}:${itemType}:${itemId}` : "";
const DEFAULT_QUICK_REPLIES = [
  "السلام عليكم، هل الإعلان ما زال متوفراً؟",
  "ما هو آخر سعر؟",
  "هل السعر قابل للتفاوض؟",
  "أين الموقع بالضبط؟",
  "هل الطابو أخضر وجاهز للفراغة؟",
  "متى يمكنني معاينة العقار؟",
];
const quickRepliesKey = userId => `quick_replies:${userId || ""}`;
function loadQuickReplies(userId) {
  try {
    const saved = JSON.parse(localStorage.getItem(quickRepliesKey(userId)) || "null");
    if (Array.isArray(saved) && saved.length) return saved.filter(Boolean).slice(0, 12);
  } catch {}
  return DEFAULT_QUICK_REPLIES;
}
function ChatPage({
  conv,
  setPage,
  setSeller,
  openDetail,
  DC = C,
  user
}) {
  const [text, setText] = useState("");
  const [bannedWords, setBannedWords] = useState([]);
  const [showMenu, setShowMenu] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [hasReported, setHasReported] = useState(false);
  const [selectedMsg, setSelectedMsg] = useState(null);
  const [confirmDeleteConv, setConfirmDeleteConv] = useState(false);
  const [toast, setToast] = useState("");
  const [quickReplies, setQuickReplies] = useState(() => loadQuickReplies(user?.id));
  const [editingReplies, setEditingReplies] = useState(false);
  const [listingPreview, setListingPreview] = useState(null);
  const fileInputRef = useRef(null);
  const showToast = msg => {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  };
  const scrollRef = useRef(null);
  const bottomRef = useRef(null);
  const longPressTimerRef = useRef(null);
  const stickToBottomRef = useRef(true);
  const prevScrollHeightRef = useRef(null);
  const {
    messages,
    loading,
    loadingOlder,
    hasMoreOlder,
    loadError,
    warnMsg,
    otherTyping,
    sendMessage,
    retryMessage,
    sendImage,
    notifyTyping,
    loadOlderMessages,
    deleteMessageById,
    deleteConversationAndLeave,
    reloadMessages
  } = useChatMessages({
    conversation: conv,
    user,
    bannedWords
  });
  const otherUserId = conv?.seller_id === user?.id ? conv?.buyer_id : conv?.seller_id;
  const groupedItems = useMemo(() => groupMessagesByDay(messages), [messages]);
  const sx = {
    s1: {
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      minHeight: "100vh",
      color: "var(--aq-text-muted)",
      fontFamily: "Tajawal"
    },
    s2: DC => ({
      display: "flex",
      flexDirection: "column",
      height: "100dvh",
      background: DC.bg,
      fontFamily: "Tajawal,sans-serif",
      direction: "rtl",
      overflowY: "hidden",
      position: "relative",
      maxWidth: 430,
      margin: "0 auto",
      width: "100%"
    }),
    s3: {
      position: "fixed",
      top: 20,
      left: "50%",
      transform: "translateX(-50%)",
      zIndex: 9999,
      background: "var(--aq-surface)",
      border: "1px solid var(--aq-border)",
      color: "white",
      padding: "10px 20px",
      borderRadius: 20,
      fontSize: 13,
      fontWeight: 700,
      whiteSpace: "nowrap",
      boxShadow: "0 4px 12px rgba(0,0,0,0.3)"
    },
    s4: DC => ({
      background: DC.isDark ? "linear-gradient(160deg,#16241B,#1E3327)" : DC.primary,
      padding: "44px 16px 14px",
      display: "flex",
      alignItems: "center",
      gap: 12,
      flexShrink: 0
    }),
    s5: {
      background: "none",
      border: "none",
      color: "white",
      fontSize: 22,
      cursor: "pointer"
    },
    s6: {
      display: "flex",
      alignItems: "center",
      gap: 12,
      cursor: "pointer",
      flex: 1,
      minWidth: 0
    },
    s7: {
      width: 38,
      height: 38,
      borderRadius: "50%",
      background: "rgba(255,255,255,0.2)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      color: "white",
      fontSize: 14,
      fontWeight: 700,
      flexShrink: 0
    },
    s8: {
      color: "white",
      fontWeight: 800,
      fontSize: 15,
      whiteSpace: "nowrap",
      overflow: "hidden",
      textOverflow: "ellipsis"
    },
    s9: {
      color: "rgba(255,255,255,0.75)",
      fontSize: 11,
      whiteSpace: "nowrap",
      overflow: "hidden",
      textOverflow: "ellipsis"
    },
    s10: {
      marginRight: "auto",
      position: "relative"
    },
    s11: {
      background: "none",
      border: "none",
      color: "white",
      fontSize: 22,
      cursor: "pointer",
      padding: "4px 8px"
    },
    s12: DC => ({
      position: "absolute",
      top: 36,
      left: 0,
      background: DC.white,
      borderRadius: 12,
      boxShadow: "0 4px 20px rgba(0,0,0,0.15)",
      minWidth: 200,
      zIndex: 200,
      overflow: "hidden"
    }),
    s13: DC => ({
      width: "100%",
      padding: "14px 16px",
      border: "none",
      background: "none",
      textAlign: "right",
      fontSize: 14,
      fontWeight: 700,
      cursor: "pointer",
      color: DC.danger,
      fontFamily: "Tajawal,sans-serif",
      borderBottom: "1px solid " + DC.border
    }),
    s14: (hasReported, DC) => ({
      width: "100%",
      padding: "14px 16px",
      border: "none",
      background: hasReported ? DC.neutralSoft : "none",
      textAlign: "right",
      fontSize: 14,
      fontWeight: 700,
      cursor: hasReported ? "default" : "pointer",
      color: hasReported ? DC.text3 : DC.text,
      fontFamily: "Tajawal,sans-serif",
      borderBottom: "1px solid " + DC.border
    }),
    s15: DC => ({
      width: "100%",
      padding: "14px 16px",
      border: "none",
      background: "none",
      textAlign: "right",
      fontSize: 14,
      fontWeight: 700,
      cursor: "pointer",
      color: DC.success,
      fontFamily: "Tajawal,sans-serif"
    }),
    s16: DC => ({
      width: "100%",
      padding: "14px 16px",
      border: "none",
      background: "none",
      textAlign: "right",
      fontSize: 14,
      fontWeight: 700,
      cursor: "pointer",
      color: DC.text,
      fontFamily: "Tajawal,sans-serif"
    }),
    s17: {
      position: "fixed",
      inset: 0,
      zIndex: 199
    },
    s18: {
      flex: 1,
      overflowY: "auto",
      padding: "16px",
      display: "flex",
      flexDirection: "column",
      gap: 10
    },
    s19: DC => ({
      textAlign: "center",
      color: DC.text3
    }),
    s20: DC => ({
      padding: "12px 16px",
      background: DC.white,
      borderTop: `1px solid ${DC.border}`,
      display: "flex",
      gap: 8,
      flexShrink: 0,
      position: "relative",
      alignItems: "center"
    }),
    s21: DC => ({
      flex: 1,
      textAlign: "center",
      color: DC.danger,
      fontWeight: 700,
      fontSize: 13
    }),
    s22: DC => ({
      background: "none",
      border: "none",
      color: DC.primary,
      fontWeight: 700,
      cursor: "pointer",
      fontFamily: "inherit",
      fontSize: 13
    }),
    s23: DC => ({
      position: "absolute",
      bottom: 70,
      right: 16,
      left: 16,
      background: DC.dangerSoft,
      border: "1px solid " + DC.danger,
      borderRadius: 10,
      padding: "8px 14px",
      fontSize: 12,
      fontWeight: 700,
      color: DC.danger,
      textAlign: "center",
      zIndex: 5
    }),
    s24: DC => ({
      flex: 1,
      padding: "11px 14px",
      borderRadius: 22,
      border: `1.5px solid ${DC.border}`,
      fontSize: 14,
      fontFamily: "inherit",
      background: DC.bg,
      color: DC.text,
      outline: "none",
      minWidth: 0
    }),
    s25: (text, DC) => ({
      width: 44,
      height: 44,
      borderRadius: "50%",
      border: "none",
      background: text.trim() ? DC.primaryStrong : DC.border,
      color: "white",
      fontSize: 20,
      cursor: text.trim() ? "pointer" : "default",
      flexShrink: 0
    }),
    s26: {
      position: "fixed",
      inset: 0,
      zIndex: 9999,
      display: "flex",
      alignItems: "flex-end",
      background: "rgba(0,0,0,0.4)"
    },
    s27: DC => ({
      width: "100%",
      maxWidth: 430,
      margin: "0 auto",
      background: DC.white,
      color: DC.text,
      borderRadius: "16px 16px 0 0",
      padding: "20px 16px 32px",
      direction: "rtl",
      maxHeight: "85dvh",
      overflowY: "auto"
    }),
    s28: DC => ({
      fontWeight: 700,
      fontSize: 15,
      marginBottom: 16,
      color: DC.text,
      textAlign: "center"
    }),
    s29: DC => ({
      width: "100%",
      padding: "14px",
      background: DC.dangerSoft,
      border: "none",
      borderRadius: 12,
      color: DC.danger,
      fontSize: 15,
      fontWeight: 700,
      cursor: "pointer",
      fontFamily: "inherit",
      marginBottom: 10
    }),
    s30: DC => ({
      width: "100%",
      padding: "14px",
      background: DC.neutralSoft,
      border: "none",
      borderRadius: 12,
      fontSize: 15,
      fontWeight: 700,
      cursor: "pointer",
      fontFamily: "inherit",
      color: DC.text2
    }),
    sheetSub: DC => ({
      fontSize: 12,
      color: DC.text3,
      textAlign: "center",
      marginTop: -8,
      marginBottom: 16,
      lineHeight: 1.7
    }),
    optionBtn: DC => ({
      width: "100%",
      padding: "14px",
      background: DC.neutralSoft,
      border: "none",
      borderRadius: 12,
      fontSize: 15,
      fontWeight: 700,
      cursor: "pointer",
      fontFamily: "inherit",
      color: DC.text,
      marginBottom: 10,
      textAlign: "right"
    }),
    daySep: DC => ({
      alignSelf: "center",
      background: DC.white,
      color: DC.text3,
      fontSize: 11,
      fontWeight: 700,
      padding: "4px 14px",
      borderRadius: 14,
      boxShadow: "0 1px 3px rgba(0,0,0,0.08)"
    }),
    loadOlderBtn: DC => ({
      alignSelf: "center",
      background: DC.white,
      color: DC.primary,
      border: `1px solid ${DC.border}`,
      fontSize: 12,
      fontWeight: 700,
      padding: "7px 18px",
      borderRadius: 16,
      cursor: "pointer",
      fontFamily: "inherit"
    }),
    listingBar: DC => ({
      display: "flex",
      alignItems: "center",
      gap: 10,
      padding: "8px 16px",
      background: DC.white,
      borderBottom: `1px solid ${DC.border}`,
      cursor: "pointer",
      flexShrink: 0
    }),
    listingThumb: DC => ({
      width: 42,
      height: 42,
      borderRadius: 8,
      objectFit: "cover",
      flexShrink: 0,
      background: DC.primarySoft
    }),
    listingTitle: DC => ({
      fontSize: 13,
      fontWeight: 700,
      color: DC.text,
      whiteSpace: "nowrap",
      overflow: "hidden",
      textOverflow: "ellipsis"
    }),
    listingSub: DC => ({
      fontSize: 11,
      color: DC.text3
    }),
    quickWrap: DC => ({
      display: "flex",
      gap: 8,
      padding: "8px 16px 0",
      overflowX: "auto",
      background: DC.white,
      flexShrink: 0
    }),
    quickChip: DC => ({
      flexShrink: 0,
      padding: "7px 14px",
      borderRadius: 18,
      border: `1.5px solid ${DC.primary}`,
      background: "none",
      color: DC.primary,
      fontSize: 12,
      fontWeight: 700,
      cursor: "pointer",
      fontFamily: "inherit",
      whiteSpace: "nowrap"
    }),
    attachBtn: DC => ({
      width: 44,
      height: 44,
      borderRadius: "50%",
      border: `1.5px solid ${DC.border}`,
      background: DC.bg,
      fontSize: 18,
      cursor: "pointer",
      flexShrink: 0
    }),
    typing: DC => ({
      alignSelf: "flex-end",
      background: DC.white,
      color: DC.text3,
      fontSize: 12,
      fontWeight: 700,
      padding: "8px 14px",
      borderRadius: "18px 18px 4px 18px",
      boxShadow: "0 1px 4px rgba(0,0,0,0.08)"
    }),
    retryBtn: DC => ({
      background: "none",
      border: "none",
      color: DC.danger,
      fontWeight: 800,
      cursor: "pointer",
      fontFamily: "inherit",
      fontSize: 11,
      padding: 0,
      textDecoration: "underline"
    }),
    editReplyInput: DC => ({
      flex: 1,
      padding: "10px 12px",
      borderRadius: 10,
      border: `1.5px solid ${DC.border}`,
      background: DC.bg,
      color: DC.text,
      fontSize: 14,
      fontFamily: "inherit",
      minWidth: 0
    })
  };
  useEffect(() => {
    if (!user?.id || !otherUserId) {
      setHasReported(false);
      return;
    }
    try {
      setHasReported(localStorage.getItem(reportStorageKey(user.id, "chat", conv?.id || otherUserId)) === "1");
    } catch {
      setHasReported(false);
    }
  }, [user?.id, otherUserId, conv?.id]);
  useEffect(() => {
    setQuickReplies(loadQuickReplies(user?.id));
  }, [user?.id]);
  useEffect(() => {
    let active = true;
    if (!conv?.listing_id) {
      setListingPreview(null);
      return;
    }
    fetchListingDetail(conv.listing_id).then(data => {
      if (active && data) setListingPreview(data);
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, [conv?.listing_id]);
  const closeMenu = () => setShowMenu(false);
  const deleteConv = async () => {
    setConfirmDeleteConv(false);
    const ok = await deleteConversationAndLeave();
    if (ok) setPage("messages");
  };
  const blockUserHandler = async () => {
    closeMenu();
    if (!user?.id || !otherUserId) return;
    const ok = await blockUser(user.id, otherUserId);
    if (ok) {
      setBlocked(true);
      showToast("✅ تم حظر المستخدم");
    } else {
      showToast("⚠️ تعذر حظر المستخدم — حاول مجدداً");
    }
  };
  const unblockUserHandler = async () => {
    closeMenu();
    if (!user?.id || !otherUserId) return;
    const ok = await unblockUser(user.id, otherUserId);
    if (ok) {
      setBlocked(false);
      showToast("✅ تم فك الحظر");
    } else {
      showToast("⚠️ تعذر فك الحظر — حاول مجدداً");
    }
  };
  const reportUser = () => {
    if (user?.isSuspended) {
      showToast("🚫 حسابك موقوف");
      return;
    }
    if (hasReported) {
      showToast("🛡️ أرسلت بلاغًا مسبقًا");
      closeMenu();
      return;
    }
    closeMenu();
    setShowReport(true);
  };
  const handleSend = async (rawText) => {
    const content = (rawText ?? text).trim();
    if (!content) return;
    if (rawText === undefined) setText("");
    const result = await sendMessage(content);
    if (!result?.ok && rawText === undefined) {
      setText(current => current || content);
    }
  };
  const copyMessage = async message => {
    const value = message.imageUrl && !message.text ? message.imageUrl : message.text;
    try {
      await navigator.clipboard.writeText(value || "");
      showToast("✅ تم نسخ الرسالة");
    } catch {
      showToast("⚠️ تعذر النسخ");
    }
    setSelectedMsg(null);
  };
  const saveQuickReplies = next => {
    const cleaned = next.map(item => item.trim()).filter(Boolean).slice(0, 12);
    setQuickReplies(cleaned.length ? cleaned : DEFAULT_QUICK_REPLIES);
    try {
      localStorage.setItem(quickRepliesKey(user?.id), JSON.stringify(cleaned));
    } catch {}
  };
  // إبقاء التمرير أسفل عند وصول رسائل جديدة، والحفاظ على الموضع عند تحميل الأقدم.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (prevScrollHeightRef.current !== null) {
      el.scrollTop += el.scrollHeight - prevScrollHeightRef.current;
      prevScrollHeightRef.current = null;
      return;
    }
    if (stickToBottomRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, otherTyping]);
  useEffect(() => {
    fetchBannedWords().then(words => setBannedWords(words || []));
  }, []);
  useEffect(() => {
    if (!user?.id || !otherUserId) {
      setBlocked(false);
      return;
    }
    let active = true;
    isUserBlocked(user.id, otherUserId).then(b => {
      if (active) setBlocked(b);
    });
    return () => {
      active = false;
    };
  }, [otherUserId, user?.id]);
  if (!conv) return <div style={sx.s1}>اختر محادثة</div>;
  const listingTitle = listingPreview?.title || conv?.property || "";
  const listingImage = listingPreview?.photo || listingPreview?.images?.[0] || null;
  const listingPrice = listingPreview?.price
    ? `${Number(listingPreview.price).toLocaleString("ar")} ${listingPreview.currency === "SYP" ? "ل.س" : "$"}`
    : "";
  return <div style={sx.s2(DC)}>
      {toast && <div style={sx.s3}>
          {toast}
        </div>}
      <div style={sx.s4(DC)}>
        <button onClick={() => setPage("messages")} style={sx.s5}>→</button>
        <div onClick={() => {
        if (setSeller && otherUserId) {
          setSeller({
            user_id: otherUserId,
            sellerId: otherUserId,
            name: conv?.name,
            sellerName: conv?.name,
            init: (conv?.name || "م")[0],
            prevPage: "chat"
          });
          setPage("sellerProfile");
        }
      }} style={sx.s6}>
          <div style={sx.s7}>{(conv?.name || "م")[0]}</div>
          <div style={{ minWidth: 0 }}>
            <div style={sx.s8}>{conv?.name || "محادثة"}</div>
            {otherTyping ? <div style={sx.s9}>يكتب الآن…</div> : conv?.property && <div style={sx.s9}>{"🏠"}{conv.property}</div>}
          </div>
        </div>
        <div style={sx.s10}>
          <button onClick={() => setShowMenu(value => !value)} style={sx.s11}>⋮</button>
          {showMenu && <div style={sx.s12(DC)}>
              <button onClick={() => {
              closeMenu();
              setConfirmDeleteConv(true);
            }} style={sx.s13(DC)}>{"🗑️ حذف المحادثة"}</button>
              <button onClick={reportUser} style={sx.s14(hasReported, DC)}>{hasReported ? "🛡️ تم الإبلاغ على المحادثة مسبقًا" : "🚩 إبلاغ عن المحادثة"}</button>
              <button onClick={() => {
              closeMenu();
              setEditingReplies(true);
            }} style={sx.s16(DC)}>{"⚡ تعديل الردود السريعة"}</button>
              {blocked ? <button onClick={unblockUserHandler} style={sx.s15(DC)}>{"✅ فك حظر المستخدم"}</button> : <button onClick={blockUserHandler} style={sx.s16(DC)}>{"🚫 حظر المستخدم"}</button>}
            </div>}
        </div>
      </div>
      {showMenu && <div onClick={closeMenu} style={sx.s17} />}
      {conv?.listing_id && listingTitle && <div onClick={() => {
        if (listingPreview && openDetail) openDetail(listingPreview, "chat");
      }} style={sx.listingBar(DC)}>
          {listingImage ? <img src={listingImage} alt="" style={sx.listingThumb(DC)} /> : <div style={{ ...sx.listingThumb(DC), display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>🏠</div>}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={sx.listingTitle(DC)}>{listingTitle}</div>
            <div style={sx.listingSub(DC)}>{listingPrice ? `${listingPrice} — ` : ""}اضغط لفتح الإعلان</div>
          </div>
          <span style={{ color: DC.text3 }}>‹</span>
        </div>}
      <div ref={scrollRef} onScroll={e => {
        const el = e.currentTarget;
        stickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
      }} style={sx.s18}>
        {loading && messages.length === 0 && <div style={sx.s19(DC)}>جاري التحميل...</div>}
        {!loading && loadError && messages.length === 0 && <div style={sx.s19(DC)}>
            <div>{loadError}</div>
            <button onClick={() => reloadMessages()} style={{ ...sx.loadOlderBtn(DC), marginTop: 12 }}>إعادة المحاولة</button>
          </div>}
        {!loading && !loadError && messages.length === 0 && <div style={sx.s19(DC)}>
            <div style={{ fontSize: 36, marginBottom: 8 }}>💬</div>
            ابدأ المحادثة برسالة أو اختر رداً سريعاً أسفل الشاشة
          </div>}
        {hasMoreOlder && messages.length > 0 && <button disabled={loadingOlder} onClick={() => {
          prevScrollHeightRef.current = scrollRef.current?.scrollHeight ?? null;
          loadOlderMessages();
        }} style={sx.loadOlderBtn(DC)}>{loadingOlder ? "جارٍ التحميل…" : "تحميل الرسائل الأقدم"}</button>}
        {groupedItems.map(item => {
        if (item.type === "day") {
          return <div key={item.key} style={sx.daySep(DC)}>{item.label}</div>;
        }
        const m = item.message;
        const bubbleSx = {
          s1: m => ({
            display: "flex",
            justifyContent: m.from === "me" ? "flex-start" : "flex-end"
          }),
          s2: (m, DC, C) => ({
            maxWidth: "75%",
            padding: m.imageUrl ? 6 : "10px 14px",
            borderRadius: m.from === "me" ? "18px 18px 18px 4px" : "18px 18px 4px 18px",
            background: m.from === "me" ? DC.white : DC.primaryStrong,
            color: m.from === "me" ? DC.text : "white",
            fontSize: 14,
            boxShadow: "0 1px 4px rgba(0,0,0,0.08)",
            userSelect: "none",
            opacity: m.pending ? 0.75 : 1,
            border: m.failed ? `1px solid ${DC.danger}` : "none",
            overflowWrap: "anywhere"
          }),
          s3: {
            fontSize: 10,
            background: "rgba(255,255,255,0.25)",
            borderRadius: 6,
            padding: "3px 7px",
            marginBottom: 5,
            display: "flex",
            alignItems: "center",
            gap: 4
          },
          s4: {
            opacity: 0.85
          },
          s5: m => ({
            fontSize: 10,
            opacity: 0.75,
            marginTop: 4,
            padding: m.imageUrl ? "0 8px 4px" : 0,
            textAlign: m.from === "me" ? "left" : "right",
            display: "flex",
            alignItems: "center",
            gap: 6,
            justifyContent: m.from === "me" ? "flex-start" : "flex-end"
          }),
          s6: {
            color: "#EF4444",
            opacity: 1
          },
          ticks: m => ({
            color: m.is_read ? "#38BDF8" : "inherit",
            fontWeight: 900,
            letterSpacing: -3
          })
        };
        return <div key={item.key} style={bubbleSx.s1(m)}>
            <div onContextMenu={e => {
            e.preventDefault();
            if (!m.pending) setSelectedMsg(m);
          }} onTouchStart={() => {
            if (m.pending) return;
            clearTimeout(longPressTimerRef.current);
            longPressTimerRef.current = setTimeout(() => setSelectedMsg(m), 500);
          }} onTouchEnd={() => clearTimeout(longPressTimerRef.current)} onTouchCancel={() => clearTimeout(longPressTimerRef.current)} style={bubbleSx.s2(m, DC, C)}>
              {m.imageUrl ? <img src={m.imageUrl} alt="صورة مرسلة" onClick={() => window.open(m.imageUrl, "_blank", "noopener,noreferrer")} style={{ width: "100%", maxWidth: 240, borderRadius: 12, display: "block", cursor: "pointer" }} /> : m.text?.startsWith("↩️ رد على حالتك:") ? <div>
                  <div style={bubbleSx.s3}>
                    <span>{"📸"}</span>
                    <span style={bubbleSx.s4}>رد على حالة</span>
                  </div>
                  <div>{m.text.replace(/↩️ رد على حالتك: [^—]+ — /, "")}</div>
                </div> : <div>{m.text}</div>}
              <div style={bubbleSx.s5(m)}>
                {m.pending && <span>جارٍ الإرسال…</span>}
                {m.failed && <span style={bubbleSx.s6}>فشل الإرسال{m.text ? <> — <button onClick={() => retryMessage(m)} style={sx.retryBtn(DC)}>إعادة الإرسال</button></> : ""}</span>}
                <span>{m.time}</span>
                {m.from === "me" && !m.pending && !m.failed && <span style={bubbleSx.ticks(m)} title={m.is_read ? "قُرئت" : "أُرسلت"}>{m.is_read ? "✓✓" : "✓"}</span>}
              </div>
            </div>
          </div>;
      })}
        {otherTyping && <div style={sx.typing(DC)}>يكتب الآن…</div>}
        <div ref={bottomRef} />
      </div>
      {!blocked && quickReplies.length > 0 && <div style={sx.quickWrap(DC)}>
          {quickReplies.map(reply => <button key={reply} onClick={() => handleSend(reply)} style={sx.quickChip(DC)}>{reply}</button>)}
        </div>}
      <div style={sx.s20(DC)}>
        {blocked ? <div style={sx.s21(DC)}>{"🚫 حظرت هذا المستخدم —"}{""}
              <button onClick={unblockUserHandler} style={sx.s22(DC)}>فك الحظر</button>
            </div> : <>
              {warnMsg && <div style={sx.s23(DC)}>
                  {warnMsg}
                </div>}
              <input ref={fileInputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={e => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) sendImage(file);
          }} />
              <button onClick={() => fileInputRef.current?.click()} title="إرسال صورة" style={sx.attachBtn(DC)}>📷</button>
              <input value={text} maxLength={MAX_MESSAGE_LENGTH} onChange={e => {
            setText(e.target.value);
            if (e.target.value.trim()) notifyTyping();
          }} onKeyDown={e => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            handleSend();
          }
        }} placeholder="اكتب رسالة..." style={sx.s24(DC)} />
              <button onClick={() => handleSend()} style={sx.s25(text, DC)}>↑</button>
            </>}
      </div>
      {selectedMsg && <div style={sx.s26} onClick={() => setSelectedMsg(null)}>
          <div style={sx.s27(DC)} onClick={e => e.stopPropagation()}>
            <div style={sx.s28(DC)}>خيارات الرسالة</div>
            <button onClick={() => copyMessage(selectedMsg)} style={sx.optionBtn(DC)}>{"📋 نسخ الرسالة"}</button>
            {selectedMsg.failed && selectedMsg.text && <button onClick={() => {
            const target = selectedMsg;
            setSelectedMsg(null);
            retryMessage(target);
          }} style={sx.optionBtn(DC)}>{"🔁 إعادة إرسال الرسالة"}</button>}
            {selectedMsg.from === "me" && !selectedMsg.pending && <button onClick={async () => {
            const ok = await deleteMessageById(selectedMsg.id);
            if (ok) setSelectedMsg(null);
          }} style={sx.s29(DC)}>{"🗑️ حذف الرسالة"}</button>}
            <button onClick={() => setSelectedMsg(null)} style={sx.s30(DC)}>إلغاء</button>
          </div>
        </div>}
      {confirmDeleteConv && <div style={sx.s26} onClick={() => setConfirmDeleteConv(false)}>
          <div style={sx.s27(DC)} onClick={e => e.stopPropagation()}>
            <div style={sx.s28(DC)}>حذف المحادثة مع {conv?.name || "المستخدم"}؟</div>
            <div style={sx.sheetSub(DC)}>ستختفي من قائمتك فقط، وتبقى عند الطرف الآخر. تظهر مجدداً إن وصلك منها رسالة جديدة.</div>
            <button onClick={deleteConv} style={sx.s29(DC)}>{"🗑️ نعم، احذفها من قائمتي"}</button>
            <button onClick={() => setConfirmDeleteConv(false)} style={sx.s30(DC)}>إلغاء</button>
          </div>
        </div>}
      {editingReplies && <div style={sx.s26} onClick={() => setEditingReplies(false)}>
          <div style={sx.s27(DC)} onClick={e => e.stopPropagation()}>
            <div style={sx.s28(DC)}>⚡ الردود السريعة</div>
            <div style={sx.sheetSub(DC)}>عدّل الردود أو احذفها أو أضف رداً جديداً — تُحفظ على جهازك.</div>
            {quickReplies.map((reply, index) => <div key={index} style={{ display: "flex", gap: 8, marginBottom: 10 }}>
                <input value={reply} onChange={e => {
              const next = [...quickReplies];
              next[index] = e.target.value;
              setQuickReplies(next);
            }} style={sx.editReplyInput(DC)} />
                <button onClick={() => setQuickReplies(quickReplies.filter((_, i) => i !== index))} style={{ background: DC.dangerSoft, border: "none", borderRadius: 10, padding: "0 14px", cursor: "pointer", fontSize: 15 }}>🗑️</button>
              </div>)}
            {quickReplies.length < 12 && <button onClick={() => setQuickReplies([...quickReplies, ""])} style={sx.optionBtn(DC)}>{"➕ إضافة رد سريع"}</button>}
            <button onClick={() => {
            saveQuickReplies(quickReplies);
            setEditingReplies(false);
            showToast("✅ تم حفظ الردود السريعة");
          }} style={{ ...sx.optionBtn(DC), background: DC.primaryStrong, color: "white", textAlign: "center" }}>حفظ</button>
            <button onClick={() => {
            setQuickReplies(loadQuickReplies(user?.id));
            setEditingReplies(false);
          }} style={sx.s30(DC)}>إلغاء</button>
          </div>
        </div>}
      {showReport && <ReportModal itemId={otherUserId} itemType="chat" itemTitle={conv?.otherName || conv?.name || ""} conversationId={conv?.id || null} onClose={() => setShowReport(false)} onReported={() => {
      setHasReported(true);
      try {
        localStorage.setItem(reportStorageKey(user?.id, "chat", conv?.id || otherUserId), "1");
      } catch {}
    }} />}
    </div>;
}
export default ChatPage;
