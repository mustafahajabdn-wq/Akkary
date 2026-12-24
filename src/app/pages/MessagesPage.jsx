import React, { useMemo, useState } from "react";
import { C } from "../../shared/constants/colors.js";
import { SwipeableConvItem } from "../components/common/SwipeableConvItem.jsx";
import { useConversations } from "../hooks/useMessaging.js";
import { filterConversations, sortConversations } from "../services/messagingUtils.js";

// تثبيت وكتم المحادثات تفضيلات محلية على الجهاز — بلا أعمدة جديدة في القاعدة.
function loadIdSet(key) {
  try {
    return new Set(JSON.parse(localStorage.getItem(key) || "[]"));
  } catch {
    return new Set();
  }
}
function saveIdSet(key, set) {
  try {
    localStorage.setItem(key, JSON.stringify([...set]));
  } catch {}
}

function MessagesPage({
  setPage,
  setChat,
  setSeller,
  DC = C,
  user
}) {
  const {
    conversations: convs,
    loading,
    error,
    reloadConversations,
    openConversation,
    deleteConversationById
  } = useConversations(user?.id);
  const [query, setQuery] = useState("");
  const [optionsConv, setOptionsConv] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const pinnedKey = `pinned_conversations:${user?.id || ""}`;
  const mutedKey = `muted_conversations:${user?.id || ""}`;
  const [pinned, setPinned] = useState(() => loadIdSet(pinnedKey));
  const [muted, setMuted] = useState(() => loadIdSet(mutedKey));

  const visibleConvs = useMemo(
    () => sortConversations(filterConversations(convs, query), pinned),
    [convs, query, pinned]
  );

  const toggleInSet = (set, setSet, key, id) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSet(next);
    saveIdSet(key, next);
  };

  const openSellerProfile = conversation => {
    setSeller?.({
      sellerId: conversation.sellerId,
      sellerName: conversation.name,
      seller: conversation.name,
      user_id: conversation.sellerId,
      prevPage: "messages"
    });
    setPage("sellerProfile");
  };
  const sx = {
    s1: DC => ({
      background: DC.bg,
      minHeight: "100vh",
      paddingBottom: 80,
      fontFamily: "Tajawal, sans-serif",
      direction: "rtl"
    }),
    s2: C => ({
      background: C.primary,
      padding: "48px 16px 16px",
      color: "white"
    }),
    s3: {
      fontSize: 20,
      fontWeight: 900
    },
    s4: DC => ({
      textAlign: "center",
      padding: 40,
      color: DC.text3
    }),
    s5: DC => ({
      textAlign: "center",
      padding: 60,
      color: DC.text3
    }),
    s6: {
      fontSize: 40,
      marginBottom: 12
    },
    s7: {
      fontWeight: 700
    },
    s8: {
      fontSize: 13,
      marginTop: 6
    },
    searchWrap: {
      padding: "12px 16px 4px"
    },
    searchInput: DC => ({
      width: "100%",
      boxSizing: "border-box",
      padding: "11px 14px",
      borderRadius: 22,
      border: `1.5px solid ${DC.border}`,
      fontSize: 14,
      fontFamily: "inherit",
      background: DC.white,
      color: DC.text,
      outline: "none"
    }),
    retryBtn: C => ({
      marginTop: 14,
      padding: "10px 22px",
      borderRadius: 20,
      border: "none",
      background: C.primary,
      color: "white",
      fontWeight: 700,
      fontSize: 14,
      cursor: "pointer",
      fontFamily: "inherit"
    }),
    overlay: {
      position: "fixed",
      inset: 0,
      zIndex: 9999,
      display: "flex",
      alignItems: "flex-end",
      background: "rgba(0,0,0,0.4)"
    },
    sheet: {
      width: "100%",
      maxWidth: 430,
      margin: "0 auto",
      background: "white",
      borderRadius: "16px 16px 0 0",
      padding: "20px 16px 32px",
      direction: "rtl"
    },
    sheetTitle: {
      fontWeight: 700,
      fontSize: 15,
      marginBottom: 6,
      color: "#1a1a1a",
      textAlign: "center"
    },
    sheetSub: {
      fontSize: 12,
      color: "#666",
      textAlign: "center",
      marginBottom: 16,
      lineHeight: 1.7
    },
    optionBtn: {
      width: "100%",
      padding: "14px",
      background: "#f5f5f5",
      border: "none",
      borderRadius: 12,
      fontSize: 15,
      fontWeight: 700,
      cursor: "pointer",
      fontFamily: "inherit",
      color: "#1a1a1a",
      marginBottom: 10,
      textAlign: "right"
    },
    dangerBtn: {
      width: "100%",
      padding: "14px",
      background: "#FEE2E2",
      border: "none",
      borderRadius: 12,
      color: "#EF4444",
      fontSize: 15,
      fontWeight: 700,
      cursor: "pointer",
      fontFamily: "inherit",
      marginBottom: 10
    },
    cancelBtn: {
      width: "100%",
      padding: "14px",
      background: "#f5f5f5",
      border: "none",
      borderRadius: 12,
      fontSize: 15,
      fontWeight: 700,
      cursor: "pointer",
      fontFamily: "inherit",
      color: "#666"
    }
  };
  return <div style={sx.s1(DC)}>
      <div style={sx.s2(C)}>
        <div style={sx.s3}>{"الرسائل 💬"}</div>
      </div>
      <div style={sx.searchWrap}>
        <input value={query} onChange={e => setQuery(e.target.value)} placeholder="🔍 ابحث في المحادثات بالاسم أو الرسالة أو الإعلان" style={sx.searchInput(DC)} />
      </div>
      {loading && convs.length === 0 && <div style={sx.s4(DC)}>جاري التحميل...</div>}
      {!loading && error && convs.length === 0 && <div style={sx.s5(DC)}>
          <div style={sx.s6}>{"⚠️"}</div>
          <div style={sx.s7}>{error}</div>
          <button onClick={() => reloadConversations()} style={sx.retryBtn(C)}>إعادة المحاولة</button>
        </div>}
      {!loading && !error && convs.length === 0 && <div style={sx.s5(DC)}>
          <div style={sx.s6}>{"💬"}</div>
          <div style={sx.s7}>لا توجد رسائل بعد</div>
          <div style={sx.s8}>تواصل مع البائعين من صفحة الإعلان</div>
        </div>}
      {!loading && convs.length > 0 && visibleConvs.length === 0 && <div style={sx.s5(DC)}>
          <div style={sx.s6}>{"🔍"}</div>
          <div style={sx.s7}>لا توجد محادثات مطابقة لبحثك</div>
        </div>}
      {visibleConvs.map(c => {
      const rowSx = {
        s1: {
          position: "relative"
        },
        s2: C => ({
          width: 46,
          height: 46,
          borderRadius: "50%",
          background: C.primary,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "white",
          fontSize: 16,
          fontWeight: 700
        }),
        s3: {
          position: "absolute",
          bottom: 1,
          right: 1,
          width: 10,
          height: 10,
          borderRadius: "50%",
          background: "#22C55E",
          border: "2px solid white"
        }
      };
      return <SwipeableConvItem key={c.id} c={c} DC={DC} setChat={setChat} setPage={setPage} pinned={pinned.has(c.id)} muted={muted.has(c.id)} onOpen={conversation => openConversation(conversation, setChat, setPage)} onDelete={() => setConfirmDelete(c)} onLongPress={setOptionsConv} onAvatarClick={openSellerProfile}>
          {/* الصورة — الضغط عليها يفتح البروفايل */}
          <div style={rowSx.s1}>
            <div style={rowSx.s2(C)}>{c.init}</div>
            {c.online && <div style={rowSx.s3} />}
          </div>
        </SwipeableConvItem>;
    })}
      {optionsConv && <div style={sx.overlay} onClick={() => setOptionsConv(null)}>
          <div style={sx.sheet} onClick={e => e.stopPropagation()}>
            <div style={sx.sheetTitle}>{optionsConv.name}</div>
            <div style={sx.sheetSub}>خيارات المحادثة</div>
            <button onClick={() => {
            toggleInSet(pinned, setPinned, pinnedKey, optionsConv.id);
            setOptionsConv(null);
          }} style={sx.optionBtn}>{pinned.has(optionsConv.id) ? "📌 إلغاء التثبيت" : "📌 تثبيت المحادثة"}</button>
            <button onClick={() => {
            toggleInSet(muted, setMuted, mutedKey, optionsConv.id);
            setOptionsConv(null);
          }} style={sx.optionBtn}>{muted.has(optionsConv.id) ? "🔔 إلغاء الكتم" : "🔕 كتم إشعارات المحادثة"}</button>
            <button onClick={() => {
            setConfirmDelete(optionsConv);
            setOptionsConv(null);
          }} style={sx.dangerBtn}>{"🗑️ حذف المحادثة من قائمتك"}</button>
            <button onClick={() => setOptionsConv(null)} style={sx.cancelBtn}>إلغاء</button>
          </div>
        </div>}
      {confirmDelete && <div style={sx.overlay} onClick={() => setConfirmDelete(null)}>
          <div style={sx.sheet} onClick={e => e.stopPropagation()}>
            <div style={sx.sheetTitle}>حذف المحادثة مع {confirmDelete.name}؟</div>
            <div style={sx.sheetSub}>ستختفي من قائمتك فقط، وتبقى عند الطرف الآخر. تظهر مجدداً إن وصلك منها رسالة جديدة.</div>
            <button onClick={async () => {
            const target = confirmDelete;
            setConfirmDelete(null);
            await deleteConversationById(target.id);
          }} style={sx.dangerBtn}>{"🗑️ نعم، احذفها من قائمتي"}</button>
            <button onClick={() => setConfirmDelete(null)} style={sx.cancelBtn}>إلغاء</button>
          </div>
        </div>}
    </div>;
}
export default MessagesPage;
