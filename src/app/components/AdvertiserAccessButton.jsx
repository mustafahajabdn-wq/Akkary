import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { C } from "../../shared/constants/colors.js";
import {
  hasAdvertiserAccessMarker,
  listingAdvertiserPhone,
  normalizeAdvertiserPhone,
  requestAdvertiserAccess,
  switchToAdvertiserIdentity,
} from "../services/advertiserAccessService.js";

// زر هادئ أسفل تفاصيل الإعلان. الضغط لا يرسل واتساب ولا يفتح التعديل؛
// ينشئ طلباً عند الإدارة فقط، والرابط يصل إلى رقم الإعلان نفسه.
export default function AdvertiserAccessButton({ item, user, DC = C }) {
  const navigate = useNavigate();
  const phone = useMemo(() => listingAdvertiserPhone(item), [item?.phone, item?.phone2]);
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  if (!phone || !item?.id || user?.role === "admin") return null;

  const linkedOnThisDevice = hasAdvertiserAccessMarker(phone);
  const isCurrentAdvertiser =
    user?.isAdvertiserWhatsApp &&
    normalizeAdvertiserPhone(user.advertiserPhone) === phone;

  async function submit() {
    if (sending) return;
    setSending(true);
    setError("");
    setMessage("");
    try {
      const data = await requestAdvertiserAccess(item.id);
      setMessage(data.message || "تم استلام الطلب.");
    } catch (e) {
      setError(
        e?.setupRequired
          ? "خدمة تعديل المعلن إعلاناته لم تُفعّل بعد. حاول لاحقاً أو تواصل مع إدارة طابو أخضر."
          : e?.message || "تعذر إرسال الطلب الآن؛ حاول مرة أخرى."
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={async () => {
          if (isCurrentAdvertiser) navigate("/my-listings");
          else if (linkedOnThisDevice) {
            try {
              await switchToAdvertiserIdentity();
              navigate("/my-listings");
            } catch {
              navigate("/my-advertiser-listings");
            }
          } else {
            setMessage("");
            setError("");
            setOpen(true);
          }
        }}
        style={{
          marginTop: 8,
          width: "100%",
          padding: "10px",
          borderRadius: 10,
          border: `1px solid ${DC.primary}`,
          background: DC.primarySoft,
          fontSize: 12.5,
          color: DC.primary,
          fontWeight: 800,
          cursor: "pointer",
          fontFamily: "inherit",
        }}
      >
        {linkedOnThisDevice ? "🔑 إعلاناتي برقم واتساب" : "🔑 أنا صاحب الإعلان"}
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="إدارة إعلاناتي"
          onClick={() => !sending && setOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 100000,
            background: "rgba(0,0,0,0.52)",
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "center",
            padding: 12,
          }}
        >
          <div
            onClick={event => event.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 460,
              background: DC.white,
              color: DC.text,
              border: `1px solid ${DC.border}`,
              borderRadius: 18,
              padding: "18px 16px calc(16px + env(safe-area-inset-bottom))",
              boxShadow: "0 18px 50px rgba(0,0,0,0.28)",
              direction: "rtl",
            }}
          >
            <div style={{ fontSize: 17, fontWeight: 900, marginBottom: 8 }}>
              إدارة إعلاناتك
            </div>
            <div style={{ fontSize: 13.5, lineHeight: 1.8, color: DC.text2 }}>
              أُنشئ هذا الإعلان تلقائياً في طابو أخضر. إذا كنت صاحب الرقم
              وتريد إدارة إعلاناتك أو تعديلها أو حذف رقمك نهائياً من
              التطبيق، أكّد الطلب. سيصل رابط سري إلى{" "}
              <b>واتساب الرقم الموجود في هذا الإعلان</b> بعد مراجعة الإدارة،
              وفتحه يفتح حسابك وإعلاناتك على هذا الهاتف كمسجل دخول برقم واتساب دون إيميل أو كلمة مرور.
            </div>

            {message && (
              <div
                style={{
                  marginTop: 12,
                  padding: "10px 12px",
                  borderRadius: 10,
                  background: DC.successSoft,
                  color: DC.success,
                  fontSize: 13,
                  lineHeight: 1.7,
                  fontWeight: 700,
                }}
              >
                ✅ {message}
              </div>
            )}
            {error && (
              <div
                style={{
                  marginTop: 12,
                  padding: "10px 12px",
                  borderRadius: 10,
                  background: DC.dangerSoft,
                  color: DC.danger,
                  fontSize: 13,
                  lineHeight: 1.7,
                  fontWeight: 700,
                }}
              >
                {error}
              </div>
            )}

            <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={sending}
                style={{
                  flex: 1,
                  padding: "12px",
                  borderRadius: 11,
                  border: `1px solid ${DC.border}`,
                  background: DC.neutralSoft,
                  color: DC.text,
                  fontWeight: 800,
                  fontFamily: "inherit",
                  cursor: sending ? "wait" : "pointer",
                }}
              >
                {message ? "حسناً" : "إلغاء"}
              </button>
              {!message && (
                <button
                  type="button"
                  onClick={submit}
                  disabled={sending}
                  style={{
                    flex: 2,
                    padding: "12px",
                    borderRadius: 11,
                    border: "none",
                    background: DC.primaryStrong,
                    color: "#fff",
                    fontWeight: 900,
                    fontFamily: "inherit",
                    cursor: sending ? "wait" : "pointer",
                    opacity: sending ? 0.75 : 1,
                  }}
                >
                  {sending ? "جارٍ إرسال الطلب…" : "أرسل الطلب للإدارة"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
