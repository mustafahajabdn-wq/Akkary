import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { adminFetchJson } from "../services/adminApi.js";
import { BackButton } from "../../shared/components/common/BackButton.jsx";
import { C } from "../../shared/constants/colors.js";
import { S } from "../../shared/styles/primitives.js";

// طلبات «تسجيل الدخول بواتساب» وإرسال الرابط من بطاقة الإدارة،
// للمدير الكامل فقط. الطلب وحده لا يرسل شيئاً تلقائياً؛ هنا يولّد المدير رابطاً سرياً ويفتح
// واتسابه العادي برسالة جاهزة، ثم يؤكد الإرسال بخطوة منفصلة حتى
// يبدأ قفل 30 يوماً من الإرسال الفعلي لا من مجرد فتح واتساب.
// الرابط قابل لإعادة الاستعمال طوال مدته حتى بعد تسجيل الخروج؛
// إلغاء الجلسات وحده لا يلغيه، أما الحظر أو حذف الطلب أو توليد
// رابط جديد فيبطله.

const LINK_DURATION_OPTIONS = [
  { days: 7, label: "7 أيام" },
  { days: 30, label: "شهر" },
  { days: 180, label: "6 أشهر" },
  { days: 365, label: "سنة" },
];

const STATUS = {
  pending: { label: "بانتظار الإرسال", tone: "warn" },
  link_ready: { label: "رابط جاهز — لم يؤكد الإرسال", tone: "info" },
  sent: { label: "أُرسل الرابط", tone: "success" },
  linked: { label: "مرتبط", tone: "success" },
  frozen: { label: "مجمّد للاشتباه", tone: "danger" },
  ignored: { label: "متجاهل", tone: "neutral" },
  blocked: { label: "محظور", tone: "danger" },
  expired: { label: "منتهٍ", tone: "neutral" },
};

function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("ar-SY", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Damascus",
  });
}

export default function AdminAdvertiserAccessPage({ setPage, DC = C, user }) {
  const [requests, setRequests] = useState([]);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [setupRequired, setSetupRequired] = useState(false);
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("normal");
  const [generated, setGenerated] = useState({});
  const [linkDaysByRequest, setLinkDaysByRequest] = useState({});

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const data = await adminFetchJson("/api/advertiser-access", { action: "admin_list" });
      setRequests(Array.isArray(data.requests) ? data.requests : []);
      setCounts(data.counts || {});
      setError("");
      setSetupRequired(false);
    } catch (e) {
      setSetupRequired(e?.status === 503);
      setError(e?.message || "تعذر تحميل طلبات تعديل المعلنين.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "admin") load();
  }, [load, user?.role]);

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    const digits = query.replace(/\D/g, "");
    const priority = { pending: 0, link_ready: 1, frozen: 2, sent: 3, linked: 4, ignored: 5, blocked: 6, expired: 7 };
    return requests
      .filter(request => {
        if (filter === "normal" && !["pending", "link_ready", "sent", "linked"].includes(request.status)) return false;
        if (filter !== "all" && filter !== "normal" && request.status !== filter) return false;
        if (!text) return true;
        return (
          (digits && (request.phone.includes(digits) || request.phone_local?.includes(digits))) ||
          [request.source_listing_title, request.source_listing_id, request.status]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(text)
        );
      })
      .sort((a, b) =>
        (priority[a.status] ?? 99) - (priority[b.status] ?? 99) ||
        new Date(b.created_at) - new Date(a.created_at)
      );
  }, [requests, query, filter]);

  if (user?.role !== "admin") return <Navigate to="/admin/dashboard" replace />;

  const inputStyle = {
    boxSizing: "border-box",
    padding: 11,
    border: `1px solid ${DC.border}`,
    borderRadius: 11,
    fontFamily: "inherit",
    fontSize: 12.5,
    background: DC.white,
    color: DC.text,
  };
  const buttonStyle = (kind = "neutral") => ({
    border: kind === "neutral" ? `1px solid ${DC.border}` : "none",
    background:
      kind === "primary" ? DC.primaryStrong :
      kind === "whatsapp" ? "#128C4B" :
      kind === "danger" ? DC.dangerStrong :
      DC.neutralSoft,
    color: kind === "neutral" ? DC.text : "#fff",
    borderRadius: 9,
    padding: "8px 10px",
    fontFamily: "inherit",
    fontSize: 11.5,
    fontWeight: 900,
    cursor: "pointer",
    whiteSpace: "nowrap",
  });

  async function runAction(request, action, successMessage) {
    if (busy) return null;
    setBusy(`${action}-${request.id}`);
    setError("");
    setNotice("");
    try {
      const data = await adminFetchJson("/api/advertiser-access", {
        action,
        request_id: request.id,
      });
      if (successMessage) setNotice(successMessage);
      await load({ silent: true });
      return data;
    } catch (e) {
      setSetupRequired(e?.status === 503);
      setError(e?.message || "تعذر تنفيذ الإجراء.");
      return null;
    } finally {
      setBusy("");
    }
  }

  async function generateAndOpenWhatsApp(request) {
    if (busy) return;
    // فتح النافذة متزامناً مع الضغطة حتى لا يحجبها المتصفح بعد انتظار API.
    const popup = window.open("about:blank", "_blank");
    setBusy(`generate-${request.id}`);
    setError("");
    setNotice("");
    try {
      const data = await adminFetchJson("/api/advertiser-access", {
        action: "admin_generate_link",
        request_id: request.id,
        link_days: linkDaysByRequest[request.id] || 7,
      });
      setGenerated(current => ({
        ...current,
        [request.id]: {
          whatsappUrl: data.whatsapp_url,
          accessUrl: data.access_url,
          expiresAt: data.expires_at,
          durationLabel: data.link_duration_label,
        },
      }));
      if (popup) {
        popup.opener = null;
        popup.location.href = data.whatsapp_url;
        setNotice("فُتح واتساب بالرسالة الجاهزة. بعد إرسالها فعلاً اضغط «أرسلت الرسالة» حتى يبدأ قفل 30 يوماً.");
      } else {
        setNotice("حجب المتصفح نافذة واتساب؛ استعمل زر «فتح واتساب» الظاهر في الطلب.");
      }
      await load({ silent: true });
    } catch (e) {
      if (popup) popup.close();
      setSetupRequired(e?.status === 503);
      setError(e?.message || "تعذر توليد رابط التعديل.");
    } finally {
      setBusy("");
    }
  }

  async function copyAccessLink(request) {
    const link = generated[request.id]?.accessUrl;
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setNotice("نُسخ رابط التعديل السري. لا ترسله إلا إلى واتساب رقم الإعلان نفسه.");
    } catch {
      setError("تعذر نسخ الرابط تلقائياً؛ افتح واتساب من الزر الجاهز.");
    }
  }

  async function deleteRequest(request) {
    const blockWarning = request.status === "blocked"
      ? "\n\nتنبيه: هذا الطلب هو سجل حظر الرقم، وحذفه يزيل الحظر أيضاً فيستطيع طلب رابط جديد."
      : "";
    const confirmed = window.confirm(
      `حذف طلب تعديل المعلن ${request.phone_local}؟\n\n` +
      "سيُحذف سجل الطلب ورابطه السري فيبطل الرابط. " +
      "لن تُحذف إعلانات المعلن ولا حسابه ولا جلساته القائمة؛ إلغاء الجلسات خيار منفصل." +
      blockWarning
    );
    if (!confirmed) return;
    const data = await runAction(
      request,
      "admin_delete_request",
      request.status === "blocked"
        ? "حُذف الطلب وأُزيل حظر الرقم، وبطل رابطه السري. لم تُمس إعلاناته أو حسابه أو جلساته."
        : "حُذف الطلب وبطل رابطه السري. لم تُمس إعلانات المعلن أو حسابه أو جلساته."
    );
    if (data) {
      setGenerated(current => {
        const next = { ...current };
        delete next[request.id];
        return next;
      });
    }
  }

  const statCards = [
    ["بانتظار الإرسال", counts.pending || 0],
    ["رابط جاهز", counts.link_ready || 0],
    ["أُرسل", counts.sent || 0],
    ["مرتبط", counts.linked || 0],
    ["مجمّد", counts.frozen || 0],
    ["محظور", counts.blocked || 0],
  ];

  return (
    <div style={S.pageShell(DC)}>
      <div style={S.primaryHero(DC.primaryStrong)}>
        <div style={S.absTopRight14}>
          <BackButton onPress={() => setPage("adminDashboard")} />
        </div>
        <div style={{ ...S.relZ1, paddingTop: 14 }}>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,.75)", fontWeight: 800 }}>
            دون حساب · إرسال يدوي من واتسابك العادي
          </div>
          <div style={{ fontSize: 21, color: "#fff", fontWeight: 950, marginTop: 5 }}>
            🔑 طلبات تعديل المعلنين
          </div>
          <div style={{ fontSize: 11.5, color: "rgba(255,255,255,.82)", marginTop: 7, lineHeight: 1.7 }}>
            ضغط الزر لا يرسل شيئاً. ولّد الرابط، أرسله بنفسك، ثم أكّد الإرسال.
            الرابط يعمل طوال مدته حتى بعد تسجيل الخروج؛ إلغاء الجلسات وحده لا يلغيه،
            والحظر أو حذف الطلب أو توليد رابط جديد يبطله.
          </div>
        </div>
      </div>

      <div style={{ padding: 14, paddingBottom: 90 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(105px,1fr))", gap: 8, marginBottom: 12 }}>
          {statCards.map(([label, value]) => (
            <div key={label} style={{ background: DC.white, border: `1px solid ${DC.border}`, borderRadius: 12, padding: 10 }}>
              <div style={{ color: DC.text2, fontSize: 10.5, fontWeight: 800 }}>{label}</div>
              <div style={{ color: DC.text, fontSize: 20, fontWeight: 950, marginTop: 4 }}>
                {loading ? "…" : value}
              </div>
            </div>
          ))}
        </div>

        {setupRequired && (
          <div role="alert" style={{ background: DC.warnSoft, color: DC.warn, border: `1px solid ${DC.gold}`, borderRadius: 12, padding: 14, lineHeight: 1.8, fontWeight: 800, marginBottom: 12 }}>
            الميزة غير مفعّلة بعد. الصق ملف <span dir="ltr">supabase/advertiser_access.sql</span> كاملاً
            في Supabase ← SQL Editor ← Run، ثم حدّث هذه الصفحة. لن تظهر أصفار مضللة قبل التفعيل.
          </div>
        )}
        {error && !setupRequired && (
          <div role="alert" style={{ background: DC.dangerSoft, color: DC.danger, borderRadius: 12, padding: 12, lineHeight: 1.7, fontWeight: 800, marginBottom: 12 }}>
            {error}
          </div>
        )}
        {notice && (
          <div style={{ background: DC.successSoft, color: DC.success, borderRadius: 12, padding: 12, lineHeight: 1.7, fontWeight: 800, marginBottom: 12 }}>
            {notice}
          </div>
        )}

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
          <input
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="ابحث برقم أو عنوان إعلان…"
            style={{ ...inputStyle, flex: "1 1 210px", minWidth: 0 }}
          />
          <select
            aria-label="فلترة طلبات تعديل المعلنين بالحالة"
            value={filter}
            onChange={event => setFilter(event.target.value)}
            style={{ ...inputStyle, flex: "0 1 230px", fontWeight: 900, cursor: "pointer" }}
          >
            <option value="normal">الطلبات العادية</option>
            <option value="pending">بانتظار الإرسال</option>
            <option value="link_ready">رابط جاهز</option>
            <option value="sent">أُرسل الرابط</option>
            <option value="linked">مرتبط</option>
            <option value="frozen">مجمّد للاشتباه</option>
            <option value="ignored">متجاهل</option>
            <option value="blocked">محظور</option>
            <option value="all">الكل</option>
          </select>
          <button type="button" onClick={() => load()} disabled={loading} style={buttonStyle()}>
            تحديث
          </button>
        </div>

        {loading ? (
          <div style={{ textAlign: "center", padding: 34, color: DC.text2 }}>جارٍ تحميل الطلبات…</div>
        ) : setupRequired ? null : filtered.length === 0 ? (
          <div style={{ textAlign: "center", padding: 34, color: DC.text2, lineHeight: 1.8 }}>
            لا طلبات مطابقة. الطلبات المجمّدة للاشتباه لا تظهر في «الطلبات العادية».
          </div>
        ) : (
          <div style={{ overflowX: "auto", WebkitOverflowScrolling: "touch", background: DC.white, border: `1px solid ${DC.border}`, borderRadius: 14 }}>
            <table style={{ width: "100%", minWidth: 1120, borderCollapse: "collapse", fontSize: 12, color: DC.text }}>
              <thead>
                <tr style={{ background: DC.primarySoft }}>
                  {["الرقم", "إعلاناته", "مصدر الطلب", "الطلبات", "الحالة والتواريخ", "الجلسات", "الإجراءات"].map(label => (
                    <th key={label} scope="col" style={{ padding: "11px 10px", textAlign: "right", fontSize: 11, fontWeight: 950, borderBottom: `1px solid ${DC.border}`, whiteSpace: "nowrap" }}>
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(request => {
                  const status = STATUS[request.status] || { label: request.status, tone: "neutral" };
                  const tones = {
                    success: [DC.successSoft, DC.success],
                    warn: [DC.warnSoft, DC.warn],
                    info: [DC.infoSoft, DC.info],
                    danger: [DC.dangerSoft, DC.danger],
                    neutral: [DC.neutralSoft, DC.text2],
                  };
                  const [bg, color] = tones[status.tone];
                  const generatedLink = generated[request.id];
                  const cell = { padding: 10, borderBottom: `1px solid ${DC.border}`, verticalAlign: "top" };
                  return (
                    <tr key={request.id}>
                      <td style={{ ...cell, whiteSpace: "nowrap" }}>
                        <div dir="ltr" style={{ fontWeight: 950, textAlign: "right" }}>{request.phone_local}</div>
                        <div dir="ltr" style={{ color: DC.text2, fontSize: 10.5, textAlign: "right", marginTop: 3 }}>{request.phone}</div>
                      </td>
                      <td style={{ ...cell, whiteSpace: "nowrap" }}>
                        <b style={{ fontSize: 16 }}>{request.listings_count}</b>
                        <div style={{ color: DC.text2, fontSize: 10.5, marginTop: 3 }}>
                          ظاهر {request.visible_listings_count} · منتهٍ {request.expired_listings_count} · مخفي {request.hidden_listings_count}
                        </div>
                      </td>
                      <td style={{ ...cell, minWidth: 220 }}>
                        {request.source_listing_id ? (
                          <Link to={`/listing/${request.source_listing_id}`} style={{ color: DC.primary, fontWeight: 900, textDecoration: "none", lineHeight: 1.6 }}>
                            {request.source_listing_title || `إعلان #${request.source_listing_id}`}
                          </Link>
                        ) : "طلب من تسجيل الدخول بواتساب"}
                        <div style={{ color: DC.text2, fontSize: 10.5, marginTop: 4 }}>
                          أول طلب {formatDateTime(request.first_requested_at)}
                        </div>
                      </td>
                      <td style={{ ...cell, textAlign: "center", fontWeight: 950, fontSize: 15 }}>
                        {request.attempt_count}
                      </td>
                      <td style={{ ...cell, minWidth: 210 }}>
                        <span style={{ display: "inline-block", background: bg, color, borderRadius: 999, padding: "4px 9px", fontWeight: 950, fontSize: 11 }}>
                          {status.label}
                        </span>
                        <div style={{ color: DC.text2, fontSize: 10.5, lineHeight: 1.7, marginTop: 6 }}>
                          آخر طلب {formatDateTime(request.last_requested_at)}
                          {request.sent_at && <><br />أُرسل {formatDateTime(request.sent_at)}</>}
                          {request.cooldown_until && <><br />القفل حتى {formatDateTime(request.cooldown_until)}</>}
                          {request.active_link_expires_at && <><br />الرابط الفعّال حتى {formatDateTime(request.active_link_expires_at)}</>}
                          {request.active_link_last_used_at && <><br />آخر استعمال للرابط {formatDateTime(request.active_link_last_used_at)}</>}
                          {request.linked_at && <><br />ارتبط {formatDateTime(request.linked_at)}</>}
                          {request.frozen_reason && <><br />سبب التجميد: {request.frozen_reason}</>}
                        </div>
                      </td>
                      <td style={{ ...cell, textAlign: "center", fontWeight: 950 }}>
                        {request.active_sessions}
                      </td>
                      <td style={{ ...cell, minWidth: 300 }}>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                          {request.status !== "blocked" && (
                            <>
                              <label style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, fontWeight: 900, color: DC.text2 }}>
                                مدة الرابط
                                <select
                                  aria-label={`مدة رابط طلب ${request.phone_local}`}
                                  value={linkDaysByRequest[request.id] || 7}
                                  disabled={!!busy}
                                  onChange={event => setLinkDaysByRequest(current => ({
                                    ...current,
                                    [request.id]: Number(event.target.value),
                                  }))}
                                  style={{ ...inputStyle, padding: "7px 8px", fontSize: 11.5, fontWeight: 900, cursor: "pointer" }}
                                >
                                  {LINK_DURATION_OPTIONS.map(option => (
                                    <option key={option.days} value={option.days}>{option.label}</option>
                                  ))}
                                </select>
                              </label>
                              <button
                                type="button"
                                disabled={!!busy}
                                onClick={() => generateAndOpenWhatsApp(request)}
                                style={buttonStyle("whatsapp")}
                              >
                                {busy === `generate-${request.id}`
                                  ? "جارٍ التوليد…"
                                  : request.status === "pending"
                                    ? "💬 توليد وفتح واتساب"
                                    : "💬 إعادة إرسال رابط"}
                              </button>
                            </>
                          )}
                          {generatedLink && (
                            <>
                              <a
                                href={generatedLink.whatsappUrl}
                                target="_blank"
                                rel="noreferrer"
                                style={{ ...buttonStyle("primary"), textDecoration: "none" }}
                              >
                                فتح واتساب
                              </a>
                              <button type="button" onClick={() => copyAccessLink(request)} style={buttonStyle()}>
                                نسخ الرابط
                              </button>
                            </>
                          )}
                          {(request.status === "link_ready" ||
                            (request.status === "linked" && !request.sent_at && request.active_link_expires_at)) && (
                            <button
                              type="button"
                              disabled={!!busy}
                              onClick={() => runAction(request, "admin_confirm_sent", "تم تأكيد الإرسال؛ بدأ قفل طلبات جديدة لهذا الرقم 30 يوماً، والرابط نفسه يبقى صالحاً طوال مدته.")}
                              style={buttonStyle("primary")}
                            >
                              ✓ أرسلت الرسالة
                            </button>
                          )}
                          {request.status === "frozen" && (
                            <button
                              type="button"
                              disabled={!!busy}
                              onClick={() => runAction(request, "admin_unfreeze", "أُلغي تجميد الطلب وعاد بانتظار الإرسال.")}
                              style={buttonStyle()}
                            >
                              إلغاء التجميد
                            </button>
                          )}
                          {!["ignored", "blocked", "expired"].includes(request.status) && (
                            <button
                              type="button"
                              disabled={!!busy}
                              onClick={() => runAction(request, "admin_ignore", "تم تجاهل الطلب وإلغاء أي رابط فعّال له.")}
                              style={buttonStyle()}
                            >
                              تجاهل
                            </button>
                          )}
                          {request.status === "blocked" ? (
                            <button
                              type="button"
                              disabled={!!busy}
                              onClick={() => runAction(request, "admin_unblock", "أُلغي حظر الرقم؛ يستطيع طلب رابط جديد من إعلانه.")}
                              style={buttonStyle()}
                            >
                              إلغاء الحظر
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={!!busy}
                              onClick={() => {
                                if (window.confirm(`حظر ${request.phone_local} من طلبات التعديل وإلغاء رابطه وجلساته؟`)) {
                                  runAction(request, "admin_block", "تم حظر الرقم وإلغاء روابطه وجلساته.");
                                }
                              }}
                              style={buttonStyle("danger")}
                            >
                              حظر الرقم
                            </button>
                          )}
                          {request.active_sessions > 0 && (
                            <button
                              type="button"
                              disabled={!!busy}
                              onClick={() => {
                                if (window.confirm(`إلغاء كل جلسات تعديل ${request.phone_local}؟\n\nلن يُلغى رابط واتساب؛ يستطيع المعلن إعادة الدخول به طوال مدته. لإبطال الرابط احظر الرقم أو احذف الطلب أو ولّد رابطاً جديداً.`)) {
                                  runAction(request, "admin_revoke_sessions", "تم إلغاء كل جلسات الرقم. الرابط نفسه ما يزال صالحاً طوال مدته.");
                                }
                              }}
                              style={buttonStyle()}
                            >
                              إلغاء الجلسات
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={!!busy}
                            onClick={() => deleteRequest(request)}
                            style={buttonStyle("danger")}
                          >
                            {busy === `admin_delete_request-${request.id}` ? "جارٍ الحذف…" : "🗑 حذف الطلب"}
                          </button>
                        </div>
                        {generatedLink && (
                          <div style={{ color: DC.text2, fontSize: 10.5, lineHeight: 1.6, marginTop: 7 }}>
                            الرابط الجديد صالح {generatedLink.durationLabel || "7 أيام"} حتى {formatDateTime(generatedLink.expiresAt)}،
                            ويمكن إعادة فتحه طوال هذه المدة حتى بعد تسجيل الخروج؛ لا يشاركه المعلن مع أحد.
                            توليد هذا الرابط أبطل أي رابط سابق. تغيير مدة الرابط وحده لا يغيّر هذا الرابط؛ تسري المدة عند توليد رابط جديد.
                            لا يبدأ قفل 30 يوماً إلا بعد ضغط «أرسلت الرسالة».
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
