import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { adminGet, adminPatch, adminPost } from "../services/adminApi.js";
import { BackButton } from "../../shared/components/common/BackButton.jsx";
import { C } from "../../shared/constants/colors.js";
import { S } from "../../shared/styles/primitives.js";

// إدارة جدول match_optouts: إيقاف تطابقات بحث، حذف رقم نهائياً من
// رسائل التطابقات، وطلبات المزيد — صف لكل إجراء، والتراجع يعلّم
// الصف revoked ولا يحذفه فيبقى سجل كامل.
const OPTOUTS_TABLE = "match_optouts";
const COLUMNS =
  "id,phone,action,demand_listing_id,source,status,request_count,created_by,revoked_by,created_at,updated_at,revoked_at";

const ACTION_LABELS = {
  stop_search: "⏸️ إيقاف بحث",
  block_phone: "🚫 حذف رقم نهائياً",
  more_request: "📩 طلب المزيد",
};

const SOURCE_LABELS = {
  user_link: "رابط المستخدم",
  admin: "الإدارة",
  migration: "ترحيل",
};

// الرقم السوري المحلي 09xxxxxxxx يصبح 9639xxxxxxxx كما في الجدول،
// والرقم الوهمي وأي رقم غير سوري يُرفض.
function normalizePhone(value) {
  let digits = String(value ?? "").replace(/\D/g, "");
  if (!digits || digits === "0999999999") return "";
  if (digits.startsWith("00963")) digits = digits.slice(2);
  else if (digits.startsWith("09")) digits = "963" + digits.slice(1);
  else if (/^9\d{8}$/.test(digits)) digits = "963" + digits;
  return /^9639\d{8}$/.test(digits) && digits !== "963999999999" ? digits : "";
}

function localPhone(phone) {
  const normalized = normalizePhone(phone);
  return normalized ? "0" + normalized.slice(3) : phone || "";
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

export default function AdminMatchOptoutsPage({ setPage, DC, user }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [savingId, setSavingId] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await adminGet(
        `/rest/v1/${OPTOUTS_TABLE}?select=${COLUMNS}&order=created_at.desc&limit=10000`,
        []
      );
      setRows(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e?.message || "تعذر تحميل جدول إيقاف رسائل التطابقات");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const digits = query.replace(/\D/g, "");
    return rows.filter(row => {
      if (actionFilter !== "all" && row.action !== actionFilter) return false;
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (digits) {
        const phone = String(row.phone || "");
        const local = localPhone(phone);
        if (!phone.includes(digits) && !local.includes(digits)) return false;
      }
      return true;
    });
  }, [rows, query, actionFilter, statusFilter]);

  const counts = useMemo(() => ({
    total: rows.length,
    active: rows.filter(row => row.status === "active").length,
    blocked: rows.filter(row => row.action === "block_phone" && row.status === "active").length,
    stopped: rows.filter(row => row.action === "stop_search" && row.status === "active").length,
    more: rows.filter(row => row.action === "more_request" && row.status === "active").length,
  }), [rows]);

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

  async function changeAction(row, nextAction) {
    if (savingId || nextAction === row.action) return;

    // قيود الجدول: إيقاف البحث وطلب المزيد يحتاجان إعلان طلب،
    // وحذف الرقم نهائياً يحتاج رقماً. الخيارات غير الممكنة معطّلة
    // في القائمة، وهذا فحص أخير قبل الإرسال.
    if (nextAction !== "block_phone" && row.demand_listing_id == null) {
      setError("لا يمكن تحويل هذا الصف إلى إيقاف بحث أو طلب المزيد لأنه غير مرتبط بإعلان طلب.");
      return;
    }
    if (nextAction === "block_phone" && !normalizePhone(row.phone)) {
      setError("لا يمكن تحويل هذا الصف إلى حذف الرقم نهائياً لأنه بلا رقم هاتف صحيح.");
      return;
    }

    // منع التعارض مع إجراء سارٍ آخر قبل أن يرفضه فهرس الجدول.
    if (row.status === "active") {
      const conflict = rows.find(item =>
        item.id !== row.id &&
        item.status === "active" &&
        item.action === nextAction &&
        (nextAction === "block_phone"
          ? normalizePhone(item.phone) === normalizePhone(row.phone)
          : String(item.demand_listing_id) === String(row.demand_listing_id))
      );
      if (conflict) {
        setError(
          nextAction === "block_phone"
            ? `الرقم ${localPhone(row.phone)} محذوف نهائياً أصلاً في صف آخر.`
            : `يوجد أصلاً صف سارٍ بخيار «${ACTION_LABELS[nextAction]}» لهذا الطلب.`
        );
        return;
      }
    }

    if (nextAction === "block_phone") {
      const confirmed = window.confirm(
        row.status === "active"
          ? `تغيير خيار الرقم ${localPhone(row.phone)} إلى حذف الرقم نهائياً من رسائل التطابقات؟ لن تُرسل له أي تطابقات بعد الآن، ويمكن التراجع من هذه الصفحة.`
          : `تغيير خيار الرقم ${localPhone(row.phone)} إلى حذف الرقم نهائياً؟ الصف متراجع عنه حالياً، فلن يسري الحذف إلا عند إعادة تفعيله.`
      );
      if (!confirmed) return;
    }

    setSavingId(row.id);
    setError("");
    setNotice("");
    try {
      const patch = { action: nextAction, source: "admin" };
      const updated = await adminPatch(
        `/rest/v1/${OPTOUTS_TABLE}?id=eq.${encodeURIComponent(row.id)}`,
        patch,
        { prefer: "return=representation", responseType: "json" }
      );
      const saved = Array.isArray(updated) && updated[0] ? updated[0] : { ...row, ...patch };
      setRows(current => current.map(item => (item.id === row.id ? { ...item, ...saved } : item)));
      setNotice(`تم تغيير الخيار إلى «${ACTION_LABELS[nextAction]}».`);
    } catch (e) {
      setError(e?.message || "تعذر تغيير خيار هذا الصف؛ حدّث القائمة وتحقق من عدم وجود إجراء سارٍ متعارض.");
    } finally {
      setSavingId("");
    }
  }

  async function toggleRow(row, nextStatus) {
    if (savingId || (nextStatus && nextStatus === row.status)) return;
    const activating = nextStatus ? nextStatus === "active" : row.status !== "active";
    const label = ACTION_LABELS[row.action] || row.action;
    const confirmed = window.confirm(
      activating
        ? `إعادة تفعيل «${label}»${row.phone ? ` للرقم ${localPhone(row.phone)}` : ""}؟ سيعود الإجراء سارياً.`
        : `التراجع عن «${label}»${row.phone ? ` للرقم ${localPhone(row.phone)}` : ""}؟ سيبقى الصف في السجل معلّماً كمتراجع عنه.`
    );
    if (!confirmed) return;

    const now = new Date().toISOString();
    const patch = activating
      ? { status: "active", revoked_at: null, revoked_by: null }
      : { status: "revoked", revoked_at: now, revoked_by: user?.id ? String(user.id) : null };

    setSavingId(row.id);
    setError("");
    setNotice("");
    try {
      const updated = await adminPatch(
        `/rest/v1/${OPTOUTS_TABLE}?id=eq.${encodeURIComponent(row.id)}`,
        patch,
        { prefer: "return=representation", responseType: "json" }
      );
      const saved = Array.isArray(updated) && updated[0] ? updated[0] : { ...row, ...patch };
      setRows(current => current.map(item => (item.id === row.id ? { ...item, ...saved } : item)));
      setNotice(activating ? "تمت إعادة تفعيل الإجراء." : "تم التراجع عن الإجراء.");
    } catch (e) {
      setError(
        activating
          ? "تعذرت إعادة التفعيل؛ قد يوجد إجراء سارٍ آخر لنفس البحث أو الرقم. حدّث القائمة وتحقق."
          : e?.message || "تعذر التراجع عن الإجراء"
      );
    } finally {
      setSavingId("");
    }
  }

  async function addManualBlock(event) {
    event.preventDefault();
    if (adding) return;
    const phone = normalizePhone(newPhone);
    if (!phone) {
      setError("أدخل رقماً سورياً صحيحاً بصيغة 09xxxxxxxx.");
      return;
    }
    const existingActive = rows.find(
      row => row.action === "block_phone" && row.phone === phone && row.status === "active"
    );
    if (existingActive) {
      setNotice(`الرقم ${localPhone(phone)} محذوف نهائياً أصلاً من رسائل التطابقات.`);
      return;
    }
    const confirmed = window.confirm(
      `حذف الرقم ${localPhone(phone)} نهائياً من رسائل التطابقات؟ لن تُرسل له أي تطابقات بعد الآن، ويمكن التراجع من هذه الصفحة.`
    );
    if (!confirmed) return;

    setAdding(true);
    setError("");
    setNotice("");
    try {
      const existingRevoked = rows.find(
        row => row.action === "block_phone" && row.phone === phone && row.status === "revoked"
      );
      if (existingRevoked) {
        const updated = await adminPatch(
          `/rest/v1/${OPTOUTS_TABLE}?id=eq.${encodeURIComponent(existingRevoked.id)}`,
          { status: "active", source: "admin", revoked_at: null, revoked_by: null },
          { prefer: "return=representation", responseType: "json" }
        );
        const saved =
          Array.isArray(updated) && updated[0]
            ? updated[0]
            : { ...existingRevoked, status: "active", source: "admin", revoked_at: null, revoked_by: null };
        setRows(current => current.map(item => (item.id === existingRevoked.id ? { ...item, ...saved } : item)));
      } else {
        const created = await adminPost(
          `/rest/v1/${OPTOUTS_TABLE}`,
          {
            action: "block_phone",
            phone,
            demand_listing_id: null,
            source: "admin",
            status: "active",
            created_by: user?.id ? String(user.id) : null,
          },
          { prefer: "return=representation", responseType: "json" }
        );
        if (Array.isArray(created) && created[0]) {
          setRows(current => [created[0], ...current]);
        } else {
          await load();
        }
      }
      setNewPhone("");
      setNotice(`تم حذف الرقم ${localPhone(phone)} نهائياً من رسائل التطابقات.`);
    } catch (e) {
      setError(e?.message || "تعذر إضافة حظر الرقم");
    } finally {
      setAdding(false);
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
            رسائل التطابقات عبر واتساب
          </div>
          <div style={{ fontSize: 21, color: "#fff", fontWeight: 900, marginTop: 5 }}>
            🚫 إيقاف رسائل التطابقات
          </div>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,.78)", marginTop: 7 }}>
            من أوقف تطابقات بحثه، ومن حذف رقمه نهائياً، ومن طلب المزيد
          </div>
        </div>
      </div>

      <div style={{ padding: 14, paddingBottom: 80 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 8, marginBottom: 12 }}>
          {[
            ["كل الصفوف", counts.total],
            ["سارية الآن", counts.active],
            ["أرقام محذوفة نهائياً", counts.blocked],
            ["بحوث موقوفة", counts.stopped],
            ["طلبات المزيد المعلّقة", counts.more],
            ["المعروضة بعد التصفية", filtered.length],
          ].map(([label, value]) => (
            <div key={label} style={{ background: "#fff", border: "1px solid #DDE8E1", borderRadius: 12, padding: 10 }}>
              <div style={{ color: "#64748B", fontSize: 10, fontWeight: 700 }}>{label}</div>
              <div style={{ color: "#173B29", fontSize: 19, fontWeight: 900, marginTop: 4 }}>
                {loading ? "…" : value}
              </div>
            </div>
          ))}
        </div>

        {notice && (
          <div role="status" style={{ background: "#F0FDF4", color: "#166534", borderRadius: 10, padding: 10, fontSize: 11, marginBottom: 10 }}>
            {notice}
          </div>
        )}
        {error && (
          <div role="alert" style={{ background: "#FEF2F2", color: "#991B1B", borderRadius: 10, padding: 10, fontSize: 11, marginBottom: 10 }}>
            {error}
          </div>
        )}

        <form
          onSubmit={addManualBlock}
          style={{
            display: "flex", flexWrap: "wrap", gap: 7, alignItems: "center",
            background: "#FFFBEB", border: "1px solid #FDE68A", borderRadius: 12,
            padding: 11, marginBottom: 12,
          }}
        >
          <span style={{ fontSize: 11, fontWeight: 900, color: "#92400E" }}>حظر رقم يدوياً:</span>
          <input
            value={newPhone}
            onChange={event => setNewPhone(event.target.value)}
            placeholder="09xxxxxxxx"
            inputMode="tel"
            dir="ltr"
            style={{ ...inputStyle, flex: "1 1 150px", minWidth: 0, textAlign: "left" }}
          />
          <button
            type="submit"
            disabled={adding || !newPhone.trim()}
            style={{
              border: "none", borderRadius: 11, padding: "11px 16px",
              background: adding || !newPhone.trim() ? "#9CA3AF" : "#B91C1C",
              color: "#fff", fontFamily: "inherit", fontSize: 12, fontWeight: 900,
              cursor: adding || !newPhone.trim() ? "not-allowed" : "pointer",
            }}
          >
            {adding ? "جارٍ الحظر..." : "حذف الرقم نهائياً"}
          </button>
        </form>

        <div style={{ display: "flex", gap: 7, marginBottom: 10 }}>
          <input
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="ابحث برقم الهاتف..."
            inputMode="tel"
            style={{ ...inputStyle, flex: 1, minWidth: 0 }}
          />
          <button type="button" onClick={load} disabled={loading} style={buttonStyle(false)}>
            تحديث
          </button>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
          {[
            ["all", "كل الأنواع"],
            ["stop_search", "إيقاف بحث"],
            ["block_phone", "حذف نهائي"],
            ["more_request", "طلب المزيد"],
          ].map(([value, label]) => (
            <button key={value} type="button" style={buttonStyle(actionFilter === value)} onClick={() => setActionFilter(value)}>
              {label}
            </button>
          ))}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
          {[
            ["all", "كل الحالات"],
            ["active", "سارٍ"],
            ["revoked", "متراجع عنه"],
          ].map(([value, label]) => (
            <button key={value} type="button" style={buttonStyle(statusFilter === value)} onClick={() => setStatusFilter(value)}>
              {label}
            </button>
          ))}
        </div>

        {loading ? (
          <div style={{ textAlign: "center", padding: 30, color: "#64748B" }}>⏳ جارٍ تحميل الصفوف...</div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: "center", padding: 28, color: "#64748B", fontSize: 12 }}>
            لا توجد صفوف مطابقة حالياً.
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
                minWidth: 900,
                borderCollapse: "collapse",
                fontSize: 12,
                color: "#173B29",
              }}
            >
              <thead>
                <tr style={{ background: "#EEF6F1", color: "#173B29" }}>
                  {["الرقم", "الخيار الذي اختاره المستخدم", "إعلان الطلب", "المصدر", "التاريخ", "الحالة", "إجراءات"].map(label => (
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
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(row => {
                  const active = row.status === "active";
                  const saving = savingId === row.id;
                  const cellStyle = {
                    padding: "10px",
                    borderBottom: "1px solid #E7F0EA",
                    verticalAlign: "middle",
                  };
                  const selectStyle = {
                    boxSizing: "border-box",
                    width: "100%",
                    minWidth: 175,
                    padding: "9px 10px",
                    border: "1px solid #CBDAD1",
                    borderRadius: 10,
                    background: saving ? "#F1F5F9" : "#fff",
                    color: "#173B29",
                    fontFamily: "inherit",
                    fontSize: 12,
                    fontWeight: 800,
                    cursor: saving ? "not-allowed" : "pointer",
                  };
                  return (
                    <tr key={row.id} style={{ opacity: active ? 1 : 0.78 }}>
                      <td style={{ ...cellStyle, whiteSpace: "nowrap", fontWeight: 900 }}>
                        {row.phone ? <span dir="ltr">{localPhone(row.phone)}</span> : "—"}
                      </td>
                      <td style={cellStyle}>
                        <select
                          aria-label={`خيار المستخدم${row.phone ? ` للرقم ${localPhone(row.phone)}` : ""}`}
                          value={row.action}
                          disabled={saving}
                          onChange={event => changeAction(row, event.target.value)}
                          style={selectStyle}
                        >
                          <option value="stop_search" disabled={row.demand_listing_id == null}>
                            ⏸️ إيقاف بحث{row.demand_listing_id == null ? " (يحتاج إعلان طلب)" : ""}
                          </option>
                          <option value="block_phone" disabled={!normalizePhone(row.phone)}>
                            🚫 حذف الرقم نهائياً{!normalizePhone(row.phone) ? " (يحتاج رقماً)" : ""}
                          </option>
                          <option value="more_request" disabled={row.demand_listing_id == null}>
                            📩 طلب المزيد{row.demand_listing_id == null ? " (يحتاج إعلان طلب)" : ""}
                          </option>
                        </select>
                        {row.action === "more_request" && (
                          <div style={{ color: "#64748B", fontSize: 10, marginTop: 5 }}>
                            عدد طلبات المزيد: {row.request_count || 1}
                          </div>
                        )}
                      </td>
                      <td style={{ ...cellStyle, whiteSpace: "nowrap" }}>
                        {row.demand_listing_id != null ? (
                          <Link
                            to={`/listing/${encodeURIComponent(row.demand_listing_id)}`}
                            style={{ color: "#166534", fontWeight: 900, textDecoration: "none" }}
                          >
                            #{row.demand_listing_id} ←
                          </Link>
                        ) : "—"}
                      </td>
                      <td style={{ ...cellStyle, whiteSpace: "nowrap" }}>
                        {SOURCE_LABELS[row.source] || row.source || "—"}
                      </td>
                      <td style={{ ...cellStyle, whiteSpace: "nowrap", color: "#475569" }}>
                        {formatDate(row.created_at)}
                        {!active && row.revoked_at && (
                          <div style={{ fontSize: 10, marginTop: 4 }}>
                            تراجع عنه: {formatDate(row.revoked_at)}
                          </div>
                        )}
                      </td>
                      <td style={cellStyle}>
                        <select
                          aria-label={`حالة الإجراء${row.phone ? ` للرقم ${localPhone(row.phone)}` : ""}`}
                          value={row.status}
                          disabled={saving}
                          onChange={event => toggleRow(row, event.target.value)}
                          style={{
                            ...selectStyle,
                            minWidth: 135,
                            background: saving ? "#F1F5F9" : active ? "#F0FDF4" : "#F8FAFC",
                            color: active ? "#166534" : "#64748B",
                          }}
                        >
                          <option value="active">سارٍ</option>
                          <option value="revoked">متراجع عنه</option>
                        </select>
                      </td>
                      <td style={{ ...cellStyle, whiteSpace: "nowrap" }}>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => toggleRow(row)}
                          style={{
                            border: "none",
                            borderRadius: 10,
                            padding: "9px 14px",
                            background: saving ? "#9CA3AF" : active ? "#F1F5F9" : C.primary,
                            color: active ? "#334155" : "#fff",
                            fontFamily: "inherit",
                            fontSize: 11,
                            fontWeight: 900,
                            cursor: saving ? "not-allowed" : "pointer",
                          }}
                        >
                          {saving ? "جارٍ الحفظ..." : active ? "↩️ التراجع" : "✅ إعادة تفعيل"}
                        </button>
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
