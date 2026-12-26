import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { C } from "../../shared/constants/colors.js";
import {
  forgetAdvertiserAccessPhone,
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
  const [pressing, setPressing] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [linkedOnThisDevice, setLinkedOnThisDevice] = useState(() =>
    hasAdvertiserAccessMarker(phone)
  );

  useEffect(() => {
    setLinkedOnThisDevice(hasAdvertiserAccessMarker(phone));
  }, [phone]);

  if (!phone || !item?.id || user?.role === "admin") return null;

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

  async function handlePress() {
    if (pressing || sending) return;
    // نتيجة مرئية فورية في كل الحالات: حالة انتظار، ثم نافذة أو انتقال
    // أو رسالة خطأ داخل الصفحة. لا نترك الضغط بلا رد أثناء الشبكة.
    setPressing(true);
    setActionError("");
    setMessage("");
    setError("");
    try {
      if (isCurrentAdvertiser) {
        navigate("/my-listings");
        return;
      }
      if (linkedOnThisDevice) {
        try {
          await switchToAdvertiserIdentity();
          navigate("/my-listings");
        } catch (e) {
          if (e?.status === 401) {
            // علامة محلية قديمة بلا جلسة صالحة: امسحها وافتح نافذة
            // الطلب مباشرة بدل إرساله إلى لوحة فارغة أو صامتة.
            forgetAdvertiserAccessPhone(phone);
            setLinkedOnThisDevice(false);
            setActionError(
              "انتهت جلسة المعلن على هذا الهاتف؛ يمكنك إرسال طلب جديد من النافذة."
            );
            setOpen(true);
          } else {
            setActionError(
              e?.message ||
                "تعذر فتح إعلاناتك الآن؛ تحقق من الإنترنت واضغط الزر مجدداً."
            );
          }
        }
        return;
      }
      setOpen(true);
    } catch (e) {
      setActionError(
        e?.message || "تعذر فتح إدارة الإعلانات الآن؛ اضغط الزر مجدداً."
      );
    } finally {
      setPressing(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handlePress}
        disabled={pressing || sending}
        aria-busy={pressing}
        style={{
          position: "relative",
          zIndex: 2,
          marginTop: 8,
          width: "100%",
          minHeight: 44,
          padding: "10px",
          borderRadius: 10,
          border: `1px solid ${DC.primary}`,
          background: DC.primarySoft,
          fontSize: 12.5,
          color: DC.primary,
          fontWeight: 800,
          cursor: pressing ? "wait" : "pointer",
          fontFamily: "inherit",
          touchAction: "manipulation",
          opacity: pressing ? 0.72 : 1,
        }}
      >
        {pressing
          ? linkedOnThisDevice || isCurrentAdvertiser
            ? "⏳ جارٍ فتح إعلاناتي…"
            : "⏳ جارٍ فتح إدارة الإعلانات…"
          : linkedOnThisDevice
            ? "🔑 إعلاناتي برقم واتساب"
            : "🔑 أنا صاحب الإعلان"}
      </button>

      {actionError && !open && (
        <div
          role="alert"
          style={{
            marginTop: 8,
            padding: "10px 12px",
            borderRadius: 10,
            background: DC.dangerSoft,
            color: DC.danger,
            fontSize: 13,
            lineHeight: 1.7,
            fontWeight: 700,
          }}
        >
          {actionError}
        </div>
      )}

      {open &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="إدارة إعلاناتي"
            onClick={() => !sending && setOpen(false)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 1000000,
              background: "rgba(0,0,0,0.52)",
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "center",
              padding: "12px 12px calc(112px + env(safe-area-inset-bottom))",
              boxSizing: "border-box",
            }}
          >
            <div
              onClick={event => event.stopPropagation()}
              style={{
                width: "100%",
                maxWidth: 460,
                maxHeight: "calc(100dvh - 136px)",
                overflowY: "auto",
                background: DC.white,
                color: DC.text,
                border: `1px solid ${DC.border}`,
                borderRadius: 18,
                padding: "18px 16px calc(16px + env(safe-area-inset-bottom))",
                boxShadow: "0 18px 50px rgba(0,0,0,0.28)",
                direction: "rtl",
                boxSizing: "border-box",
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

            {actionError && (
              <div
                role="alert"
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
                {actionError}
              </div>
            )}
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
          </div>,
          document.body
        )}
    </>
  );
}
