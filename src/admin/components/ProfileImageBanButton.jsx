import React, { useEffect, useState } from "react";
import { fetchProfileImageBan, setProfileImageBan, deleteAdminProfileImage } from "../services/adminService.js";
import { fDate } from "../../shared/utils/formatters.js";

// زر حرمان صور الملف المشترك: يستعمل في اللوحة الموسعة بقائمة
// المستخدمين (UserCard) وفي صفحة تفاصيل المستخدم، بمنطق واحد.
// قبل لصق SQL حقول profiles يظهر معطّلاً «بانتظار SQL».
export default function ProfileImageBanButton({ userId, adminId, isAdmin, onChange }) {
  const [imageBan, setImageBan] = useState({ ready: null, banned: false, row: null });
  const [busy, setBusy] = useState(false);
  const [confirmKind, setConfirmKind] = useState(null); // "avatar" | "cover"
  const [deletedKinds, setDeletedKinds] = useState({});

  useEffect(() => {
    let alive = true;
    if (!userId) return undefined;
    fetchProfileImageBan(userId)
      .then(result => {
        if (alive) {
          setImageBan(result);
          onChange?.(userId, result.banned);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [userId]);

  async function toggleImageBan(e) {
    e?.stopPropagation?.();
    if (busy || imageBan.ready === false || !isAdmin) return;
    const next = !imageBan.banned;
    const ok = window.confirm(next
      ? "حرمان هذا المستخدم من صور الملف؟ ستختفي صورة الغلاف والشعار/الصورة الشخصية علناً ويُمنع من وضع جديد، دون حذف صوره أو المساس بإعلاناته."
      : "إلغاء الحرمان من صور الملف؟ ستعود صوره كما كانت ويستطيع وضع جديد.");
    if (!ok) return;
    setBusy(true);
    try {
      const result = await setProfileImageBan(userId, next, adminId || null);
      setImageBan(result);
      onChange?.(userId, result.banned);
    } catch (err) {
      window.alert("تعذر تنفيذ الحرمان: " + (err?.message || err));
    } finally {
      setBusy(false);
    }
  }

  const disabled = busy || imageBan.ready === false || !isAdmin;

  const hasAvatar = Boolean(imageBan.row?.avatar_url) && !deletedKinds.avatar;
  const hasCover = Boolean(imageBan.row?.cover_url) && !deletedKinds.cover;

  async function deleteImage(kind) {
    setConfirmKind(null);
    setBusy(true);
    try {
      await deleteAdminProfileImage(userId, kind);
      setDeletedKinds(prev => ({ ...prev, [kind]: true }));
    } catch (err) {
      window.alert("تعذر حذف الصورة: " + (err?.message || err));
    } finally {
      setBusy(false);
    }
  }

  const smallBtn = enabled => ({
    padding: "8px 6px",
    borderRadius: 8,
    border: "1.5px solid #FECACA",
    background: "#FFF7ED",
    color: "#DC2626",
    fontSize: 10,
    fontWeight: 700,
    cursor: enabled ? "pointer" : "not-allowed",
    fontFamily: "inherit",
    opacity: enabled ? 1 : 0.45,
    whiteSpace: "nowrap"
  });

  return (
    <div onClick={e => e.stopPropagation()}>
      <div style={{ display: "flex", gap: 6, alignItems: "stretch" }}>
      <button
        type="button"
        onClick={toggleImageBan}
        disabled={disabled}
        style={{
          flex: 1,
          padding: "8px",
          borderRadius: 8,
          border: "1.5px solid " + (imageBan.banned ? "#BBF7D0" : "#FECACA"),
          background: imageBan.banned ? "#F0FDF4" : "#FEF2F2",
          color: imageBan.banned ? "#16A34A" : "#EF4444",
          fontSize: 11,
          fontWeight: 700,
          cursor: disabled ? "not-allowed" : "pointer",
          fontFamily: "inherit",
          opacity: imageBan.ready === false ? 0.6 : 1
        }}
      >
        {imageBan.ready === false
          ? "🚫 حرمان من صور الملف (بانتظار SQL)"
          : busy
            ? "⏳ جارٍ التنفيذ..."
            : imageBan.banned
              ? "✓ إلغاء حرمان صور الملف"
              : "🚫 حرمان من صور الملف"}
      </button>
      <button type="button" disabled={disabled || !hasAvatar}
        title={hasAvatar ? "حذف الصورة الشخصية" : "لا صورة شخصية"}
        onClick={() => setConfirmKind("avatar")} style={smallBtn(!disabled && hasAvatar)}>
        🗑️ حذف الصورة الشخصية
      </button>
      <button type="button" disabled={disabled || !hasCover}
        title={hasCover ? "حذف الغلاف" : "لا غلاف"}
        onClick={() => setConfirmKind("cover")} style={smallBtn(!disabled && hasCover)}>
        🗑️ حذف الغلاف
      </button>
      </div>
      {confirmKind && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.45)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
          onClick={() => setConfirmKind(null)}>
          <div style={{ background: "#fff", borderRadius: 14, padding: 18, maxWidth: 340, width: "100%", textAlign: "center" }}
            onClick={e => e.stopPropagation()}>
            <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 8 }}>
              {confirmKind === "avatar" ? "حذف الصورة الشخصية؟" : "حذف الغلاف؟"}
            </div>
            <div style={{ fontSize: 13, color: "#6B7280", marginBottom: 16 }}>
              ستُحذف الصورة نهائياً من الملف والتخزين، دون المساس بإعلاناته.
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" onClick={() => deleteImage(confirmKind)}
                style={{ flex: 1, padding: 10, borderRadius: 10, border: "none", background: "#DC2626", color: "#fff", fontWeight: 800, fontFamily: "inherit", cursor: "pointer" }}>
                حذف نهائي
              </button>
              <button type="button" onClick={() => setConfirmKind(null)}
                style={{ flex: 1, padding: 10, borderRadius: 10, border: "1.5px solid #E5E7EB", background: "#fff", fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}>
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
      {imageBan.ready === false && (
        <div style={{ fontSize: 11, color: "#92400E", background: "#FFFBEB", border: "1px solid #FDE68A", borderRadius: 8, padding: "8px 10px", marginTop: 8 }}>
          تفعيل حرمان صور الملف بانتظار لصق SQL حقول profiles في Supabase.
        </div>
      )}
      {imageBan.banned && imageBan.row?.image_banned_at && (
        <div style={{ fontSize: 11, color: "#6B7280", marginTop: 8 }}>
          محروم من صور الملف منذ {fDate(imageBan.row.image_banned_at)}
          {imageBan.row.image_ban_reason ? " — " + imageBan.row.image_ban_reason : ""}
        </div>
      )}
    </div>
  );
}
