import React, { useCallback, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { C } from "../../shared/constants/colors.js";
import { BackButton } from "../../shared/components/common/BackButton.jsx";
import { S } from "../../shared/styles/primitives.js";
import { canAccessAdminPage } from "../../shared/constants/access.js";
import {
  deleteTodayAdminListings,
  fetchTodayAdminListings,
} from "../services/adminService.js";

function formatDate(value) {
  return new Date(value).toLocaleString("ar-SY", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Damascus",
  });
}

export default function DeleteTodayListingsPage({ setPage, DC, user }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setRows(await fetchTodayAdminListings());
    } catch (e) {
      console.error("Failed to load today's listings", e);
      setError("تعذر تحميل إعلانات اليوم. حاول تحديث الصفحة.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (user?.role !== "admin" && user?.isAdmin !== true) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  async function handleDelete() {
    if (!rows.length || deleting) return;
    const ids = rows.map(row => row.id);
    const confirmed = window.confirm(
      `تحذير: سيتم حذف ${ids.length} إعلاناً أُضيفت اليوم نهائياً، مع الصور والرسائل والبلاغات والمفضلة المرتبطة بها. لا يمكن التراجع. هل تريد المتابعة؟`
    );
    if (!confirmed) return;

    setDeleting(true);
    setError("");
    setResult(null);
    try {
      const outcome = await deleteTodayAdminListings(ids);
      setResult(outcome);
      await load();
    } catch (e) {
      console.error("Bulk delete today's listings failed", e);
      setError("حدث خطأ أثناء الحذف. قد يكون بعض الإعلانات حُذف بالفعل؛ حدّث القائمة لمعرفة المتبقي.");
      await load();
    } finally {
      setDeleting(false);
    }
  }

  const panel = {
    background: DC?.white || "#fff",
    border: `1px solid ${DC?.border || "#DDE8E1"}`,
    borderRadius: 16,
    padding: 16,
    margin: "14px 12px",
  };

  return (
    <div style={S.pageShell(DC)}>
      <div style={S.primaryHero(C.primary)}>
        <div style={S.absTopRight14}>
          <BackButton onPress={() => setPage("adminDashboard")} />
        </div>
        <div style={S.relZ1}>
          <div style={S.title20White}>🗑️ حذف إعلانات اليوم</div>
          <div style={S.whiteMeta12}>الحذف يقتصر على تاريخ اليوم وفق توقيت سوريا</div>
        </div>
      </div>

      <div style={panel}>
        <div style={{ fontSize: 14, fontWeight: 900, color: DC?.text || "#1A2E20" }}>
          {loading ? "جارٍ فحص الإعلانات..." : `عدد إعلانات اليوم: ${rows.length}`}
        </div>
        <p style={{ fontSize: 12, lineHeight: 1.8, color: DC?.text2 || "#64748B", margin: "8px 0 14px" }}>
          يعتمد الفحص على وقت إنشاء الإعلان created_at من بداية اليوم في توقيت سوريا حتى بداية اليوم التالي، وليس على تاريخ آخر تعديل.
          الإعلانات القديمة لن تدخل ضمن عملية الحذف.
        </p>

        {error ? <div role="alert" style={{ color: "#B91C1C", fontSize: 12, marginBottom: 10 }}>{error}</div> : null}
        {result ? <div style={{ color: "#047857", fontSize: 13, fontWeight: 800, marginBottom: 10 }}>اكتملت العملية: حُذف {result.deleted} من أصل {result.total} إعلان.</div> : null}

        <button
          type="button"
          disabled={loading || deleting || rows.length === 0}
          onClick={handleDelete}
          style={{
            width: "100%",
            border: "none",
            borderRadius: 12,
            padding: "13px 16px",
            background: loading || deleting || rows.length === 0 ? "#9CA3AF" : "#B91C1C",
            color: "#fff",
            fontFamily: "inherit",
            fontWeight: 900,
            fontSize: 14,
            cursor: loading || deleting || rows.length === 0 ? "not-allowed" : "pointer",
          }}
        >
          {deleting ? "جارٍ حذف الإعلانات..." : `حذف جميع إعلانات اليوم (${rows.length})`}
        </button>
        <button
          type="button"
          disabled={loading || deleting}
          onClick={load}
          style={{ width: "100%", marginTop: 8, padding: 10, borderRadius: 10, border: `1px solid ${DC?.border || "#DDE8E1"}`, background: "transparent", color: DC?.text || "#1A2E20", fontFamily: "inherit", fontWeight: 800 }}
        >
          تحديث المعاينة
        </button>
      </div>

      <div style={{ padding: "0 12px 30px" }}>
        <div style={{ fontWeight: 900, color: DC?.text || "#1A2E20", margin: "8px 4px" }}>معاينة الإعلانات المطابقة</div>
        {rows.map(row => (
          <div key={row.id} style={{ background: DC?.white || "#fff", border: `1px solid ${DC?.border || "#DDE8E1"}`, borderRadius: 10, padding: 11, marginBottom: 7 }}>
            <div style={{ fontWeight: 800, fontSize: 13, color: DC?.text || "#1A2E20" }}>{row.title || `إعلان رقم ${row.id}`}</div>
            <div style={{ fontSize: 11, color: DC?.text3 || "#64748B", marginTop: 4 }}>#{row.id} · أُضيف {formatDate(row.created_at)}</div>
          </div>
        ))}
        {!loading && rows.length === 0 ? <div style={{ textAlign: "center", color: DC?.text3 || "#64748B", padding: 24 }}>لا توجد إعلانات أُضيفت اليوم.</div> : null}
      </div>
    </div>
  );
}
