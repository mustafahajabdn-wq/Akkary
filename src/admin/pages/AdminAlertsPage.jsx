import React, { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { BackButton } from "../../shared/components/common/BackButton.jsx";
import { IslamicPattern, Wave } from "../../shared/components/icons.jsx";
import { S } from "../../shared/styles/primitives.js";
import {
  fetchAdminAlerts,
  setAdminAlertStatus,
  deleteAdminAlert,
  fetchPendingAlertDeliveries,
  markAlertDeliverySent,
} from "../services/adminService.js";

// صفحة «🔔 التنبيهات» المستقلة: من فعّل التنبيهات الذكية وإدارتها
// (بحث، فلترة بالحالة، عدّادات، دمج المكرر، إيقاف/تشغيل/حذف).
// قائمة واتساب بانتظار الإرسال أعلى الصفحة؛ ضوابط الميزة في الإعدادات العامة.
const FILTERS = [
  { key: "all", label: "الكل" },
  { key: "active", label: "✅ مفعّل" },
  { key: "paused", label: "⏸️ موقوف" },
  { key: "expired", label: "⏳ منتهي" },
  { key: "no_number", label: "📵 بلا رقم" },
  { key: "duplicate", label: "♻️ مكرر" },
];

function isExpired(a) {
  return !!(a.expires_at && new Date(a.expires_at) <= new Date());
}

function stateOf(a) {
  if (isExpired(a)) return "expired";
  return a.status === "active" ? "active" : "paused";
}

const STATE_LABELS = {
  active: "✅ مفعّل",
  paused: "⏸️ موقوف",
  expired: "⏳ منتهي",
};

function fmtDateTime(v) {
  if (!v) return "";
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleString("ar-SY", {
        day: "numeric", month: "short", hour: "numeric", minute: "2-digit",
      });
}

// حالة واتساب تسليم واحد (آخر تسليم أو مطابقة بعينها في القائمة)
function whatsappLabel(status, at, skipReason, hasNumber) {
  const log = { whatsapp_status: status, whatsapp_at: at, whatsapp_skip_reason: skipReason };
  switch (log.whatsapp_status) {
    case "pending":
      return "💬 واتساب: محجوز بانتظار الإرسال";
    case "sent":
      return `💬 واتساب: أُرسل${log.whatsapp_at ? " · " + fmtDateTime(log.whatsapp_at) : ""}`;
    case "skipped":
      if (log.whatsapp_skip_reason === "blocked")
        return "💬 واتساب: لم يُرسل (الرقم أوقف الرسائل)";
      if (log.whatsapp_skip_reason === "whatsapp_disabled")
        return "💬 واتساب: لم يُرسل (الواتساب معطّل بالإعدادات)";
      return hasNumber
        ? "💬 واتساب: لم يُرسل (كان بلا رقم)"
        : "💬 واتساب: لا رقم";
    case "no_number":
      return "💬 واتساب: لا رقم";
    default:
      return "💬 واتساب: لا رسالة بعد";
  }
}

function whatsappLogLabel(a) {
  const log = a.delivery_log || {};
  return whatsappLabel(log.whatsapp_status, log.whatsapp_at, log.whatsapp_skip_reason, !!a.whatsapp_number);
}

function whatsappEventLabel(a, ev) {
  return whatsappLabel(ev.whatsapp_status, ev.whatsapp_at, ev.whatsapp_skip_reason, !!a.whatsapp_number);
}

// داخل عمود الواتساب بالجدول: الحالة فقط، فالعنوان يحمل «💬 إشعارات الواتساب»
function whatsappCellLabel(a, ev) {
  return whatsappEventLabel(a, ev).replace(/^💬 واتساب: /, "");
}

// نص رسالة الواتساب مع روابط المزيد/إيقاف/احذف رقمي — واحد لقائمة
// الانتظار أعلى الصفحة ولزر الإرسال داخل خلية الجدول.
function whatsappSendText(id, message, token) {
  const links = ["more", "stop", "delete"].map(a =>
    `https://www.blabladar.com/api/match-action?d=${id}&a=alert_${a}&t=${token}`);
  return (message || "") + "\n\nخياراتك:\nالمزيد: " + links[0] +
    "\nإيقاف: " + links[1] + "\nاحذف رقمي: " + links[2];
}

// مفتاح التكرار: نفس الحساب ونفس وصف التنبيه
function dupKey(a) {
  return `${a.user_id || a.account_name || ""}|${String(a.description || "").trim()}`;
}

export default function AdminAlertsPage({ setPage, DC, user }) {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [merging, setMerging] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [openLogs, setOpenLogs] = useState({});
  const [pendingDeliveries, setPendingDeliveries] = useState([]);
  const [sendingId, setSendingId] = useState(null);

  async function load() {
    setLoading(true);
    try {
      const [alertRows, deliveries] = await Promise.all([
        fetchAdminAlerts(),
        fetchPendingAlertDeliveries().catch(() => []),
      ]);
      setAlerts(alertRows);
      setPendingDeliveries(Array.isArray(deliveries) ? deliveries : []);
    } catch {
      setAlerts([]);
      setPendingDeliveries([]);
    } finally {
      setLoading(false);
    }
  }

  async function markSent(d) {
    if (sendingId) return;
    setSendingId(d.id);
    try {
      await markAlertDeliverySent(d.id);
      setPendingDeliveries(p => p.filter(x => x.id !== d.id));
      // حدّث سجل الإرسال في صف التنبيه ليعكس «أُرسل» فوراً
      setAlerts(await fetchAdminAlerts());
    } catch (error) {
      alert(error?.message || "تعذر تسجيل الإرسال");
    } finally {
      setSendingId(null);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const dupCounts = useMemo(() => {
    const counts = {};
    for (const a of alerts) counts[dupKey(a)] = (counts[dupKey(a)] || 0) + 1;
    return counts;
  }, [alerts]);

  const duplicateExtra = useMemo(
    () =>
      Object.values(dupCounts).reduce(
        (sum, n) => sum + (n > 1 ? n - 1 : 0),
        0
      ),
    [dupCounts]
  );

  const stats = useMemo(
    () => ({
      total: alerts.length,
      active: alerts.filter(a => stateOf(a) === "active").length,
      withNumber: alerts.filter(a => a.whatsapp_number).length,
      noNumber: alerts.filter(a => !a.whatsapp_number).length,
    }),
    [alerts]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, "");
    return alerts.filter(a => {
      if (filter === "duplicate") {
        if ((dupCounts[dupKey(a)] || 0) < 2) return false;
      } else if (filter === "no_number") {
        if (a.whatsapp_number) return false;
      } else if (filter !== "all" && stateOf(a) !== filter) {
        return false;
      }
      if (!q) return true;
      const hay = `${a.account_name || ""} ${a.description || ""}`.toLowerCase();
      if (hay.includes(q)) return true;
      return !!(
        qDigits &&
        String(a.whatsapp_number || "").replace(/\D/g, "").includes(qDigits)
      );
    });
  }, [alerts, query, filter, dupCounts]);

  if (
    user?.role !== "admin" &&
    !(user?.allowedPages || []).includes("adminAlerts")
  ) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  async function toggleAlert(a) {
    if (busyId || merging) return;
    const next = a.status === "active" ? "paused" : "active";
    setBusyId(a.id);
    try {
      await setAdminAlertStatus(a.id, next);
      setAlerts(p => p.map(x => (x.id === a.id ? { ...x, status: next } : x)));
    } catch (error) {
      alert(error?.message || "تعذر تغيير حالة التنبيه");
    } finally {
      setBusyId(null);
    }
  }

  async function removeAlert(a) {
    if (busyId || merging) return;
    if (
      !window.confirm(
        `حذف تنبيه «${a.description}» لحساب ${a.account_name} نهائياً؟`
      )
    )
      return;
    setBusyId(a.id);
    try {
      await deleteAdminAlert(a.id);
      setAlerts(p => p.filter(x => x.id !== a.id));
    } catch (error) {
      alert(error?.message || "تعذر حذف التنبيه");
    } finally {
      setBusyId(null);
    }
  }

  // دمج المكررات: يُبقى الأفضل من كل مجموعة (مفعّل ثم الأبعد انتهاءً)
  // وتُحذف النسخ الزائدة نهائياً.
  async function mergeDuplicates() {
    if (merging || busyId || duplicateExtra === 0) return;
    if (
      !window.confirm(
        `يوجد ${duplicateExtra} تنبيه مكرر من نفس الحساب والوصف. دمجها بحذف النسخ الزائدة والإبقاء على واحد من كل مجموعة؟`
      )
    )
      return;
    const groups = {};
    for (const a of alerts) (groups[dupKey(a)] ||= []).push(a);
    const extras = [];
    for (const group of Object.values(groups)) {
      if (group.length < 2) continue;
      const sorted = [...group].sort((x, y) => {
        const rank = a => (stateOf(a) === "active" ? 0 : 1);
        if (rank(x) !== rank(y)) return rank(x) - rank(y);
        return (
          new Date(y.expires_at || 0) - new Date(x.expires_at || 0) ||
          new Date(y.created_at || 0) - new Date(x.created_at || 0)
        );
      });
      extras.push(...sorted.slice(1));
    }
    setMerging(true);
    const deleted = new Set();
    try {
      for (const a of extras) {
        await deleteAdminAlert(a.id);
        deleted.add(a.id);
      }
    } catch (error) {
      alert(error?.message || "تعذر إكمال دمج المكررات");
    } finally {
      if (deleted.size)
        setAlerts(p => p.filter(x => !deleted.has(x.id)));
      setMerging(false);
    }
  }

  const border = DC?.border || "#DDE8E1";
  const card = {
    background: DC?.white || "#fff",
    borderRadius: 12,
    border: "1.5px solid " + border,
  };
  const btn = {
    padding: "7px 14px",
    borderRadius: 9,
    border: "1.5px solid " + border,
    background: "transparent",
    color: DC?.text || "#1A2E20",
    fontSize: 11,
    fontWeight: 800,
    cursor: "pointer",
    fontFamily: "inherit",
  };

  const statCards = [
    { label: "المجموع", value: stats.total },
    { label: "✅ مفعّلة", value: stats.active },
    { label: "💬 برقم واتساب", value: stats.withNumber },
    { label: "📵 بلا رقم", value: stats.noNumber },
  ];

  return (
    <div style={S.pageShell(DC)}>
      <div
        style={{
          background: "#374151",
          padding: "48px 16px 50px",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <IslamicPattern opacity={0.1} color="#FFFFFF" width={430} height={200} />
        <div style={S.absTopRight14}>
          <BackButton onPress={() => setPage("adminDashboard")} />
        </div>
        <div style={S.relZ1}>
          <div style={S.title20White}>🔔 التنبيهات</div>
          <div style={{ fontSize: 12, color: "#D1D5DB", marginTop: 4 }}>
            من فعّل التنبيهات الذكية وإدارتها
          </div>
        </div>
        <Wave />
      </div>

      <div style={S.pad14Bottom80}>
        {loading ? (
          <div style={S.emptyStateCentered}>⏳</div>
        ) : (
          <>
            <div style={{ ...card, overflow: "hidden", marginBottom: 12 }}>
              <div
                style={{
                  padding: "12px 16px",
                  fontSize: 13,
                  fontWeight: 900,
                  color: DC?.text || "#1A2E20",
                  borderBottom: "1px solid " + border,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                💬 تنبيهات واتساب بانتظار الإرسال
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 900,
                    color: pendingDeliveries.length ? "#fff" : (DC?.text2 || "#64748B"),
                    background: pendingDeliveries.length ? "#128C4B" : (DC?.bg || "#F2F5F3"),
                    borderRadius: 999,
                    padding: "2px 10px",
                  }}
                >
                  {pendingDeliveries.length}
                </span>
              </div>
              {pendingDeliveries.length === 0 ? (
                <div
                  style={{
                    padding: "14px 16px",
                    fontSize: 12,
                    color: DC?.text2 || "#64748B",
                    textAlign: "center",
                  }}
                >
                  لا رسائل بانتظار الإرسال
                </div>
              ) : (
                pendingDeliveries.map(d => {
                  const text = whatsappSendText(d.id, d.message, d.token);
                  return (
                    <div
                      key={d.id}
                      style={{
                        padding: "12px 16px",
                        borderBottom: "1px solid " + border,
                      }}
                    >
                      <div
                        style={{
                          fontSize: 13,
                          fontWeight: 800,
                          color: DC?.text || "#1A2E20",
                        }}
                      >
                        {d.account_name || "حساب بلا اسم"}
                        {" · "}
                        <span dir="ltr">{d.phone}</span>
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          color: DC?.text2 || "#64748B",
                          marginTop: 3,
                          lineHeight: 1.8,
                        }}
                      >
                        {d.listing_id ? (
                          <a
                            href={`/listing/${d.listing_id}`}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              color: "#1A4A2E",
                              fontWeight: 800,
                              textDecoration: "none",
                            }}
                          >
                            {d.listing_title || `إعلان ${d.listing_id}`}
                          </a>
                        ) : (
                          d.listing_title || ""
                        )}
                        {d.created_at ? ` · ${fmtDateTime(d.created_at)}` : ""}
                      </div>
                      <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                        <a
                          href={`https://wa.me/${d.phone}?text=${encodeURIComponent(text)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            padding: "7px 14px",
                            borderRadius: 9,
                            background: "#128C4B",
                            color: "#fff",
                            fontSize: 11,
                            fontWeight: 800,
                            textDecoration: "none",
                          }}
                        >
                          💬 إرسال واتساب
                        </a>
                        <button
                          type="button"
                          disabled={sendingId === d.id}
                          onClick={() => markSent(d)}
                          style={{
                            ...btn,
                            color: DC?.text2 || "#64748B",
                            cursor: sendingId === d.id ? "wait" : "pointer",
                          }}
                        >
                          {sendingId === d.id ? "⏳" : "✓ تم الإرسال"}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(4, 1fr)",
                gap: 8,
                marginBottom: 12,
              }}
            >
              {statCards.map(s => (
                <div
                  key={s.label}
                  style={{ ...card, padding: "10px 6px", textAlign: "center" }}
                >
                  <div
                    style={{
                      fontSize: 18,
                      fontWeight: 900,
                      color: DC?.text || "#1A2E20",
                    }}
                  >
                    {s.value}
                  </div>
                  <div
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      color: DC?.text2 || "#64748B",
                      marginTop: 2,
                    }}
                  >
                    {s.label}
                  </div>
                </div>
              ))}
            </div>

            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="🔎 ابحث بالاسم أو الرقم أو وصف التنبيه"
              style={{
                width: "100%",
                boxSizing: "border-box",
                padding: "11px 14px",
                borderRadius: 12,
                border: "1.5px solid " + border,
                background: DC?.white || "#fff",
                color: DC?.text || "#1A2E20",
                fontSize: 13,
                fontFamily: "inherit",
                marginBottom: 10,
              }}
            />

            <div
              style={{
                display: "flex",
                gap: 6,
                overflowX: "auto",
                paddingBottom: 4,
                marginBottom: 12,
              }}
            >
              {FILTERS.filter(
                f => f.key !== "duplicate" || duplicateExtra > 0
              ).map(f => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFilter(f.key)}
                  style={{
                    ...btn,
                    whiteSpace: "nowrap",
                    background:
                      filter === f.key ? "#1A4A2E" : "transparent",
                    color: filter === f.key ? "#fff" : DC?.text || "#1A2E20",
                    borderColor: filter === f.key ? "#1A4A2E" : border,
                  }}
                >
                  {f.label}
                </button>
              ))}
              <button
                type="button"
                onClick={load}
                style={{ ...btn, whiteSpace: "nowrap", marginInlineStart: "auto" }}
              >
                🔄 تحديث
              </button>
            </div>

            {duplicateExtra > 0 && (
              <div
                style={{
                  ...card,
                  borderColor: "#FDE68A",
                  background: "#FFFBEB",
                  padding: "12px 16px",
                  marginBottom: 12,
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 800, color: "#92400E" }}>
                  ⚠️ يوجد {duplicateExtra} تنبيه مكرر من نفس الحساب والوصف
                </div>
                <button
                  type="button"
                  disabled={merging}
                  onClick={mergeDuplicates}
                  style={{
                    ...btn,
                    marginInlineStart: "auto",
                    borderColor: "#F59E0B",
                    color: "#92400E",
                    cursor: merging ? "wait" : "pointer",
                  }}
                >
                  {merging ? "⏳ جارٍ الدمج…" : "♻️ دمج المكررات"}
                </button>
              </div>
            )}

            <div style={{ ...card, overflow: "hidden" }}>
              {visible.length === 0 ? (
                <div
                  style={{
                    padding: "16px",
                    fontSize: 12,
                    color: DC?.text2 || "#64748B",
                    textAlign: "center",
                  }}
                >
                  {alerts.length === 0
                    ? "لا تنبيهات بعد"
                    : "لا نتائج مطابقة للبحث أو الفلتر"}
                </div>
              ) : (
                visible.map(a => {
                  const state = stateOf(a);
                  const busy = busyId === a.id;
                  const dup = dupCounts[dupKey(a)] || 0;
                  const events = a.delivery_log?.events || [];
                  const logOpen = !!openLogs[a.id];
                  return (
                    <div
                      key={a.id}
                      style={{
                        padding: "12px 16px",
                        borderBottom: "1px solid " + border,
                      }}
                    >
                      <div
                        style={{
                          fontSize: 13,
                          fontWeight: 800,
                          color: DC?.text || "#1A2E20",
                        }}
                      >
                        {a.account_name}
                        {" · "}
                        {a.whatsapp_number ? (
                          <span dir="ltr">{a.whatsapp_number}</span>
                        ) : (
                          "لا رقم"
                        )}
                        {dup > 1 && (
                          <span
                            style={{
                              marginInlineStart: 8,
                              fontSize: 10,
                              fontWeight: 800,
                              color: "#92400E",
                              background: "#FEF3C7",
                              borderRadius: 999,
                              padding: "2px 8px",
                            }}
                          >
                            ♻️ مكرر ×{dup}
                          </span>
                        )}
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          color: DC?.text2 || "#64748B",
                          marginTop: 3,
                        }}
                      >
                        🔔 {a.description}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          color: DC?.text2 || "#64748B",
                          marginTop: 3,
                        }}
                      >
                        {STATE_LABELS[state]}
                        {a.expires_at
                          ? ` · حتى ${new Date(a.expires_at).toLocaleDateString("ar-SY")}`
                          : ""}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          color: DC?.text2 || "#64748B",
                          marginTop: 6,
                          paddingTop: 6,
                          borderTop: "1px dashed " + border,
                          lineHeight: 1.9,
                        }}
                      >
                        {a.delivery_log?.count > 0 ? (
                          <>
                            <div>
                              📨 آخر إشعار موقع:{" "}
                              {fmtDateTime(a.delivery_log.last_at)}
                              {a.delivery_log.last_listing_id ? (
                                <>
                                  {" · "}
                                  <a
                                    href={`/listing/${a.delivery_log.last_listing_id}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    style={{
                                      color: "#1A4A2E",
                                      fontWeight: 800,
                                      textDecoration: "none",
                                    }}
                                  >
                                    {a.delivery_log.last_listing_title ||
                                      `إعلان ${a.delivery_log.last_listing_id}`}
                                  </a>
                                </>
                              ) : null}
                              {` · المرسلة: ${a.delivery_log.count}`}
                              {a.delivery_log.last_read === true
                                ? " · قرأها"
                                : a.delivery_log.last_read === false
                                  ? " · لم تُقرأ بعد"
                                  : ""}
                            </div>
                            <div>{whatsappLogLabel(a)}</div>
                          </>
                        ) : (
                          <div>
                            📨 لم يُرسل إشعار بعد · {whatsappLogLabel(a)}
                          </div>
                        )}
                      </div>
                      {logOpen && events.length > 0 && (
                        <div
                          style={{
                            marginTop: 8,
                            border: "1px solid " + border,
                            borderRadius: 10,
                            overflow: "hidden",
                          }}
                        >
                          {/* جدول متزامن: كل صف مطابقة واحدة،
                              عمود إشعارات الموقع وعمود إشعارات الواتساب */}
                          <table
                            style={{
                              width: "100%",
                              borderCollapse: "collapse",
                              tableLayout: "fixed",
                            }}
                          >
                            <thead>
                              <tr
                                style={{
                                  background: DC?.bg || "#F2F5F3",
                                  color: DC?.text || "#1A2E20",
                                  fontSize: 11,
                                  fontWeight: 900,
                                }}
                              >
                                <th
                                  style={{
                                    width: "55%",
                                    padding: "8px 10px",
                                    textAlign: "right",
                                    borderBottom: "1px solid " + border,
                                  }}
                                >
                                  📨 إشعارات الموقع
                                </th>
                                <th
                                  style={{
                                    width: "45%",
                                    padding: "8px 10px",
                                    textAlign: "right",
                                    borderBottom: "1px solid " + border,
                                    borderInlineStart: "1px solid " + border,
                                  }}
                                >
                                  💬 إشعارات الواتساب
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {events.map((ev, i) => {
                                const cell = {
                                  padding: "8px 10px",
                                  fontSize: 11,
                                  color: DC?.text2 || "#64748B",
                                  lineHeight: 1.8,
                                  verticalAlign: "top",
                                  overflowWrap: "anywhere",
                                  borderBottom:
                                    i < events.length - 1
                                      ? "1px solid " + border
                                      : "none",
                                  background:
                                    i % 2
                                      ? "transparent"
                                      : (DC?.bg || "#F8FAF9"),
                                };
                                return (
                                  <tr key={`${ev.listing_id ?? "x"}-${ev.at ?? i}`}>
                                    <td style={cell}>
                                      <div>{fmtDateTime(ev.at)}</div>
                                      {ev.listing_id ? (
                                        <a
                                          href={`/listing/${ev.listing_id}`}
                                          target="_blank"
                                          rel="noreferrer"
                                          style={{
                                            color: "#1A4A2E",
                                            fontWeight: 800,
                                            textDecoration: "none",
                                          }}
                                        >
                                          {ev.listing_title || `إعلان ${ev.listing_id}`}
                                        </a>
                                      ) : ev.listing_title ? (
                                        <div>{ev.listing_title}</div>
                                      ) : null}
                                      {ev.is_read === true ? (
                                        <div>✅ قرأها</div>
                                      ) : ev.is_read === false ? (
                                        <div>⏳ لم تُقرأ بعد</div>
                                      ) : null}
                                    </td>
                                    <td
                                      style={{
                                        ...cell,
                                        borderInlineStart: "1px solid " + border,
                                      }}
                                    >
                                      <div>{whatsappCellLabel(a, ev)}</div>
                                      {ev.whatsapp_status === "pending" &&
                                        ev.delivery_id && (
                                          <div
                                            style={{
                                              display: "flex",
                                              gap: 6,
                                              marginTop: 6,
                                              flexWrap: "wrap",
                                            }}
                                          >
                                            <a
                                              href={`https://wa.me/${String(ev.whatsapp_phone || a.whatsapp_number || "").replace(/\D/g, "")}?text=${encodeURIComponent(whatsappSendText(ev.delivery_id, ev.whatsapp_message, ev.whatsapp_token))}`}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              style={{
                                                padding: "6px 10px",
                                                borderRadius: 8,
                                                background: "#128C4B",
                                                color: "#fff",
                                                fontSize: 11,
                                                fontWeight: 800,
                                                textDecoration: "none",
                                                whiteSpace: "nowrap",
                                              }}
                                            >
                                              💬 إرسال
                                            </a>
                                            <button
                                              type="button"
                                              disabled={sendingId === ev.delivery_id}
                                              onClick={() =>
                                                markSent({ id: ev.delivery_id })
                                              }
                                              style={{
                                                ...btn,
                                                padding: "6px 10px",
                                                borderRadius: 8,
                                                color: DC?.text2 || "#64748B",
                                                whiteSpace: "nowrap",
                                                cursor:
                                                  sendingId === ev.delivery_id
                                                    ? "wait"
                                                    : "pointer",
                                              }}
                                            >
                                              {sendingId === ev.delivery_id
                                                ? "⏳"
                                                : "✓ تم الإرسال"}
                                            </button>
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
                      <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                        <button
                          type="button"
                          disabled={events.length === 0}
                          onClick={() =>
                            setOpenLogs(p => ({ ...p, [a.id]: !p[a.id] }))
                          }
                          style={{
                            ...btn,
                            borderColor: logOpen ? "#1A4A2E" : border,
                            color: logOpen ? "#1A4A2E" : DC?.text || "#1A2E20",
                            opacity: events.length === 0 ? 0.5 : 1,
                            cursor: events.length === 0 ? "default" : "pointer",
                          }}
                        >
                          📨 كل الإشعارات ({events.length}) {logOpen ? "▲" : "▼"}
                        </button>
                        <button
                          type="button"
                          disabled={busy || merging}
                          onClick={() => toggleAlert(a)}
                          style={{ ...btn, cursor: busy ? "wait" : "pointer" }}
                        >
                          {a.status === "active" ? "⏸️ إيقاف" : "▶️ تشغيل"}
                        </button>
                        <button
                          type="button"
                          disabled={busy || merging}
                          onClick={() => removeAlert(a)}
                          style={{
                            ...btn,
                            borderColor: "#FECACA",
                            color: "#DC2626",
                            cursor: busy ? "wait" : "pointer",
                          }}
                        >
                          🗑 حذف
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
