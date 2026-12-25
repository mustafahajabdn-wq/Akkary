import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import { adminFetchJson } from "../services/adminApi.js";
import { BackButton } from "../../shared/components/common/BackButton.jsx";
import { C } from "../../shared/constants/colors.js";
import { S } from "../../shared/styles/primitives.js";

// صفحة الدعم الفني للمدير الكامل: محادثات نافذة الموقع العائمة،
// منفصلة عن رسائل الزبون وصاحب الإعلان. فتح المحادثة يعلّمها
// مقروءة، والرد يصل الزائر في النافذة، والمسجل يصله إشعار أيضاً.
function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("ar-SY", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Damascus",
  });
}

function localPhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.startsWith("963")) return "0" + digits.slice(3);
  return phone || "";
}

function conversationName(conversation) {
  return (
    conversation?.visitor_name ||
    conversation?.profile_name ||
    (conversation?.user_id ? "مستخدم مسجل" : "زائر")
  );
}

function createClientId() {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `support-admin-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function AdminSupportPage({ setPage, DC, user }) {
  const [conversations, setConversations] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const selectedIdRef = useRef("");
  const messagesEndRef = useRef(null);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  const loadList = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const data = await adminFetchJson("/api/support-chat", { action: "admin_list" });
      setConversations(Array.isArray(data.conversations) ? data.conversations : []);
      if (!silent) setError("");
    } catch (e) {
      if (!silent) {
        setError(
          e?.message ||
            "تعذر تحميل محادثات الدعم. إن لم يُنشأ الجدول بعد، الصق ملف supabase/support_chat.sql في Supabase ثم حدّث."
        );
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  const loadThread = useCallback(async (id, { silent = false } = {}) => {
    if (!id) return;
    if (!silent) setLoadingThread(true);
    try {
      const data = await adminFetchJson("/api/support-chat", {
        action: "admin_load",
        conversation_id: id,
      });
      if (selectedIdRef.current !== id) return;
      setSelected(data.conversation || null);
      setMessages(Array.isArray(data.messages) ? data.messages : []);
      setConversations(current =>
        current.map(item =>
          item.id === id ? { ...item, ...(data.conversation || {}), unread_for_admin: 0 } : item
        )
      );
      if (!silent) setError("");
    } catch (e) {
      if (!silent) setError(e?.message || "تعذر تحميل المحادثة.");
    } finally {
      if (!silent) setLoadingThread(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role !== "admin") return undefined;
    loadList();
    const interval = window.setInterval(() => {
      loadList({ silent: true });
      if (selectedIdRef.current) loadThread(selectedIdRef.current, { silent: true });
    }, 10000);
    return () => window.clearInterval(interval);
  }, [loadList, loadThread, user?.role]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, selectedId]);

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    return conversations.filter(conversation => {
      if (filter === "unread" && !(conversation.unread_for_admin > 0)) return false;
      if (filter === "open" && conversation.status !== "open") return false;
      if (filter === "closed" && conversation.status !== "closed") return false;
      if (!text) return true;
      return [
        conversationName(conversation),
        conversation.contact_phone,
        conversation.profile_phone,
        conversation.last_message,
        conversation.page_url,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(text);
    });
  }, [conversations, filter, query]);

  const counts = useMemo(
    () => ({
      total: conversations.length,
      unread: conversations.reduce((sum, item) => sum + Number(item.unread_for_admin || 0), 0),
      open: conversations.filter(item => item.status === "open").length,
      closed: conversations.filter(item => item.status === "closed").length,
    }),
    [conversations]
  );

  if (user?.role !== "admin") return <Navigate to="/admin/dashboard" replace />;

  async function openConversation(conversation) {
    setSelectedId(conversation.id);
    selectedIdRef.current = conversation.id;
    setSelected(conversation);
    setMessages([]);
    setNotice("");
    await loadThread(conversation.id);
  }

  async function sendReply(event) {
    event?.preventDefault();
    const body = draft.trim();
    if (!selectedId || !body || sending) return;
    setSending(true);
    setError("");
    setNotice("");
    try {
      const data = await adminFetchJson("/api/support-chat", {
        action: "admin_reply",
        conversation_id: selectedId,
        message: body,
        client_id: createClientId(),
      });
      setDraft("");
      if (data.message) {
        setMessages(current =>
          current.some(item => item.id === data.message.id) ? current : [...current, data.message]
        );
      }
      if (data.conversation) {
        setSelected(data.conversation);
        setConversations(current =>
          current.map(item => (item.id === selectedId ? { ...item, ...data.conversation } : item))
        );
      }
      setNotice("تم إرسال الرد إلى نافذة الدعم.");
      loadList({ silent: true });
    } catch (e) {
      setError(e?.message || "تعذر إرسال الرد.");
    } finally {
      setSending(false);
    }
  }

  async function changeStatus(status) {
    if (!selectedId || sending) return;
    setSending(true);
    setError("");
    try {
      const data = await adminFetchJson("/api/support-chat", {
        action: "admin_status",
        conversation_id: selectedId,
        status,
      });
      if (data.conversation) {
        setSelected(data.conversation);
        setConversations(current =>
          current.map(item => (item.id === selectedId ? { ...item, ...data.conversation } : item))
        );
      }
      setNotice(status === "closed" ? "أُغلقت المحادثة." : "أُعيد فتح المحادثة.");
    } catch (e) {
      setError(e?.message || "تعذر تغيير حالة المحادثة.");
    } finally {
      setSending(false);
    }
  }

  const filterButton = active => ({
    border: `1px solid ${active ? C.primary : "#DDE8E1"}`,
    background: active ? C.primary : "#fff",
    color: active ? "#fff" : "#173B29",
    borderRadius: 999,
    padding: "7px 13px",
    fontFamily: "inherit",
    fontSize: 11,
    fontWeight: 900,
    cursor: "pointer",
  });

  return (
    <div style={S.pageShell(DC)}>
      <div style={S.primaryHero(C.primary)}>
        <div style={S.absTopRight14}>
          <BackButton onPress={() => setPage("adminDashboard")} />
        </div>
        <div style={{ ...S.relZ1, paddingTop: 14 }}>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,.72)", fontWeight: 800 }}>
            رسائل الزوار والمستخدمين من نافذة الموقع
          </div>
          <div style={{ fontSize: 21, color: "#fff", fontWeight: 900, marginTop: 5 }}>
            🎧 الدعم الفني
          </div>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,.78)", marginTop: 7 }}>
            افتح المحادثة ورد هنا؛ يصل الرد إلى نافذة الدعم، وإشعار للمسجل
          </div>
        </div>
      </div>

      <div style={{ padding: 14, paddingBottom: 90 }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4,minmax(0,1fr))",
            gap: 8,
            marginBottom: 12,
          }}
        >
          {[
            ["المحادثات", counts.total],
            ["غير المقروء", counts.unread],
            ["مفتوحة", counts.open],
            ["مغلقة", counts.closed],
          ].map(([label, value]) => (
            <div
              key={label}
              style={{ background: "#fff", border: "1px solid #DDE8E1", borderRadius: 12, padding: 10 }}
            >
              <div style={{ color: "#64748B", fontSize: 10, fontWeight: 700 }}>{label}</div>
              <div style={{ color: "#173B29", fontSize: 19, fontWeight: 900, marginTop: 4 }}>
                {loading ? "…" : value}
              </div>
            </div>
          ))}
        </div>

        {error && (
          <div
            role="alert"
            style={{
              background: "#FEF2F2",
              color: "#991B1B",
              border: "1px solid #FECACA",
              borderRadius: 12,
              padding: 12,
              fontSize: 12,
              lineHeight: 1.7,
              marginBottom: 10,
            }}
          >
            {error}
          </div>
        )}
        {notice && (
          <div
            role="status"
            style={{
              background: "#ECFDF5",
              color: "#065F46",
              border: "1px solid #A7F3D0",
              borderRadius: 12,
              padding: 12,
              fontSize: 12,
              marginBottom: 10,
            }}
          >
            {notice}
          </div>
        )}

        <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginBottom: 10 }}>
          {[
            ["all", "الكل"],
            ["unread", "غير المقروء"],
            ["open", "مفتوحة"],
            ["closed", "مغلقة"],
          ].map(([key, label]) => (
            <button key={key} type="button" onClick={() => setFilter(key)} style={filterButton(filter === key)}>
              {label}
            </button>
          ))}
          <button type="button" onClick={() => loadList()} style={filterButton(false)}>
            تحديث
          </button>
        </div>

        <input
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder="ابحث بالاسم أو الرقم أو نص الرسالة..."
          style={{
            width: "100%",
            boxSizing: "border-box",
            padding: 11,
            border: "1px solid #DDE8E1",
            borderRadius: 12,
            fontFamily: "inherit",
            fontSize: 16,
            background: "#fff",
            color: "#173B29",
            marginBottom: 12,
          }}
        />

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,340px),1fr))",
            gap: 12,
            alignItems: "start",
          }}
        >
          <div style={{ background: "#fff", border: "1px solid #DDE8E1", borderRadius: 16, overflow: "hidden" }}>
            {loading && <div style={{ padding: 22, textAlign: "center", color: "#64748B" }}>جاري التحميل...</div>}
            {!loading && filtered.length === 0 && (
              <div style={{ padding: 28, textAlign: "center", color: "#64748B", fontSize: 13 }}>
                لا توجد محادثات دعم مطابقة.
              </div>
            )}
            {filtered.map(conversation => {
              const active = conversation.id === selectedId;
              const phone = localPhone(conversation.contact_phone || conversation.profile_phone);
              return (
                <button
                  key={conversation.id}
                  type="button"
                  onClick={() => openConversation(conversation)}
                  style={{
                    width: "100%",
                    display: "block",
                    textAlign: "right",
                    padding: "13px 14px",
                    border: 0,
                    borderBottom: "1px solid #EEF3F0",
                    background: active ? "#E8F4F0" : conversation.unread_for_admin ? "#FFFBEB" : "#fff",
                    color: "#173B29",
                    fontFamily: "inherit",
                    cursor: "pointer",
                  }}
                >
                  <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <strong style={{ flex: 1, minWidth: 0, fontSize: 13 }}>
                      {conversationName(conversation)}
                    </strong>
                    {conversation.unread_for_admin > 0 && (
                      <span
                        style={{
                          minWidth: 21,
                          height: 21,
                          padding: "0 6px",
                          boxSizing: "border-box",
                          display: "grid",
                          placeItems: "center",
                          borderRadius: 999,
                          background: "#DC2626",
                          color: "#fff",
                          fontSize: 10,
                          fontWeight: 900,
                        }}
                      >
                        {conversation.unread_for_admin > 9 ? "9+" : conversation.unread_for_admin}
                      </span>
                    )}
                    <span style={{ fontSize: 10, color: conversation.status === "open" ? "#15803D" : "#64748B" }}>
                      {conversation.status === "open" ? "مفتوحة" : "مغلقة"}
                    </span>
                  </span>
                  <span
                    style={{
                      display: "block",
                      marginTop: 5,
                      fontSize: 12,
                      color: "#475569",
                      lineHeight: 1.6,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {conversation.last_sender_type === "admin" ? "أنت: " : ""}
                    {conversation.last_message || "محادثة جديدة"}
                  </span>
                  <span style={{ display: "block", marginTop: 4, fontSize: 10, color: "#94A3B8" }}>
                    {formatDate(conversation.last_message_at || conversation.created_at)}
                    {phone ? ` • ${phone}` : ""}
                    {conversation.user_id ? " • مسجل" : " • زائر"}
                  </span>
                </button>
              );
            })}
          </div>

          <div style={{ background: "#fff", border: "1px solid #DDE8E1", borderRadius: 16, overflow: "hidden" }}>
            {!selected ? (
              <div style={{ padding: 36, textAlign: "center", color: "#64748B", fontSize: 13, lineHeight: 1.8 }}>
                اختر محادثة من القائمة لقراءتها والرد عليها.
              </div>
            ) : (
              <>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 9,
                    padding: "13px 14px",
                    borderBottom: "1px solid #EEF3F0",
                    background: "#F8FAFC",
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 900, color: "#173B29" }}>
                      {conversationName(selected)}
                    </div>
                    <div style={{ fontSize: 10, color: "#64748B", marginTop: 3, overflowWrap: "anywhere" }}>
                      {selected.user_id ? "مستخدم مسجل" : "زائر"}
                      {localPhone(selected.contact_phone || selected.profile_phone)
                        ? ` • ${localPhone(selected.contact_phone || selected.profile_phone)}`
                        : ""}
                      {selected.page_url ? ` • بدأ من ${selected.page_url}` : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => changeStatus(selected.status === "open" ? "closed" : "open")}
                    style={filterButton(false)}
                  >
                    {selected.status === "open" ? "إغلاق" : "إعادة فتح"}
                  </button>
                </div>

                <div style={{ maxHeight: 520, overflowY: "auto", padding: 14, background: "#F8F6F1" }}>
                  {loadingThread && (
                    <div style={{ textAlign: "center", color: "#64748B", fontSize: 12, padding: 18 }}>
                      جاري تحميل الرسائل...
                    </div>
                  )}
                  {!loadingThread && messages.length === 0 && (
                    <div style={{ textAlign: "center", color: "#64748B", fontSize: 12, padding: 18 }}>
                      لا توجد رسائل بعد.
                    </div>
                  )}
                  {messages.map(message => {
                    const mine = message.sender_type === "admin";
                    return (
                      <div
                        key={message.id || message.client_id}
                        style={{ display: "flex", justifyContent: mine ? "flex-start" : "flex-end", marginTop: 9 }}
                      >
                        <div
                          style={{
                            maxWidth: "84%",
                            padding: "9px 12px 7px",
                            borderRadius: mine ? "16px 16px 5px 16px" : "16px 16px 16px 5px",
                            background: mine ? C.primary : "#fff",
                            color: mine ? "#fff" : "#173B29",
                            border: mine ? "none" : "1px solid #DDE8E1",
                          }}
                        >
                          <div style={{ fontSize: 10, fontWeight: 900, marginBottom: 3, opacity: 0.78 }}>
                            {mine ? "طابو أخضر" : conversationName(selected)}
                          </div>
                          <div style={{ fontSize: 13, lineHeight: 1.75, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                            {message.body}
                          </div>
                          <div style={{ fontSize: 9, marginTop: 4, textAlign: "left", opacity: 0.68 }}>
                            {formatDate(message.created_at)}
                            {mine ? (message.is_read_by_visitor ? " • ✓✓" : " • ✓") : ""}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>

                <form
                  onSubmit={sendReply}
                  style={{
                    display: "flex",
                    alignItems: "flex-end",
                    gap: 8,
                    padding: 12,
                    borderTop: "1px solid #EEF3F0",
                    background: "#fff",
                  }}
                >
                  <textarea
                    value={draft}
                    onChange={event => setDraft(event.target.value.slice(0, 2000))}
                    onKeyDown={event => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault();
                        sendReply(event);
                      }
                    }}
                    placeholder="اكتب رد الدعم..."
                    rows={2}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      resize: "vertical",
                      boxSizing: "border-box",
                      padding: "10px 12px",
                      border: "1px solid #DDE8E1",
                      borderRadius: 14,
                      fontFamily: "inherit",
                      fontSize: 16,
                      lineHeight: 1.5,
                      color: "#173B29",
                    }}
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim() || sending}
                    style={{
                      border: 0,
                      borderRadius: 14,
                      padding: "12px 17px",
                      background: draft.trim() && !sending ? C.primary : "#CBD5E1",
                      color: "#fff",
                      fontFamily: "inherit",
                      fontSize: 13,
                      fontWeight: 900,
                      cursor: draft.trim() && !sending ? "pointer" : "default",
                    }}
                  >
                    {sending ? "جارٍ..." : "إرسال"}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
