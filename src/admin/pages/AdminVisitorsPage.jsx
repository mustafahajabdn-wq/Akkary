import React, { useCallback, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { BackButton } from "../../shared/components/common/BackButton.jsx";
import { C } from "../../shared/constants/colors.js";
import { S } from "../../shared/styles/primitives.js";
import { getVisitorStats, getVisitorSessionPages } from "../services/visitorStatsService.js";

// صفحة الزوار للإدارة الكاملة فقط: من أين جاء الزائر، وأين دخل،
// وبأي جهاز ومتصفح، وكم صفحة زار وكم بقي، وهل نقر هاتفاً أو واتساب.
// الزائر المجهول بلا اسم ولا هاتف ولا IP؛ المسجل يظهر باسمه.

const PERIODS = [
  ["today", "اليوم"],
  ["week", "آخر 7 أيام"],
  ["month", "آخر 30 يوماً"],
];

const SOURCE_LABELS = {
  google: "🔍 غوغل",
  facebook: "📘 فيسبوك",
  instagram: "📷 إنستغرام",
  whatsapp: "💬 واتساب",
  telegram: "✈️ تيليغرام",
  youtube: "▶️ يوتيوب",
  tiktok: "🎵 تيك توك",
  twitter: "🐦 إكس/تويتر",
  direct: "➡️ مباشر",
  other: "🌐 موقع آخر",
};

const DEVICE_LABELS = { mobile: "📱 موبايل", tablet: "📱 تابلت", desktop: "💻 حاسوب" };
const DISPLAY_LABELS = {
  browser: "🌐 متصفح",
  standalone: "📲 التطبيق المثبت",
  inapp: "📱 داخل تطبيق آخر",
};
const IN_APP_LABELS = {
  facebook: "داخل فيسبوك",
  instagram: "داخل إنستغرام",
  telegram: "داخل تيليغرام",
  tiktok: "داخل تيك توك",
  snapchat: "داخل سناب شات",
  twitter: "داخل إكس",
};

function sourceLabel(session) {
  const base = SOURCE_LABELS[session?.source] || SOURCE_LABELS.other;
  const extra = session?.utm_source || session?.referrer_host || "";
  return extra && session?.source === "other" ? `${base} (${extra})` : base;
}

function sourceKeyLabel(key) {
  const [source, utm] = String(key || "").split("|");
  const base = SOURCE_LABELS[source] || SOURCE_LABELS.other;
  return utm ? `${base} (${utm})` : base;
}

function browserLabel(session) {
  if (session?.in_app_browser) {
    return IN_APP_LABELS[session.in_app_browser] || "داخل تطبيق آخر";
  }
  return session?.browser || "متصفح غير معروف";
}

function formatDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds || 0)));
  if (total < 60) return `${total} ثانية`;
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  if (minutes < 60) return rest ? `${minutes} دقيقة و${rest} ثانية` : `${minutes} دقيقة`;
  const hours = Math.floor(minutes / 60);
  return `${hours} ساعة و${minutes % 60} دقيقة`;
}

function formatTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("ar-SY", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Damascus",
  });
}

function Breakdown({ title, rows, labelOf, DC }) {
  const max = Math.max(1, ...rows.map(row => row.count));
  return (
    <div
      style={{
        background: DC?.white || "#fff",
        border: `1px solid ${DC?.border || "#DDE8E1"}`,
        borderRadius: 12,
        padding: 12,
        minWidth: 0,
      }}
    >
      <div style={{ fontSize: 12, fontWeight: 900, color: DC?.text || "#173B29", marginBottom: 8 }}>
        {title}
      </div>
      {rows.length === 0 ? (
        <div style={{ fontSize: 11, color: DC?.text3 || "#64748B" }}>لا بيانات بعد</div>
      ) : (
        rows.map(row => (
          <div key={row.key} style={{ marginBottom: 7, minWidth: 0 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 8,
                fontSize: 11,
                color: DC?.text || "#173B29",
              }}
            >
              <span
                style={{
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  minWidth: 0,
                }}
                dir="auto"
              >
                {labelOf(row.key)}
              </span>
              <b>{row.count}</b>
            </div>
            <div
              style={{
                height: 6,
                borderRadius: 99,
                background: DC?.border || "#E2E8F0",
                marginTop: 3,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: `${Math.round((row.count / max) * 100)}%`,
                  background: C.primary,
                  borderRadius: 99,
                }}
              />
            </div>
          </div>
        ))
      )}
    </div>
  );
}

export default function AdminVisitorsPage({ setPage, DC, user }) {
  const [period, setPeriod] = useState("today");
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openSessionId, setOpenSessionId] = useState("");
  const [sessionPages, setSessionPages] = useState({});
  const [pagesLoading, setPagesLoading] = useState("");

  const load = useCallback(async nextPeriod => {
    setLoading(true);
    setError("");
    try {
      setStats(await getVisitorStats(nextPeriod));
    } catch (loadError) {
      console.warn("[AdminVisitors] load failed", loadError);
      setError("تعذر تحميل بيانات الزوار. جرّب التحديث بعد قليل.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "admin") void load(period);
  }, [load, period, user?.role]);

  if (user?.role !== "admin") return <Navigate to="/admin/dashboard" replace />;

  async function toggleSession(session) {
    if (openSessionId === session.id) {
      setOpenSessionId("");
      return;
    }
    setOpenSessionId(session.id);
    if (sessionPages[session.id]) return;
    setPagesLoading(session.id);
    try {
      const pages = await getVisitorSessionPages(session.id);
      setSessionPages(prev => ({ ...prev, [session.id]: pages }));
    } catch {
      setSessionPages(prev => ({ ...prev, [session.id]: [] }));
    } finally {
      setPagesLoading("");
    }
  }

  const totals = stats?.totals;
  const sessions = stats?.sessions || [];

  return (
    <div style={S.pageShell(DC)}>
      <div style={S.primaryHero(C.primary)}>
        <div style={S.absTopRight14}>
          <BackButton onPress={() => setPage("adminDashboard")} />
        </div>
        <div style={{ ...S.relZ1, paddingTop: 14 }}>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,.72)", fontWeight: 800 }}>
            من أين جاءوا وكيف ظهر لهم الموقع
          </div>
          <div style={{ fontSize: 21, color: "#fff", fontWeight: 900, marginTop: 5 }}>
            👣 الزوار
          </div>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,.78)", marginTop: 7 }}>
            المصدر وصفحة الدخول والجهاز والصفحات والمدة لكل جلسة
          </div>
        </div>
      </div>

      <div style={{ padding: 14, paddingBottom: 80, maxWidth: 860, margin: "0 auto", boxSizing: "border-box" }}>
        <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
          {PERIODS.map(([key, label]) => (
            <button
              key={key}
              onClick={() => setPeriod(key)}
              style={{
                border: `1px solid ${period === key ? C.primary : DC?.border || "#DDE8E1"}`,
                background: period === key ? C.primary : DC?.white || "#fff",
                color: period === key ? "#fff" : DC?.text || "#173B29",
                borderRadius: 99,
                padding: "7px 14px",
                fontFamily: "inherit",
                fontSize: 12,
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              {label}
            </button>
          ))}
          <button
            onClick={() => void load(period)}
            style={{
              border: `1px solid ${DC?.border || "#DDE8E1"}`,
              background: DC?.white || "#fff",
              color: DC?.text || "#173B29",
              borderRadius: 99,
              padding: "7px 14px",
              fontFamily: "inherit",
              fontSize: 12,
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            🔄 تحديث
          </button>
        </div>

        {error ? (
          <div
            role="alert"
            style={{ background: "#FEF2F2", color: "#991B1B", borderRadius: 10, padding: 12, fontSize: 12, marginBottom: 12 }}
          >
            {error}
          </div>
        ) : null}

        {stats?.notActivated ? (
          <div
            style={{
              background: "#FFFBEB",
              border: "1px solid #FDE68A",
              color: "#92400E",
              borderRadius: 12,
              padding: 14,
              fontSize: 12,
              lineHeight: 1.9,
            }}
          >
            ⏳ <b>تتبع الزوار ينتظر التفعيل:</b> الصق ملف{" "}
            <b dir="ltr">tabu-akhdar-visitor-analytics.sql</b> كاملاً مرة واحدة في Supabase ←
            SQL Editor ← Run. بعدها تبدأ الجلسات بالظهور هنا من أول زائر جديد، ولا توجد بيانات
            قبل لحظة التفعيل.
          </div>
        ) : loading && !stats ? (
          <div style={{ textAlign: "center", padding: 30, color: DC?.text3 || "#64748B", fontSize: 12 }}>
            ⏳ جارٍ تحميل الزوار...
          </div>
        ) : stats ? (
          <>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit,minmax(120px,1fr))",
                gap: 8,
                marginBottom: 12,
              }}
            >
              {[
                ["الجلسات", totals.sessions],
                ["زوار فريدون", totals.uniqueVisitors],
                ["منها مسجلون", totals.registered],
                ["صفحات شوهدت", totals.pageViews],
                ["متوسط مدة الجلسة", formatDuration(totals.averageDuration)],
                ["نقرات هاتف / واتساب", `${totals.phoneClicks} / ${totals.whatsappClicks}`],
              ].map(([label, value]) => (
                <div
                  key={label}
                  style={{
                    background: DC?.white || "#fff",
                    border: `1px solid ${DC?.border || "#DDE8E1"}`,
                    borderRadius: 12,
                    padding: 10,
                    minWidth: 0,
                  }}
                >
                  <div style={{ color: DC?.text3 || "#64748B", fontSize: 10, fontWeight: 700 }}>{label}</div>
                  <div style={{ color: DC?.text || "#173B29", fontSize: 17, fontWeight: 900, marginTop: 4 }}>
                    {loading ? "…" : value}
                  </div>
                </div>
              ))}
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))",
                gap: 8,
                marginBottom: 14,
              }}
            >
              <Breakdown title="المصادر" rows={stats.bySource} labelOf={sourceKeyLabel} DC={DC} />
              <Breakdown title="صفحات الدخول" rows={stats.byLanding} labelOf={key => key} DC={DC} />
              <Breakdown
                title="الأجهزة"
                rows={stats.byDevice}
                labelOf={key => DEVICE_LABELS[key] || key}
                DC={DC}
              />
              <Breakdown
                title="المتصفحات"
                rows={stats.byBrowser}
                labelOf={key =>
                  key.startsWith("inapp:")
                    ? IN_APP_LABELS[key.slice(6)] || "داخل تطبيق آخر"
                    : key
                }
                DC={DC}
              />
              <Breakdown
                title="طريقة الفتح"
                rows={stats.byDisplayMode}
                labelOf={key => DISPLAY_LABELS[key] || key}
                DC={DC}
              />
              <Breakdown title="أنظمة التشغيل" rows={stats.byOs} labelOf={key => key} DC={DC} />
            </div>

            <div style={{ fontSize: 13, fontWeight: 900, color: DC?.text || "#173B29", marginBottom: 8 }}>
              الجلسات ({sessions.length}) — اضغط جلسة لترى صفحاتها
            </div>
            {sessions.length === 0 ? (
              <div
                style={{
                  textAlign: "center",
                  padding: 24,
                  color: DC?.text3 || "#64748B",
                  fontSize: 12,
                  background: DC?.white || "#fff",
                  border: `1px solid ${DC?.border || "#DDE8E1"}`,
                  borderRadius: 12,
                }}
              >
                لا جلسات في هذه الفترة بعد. تظهر الجلسة هنا بعد دخول زائر جديد.
              </div>
            ) : (
              sessions.slice(0, 100).map(session => {
                const open = openSessionId === session.id;
                const pages = sessionPages[session.id] || [];
                return (
                  <div
                    key={session.id}
                    style={{
                      background: DC?.white || "#fff",
                      border: `1px solid ${DC?.border || "#DDE8E1"}`,
                      borderRadius: 12,
                      padding: 11,
                      marginBottom: 8,
                      minWidth: 0,
                    }}
                  >
                    <button
                      onClick={() => void toggleSession(session)}
                      style={{
                        width: "100%",
                        background: "none",
                        border: "none",
                        padding: 0,
                        fontFamily: "inherit",
                        textAlign: "start",
                        cursor: "pointer",
                        color: DC?.text || "#173B29",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 8,
                          flexWrap: "wrap",
                          fontSize: 12,
                          fontWeight: 900,
                        }}
                      >
                        <span>
                          {sourceLabel(session)} ←{" "}
                          <span dir="ltr" style={{ unicodeBidi: "embed" }}>
                            {session.landing_path || "/"}
                          </span>
                        </span>
                        <span style={{ color: DC?.text3 || "#64748B", fontWeight: 700 }}>
                          {formatTime(session.started_at)}
                        </span>
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          color: DC?.text3 || "#64748B",
                          marginTop: 5,
                          lineHeight: 1.9,
                        }}
                      >
                        {DEVICE_LABELS[session.device_type] || session.device_type || "جهاز"} •{" "}
                        {browserLabel(session)}
                        {session.os ? ` • ${session.os}` : ""}
                        {session.display_mode === "standalone" ? " • التطبيق المثبت" : ""}
                        {session.screen_width
                          ? ` • شاشة ${session.screen_width}×${session.screen_height}`
                          : ""}
                        <br />
                        {session.page_count || 0} صفحة • بقي {formatDuration(session.duration_seconds)}
                        {session.phone_clicks ? ` • 📞 ${session.phone_clicks}` : ""}
                        {session.whatsapp_clicks ? ` • 💬 ${session.whatsapp_clicks}` : ""}
                        {" • "}
                        {session.user_id
                          ? `مسجل${session.user_name ? `: ${session.user_name}` : ""}`
                          : "زائر مجهول"}
                        {session.utm_campaign ? ` • حملة: ${session.utm_campaign}` : ""}
                        <span style={{ float: "left" }}>{open ? "▲" : "▼"}</span>
                      </div>
                    </button>

                    {open ? (
                      <div
                        style={{
                          borderTop: `1px solid ${DC?.border || "#E2E8F0"}`,
                          marginTop: 9,
                          paddingTop: 9,
                        }}
                      >
                        {pagesLoading === session.id ? (
                          <div style={{ fontSize: 11, color: DC?.text3 || "#64748B" }}>
                            ⏳ جارٍ تحميل الصفحات...
                          </div>
                        ) : pages.length === 0 ? (
                          <div style={{ fontSize: 11, color: DC?.text3 || "#64748B" }}>
                            لا صفحات مسجلة في هذه الجلسة.
                          </div>
                        ) : (
                          pages.map(page => (
                            <div
                              key={page.id}
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                gap: 8,
                                fontSize: 11,
                                color: DC?.text || "#173B29",
                                padding: "5px 0",
                                minWidth: 0,
                              }}
                            >
                              <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                                {page.seq}.{" "}
                                <span dir="ltr" style={{ unicodeBidi: "embed" }}>
                                  {page.path}
                                </span>
                                {page.search_text ? (
                                  <span style={{ color: DC?.text3 || "#64748B" }}>
                                    {" "}
                                    — بحث: «{page.search_text}»
                                  </span>
                                ) : null}
                              </span>
                              <b style={{ whiteSpace: "nowrap" }}>
                                {formatDuration(page.duration_seconds)}
                              </b>
                            </div>
                          ))
                        )}
                        <div style={{ fontSize: 10, color: DC?.text3 || "#64748B", marginTop: 6 }}>
                          اللغة: {session.language || "—"}
                          {session.referrer_host ? ` • جاء من: ${session.referrer_host}` : ""}
                          {session.utm_source
                            ? ` • utm: ${session.utm_source}${session.utm_medium ? ` / ${session.utm_medium}` : ""}`
                            : ""}
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
            {sessions.length > 100 ? (
              <div style={{ fontSize: 11, color: DC?.text3 || "#64748B", textAlign: "center" }}>
                تُعرض أحدث 100 جلسة من {sessions.length}، والملخص أعلاه يشملها كلها.
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
