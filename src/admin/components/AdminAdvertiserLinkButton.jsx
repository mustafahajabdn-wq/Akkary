import React, { useState } from "react";
import { createPortal } from "react-dom";
import { C } from "../../shared/constants/colors.js";
import { adminFetchJson } from "../services/adminApi.js";

// بطاقة «كل الإعلانات» فقط، وبتصنيف خادمي لنوع المالك:
// - whatsapp: الرقم الأخضر وشارة «جلسة نشطة» فقط، بلا زر إرسال.
// - admin: الرقم الأخضر وزر «إرسال جلسة» لإعلان حساب الإدارة.
// حساب Google/إيميل لا يصل إلى هذا المكوّن أصلاً. فتح النافذة يعاين
// الحالة فقط ولا يولّد رابطاً؛ التوليد بعد اختيار المدة والضغط
// الصريح، وفتح واتساب لا يعني الإرسال حتى يؤكد المدير الإرسال.

const LINK_DURATION_OPTIONS = [
  { days: 7, label: "7 أيام" },
  { days: 30, label: "شهر" },
  { days: 180, label: "6 أشهر" },
  { days: 365, label: "سنة" },
];

function formatDateTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("ar-SY", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Damascus",
  });
}

export default function AdminAdvertiserLinkButton({
  listingId,
  phone,
  kind = "whatsapp",
  DC = C,
  onOpenRequests,
}) {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState(null);
  const [linkDays, setLinkDays] = useState(7);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [generated, setGenerated] = useState(null);
  const [sentConfirmed, setSentConfirmed] = useState(false);

  if (!listingId || !phone) return null;
  const phoneInternational = phone.startsWith("+") ? phone : `+${phone}`;

  const buttonStyle = (kind = "neutral") => ({
    border: kind === "neutral" ? `1px solid ${DC.border}` : "none",
    background:
      kind === "whatsapp"
        ? "#128C4B"
        : kind === "primary"
          ? DC.primaryStrong
          : DC.neutralSoft,
    color: kind === "neutral" ? DC.text : "#fff",
    borderRadius: 9,
    padding: "8px 11px",
    fontFamily: "inherit",
    fontSize: 12,
    fontWeight: 900,
    cursor: busy ? "wait" : "pointer",
    whiteSpace: "nowrap",
    opacity: busy ? 0.72 : 1,
  });

  async function openDialog(event) {
    event.stopPropagation();
    setOpen(true);
    setPreview(null);
    setGenerated(null);
    setSentConfirmed(false);
    setLinkDays(7);
    setError("");
    setNotice("");
    setBusy("preview");
    try {
      const data = await adminFetchJson("/api/advertiser-access", {
        action: "admin_listing_link_preview",
        listing_id: listingId,
      });
      if (!data.eligible) {
        setError(
          "هذا الإعلان لم يعد بحساب الإدارة، فلا تُرسل جلسة من البطاقة."
        );
        return;
      }
      setPreview(data);
    } catch (e) {
      setError(e?.message || "تعذر التحقق من حالة رابط المعلن.");
    } finally {
      setBusy("");
    }
  }

  async function generateAndOpenWhatsApp() {
    if (busy || !preview || preview.blocked) return;
    // فتح النافذة متزامناً مع الضغطة حتى لا يحجبها المتصفح بعد API.
    const popup = window.open("about:blank", "_blank");
    setBusy("generate");
    setError("");
    setNotice("");
    try {
      const data = await adminFetchJson("/api/advertiser-access", {
        action: "admin_listing_generate_link",
        listing_id: listingId,
        link_days: linkDays,
      });
      setGenerated({
        requestId: data.request?.id,
        whatsappUrl: data.whatsapp_url,
        accessUrl: data.access_url,
        expiresAt: data.expires_at,
        durationLabel: data.link_duration_label,
      });
      setSentConfirmed(false);
      if (popup) {
        popup.opener = null;
        popup.location.href = data.whatsapp_url;
        setNotice(
          "فُتح واتساب بالرسالة الجاهزة. أرسلها بنفسك، ثم عد واضغط «أرسلت الرسالة» حتى يبدأ قفل 30 يوماً."
        );
      } else {
        setNotice(
          "حجب المتصفح نافذة واتساب؛ اضغط «فتح واتساب» هنا، وبعد الإرسال الفعلي أكّد «أرسلت الرسالة»."
        );
      }
    } catch (e) {
      if (popup) popup.close();
      setError(e?.message || "تعذر توليد رابط المعلن.");
    } finally {
      setBusy("");
    }
  }

  async function confirmSent() {
    if (busy || !generated?.requestId || sentConfirmed) return;
    setBusy("confirm");
    setError("");
    try {
      await adminFetchJson("/api/advertiser-access", {
        action: "admin_confirm_sent",
        request_id: generated.requestId,
      });
      setSentConfirmed(true);
      setNotice(
        "تم تأكيد الإرسال؛ بدأ قفل طلبات جديدة لهذا الرقم 30 يوماً، والرابط نفسه يبقى صالحاً طوال مدته."
      );
    } catch (e) {
      setError(e?.message || "تعذر تأكيد إرسال الرسالة.");
    } finally {
      setBusy("");
    }
  }

  const phoneBadge = (
    <span
      dir="ltr"
      title={
        kind === "whatsapp"
          ? "رقم واتساب معلن مرتبط"
          : "رقم واتساب الإعلان الأساسي"
      }
      style={{
        color: "#128C4B",
        fontSize: 10.5,
        fontWeight: 950,
        whiteSpace: "nowrap",
        fontVariantNumeric: "tabular-nums",
      }}
    >
      {phoneInternational}
    </span>
  );

  if (kind === "whatsapp") {
    return (
      <>
        {phoneBadge}
        <span
          title="حساب واتساب مرتبط وجلسته نشطة"
          style={{
            border: "1px solid #128C4B",
            background: "#E7F6EC",
            color: "#128C4B",
            borderRadius: 999,
            padding: "1px 7px",
            fontSize: 9.5,
            fontWeight: 950,
            lineHeight: 1.5,
            whiteSpace: "nowrap",
            flexShrink: 0,
          }}
        >
          🟢 جلسة نشطة
        </span>
      </>
    );
  }

  if (kind !== "admin") return null;

  return (
    <>
      <span
        dir="ltr"
        title="رقم واتساب الإعلان الأساسي"
        style={{
          color: "#128C4B",
          fontSize: 10.5,
          fontWeight: 950,
          whiteSpace: "nowrap",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {phoneInternational}
      </span>
      <button
        type="button"
        onClick={openDialog}
        style={{
          border: "none",
          background: "#128C4B",
          color: "#fff",
          borderRadius: 999,
          padding: "2px 7px",
          fontFamily: "inherit",
          fontSize: 9.5,
          fontWeight: 950,
          lineHeight: 1.5,
          cursor: "pointer",
          whiteSpace: "nowrap",
          flexShrink: 0,
        }}
      >
        💬 إرسال جلسة
      </button>

      {open &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="إرسال جلسة دخول المعلن بواتساب"
            onClick={event => {
              event.stopPropagation();
              if (!busy) setOpen(false);
            }}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 1000000,
              background: "rgba(0,0,0,0.52)",
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "center",
              padding: "12px 12px calc(18px + env(safe-area-inset-bottom))",
              boxSizing: "border-box",
            }}
          >
            <div
              onClick={event => event.stopPropagation()}
              style={{
                width: "100%",
                maxWidth: 460,
                maxHeight: "calc(100dvh - 36px)",
                overflowY: "auto",
                background: DC.white,
                color: DC.text,
                border: `1px solid ${DC.border}`,
                borderRadius: 18,
                padding: 18,
                boxShadow: "0 18px 50px rgba(0,0,0,0.28)",
                direction: "rtl",
                boxSizing: "border-box",
              }}
            >
              <div style={{ fontSize: 17, fontWeight: 950, marginBottom: 8 }}>
                💬 إرسال جلسة المعلن
              </div>
              <div style={{ fontSize: 13, lineHeight: 1.8, color: DC.text2 }}>
                إعلان بحساب الإدارة، ورقم واتسابه الأساسي{" "}
                <b dir="ltr" style={{ color: "#128C4B" }}>
                  {preview?.phone_international || phoneInternational}
                </b>
                {preview?.listing_title ? (
                  <>
                    <br />
                    الإعلان: {preview.listing_title}
                  </>
                ) : null}
              </div>

              {busy === "preview" && (
                <div style={{ padding: "18px 0", textAlign: "center", color: DC.text2 }}>
                  جارٍ التحقق من الرابط والجلسات السابقة…
                </div>
              )}

              {preview?.blocked && (
                <div
                  role="alert"
                  style={{
                    marginTop: 14,
                    padding: "11px 12px",
                    borderRadius: 12,
                    background: DC.dangerSoft,
                    color: DC.danger,
                    lineHeight: 1.8,
                    fontWeight: 800,
                    fontSize: 13,
                  }}
                >
                  هذا الرقم محظور، فلن يُولّد رابط من البطاقة. ألغِ الحظر أولاً
                  من صفحة طلبات المعلنين إن أردت الإرسال.
                </div>
              )}

              {preview && !preview.blocked && !generated && (
                <>
                  {preview.warn_before_generate && (
                    <div
                      role="alert"
                      style={{
                        marginTop: 14,
                        padding: "11px 12px",
                        borderRadius: 12,
                        background: DC.warnSoft,
                        color: DC.warn,
                        lineHeight: 1.8,
                        fontWeight: 800,
                        fontSize: 13,
                      }}
                    >
                      تنبيه: لهذا المعلن{" "}
                      {preview.has_active_link
                        ? `رابط فعّال حتى ${formatDateTime(preview.active_link_expires_at)}`
                        : "جلسة مرتبطة"}
                      {preview.active_sessions
                        ? ` و${preview.active_sessions} جلسة نشطة`
                        : ""}
                      . توليد رابط جديد سيبطل الرابط السابق فوراً، فلا تتابع
                      إلا إن كنت سترسل الجديد فعلاً.
                    </div>
                  )}

                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      marginTop: 16,
                      fontSize: 13,
                      fontWeight: 900,
                    }}
                  >
                    مدة الرابط
                    <select
                      aria-label="مدة رابط دخول المعلن"
                      value={linkDays}
                      disabled={!!busy}
                      onChange={event => setLinkDays(Number(event.target.value))}
                      style={{
                        padding: "9px 10px",
                        borderRadius: 10,
                        border: `1px solid ${DC.border}`,
                        background: DC.white,
                        color: DC.text,
                        fontFamily: "inherit",
                        fontSize: 13,
                        fontWeight: 900,
                        cursor: "pointer",
                      }}
                    >
                      {LINK_DURATION_OPTIONS.map(option => (
                        <option key={option.days} value={option.days}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div style={{ color: DC.text2, fontSize: 12, lineHeight: 1.7, marginTop: 8 }}>
                    لن يُولّد شيء بمجرد فتح هذه النافذة. عند الضغط يُنشأ الطلب
                    أو يُحدّث مع ربط هذا الإعلان، ثم يفتح واتسابك العادي
                    برسالة جاهزة لترسلها بنفسك.
                  </div>
                </>
              )}

              {generated && (
                <div
                  style={{
                    marginTop: 14,
                    padding: "11px 12px",
                    borderRadius: 12,
                    background: DC.successSoft,
                    color: DC.success,
                    lineHeight: 1.8,
                    fontWeight: 800,
                    fontSize: 13,
                  }}
                >
                  الرابط الجديد صالح {generated.durationLabel} حتى{" "}
                  {formatDateTime(generated.expiresAt)}، وأبطل أي رابط سابق.
                  فتح واتساب وحده لا يعني أن الرسالة أُرسلت.
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  style={{
                    marginTop: 14,
                    padding: "11px 12px",
                    borderRadius: 12,
                    background: DC.dangerSoft,
                    color: DC.danger,
                    lineHeight: 1.8,
                    fontWeight: 800,
                    fontSize: 13,
                  }}
                >
                  {error}
                </div>
              )}
              {notice && (
                <div
                  style={{
                    marginTop: 14,
                    padding: "11px 12px",
                    borderRadius: 12,
                    background: DC.infoSoft,
                    color: DC.info,
                    lineHeight: 1.8,
                    fontWeight: 800,
                    fontSize: 13,
                  }}
                >
                  {notice}
                </div>
              )}

              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 18 }}>
                {preview && !preview.blocked && !generated && (
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={generateAndOpenWhatsApp}
                    style={{ ...buttonStyle("whatsapp"), flex: "1 1 190px" }}
                  >
                    {busy === "generate" ? "جارٍ التوليد…" : "توليد وفتح واتساب"}
                  </button>
                )}
                {generated && (
                  <>
                    <a
                      href={generated.whatsappUrl}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        ...buttonStyle("whatsapp"),
                        textDecoration: "none",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      فتح واتساب
                    </a>
                    <button
                      type="button"
                      disabled={!!busy || sentConfirmed}
                      onClick={confirmSent}
                      style={buttonStyle("primary")}
                    >
                      {sentConfirmed
                        ? "✓ تم تأكيد الإرسال"
                        : busy === "confirm"
                          ? "جارٍ التأكيد…"
                          : "✓ أرسلت الرسالة"}
                    </button>
                  </>
                )}
                {preview?.blocked && onOpenRequests && (
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() => {
                      setOpen(false);
                      onOpenRequests();
                    }}
                    style={buttonStyle("primary")}
                  >
                    فتح طلبات المعلنين
                  </button>
                )}
                <button
                  type="button"
                  disabled={!!busy}
                  onClick={() => setOpen(false)}
                  style={buttonStyle()}
                >
                  إغلاق
                </button>
              </div>

              {generated && !sentConfirmed && (
                <div style={{ color: DC.text2, fontSize: 11.5, lineHeight: 1.7, marginTop: 10 }}>
                  إن أغلقت النافذة قبل التأكيد، يبقى الطلب في «طلبات تعديل
                  المعلنين» بزر «أرسلت الرسالة» نفسه.
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
