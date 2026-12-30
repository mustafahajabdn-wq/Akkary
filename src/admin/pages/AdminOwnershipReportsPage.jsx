import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { adminGet, adminPatch } from "../services/adminApi.js";
import { BackButton } from "../../shared/components/common/BackButton.jsx";
import { C } from "../../shared/constants/colors.js";
import { S } from "../../shared/styles/primitives.js";

// بلاغات إشكال الملكية في منطقة الإعلان (جدول ownership_reports).
// عند 3 بلاغات مفتوحة على إعلان يُخفى تلقائياً من الكود الخادمي
// (admin_status = hidden_by_reports) وتظهر هنا شارة الإخفاء.
const REPORTS_TABLE = "ownership_reports";
const COLUMNS =
  "id,listing_id,city,district,village,report_type,description,contact_phone,status,injustice_area_slug,injustice_area_name,created_at,updated_at";
const HIDE_THRESHOLD = 3;

const TYPE_LABELS = {
  awqaf: "أوقاف",
  expropriation: "استملاك/مصادرة",
  possession: "وضع يد/حيازة",
  agrarian_reform: "إصلاح زراعي/أرض انتفاع",
  // نوع قديم أُزيل من خيارات البلاغ (حكم المحكمة على الأغلب نظامي)؛
  // يبقى هنا لعرض أي بلاغ سابق به فقط.
  court: "حكم محكمة/كاتب عدل",
  disputed: "منطقة متنازع عليها",
  other: "غير ذلك",
};

const STATUS_LABELS = {
  new: "🆕 جديد",
  reviewing: "🔎 قيد المراجعة",
  done: "✅ تم",
};

function localPhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  return digits.startsWith("963") ? "0" + digits.slice(3) : phone || "";
}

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

export default function AdminOwnershipReportsPage({ setPage, DC, user }) {
  const [rows, setRows] = useState([]);
  const [listings, setListings] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [savingId, setSavingId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      let data;
      try {
        data = await adminGet(`/rest/v1/${REPORTS_TABLE}?select=${COLUMNS}&order=created_at.desc&limit=10000`, []);
      } catch {
        data = await adminGet(`/rest/v1/${REPORTS_TABLE}?select=id,listing_id,city,district,report_type,description,contact_phone,status,created_at,updated_at&order=created_at.desc&limit=10000`, []);
      }
      const reports = Array.isArray(data) ? data : [];
      setRows(reports);
      const ids = [...new Set(reports.map(row => row.listing_id).filter(id => id != null))];
      if (ids.length) {
        const found = await adminGet(
          `/rest/v1/listings?select=id,title,admin_status&id=in.(${ids.join(",")})&limit=10000`,
          []
        );
        const map = {};
        (Array.isArray(found) ? found : []).forEach(listing => {
          map[String(listing.id)] = listing;
        });
        setListings(map);
      } else {
        setListings({});
      }
    } catch (e) {
      setError(
        e?.message ||
          "تعذر تحميل بلاغات الملكية. إن لم يُنشأ جدول ownership_reports بعد، الصق ملف supabase/ownership_reports.sql في Supabase ثم حدّث."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCountByListing = useMemo(() => {
    const map = {};
    rows.forEach(row => {
      if (row.status === "new" || row.status === "reviewing") {
        const key = String(row.listing_id);
        map[key] = (map[key] || 0) + 1;
      }
    });
    return map;
  }, [rows]);

  const filtered = useMemo(() => {
    const text = query.trim();
    const digits = text.replace(/\D/g, "");
    return rows.filter(row => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (!text) return true;
      const haystack = [
        row.city,
        row.district,
        row.village,
        row.injustice_area_name,
        row.injustice_area_slug,
        TYPE_LABELS[row.report_type],
        row.description,
        String(row.listing_id ?? ""),
      ]
        .filter(Boolean)
        .join(" ");
      if (haystack.includes(text)) return true;
      return Boolean(digits) && String(row.contact_phone || "").includes(digits.replace(/^0/, "963"));
    });
  }, [rows, query, statusFilter]);

  const counts = useMemo(
    () => ({
      total: rows.length,
      new: rows.filter(row => row.status === "new").length,
      reviewing: rows.filter(row => row.status === "reviewing").length,
      done: rows.filter(row => row.status === "done").length,
      hiddenListings: Object.keys(listings).filter(
        id => listings[id]?.admin_status === "hidden_by_reports"
      ).length,
      shown: filtered.length,
    }),
    [rows, listings, filtered]
  );

  if (user?.role !== "admin") return <Navigate to="/admin/dashboard" replace />;

  const buttonStyle = active => ({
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

  const inputStyle = {
    boxSizing: "border-box",
    padding: 11,
    border: "1px solid #DDE8E1",
    borderRadius: 11,
    fontFamily: "inherit",
    fontSize: 12,
    background: "#fff",
    color: "#173B29",
  };

  async function changeStatus(row, nextStatus) {
    if (savingId || nextStatus === row.status) return;
    setSavingId(row.id);
    setError("");
    setNotice("");
    try {
      const updated = await adminPatch(
        `/rest/v1/${REPORTS_TABLE}?id=eq.${encodeURIComponent(row.id)}`,
        { status: nextStatus },
        { prefer: "return=representation", responseType: "json" }
      );
      const saved =
        Array.isArray(updated) && updated[0] ? updated[0] : { ...row, status: nextStatus };
      setRows(current => current.map(item => (item.id === row.id ? { ...item, ...saved } : item)));
      setNotice(`تم تغيير حالة البلاغ إلى «${STATUS_LABELS[nextStatus]}».`);
    } catch (e) {
      setError(e?.message || "تعذر تغيير حالة البلاغ.");
    } finally {
      setSavingId("");
    }
  }

  return (
    <div style={S.pageShell(DC)}>
      <div style={S.primaryHero(C.primary)}>
        <div style={S.absTopRight14}>
          <BackButton onPress={() => setPage("adminDashboard")} />
        </div>
        <div style={{ ...S.relZ1, paddingTop: 14 }}>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,.72)", fontWeight: 800 }}>
            حماية حقوق الناس في المناطق المتنازع عليها
          </div>
          <div style={{ fontSize: 21, color: "#fff", fontWeight: 900, marginTop: 5 }}>
            ⚖️ بلاغات الملكية
          </div>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,.78)", marginTop: 7 }}>
            عند {HIDE_THRESHOLD} بلاغات مفتوحة على إعلان يُخفى تلقائياً حتى تراجعه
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
            ["كل البلاغات", counts.total],
            ["جديدة", counts.new],
            ["قيد المراجعة", counts.reviewing],
            ["تمت", counts.done],
            ["إعلانات مخفية بالبلاغات", counts.hiddenListings],
            ["المعروضة بعد التصفية", counts.shown],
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

        {notice && (
          <div
            role="status"
            style={{
              background: "#F0FDF4",
              color: "#166534",
              borderRadius: 10,
              padding: 10,
              fontSize: 11,
              marginBottom: 10,
            }}
          >
            {notice}
          </div>
        )}
        {error && (
          <div
            role="alert"
            style={{
              background: "#FEF2F2",
              color: "#991B1B",
              borderRadius: 10,
              padding: 10,
              fontSize: 11,
              marginBottom: 10,
            }}
          >
            {error}
          </div>
        )}

        <div style={{ display: "flex", gap: 7, marginBottom: 10 }}>
          <input
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="ابحث بالمدينة أو الحي أو رقم الإعلان أو التواصل..."
            style={{ ...inputStyle, flex: 1, minWidth: 0 }}
          />
          <button type="button" onClick={load} disabled={loading} style={buttonStyle(false)}>
            تحديث
          </button>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
          {[
            ["all", "كل الحالات"],
            ["new", "🆕 جديد"],
            ["reviewing", "🔎 قيد المراجعة"],
            ["done", "✅ تم"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              style={buttonStyle(statusFilter === value)}
              onClick={() => setStatusFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>

        {loading ? (
          <div style={{ textAlign: "center", padding: 30, color: "#64748B" }}>
            ⏳ جارٍ تحميل البلاغات...
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: "center", padding: 28, color: "#64748B", fontSize: 12 }}>
            لا توجد بلاغات ملكية مطابقة حالياً.
          </div>
        ) : (
          <div
            style={{
              overflowX: "auto",
              WebkitOverflowScrolling: "touch",
              background: "#fff",
              border: "1px solid #DDE8E1",
              borderRadius: 12,
            }}
          >
            <table
              style={{
                width: "100%",
                minWidth: 980,
                borderCollapse: "collapse",
                fontSize: 12,
                color: "#173B29",
              }}
            >
              <thead>
                <tr style={{ background: "#EEF6F1", color: "#173B29" }}>
                  {["الإعلان", "المدينة والحي", "نوع الإشكال", "الوصف", "رقم التواصل", "التاريخ", "الحالة"].map(
                    label => (
                      <th
                        key={label}
                        scope="col"
                        style={{
                          padding: "11px 10px",
                          textAlign: "right",
                          fontSize: 11,
                          fontWeight: 900,
                          borderBottom: "1px solid #DDE8E1",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {label}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody>
                {filtered.map(row => {
                  const saving = savingId === row.id;
                  const listing = listings[String(row.listing_id)];
                  const openCount = openCountByListing[String(row.listing_id)] || 0;
                  const hidden = listing?.admin_status === "hidden_by_reports";
                  const cellStyle = {
                    padding: "10px",
                    borderBottom: "1px solid #E7F0EA",
                    verticalAlign: "middle",
                  };
                  return (
                    <tr key={row.id} style={{ opacity: row.status === "done" ? 0.78 : 1 }}>
                      <td style={{ ...cellStyle, minWidth: 170 }}>
                        <Link
                          to={`/listing/${encodeURIComponent(row.listing_id)}`}
                          style={{ color: "#166534", fontWeight: 900, textDecoration: "none" }}
                        >
                          #{row.listing_id}
                          {listing?.title ? ` — ${listing.title}` : ""} ←
                        </Link>
                        <div style={{ color: "#64748B", fontSize: 10, marginTop: 5 }}>
                          بلاغات مفتوحة على الإعلان: {openCount}
                        </div>
                        {hidden && (
                          <div
                            style={{
                              display: "inline-block",
                              marginTop: 5,
                              background: "#FEF2F2",
                              color: "#991B1B",
                              border: "1px solid #FECACA",
                              borderRadius: 999,
                              padding: "3px 9px",
                              fontSize: 10,
                              fontWeight: 900,
                            }}
                          >
                            🙈 الإعلان مخفي تلقائياً بالبلاغات
                          </div>
                        )}
                      </td>
                      <td style={{ ...cellStyle, whiteSpace: "nowrap" }}>
                        {[row.city, row.district, row.village].filter(Boolean).join(" — ") || "—"}{row.injustice_area_name ? ` · 🗺️ منطقة ظلم: ${row.injustice_area_name}` : ""}
                      </td>
                      <td style={{ ...cellStyle, whiteSpace: "nowrap", fontWeight: 800 }}>
                        ⚖️ {TYPE_LABELS[row.report_type] || row.report_type}
                      </td>
                      <td style={{ ...cellStyle, minWidth: 180, color: "#475569", lineHeight: 1.7 }}>
                        {row.description || "—"}
                      </td>
                      <td style={{ ...cellStyle, whiteSpace: "nowrap" }}>
                        {row.contact_phone ? (
                          <a
                            href={`https://wa.me/${row.contact_phone}`}
                            target="_blank"
                            rel="noreferrer"
                            style={{ color: "#166534", fontWeight: 900, textDecoration: "none" }}
                          >
                            <span dir="ltr">{localPhone(row.contact_phone)}</span>
                          </a>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td style={{ ...cellStyle, whiteSpace: "nowrap", color: "#475569" }}>
                        {formatDate(row.created_at)}
                      </td>
                      <td style={cellStyle}>
                        <select
                          aria-label={`حالة بلاغ الإعلان ${row.listing_id}`}
                          value={row.status}
                          disabled={saving}
                          onChange={event => changeStatus(row, event.target.value)}
                          style={{
                            boxSizing: "border-box",
                            width: "100%",
                            minWidth: 145,
                            padding: "9px 10px",
                            border: "1px solid #CBDAD1",
                            borderRadius: 10,
                            background: saving
                              ? "#F1F5F9"
                              : row.status === "new"
                                ? "#FFFBEB"
                                : row.status === "reviewing"
                                  ? "#EFF6FF"
                                  : "#F0FDF4",
                            color: "#173B29",
                            fontFamily: "inherit",
                            fontSize: 12,
                            fontWeight: 800,
                            cursor: saving ? "not-allowed" : "pointer",
                          }}
                        >
                          <option value="new">🆕 جديد</option>
                          <option value="reviewing">🔎 قيد المراجعة</option>
                          <option value="done">✅ تم</option>
                        </select>
                        {saving && (
                          <div style={{ color: "#64748B", fontSize: 10, marginTop: 5 }}>
                            جارٍ الحفظ...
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
