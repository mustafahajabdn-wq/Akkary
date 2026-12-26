import React, { useCallback, useEffect, useRef, useState } from "react";
import { C } from "../../shared/constants/colors.js";
import { getAccessToken } from "../services/authService.js";

// نافذة دردشة الدعم الفني: زر دائري عائم في زاوية الشاشة يفتح
// محادثة باسم «طابو أخضر»، منفصلة عن رسائل الزبون وصاحب الإعلان.
// الزائر والمسجل يرسلان من هنا، والرد يصل من صفحة الدعم في
// لوحة التحكم. رمز الزائر السري يبقى في هذا المتصفح فقط.
const LEGACY_TOKEN_KEY = "tabu_support_visitor_token_v1";
const TOKEN_KEY_PREFIX = "tabu_support_visitor_token_v2_";
const NAME_KEY_PREFIX = "tabu_support_visitor_name_v2_";
const PHONE_KEY_PREFIX = "tabu_support_visitor_phone_v2_";

function supportIdentityKey(user) {
  return user?.id ? `user_${user.id}` : "guest";
}
function tokenKey(user) { return TOKEN_KEY_PREFIX + supportIdentityKey(user); }
function nameKey(user) { return NAME_KEY_PREFIX + supportIdentityKey(user); }
function phoneKey(user) { return PHONE_KEY_PREFIX + supportIdentityKey(user); }

function safeStorageGet(key) {
  try {
    return localStorage.getItem(key) || "";
  } catch {
    return "";
  }
}

function safeStorageSet(key, value) {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {}
}

function createToken() {
  const random =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "")
      : Math.random().toString(36).slice(2) + Date.now().toString(36);
  return `support_${random}_${Math.random().toString(36).slice(2, 12)}`;
}

function validToken(token) {
  return /^[A-Za-z0-9_-]{32,128}$/.test(token || "") ? token : "";
}
function existingToken(user) {
  return validToken(safeStorageGet(tokenKey(user))) || validToken(safeStorageGet(LEGACY_TOKEN_KEY));
}
function rememberToken(user, token) {
  if (validToken(token)) safeStorageSet(tokenKey(user), token);
}
function rotateToken(user) {
  const token = createToken();
  safeStorageSet(tokenKey(user), token);
  return token;
}
function getOrCreateToken(user) {
  const token = existingToken(user);
  if (token) {
    rememberToken(user, token);
    return token;
  }
  return rotateToken(user);
}

function createClientId() {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `support-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function formatTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("ar-SY", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Damascus",
  });
}

async function supportRequest(payload, user) {
  const send = async withAuth => {
    const headers = { "Content-Type": "application/json" };
    if (withAuth && user?.id) {
      const token = await getAccessToken().catch(() => null);
      if (token) headers.Authorization = `Bearer ${token}`;
    }
    const response = await fetch("/api/support-chat", {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => null);
    return { response, data };
  };

  // لا نعيد طلب حساب مسجل كزائر: محادثة مرتبطة بحساب يجب ألا
  // تظهر أو تُرسل من هوية أخرى على الجهاز نفسه.
  const result = await send(true);
  if (!result.response.ok || result.data?.ok === false) {
    const error = new Error(
      result.data?.message || "تعذر الاتصال بالدعم الفني الآن؛ حاول مرة أخرى."
    );
    error.status = result.response.status;
    error.code = result.data?.code || null;
    error.ready = result.data?.ready !== false;
    throw error;
  }
  return result.data;
}

export default function SupportChatWidget({ user, DC = C, bottomOffset = 88 }) {
  const [open, setOpen] = useState(false);
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [unread, setUnread] = useState(0);
  const [draft, setDraft] = useState("");
  const [name, setName] = useState(() => safeStorageGet(nameKey(null)));
  const [phone, setPhone] = useState(() => safeStorageGet(phoneKey(null)));
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(true);
  const openRef = useRef(false);
  const loadingRef = useRef(false);
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);
  const identityRef = useRef({ name: "", phone: "", user: null });

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    identityRef.current = { name, phone, user };
  }, [name, phone, user]);

  const previousIdentityRef = useRef(supportIdentityKey(user));
  useEffect(() => {
    const identity = supportIdentityKey(user);
    if (previousIdentityRef.current !== identity) {
      previousIdentityRef.current = identity;
      setConversation(null);
      setMessages([]);
      setUnread(0);
      setDraft("");
      setError("");
      setName(safeStorageGet(nameKey(user)) || user?.name || "");
      setPhone(safeStorageGet(phoneKey(user)) || user?.phone || "");
    } else {
      if (user?.name && !name) setName(user.name);
      if (user?.phone && !phone) setPhone(user.phone);
    }
    // name/phone مقصودان خارج الاعتماد حتى لا يطغى اسم الحساب على تعديل المستخدم.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, user?.name, user?.phone]);

  const mergeMessages = useCallback(nextMessages => {
    if (!Array.isArray(nextMessages)) return;
    setMessages(current => {
      const byKey = new Map();
      [...current, ...nextMessages].forEach(message => {
        const key = message.client_id || message.id;
        if (key) byKey.set(String(key), message);
      });
      return [...byKey.values()].sort(
        (a, b) => new Date(a.created_at || 0) - new Date(b.created_at || 0)
      );
    });
  }, []);

  const load = useCallback(
    async ({ silent = false } = {}) => {
      const currentUser = identityRef.current.user;
      const candidate = existingToken(currentUser);
      if (!candidate && !openRef.current) return;
      if (loadingRef.current) return;
      loadingRef.current = true;
      if (!silent) setLoading(true);
      const requestLoad = token => supportRequest(
        {
          action: "load",
          visitor_token: token,
          name: identityRef.current.name || identityRef.current.user?.name || "",
          phone: identityRef.current.phone || identityRef.current.user?.phone || "",
        },
        identityRef.current.user
      );
      try {
        let token = candidate || getOrCreateToken(currentUser);
        let data;
        try {
          data = await requestLoad(token);
        } catch (e) {
          if (e?.code !== "support_identity_mismatch") throw e;
          token = rotateToken(identityRef.current.user);
          data = await requestLoad(token);
        }
        rememberToken(identityRef.current.user, token);
        setReady(true);
        setError("");
        setConversation(data.conversation || null);
        if (Array.isArray(data.messages)) setMessages(data.messages);
        setUnread(Number(data.unread || data.conversation?.unread_for_visitor || 0));
        if (openRef.current && Number(data.unread || 0) > 0) {
          const marked = await supportRequest(
            { action: "mark_read", visitor_token: token },
            identityRef.current.user
          );
          setUnread(0);
          if (marked.conversation) setConversation(marked.conversation);
        }
      } catch (e) {
        setReady(e?.ready !== false);
        if (!silent || openRef.current) setError(e?.message || "تعذر تحميل محادثة الدعم.");
      } finally {
        loadingRef.current = false;
        if (!silent) setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const openSupport = () => setOpen(true);
    window.addEventListener("tabu:open-support", openSupport);
    return () => window.removeEventListener("tabu:open-support", openSupport);
  }, []);

  useEffect(() => {
    if (!open) return;
    getOrCreateToken(user);
    load();
    const timer = window.setTimeout(() => textareaRef.current?.focus(), 120);
    return () => window.clearTimeout(timer);
  }, [open, load]);

  useEffect(() => {
    if (!existingToken(user) && !open) return undefined;
    const interval = window.setInterval(() => load({ silent: true }), open ? 5000 : 30000);
    return () => window.clearInterval(interval);
  }, [open, load, user?.id]);

  useEffect(() => {
    if (!open) return;
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [open, messages.length]);

  async function sendMessage(event) {
    event?.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setError("");
    safeStorageSet(nameKey(user), name.trim());
    safeStorageSet(phoneKey(user), phone.trim());
    try {
      const clientId = createClientId();
      const requestSend = token => supportRequest(
        {
          action: "send",
          visitor_token: token,
          message: body,
          name: name.trim() || user?.name || "",
          phone: phone.trim(),
          page_url: `${window.location.pathname}${window.location.search}`,
          client_id: clientId,
        },
        user
      );
      let token = getOrCreateToken(user);
      let data;
      try {
        data = await requestSend(token);
      } catch (e) {
        if (e?.code !== "support_identity_mismatch") throw e;
        token = rotateToken(user);
        data = await requestSend(token);
      }
      rememberToken(user, token);
      setReady(true);
      setDraft("");
      setConversation(data.conversation || conversation);
      if (data.message) mergeMessages([data.message]);
      setUnread(Number(data.unread || 0));
      window.setTimeout(() => load({ silent: true }), 600);
    } catch (e) {
      setReady(e?.ready !== false);
      setError(e?.message || "تعذر إرسال الرسالة؛ حاول مرة أخرى.");
    } finally {
      setSending(false);
    }
  }

  const showIdentityFields = !conversation && messages.length === 0;
  const windowBottom = bottomOffset + 66;

  return (
    <>
      {open && (
        <section
          role="dialog"
          aria-label="دردشة الدعم الفني طابو أخضر"
          style={{
            position: "fixed",
            left: 12,
            bottom: `calc(${windowBottom}px + env(safe-area-inset-bottom, 0px))`,
            zIndex: 9001,
            width: "min(382px, calc(100vw - 24px))",
            height: "min(590px, calc(100dvh - 176px))",
            minHeight: 420,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            direction: "rtl",
            fontFamily: "Tajawal, sans-serif",
            background: DC.white,
            color: DC.text,
            border: `1px solid ${DC.border}`,
            borderRadius: 22,
            boxShadow: "0 18px 55px rgba(15,45,30,.28)",
          }}
        >
          <header
            style={{
              display: "flex",
              alignItems: "center",
              gap: 11,
              padding: "14px 15px",
              color: "#fff",
              background: DC.isDark ? "linear-gradient(160deg,#16241B,#1E3327)" : `linear-gradient(135deg, ${DC.primaryStrong}, ${DC.primary2})`,
            }}
          >
            <div
              aria-hidden="true"
              style={{
                width: 43,
                height: 43,
                flex: "0 0 43px",
                display: "grid",
                placeItems: "center",
                borderRadius: "50%",
                background: "rgba(255,255,255,.16)",
                border: "1px solid rgba(255,255,255,.35)",
                fontSize: 21,
                fontWeight: 900,
              }}
            >
              ط
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 16, fontWeight: 900 }}>طابو أخضر</div>
              <div style={{ fontSize: 11, opacity: 0.82, marginTop: 2 }}>
                الدعم الفني • اكتب سؤالك ونرد عليك هنا
              </div>
            </div>
            <button
              type="button"
              aria-label="إغلاق دردشة الدعم"
              onClick={() => setOpen(false)}
              style={{
                width: 34,
                height: 34,
                border: 0,
                borderRadius: "50%",
                background: "rgba(255,255,255,.14)",
                color: "#fff",
                fontSize: 20,
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              ×
            </button>
          </header>

          <div
            style={{
              flex: 1,
              overflowY: "auto",
              padding: "14px 13px 10px",
              background: DC.bg,
              WebkitOverflowScrolling: "touch",
            }}
          >
            <div
              style={{
                maxWidth: "86%",
                marginInlineEnd: "auto",
                padding: "10px 12px",
                borderRadius: "16px 16px 16px 5px",
                background: DC.white,
                border: `1px solid ${DC.border}`,
                fontSize: 13,
                lineHeight: 1.75,
                boxShadow: "0 2px 8px rgba(15,45,30,.05)",
              }}
            >
              أهلاً بك في «طابو أخضر» 👋
              <br />
              كيف نستطيع مساعدتك؟ يمكنك السؤال عن إعلان أو النشر أو حسابك.
            </div>

            {loading && messages.length === 0 && (
              <div style={{ textAlign: "center", color: DC.text3, fontSize: 12, padding: 18 }}>
                جاري تحميل المحادثة...
              </div>
            )}

            {messages.map(message => {
              const mine = message.sender_type === "visitor";
              return (
                <div
                  key={message.id || message.client_id}
                  style={{
                    display: "flex",
                    justifyContent: mine ? "flex-start" : "flex-end",
                    marginTop: 9,
                  }}
                >
                  <div
                    style={{
                      maxWidth: "84%",
                      padding: "9px 12px 7px",
                      borderRadius: mine ? "16px 16px 5px 16px" : "16px 16px 16px 5px",
                      background: mine ? DC.primaryStrong : DC.white,
                      color: mine ? "#fff" : DC.text,
                      border: mine ? "none" : `1px solid ${DC.border}`,
                      boxShadow: "0 2px 8px rgba(15,45,30,.06)",
                    }}
                  >
                    {!mine && (
                      <div style={{ fontSize: 10, fontWeight: 900, color: DC.primary, marginBottom: 3 }}>
                        طابو أخضر
                      </div>
                    )}
                    <div style={{ fontSize: 13, lineHeight: 1.75, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                      {message.body}
                    </div>
                    <div
                      style={{
                        fontSize: 9,
                        marginTop: 4,
                        textAlign: "left",
                        color: mine ? "rgba(255,255,255,.72)" : DC.text3,
                      }}
                    >
                      {formatTime(message.created_at)}
                      {mine ? (message.is_read_by_admin ? " • ✓✓" : " • ✓") : ""}
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          {error && (
            <div
              role="alert"
              style={{
                padding: "9px 13px",
                background: ready ? DC.dangerSoft : DC.warnSoft,
                color: ready ? DC.danger : DC.warn,
                borderTop: `1px solid ${DC.border}`,
                fontSize: 12,
                lineHeight: 1.6,
              }}
            >
              {error}
            </div>
          )}

          {showIdentityFields && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 8,
                padding: "10px 12px 0",
                background: DC.white,
              }}
            >
              <input
                value={name}
                onChange={event => setName(event.target.value)}
                placeholder="الاسم (اختياري)"
                autoComplete="name"
                style={{
                  minWidth: 0,
                  boxSizing: "border-box",
                  padding: "10px 11px",
                  border: `1px solid ${DC.border}`,
                  borderRadius: 12,
                  background: DC.bg,
                  color: DC.text,
                  fontFamily: "inherit",
                  fontSize: 16,
                  outline: "none",
                }}
              />
              <input
                value={phone}
                onChange={event => {
                  setPhone(event.target.value);
                  setError("");
                }}
                placeholder="رقم التواصل مع رمز الدولة (اختياري)"
                inputMode="tel"
                autoComplete="tel"
                style={{
                  minWidth: 0,
                  boxSizing: "border-box",
                  padding: "10px 11px",
                  border: `1px solid ${DC.border}`,
                  borderRadius: 12,
                  background: DC.bg,
                  color: DC.text,
                  fontFamily: "inherit",
                  fontSize: 16,
                  outline: "none",
                  textAlign: "right",
                }}
              />
            </div>
          )}

          <form
            onSubmit={sendMessage}
            style={{
              display: "flex",
              alignItems: "flex-end",
              gap: 8,
              padding: "10px 12px calc(10px + env(safe-area-inset-bottom, 0px))",
              background: DC.white,
              borderTop: showIdentityFields ? "none" : `1px solid ${DC.border}`,
            }}
          >
            <textarea
              ref={textareaRef}
              value={draft}
              onChange={event => setDraft(event.target.value.slice(0, 2000))}
              onKeyDown={event => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  sendMessage(event);
                }
              }}
              placeholder="اكتب رسالتك..."
              rows={1}
              style={{
                flex: 1,
                minWidth: 0,
                maxHeight: 104,
                resize: "none",
                boxSizing: "border-box",
                padding: "11px 12px",
                border: `1px solid ${DC.border}`,
                borderRadius: 16,
                background: DC.bg,
                color: DC.text,
                fontFamily: "inherit",
                fontSize: 16,
                lineHeight: 1.5,
                outline: "none",
              }}
            />
            <button
              type="submit"
              disabled={!draft.trim() || sending}
              aria-label="إرسال رسالة الدعم"
              style={{
                width: 44,
                height: 44,
                flex: "0 0 44px",
                border: 0,
                borderRadius: "50%",
                background: draft.trim() && !sending ? DC.primaryStrong : DC.border,
                color: "#fff",
                fontSize: 19,
                cursor: draft.trim() && !sending ? "pointer" : "default",
                fontFamily: "inherit",
                transform: "scaleX(-1)",
              }}
            >
              ➤
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        aria-label={open ? "إغلاق دردشة الدعم الفني" : "فتح دردشة الدعم الفني"}
        aria-expanded={open}
        onClick={() => setOpen(current => !current)}
        style={{
          position: "fixed",
          left: 14,
          bottom: `calc(${bottomOffset}px + env(safe-area-inset-bottom, 0px))`,
          zIndex: 9002,
          width: 54,
          height: 54,
          display: "grid",
          placeItems: "center",
          border: `2px solid ${DC.isDark ? DC.border : "rgba(255,255,255,.92)"}`,
          borderRadius: "50%",
          background: DC.isDark ? "linear-gradient(160deg,#1E3327,#2A4A37)" : `linear-gradient(135deg, ${DC.primaryStrong}, ${DC.primary2})`,
          color: "#fff",
          boxShadow: "0 10px 28px rgba(15,45,30,.34)",
          cursor: "pointer",
          fontFamily: "inherit",
        }}
      >
        {open ? (
          <span style={{ fontSize: 27, lineHeight: 1 }}>×</span>
        ) : (
          <svg width="27" height="27" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.4 0-2.8-.3-4-.9L3 20l1-5.2A8.5 8.5 0 1 1 21 11.5Z"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <path d="M8 10.5h8M8 14h5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          </svg>
        )}
        {!open && unread > 0 && (
          <span
            aria-label={`${unread} رد غير مقروء`}
            style={{
              position: "absolute",
              top: -4,
              insetInlineEnd: -4,
              minWidth: 21,
              height: 21,
              padding: "0 5px",
              boxSizing: "border-box",
              display: "grid",
              placeItems: "center",
              borderRadius: 999,
              background: DC.dangerStrong,
              color: "#fff",
              border: `2px solid ${DC.bg}`,
              fontSize: 10,
              fontWeight: 900,
            }}
          >
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
    </>
  );
}
