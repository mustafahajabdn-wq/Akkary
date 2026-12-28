import React, { useState } from "react";
import { createPortal } from "react-dom";
import { C } from "../../constants/colors.js";
import { S, mergeStyles } from "../../styles/primitives.js";
import { M } from "../../styles/modalStyles.js";

// نافذة تأكيد حذف داخل الصفحة، مشتركة بين التطبيق والإدارة.
// لا تستخدم window.confirm حتى تعمل في كل المتصفحات والأدوات.
export default function DeleteConfirmModal({
  listing,
  message,
  confirmLabel = "حذف نهائياً",
  busy = false,
  onClose,
  onConfirm,
  DC = C,
}) {
  const [deletePulse, setDeletePulse] = useState(false);

  return createPortal(
    <div style={S.fixedCenterHi}>
      <div onClick={busy ? undefined : onClose} style={S.overlay40} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={message || "حذف الإعلان"}
        style={mergeStyles(M.centerCard, M.confirmCardCompact)}
      >
        <div style={{ textAlign: "center", marginBottom: 20 }}>
          <div style={S.font48}>{"🗑️"}</div>
          <div style={S.modalTitle17}>حذف الإعلان</div>

          <div
            style={mergeStyles(M.bodyText(DC), {
              marginTop: 8,
              lineHeight: 1.5,
            })}
          >
            {message || (
              <>
                هل أنت متأكد من حذف إعلان
                <br />
                <span style={{ fontWeight: 700, color: DC.text }}>
                  "{listing?.title}"
                </span>
                ؟
                <br />
                لا يمكن التراجع عن هذا الإجراء.
              </>
            )}
          </div>
        </div>

        <div style={S.gap10}>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            style={mergeStyles(M.sheetButton(DC), {
              flex: 1,
              border: `1px solid ${DC.border}`,
              background: DC.white,
              cursor: busy ? "not-allowed" : "pointer",
            })}
          >
            إلغاء
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setDeletePulse(true);
              setTimeout(() => setDeletePulse(false), 140);
              setTimeout(() => onConfirm(listing?.id), 120);
            }}
            style={mergeStyles(M.sheetButton(DC), {
              flex: 1,
              border: "none",
              background: DC.dangerStrong || "#DC2626",
              color: "white",
              cursor: busy ? "not-allowed" : "pointer",
              transform: deletePulse ? "scale(0.96)" : "scale(1)",
              boxShadow: deletePulse
                ? "0 0 0 6px rgba(239,68,68,0.16)"
                : "none",
              transition: "transform 120ms ease, box-shadow 120ms ease",
            })}
          >
            {busy ? "جارٍ الحذف..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
