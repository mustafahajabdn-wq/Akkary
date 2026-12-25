import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { adminDelete, adminGet } from "../services/adminApi.js";
import { BackButton } from "../../shared/components/common/BackButton.jsx";
import { C } from "../../shared/constants/colors.js";
import { S } from "../../shared/styles/primitives.js";

// إشراف الحالات (الستوري) للمدير الكامل فقط:
// كل الحالات غير المنتهية مع صاحبها وبلاغاتها، وحذف فوري.
// قبل تشغيل supabase/stories.sql قد تغيب أعمدة image_url/listing_id،
// فنرجع للأعمدة الأساسية، وجدول stories نفسه يجب إضافته لقائمة
// وكيل الإدارة (api/admin/request.js) وهو مضاف في الكود.
const COLUMNS =
  "id,user_id,type,text,bg,image_url,listing_id,views,created_at,expires_at";
const COLUMNS_BASE = "id,user_id,type,text,bg,views,created_at,expires_at";

const TYPE_LABELS = {
  listing: "🏠 إعلان عقاري",
  price: "💰 تخفيض سعر",
  visit: "📅 معاينة",
  rent: "🔑 إيجار",
  text: "✍️ نص حر",
};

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

export default function AdminStoriesPage({ setPage, DC, user }) {
  const theme = DC || C;
  const [rows, setRows] = useState([]);
  const [profiles, setProfiles] = useState({});
  const [reportCountByStory, setReportCountByStory] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all"); // all | reported
  const [deletingId, setDeletingId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const nowIso = new Date().toISOString();
      let data;
      try {
        data = await adminGet(
          `/rest/v1/stories?select=${COLUMNS}&expires_at=gte.${nowIso}&order=created_at.desc&limit=500`,
          []
        );
      } catch (e) {
        if (!/image_url|listing_id/.test(String(e?.message || ""))) throw e;
        data = await adminGet(
          `/rest/v1/stories?select=${COLUMNS_BASE}&expires_at=gte.${nowIso}&order=created_at.desc&limit=500`,
          []
        );
      }
      const stories = Array.isArray(data) ? data : [];
      setRows(stories);

      const uids = [...new Set(stories.map(row => row.user_id).filter(Boolean))];
      if (uids.length) {
        const found = await adminGet(
          `/rest/v1/profiles?select=id,name,account_type,phone&id=in.(${uids.join(",")})&limit=500`,
          []
        );
        const map = {};
        (Array.isArray(found) ? found : []).forEach(profile => {
          map[profile.id] = profile;
        });
        setProfiles(map);
      } else {
        setProfiles({});
      }

      // بلاغات الحالات من جدول reports (source = story)،
      // ومعرّف الحالة داخل details بصيغة story_id:...
      const reports = await adminGet(
        "/rest/v1/reports?select=id,details,status&source=eq.story&order=created_at.desc&limit=1000",
        []
      ).catch(() => []);
      const counts = {};
      (Array.isArray(reports) ? reports : []).forEach(report => {
        const match = String(report.details || "").match(/story_id:([^\s—]+)/);
        if (match) counts[match[1]] = (counts[match[1]] || 0) + 1;
      });
      setReportCountByStory(counts);
    } catch (e) {
      setError(
        e?.message ||
          "تعذر تحميل الحالات. إن لم يُوثَّق جدول stories بعد، الصق ملف supabase/stories.sql في Supabase ثم حدّث."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const text = query.trim();
    return rows.filter(row => {
      if (filter === "reported" && !reportCountByStory[String(row.id)]) return false;
      if (!text) return true;
      const profile = profiles[row.user_id] || {};
      const haystack = [
        row.text,
        TYPE_LABELS[row.type],
        profile.name,
        profile.phone,
        String(row.id ?? ""),
        String(row.listing_id ?? ""),
      ]
        .filter(Boolean)
        .join(" ");
      return haystack.includes(text);
    });
  }, [rows, profiles, reportCountByStory, query, filter]);

  const counts = useMemo(
    () => ({
      total: rows.length,
      reported: rows.filter(row => reportCountByStory[String(row.id)]).length,
      shown: filtered.length,
    }),
    [rows, reportCountByStory, filtered]
  );

  if (user?.role !== "admin") return <Navigate to="/admin/dashboard" replace />;

  const buttonStyle = active => ({
    border: `1px solid ${active ? theme.primaryStrong : theme.border}`,
    background: active ? theme.primaryStrong : theme.white,
    color: active ? "#fff" : theme.text,
    borderRadius: 999,
    padding: "7px 13px",
    fontFamily: "inherit",
    fontSize: 11,
    fontWeight: 900,
    cursor: "pointer",
  });

  async function deleteStoryRow(row) {
    if (deletingId) return;
    const profile = profiles[row.user_id] || {};
    if (
      !window.confirm(
        `حذف حالة «${profile.name || "مستخدم"}» نهائياً؟\n${String(row.text || "").slice(0, 120)}`
      )
    ) {
      return;
    }
    setDeletingId(row.id);
    setError("");
    setNotice("");
    try {
      await adminDelete(`/rest/v1/stories?id=eq.${encodeURIComponent(row.id)}`);
      setRows(current => current.filter(item => item.id !== row.id));
      setNotice("حُذفت الحالة.");
    } catch (e) {
      setError(e?.message || "تعذر حذف الحالة.");
    } finally {
      setDeletingId("");
    }
  }

  return (
    <div style={S.pageShell(theme)}>
      <div style={S.primaryHero(C.primary)}>
        <div style={S.absTopRight14}>
          <BackButton onPress={() => setPage("adminDashboard")} />
        </div>
        <div style={{ ...S.relZ1, paddingTop: 14 }}>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,.72)", fontWeight: 800 }}>
            إشراف المحتوى المنشور في الشريط العلوي
          </div>
          <div style={{ fontSize: 21, color: "#fff", fontWeight: 900, marginTop: 5 }}>
            📸 الحالات
          </div>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,.78)", marginTop: 7 }}>
            الحالات غير المنتهية فقط — تنتهي تلقائياً بعد 24 ساعة من نشرها
          </div>
        </div>
      </div>

      <div style={{ padding: 14, paddingBottom: 80 }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3,minmax(0,1fr))",
            gap: 8,
            marginBottom: 12,
          }}
        >
          {[
            ["حالات نشطة", counts.total],
            ["عليها بلاغات", counts.reported],
            ["المعروضة", counts.shown],
          ].map(([label, value]) => (
            <div
              key={label}
              style={{
                background: theme.white,
                border: `1px solid ${theme.border}`,
                borderRadius: 14,
                padding: 12,
                textAlign: "center",
              }}
            >
              <div style={{ fontSize: 20, fontWeight: 900, color: theme.text }}>{value}</div>
              <div style={{ fontSize: 11, color: theme.text3, fontWeight: 700 }}>{label}</div>
            </div>
          ))}
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
          <button style={buttonStyle(filter === "all")} onClick={() => setFilter("all")}>
            الكل
          </button>
          <button
            style={buttonStyle(filter === "reported")}
            onClick={() => setFilter("reported")}
          >
            🚩 المبلَّغ عنها
          </button>
          <button style={buttonStyle(false)} onClick={load}>
            ↻ تحديث
          </button>
        </div>

        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="ابحث بالنص أو اسم صاحب الحالة أو رقمه..."
          style={{
            boxSizing: "border-box",
            width: "100%",
            padding: 11,
            marginBottom: 12,
            border: `1px solid ${theme.border}`,
            borderRadius: 11,
            fontFamily: "inherit",
            fontSize: 13,
            background: theme.white,
            color: theme.text,
          }}
        />

        {error && (
          <div
            role="alert"
            style={{
              padding: 12,
              marginBottom: 12,
              borderRadius: 12,
              background: theme.dangerSoft,
              color: theme.danger,
              fontSize: 13,
              fontWeight: 700,
            }}
          >
            {error}
          </div>
        )}
        {notice && (
          <div
            role="status"
            style={{
              padding: 12,
              marginBottom: 12,
              borderRadius: 12,
              background: theme.successSoft || theme.bg,
              color: theme.text,
              fontSize: 13,
              fontWeight: 700,
            }}
          >
            {notice}
          </div>
        )}

        {loading ? (
          <div style={{ textAlign: "center", padding: 30, color: theme.text3 }}>
            جاري تحميل الحالات...
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: "center", padding: 30, color: theme.text3 }}>
            لا حالات نشطة مطابقة
          </div>
        ) : (
          filtered.map(row => {
            const profile = profiles[row.user_id] || {};
            const reportCount = reportCountByStory[String(row.id)] || 0;
            return (
              <div
                key={row.id}
                style={{
                  background: theme.white,
                  border: `1px solid ${reportCount ? theme.danger : theme.border}`,
                  borderRadius: 16,
                  padding: 14,
                  marginBottom: 10,
                }}
              >
                <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                  <div
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 12,
                      flexShrink: 0,
                      overflow: "hidden",
                      background: `#${row.bg || "1A4A2E"}`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "#fff",
                      fontSize: 18,
                      fontWeight: 900,
                    }}
                  >
                    {row.image_url ? (
                      <img
                        src={row.image_url}
                        alt=""
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                    ) : (
                      (profile.name || "م")[0]
                    )}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 900, color: theme.text }}>
                      {profile.name || "مستخدم"}
                      {profile.account_type === "office" ? " 🏢" : ""}
                      {reportCount > 0 && (
                        <span style={{ color: theme.danger, fontSize: 12 }}>
                          {" "}
                          🚩 {reportCount} بلاغ
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 11, color: theme.text3, marginTop: 2 }}>
                      {TYPE_LABELS[row.type] || row.type} • 👁 {row.views || 0} • نُشرت{" "}
                      {formatDate(row.created_at)} • تنتهي {formatDate(row.expires_at)}
                      {row.listing_id ? ` • إعلان #${row.listing_id}` : ""}
                    </div>
                    <div
                      style={{
                        fontSize: 13,
                        color: theme.text,
                        marginTop: 8,
                        whiteSpace: "pre-line",
                        lineHeight: 1.7,
                      }}
                    >
                      {row.text}
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                  {row.listing_id && (
                    <a
                      href={`/listing/${row.listing_id}`}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        padding: "8px 14px",
                        borderRadius: 10,
                        border: `1px solid ${theme.border}`,
                        background: theme.bg,
                        color: theme.text,
                        fontSize: 12,
                        fontWeight: 800,
                        textDecoration: "none",
                      }}
                    >
                      🏠 فتح الإعلان
                    </a>
                  )}
                  <button
                    disabled={deletingId === row.id}
                    onClick={() => deleteStoryRow(row)}
                    style={{
                      padding: "8px 14px",
                      borderRadius: 10,
                      border: "none",
                      background: theme.dangerStrong,
                      color: "#fff",
                      fontSize: 12,
                      fontWeight: 800,
                      fontFamily: "inherit",
                      cursor: "pointer",
                      opacity: deletingId === row.id ? 0.6 : 1,
                    }}
                  >
                    {deletingId === row.id ? "جاري الحذف..." : "🗑 حذف الحالة"}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
