import React, { useEffect, useState } from "react";
import { fetchProfileImageBan, setProfileImageBan } from "../services/adminService.js";
import { fDate } from "../../shared/utils/formatters.js";

// زر حرمان صور الملف المشترك: يستعمل في اللوحة الموسعة بقائمة
// المستخدمين (UserCard) وفي صفحة تفاصيل المستخدم، بمنطق واحد.
// قبل لصق SQL حقول profiles يظهر معطّلاً «بانتظار SQL».
export default function ProfileImageBanButton({ userId, adminId, isAdmin, onChange }) {
  const [imageBan, setImageBan] = useState({ ready: null, banned: false, row: null });
  const [busy, setBusy] = useState(false);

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

  return (
    <div onClick={e => e.stopPropagation()}>
      <button
        type="button"
        onClick={toggleImageBan}
        disabled={disabled}
        style={{
          width: "100%",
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
