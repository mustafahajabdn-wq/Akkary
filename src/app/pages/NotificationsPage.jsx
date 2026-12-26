import { BackButton } from "../../shared/components/common/BackButton.jsx";
import React, { useState, useEffect, useCallback, useRef } from "react";
import { C } from "../../shared/constants/colors.js";
import { getCurrentUserId } from "../services/authService.js";
import { fetchUnreadNotificationsCount, listNotificationsWithContext, subscribeToNotificationChanges, deleteNotification, deleteAllNotifications, markNotificationRead, markAllNotificationsRead } from "../services/notificationService.js";
import { fetchListingDetail } from "../services/listingService.js";
function NotificationsPage({
  setPage,
  DC = C,
  user,
  setChat,
  setUnreadNotifs,
  openDetail
}) {
  const PAGE_SIZE = 50;
  const [notifs, setNotifs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [exactUnreadCount, setExactUnreadCount] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [filter, setFilter] = useState("all");
  const loadedCountRef = useRef(0);
  const syncUnreadCount = useCallback(async uid => {
    const targetUid = uid || user?.id;
    if (!targetUid) return null;
    const count = await fetchUnreadNotificationsCount(targetUid);
    if (count !== null && count !== undefined) {
      setExactUnreadCount(count);
      if (setUnreadNotifs) setUnreadNotifs(count);
    }
    return count;
  }, [setUnreadNotifs, user?.id]);
  const sx = {
    s1: DC => ({
      background: DC.bg,
      minHeight: "100vh",
      fontFamily: "Tajawal,sans-serif",
      direction: "rtl"
    }),
    s2: C => ({
      background: C.primary,
      padding: "48px 16px 14px",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between"
    }),
    s3: {
      color: "white",
      fontSize: 18,
      fontWeight: 800
    },
    s4: {
      background: "#EF4444",
      borderRadius: 20,
      fontSize: 11,
      padding: "1px 8px",
      marginRight: 4
    },
    s5: {
      background: "none",
      border: "none",
      color: "rgba(255,255,255,0.7)",
      fontSize: 12,
      cursor: "pointer"
    },
    s6: {
      width: 50
    },
    s7: {
      display: "flex",
      gap: 6,
      padding: "10px 14px",
      overflowX: "auto"
    },
    s8: {
      paddingBottom: 90
    },
    s9: DC => ({
      textAlign: "center",
      padding: 60,
      color: DC.text3,
      fontSize: 13
    }),
    s10: DC => ({
      textAlign: "center",
      padding: 80,
      color: DC.text3
    }),
    s11: {
      fontSize: 48,
      marginBottom: 10
    },
    s12: {
      fontSize: 15,
      fontWeight: 700
    },
    error: {
      margin: "10px 14px 0",
      padding: "10px 12px",
      borderRadius: 12,
      background: "#FEF2F2",
      border: "1px solid #FECACA",
      color: "#991B1B",
      fontSize: 12,
      fontWeight: 700,
      lineHeight: 1.7,
      textAlign: "center"
    },
    loadMore: DC => ({
      display: "block",
      margin: "16px auto 4px",
      padding: "10px 22px",
      borderRadius: 999,
      border: `1.5px solid ${DC.border}`,
      background: DC.white,
      color: DC.text,
      fontSize: 13,
      fontWeight: 800,
      cursor: "pointer",
      fontFamily: "inherit"
    })
  };
  const loadPage = useCallback(async ({ append = false, silent = false } = {}) => {
    const uid = user?.id || (await getCurrentUserId());
    if (!uid) {
      setNotifs([]);
      loadedCountRef.current = 0;
      setHasMore(false);
      setExactUnreadCount(0);
      setLoading(false);
      if (setUnreadNotifs) setUnreadNotifs(0);
      return;
    }
    if (append) setLoadingMore(true);
    else if (!silent) setLoading(true);
    const offset = append ? loadedCountRef.current : 0;
    const limit = append ? PAGE_SIZE : Math.max(PAGE_SIZE, loadedCountRef.current || PAGE_SIZE);
    const result = await listNotificationsWithContext(uid, { limit, offset });
    if (append) setLoadingMore(false);
    else setLoading(false);
    if (result.error && !result.notifications.length) {
      // لا نمسح قائمة معروضة ولا ندّعي أن الصندوق فارغ عند فشل الجلب.
      setErrorMessage("تعذر تحميل الإشعارات الآن. إشعاراتك لم تُحذف؛ حاول مرة أخرى.");
      return;
    }
    setErrorMessage(result.error ? "تعذر تحميل بعض تفاصيل المحادثات، لكن الإشعارات ظاهرة." : "");
    setHasMore(!!result.hasMore);
    if (append) {
      setNotifs(prev => {
        const seen = new Set(prev.map(n => String(n.id)));
        const next = [...prev, ...result.notifications.filter(n => !seen.has(String(n.id)))];
        loadedCountRef.current = next.length;
        return next;
      });
    } else {
      loadedCountRef.current = result.notifications.length;
      setNotifs(result.notifications);
    }
    await syncUnreadCount(uid);
  }, [setUnreadNotifs, syncUnreadCount, user?.id]);

  useEffect(() => {
    let active = true;
    loadedCountRef.current = 0;
    setNotifs([]);
    setExactUnreadCount(null);
    setErrorMessage("");
    loadPage();
    const uidPromise = user?.id ? Promise.resolve(user.id) : getCurrentUserId();
    let unsubscribe = () => {};
    uidPromise.then(uid => {
      if (!uid || !active) return;
      unsubscribe = subscribeToNotificationChanges(uid, () => {
        if (active) loadPage({ silent: true });
      });
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [user?.id, loadPage]);
  const unreadCount = exactUnreadCount ?? notifs.filter(n => !n.read).length;
  const filtered = filter === "unread" ? notifs.filter(n => !n.read) : filter === "messages" ? notifs.filter(n => n.type === "message" || n.type === "support") : filter === "question" ? notifs.filter(n => n.type === "question" || n.type === "answer") : filter === "announcement" ? notifs.filter(n => n.type === "announcement" || n.type === "broadcast") : notifs;
  const deleteNotif = async id => {
    const removed = notifs.find(n => n.id === id);
    const removedIndex = notifs.findIndex(n => n.id === id);
    setNotifs(prev => prev.filter(n => n.id !== id));
    loadedCountRef.current = Math.max(0, loadedCountRef.current - 1);
    const uid = user?.id || (await getCurrentUserId());
    const { error } = await deleteNotification(id, uid);
    if (error) {
      if (removed) {
        setNotifs(prev => {
          if (prev.some(n => n.id === id)) return prev;
          const next = [...prev];
          next.splice(Math.min(removedIndex, next.length), 0, removed);
          loadedCountRef.current = next.length;
          return next;
        });
      }
      setErrorMessage("تعذر حذف الإشعار؛ لم يُحذف.");
      return;
    }
    setErrorMessage("");
    await syncUnreadCount(uid);
  };
  const deleteAll = async () => {
    const uid = user?.id || (await getCurrentUserId());
    if (!uid) return;
    if (!window.confirm("حذف كل الإشعارات نهائياً؟")) return;
    const { error } = await deleteAllNotifications(uid);
    if (error) {
      setErrorMessage("تعذر حذف كل الإشعارات؛ لم تُحذف.");
      return;
    }
    setNotifs([]);
    loadedCountRef.current = 0;
    setHasMore(false);
    setExactUnreadCount(0);
    setErrorMessage("");
    if (setUnreadNotifs) setUnreadNotifs(0);
  };
  const markAllRead = async () => {
    const uid = user?.id || (await getCurrentUserId());
    if (!uid) return;
    const { error } = await markAllNotificationsRead(uid);
    if (error) {
      setErrorMessage("تعذر تعليم كل الإشعارات كمقروءة.");
      return;
    }
    setNotifs(prev => prev.map(n => ({ ...n, read: true })));
    setExactUnreadCount(0);
    setErrorMessage("");
    if (setUnreadNotifs) setUnreadNotifs(0);
  };
  const notifIcon = type => {
    if (type === "question") return "❓";
    if (type === "answer") return "✅";
    if (type === "announcement" || type === "broadcast") return "📣";
    if (type === "message") return "💬";
    if (type === "support") return "🎧";
    if (type === "story") return "📸";
    if (type === "listing_match" || type === "saved_search") return "🏠";
    if (type === "ad_approved") return "✅";
    if (type === "ad_rejected") return "❌";
    return "🔔";
  };
  const markRead = async id => {
    const target = notifs.find(n => n.id === id);
    if (!target || target.read) return true;
    setNotifs(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
    const uid = user?.id || (await getCurrentUserId());
    const { error } = await markNotificationRead(id, uid);
    if (error) {
      setNotifs(prev => prev.map(n => n.id === id ? { ...n, read: false } : n));
      setErrorMessage("تعذر تعليم الإشعار كمقروء.");
      await syncUnreadCount(uid);
      return false;
    }
    await syncUnreadCount(uid);
    return true;
  };
  const openNotification = async n => {
    await markRead(n.id);
    const destination = n.destination || {};
    if (destination.kind === "support" || n.type === "support") {
      window.dispatchEvent(new CustomEvent("tabu:open-support"));
      return;
    }
    if (destination.kind === "story" || n.type === "story") {
      const authorId = destination.authorId || n.data?.story_author_id || n.data?.author_id;
      if (authorId) {
        try { sessionStorage.setItem("tabu_open_story_author", String(authorId)); } catch {}
        window.dispatchEvent(new CustomEvent("tabu:open-story", { detail: { authorId } }));
      }
      setPage("home");
      return;
    }
    if ((destination.kind === "chat" || n.type === "message") && n.conv && setChat) {
      setChat({ ...n.conv });
      setPage("chat");
      return;
    }
    const listingId = destination.listingId || n.listing_id;
    if (listingId && openDetail) {
      const data = await fetchListingDetail(listingId).catch(() => null);
      if (data) {
        openDetail({
          ...data,
          _scrollToQA: !!destination.scrollToQA || n.type === "question" || n.type === "answer"
        }, "notifications");
        return;
      }
      setErrorMessage("هذا الإعلان لم يعد متاحاً.");
      return;
    }
    if (destination.kind === "seller" && destination.sellerId) {
      window.location.assign(`/seller/${encodeURIComponent(destination.sellerId)}`);
      return;
    }
    if (destination.kind === "url" && destination.url) {
      window.location.assign(destination.url);
      return;
    }
    setPage(destination.page || (n.type === "message" ? "messages" : "notifications"));
  };
  return <div style={sx.s1(DC)}>
      <div style={sx.s2(C)}>
        <BackButton onPress={() => setPage("home")} />
        <div style={sx.s3}>
          الإشعارات {unreadCount > 0 && <span style={sx.s4}>{unreadCount}</span>}
        </div>
        {notifs.length > 0 ? <div style={{ display: "flex", gap: 10 }}>
          {unreadCount > 0 && <button onClick={markAllRead} style={sx.s5}>تعليم الكل مقروءاً</button>}
          <button onClick={deleteAll} style={sx.s5}>حذف الكل</button>
        </div> : <div style={sx.s6} />}
      </div>

      <div style={sx.s7}>
        {[["all", "الكل"], ["unread", "غير مقروء"], ["messages", "رسائل"], ["question", "أسئلة"], ["announcement", "إعلانات"]].map(([k, l]) => {
        const sx = {
          s1: (filter, k, C, DC) => ({
            flexShrink: 0,
            padding: "6px 14px",
            borderRadius: 20,
            border: "1.5px solid " + (filter === k ? C.primary : DC.border),
            background: filter === k ? "#E8F4F0" : DC.white,
            color: filter === k ? C.primary : DC.text3,
            fontSize: 12,
            fontWeight: filter === k ? 700 : 400,
            cursor: "pointer",
            fontFamily: "inherit"
          })
        };
        return <button key={k} onClick={() => setFilter(k)} style={sx.s1(filter, k, C, DC)}>
            {l}
          </button>;
      })}
      </div>

      {errorMessage && <div style={sx.error}>{errorMessage}</div>}
      <div style={sx.s8}>
        {loading && <div style={sx.s9(DC)}>جاري التحميل...</div>}
        {!loading && filtered.length === 0 && <div style={sx.s10(DC)}>
            <div style={sx.s11}>🔔</div>
            <div style={sx.s12}>{errorMessage && notifs.length === 0 ? "تعذر تحميل الإشعارات" : hasMore ? "لا نتائج في الجزء المحمّل — حمّل المزيد" : "لا توجد إشعارات"}</div>
          </div>}
        {filtered.map(n => {
        const sx = {
          s1: (DC, n) => ({
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "14px 16px",
            borderBottom: `1px solid ${DC.border}`,
            background: n.read ? DC.white : DC.isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
            cursor: "pointer"
          }),
          s2: {
            fontSize: 24,
            width: 36,
            textAlign: "center",
            flexShrink: 0
          },
          s3: {
            flex: 1,
            minWidth: 0
          },
          s4: (DC, n) => ({
            fontSize: 13,
            color: DC.text,
            fontWeight: n.read ? 400 : 700,
            lineHeight: 1.6
          }),
          s5: DC => ({
            fontSize: 11,
            color: DC.text3,
            marginTop: 3
          }),
          s6: DC => ({
            background: "none",
            border: "none",
            color: DC.text3,
            fontSize: 16,
            cursor: "pointer",
            padding: "2px 4px",
            flexShrink: 0
          })
        };
        return <div key={n.id} onClick={() => openNotification(n)} style={sx.s1(DC, n)}>
            <div style={sx.s2}>{notifIcon(n.type)}</div>
            <div style={sx.s3}>
              <div style={sx.s4(DC, n)}>{n.text}</div>
              <div style={sx.s5(DC)}>{n.time}</div>
            </div>
            <button onClick={async e => {
            e.stopPropagation();
            await deleteNotif(n.id);
          }} style={sx.s6(DC)}>🗑️</button>
          </div>;
      })}
        {hasMore && !loading && <button onClick={() => loadPage({ append: true })} disabled={loadingMore} style={sx.loadMore(DC)}>
            {loadingMore ? "جارٍ التحميل..." : "تحميل المزيد"}
          </button>}
      </div>
    </div>;
}
export default NotificationsPage;
