import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { C } from "../../shared/constants/colors.js";
import {
  advertiserAccessRequest,
  cacheAdvertiserSession,
  clearAdvertiserSessionCache,
  exchangeAndOpenAdvertiserSession,
  forgetAdvertiserAccessPhone,
  logoutAdvertiserSession,
  rememberAdvertiserAccessPhone,
} from "../services/advertiserAccessService.js";
import { processImageFile } from "../services/listingImageUpload.js";
import {
  IMAGE_ACCEPT_ATTR,
  MAX_LISTING_IMAGES,
  validateImageSelection,
} from "../services/imageUploadUtils.js";

// صفحة هبوط رابط واتساب ومحرر إعلانات الرقم الكامل خلف «إعلاناتي».
// فتح الرابط وحده لا يستهلكه؛ الزر الواحد يرسل POST فيصدر الخادم
// جلسة مستخدم حقيقية لهوية واتساب ويفتح الحساب نفسه كمستخدم مسجل.

function formatPrice(listing) {
  const price = Number(listing?.price || 0);
  if (!price) return "السعر عند التواصل";
  return `${price.toLocaleString("en-US")} ${listing.currency === "SYP" ? "ل.س" : "$"}`;
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("ar-SY", {
    dateStyle: "medium",
    timeZone: "Asia/Damascus",
  });
}

function listingStatus(listing) {
  if (listing.admin_status === "pending") return { label: "قيد المراجعة", tone: "warn" };
  if (listing.admin_status === "rejected") return { label: "مرفوض", tone: "danger" };
  if (listing.admin_status === "flagged") return { label: "مخفي إدارياً", tone: "danger" };
  if (listing.admin_status === "hidden_by_reports") return { label: "مخفي بسبب البلاغات", tone: "danger" };
  if (listing.expired) return { label: "منتهٍ", tone: "warn" };
  if (listing.status === "hidden") return { label: "مخفي منك", tone: "neutral" };
  if (listing.status === "active" && listing.admin_status === "approved") {
    return { label: "نشط", tone: "success" };
  }
  return { label: listing.status || "غير معروف", tone: "neutral" };
}

function typeLabel(type) {
  return {
    sell: "للبيع",
    rent: "للإيجار",
    want_buy: "مطلوب شراء",
    want_rent: "مطلوب إيجار",
  }[type] || type || "";
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || "").split(",")[1] || "");
    reader.onerror = () => reject(new Error("تعذر قراءة الصورة بعد تجهيزها."));
    reader.readAsDataURL(file);
  });
}

function Field({ label, children, DC, wide = false }) {
  return (
    <label style={{ display: "block", gridColumn: wide ? "1 / -1" : undefined }}>
      <span style={{ display: "block", fontSize: 12, fontWeight: 800, color: DC.text2, marginBottom: 5 }}>
        {label}
      </span>
      {children}
    </label>
  );
}

export default function AdvertiserAccessPage({ mode = "dashboard", DC = C }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const [confirming, setConfirming] = useState(false);
  const [checkingSession, setCheckingSession] = useState(mode === "landing");
  const [hasSession, setHasSession] = useState(false);
  const [linkPhone, setLinkPhone] = useState("");
  const [sessionPhone, setSessionPhone] = useState("");
  const [loading, setLoading] = useState(mode === "dashboard");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [setupRequired, setSetupRequired] = useState(false);
  const [phoneLocal, setPhoneLocal] = useState("");
  const [listings, setListings] = useState([]);
  const [options, setOptions] = useState({ categories: [], cities: [], districts: [], villages: [] });
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState("");
  const [deleting, setDeleting] = useState(null);
  const [deletingPhone, setDeletingPhone] = useState(false);
  const [deletePhoneText, setDeletePhoneText] = useState("");
  const [deletedPhoneResult, setDeletedPhoneResult] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex,nofollow";
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    setSetupRequired(false);
    try {
      const data = await advertiserAccessRequest("dashboard");
      cacheAdvertiserSession(data);
      setPhoneLocal(data.phone_local || "");
      setListings(Array.isArray(data.listings) ? data.listings : []);
      rememberAdvertiserAccessPhone(data.phone);
      const optionData = await advertiserAccessRequest("options").catch(() => null);
      if (optionData) {
        setOptions({
          categories: optionData.categories || [],
          cities: optionData.cities || [],
          districts: optionData.districts || [],
          villages: optionData.villages || [],
        });
      }
    } catch (e) {
      setSetupRequired(!!e?.setupRequired);
      setError(e?.message || "تعذر تحميل إعلاناتك.");
      if (e?.status === 401) forgetAdvertiserAccessPhone();
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (mode === "dashboard") loadDashboard();
  }, [mode, loadDashboard]);

  useEffect(() => {
    if (mode === "dashboard" && window.location.hash === "#delete-phone") {
      setDeletingPhone(true);
    }
  }, [mode]);

  useEffect(() => {
    if (mode !== "dashboard" || editing || !listings.length) return;
    const editId = searchParams.get("edit");
    if (!editId) return;
    const target = listings.find(item => String(item.id) === String(editId));
    if (target) startEdit(target);
    // startEdit ثابتة عملياً لهذا الغرض؛ لا نعيد فتح المحرر بعد إغلاقه.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, listings.length]);

  // فحص الرابط/الجلسة لعرض الرقم فقط وتفعيل الزر؛ لا تبادل ولا
  // إنشاء جلسة هنا، فمعاينة واتساب لا تستهلك الرابط.
  useEffect(() => {
    if (mode !== "landing") return undefined;
    let cancelled = false;
    setCheckingSession(true);
    setLinkPhone("");
    setSessionPhone("");
    const preview = token
      ? advertiserAccessRequest("link_preview", { token })
          .then(data => {
            if (!cancelled && data?.valid && data.phone) setLinkPhone(data.phone);
          })
          .catch(e => {
            if (!cancelled && e?.setupRequired) setSetupRequired(true);
          })
      : Promise.resolve();
    const sessionProbe = advertiserAccessRequest("session_status", { probe_only: true })
      .then(data => {
        if (cancelled) return;
        setHasSession(!!data?.authenticated);
        if (data?.authenticated && data.phone) {
          setSessionPhone(data.phone);
          rememberAdvertiserAccessPhone(data.phone);
        }
      })
      .catch(e => {
        if (cancelled) return;
        setHasSession(false);
        if (e?.setupRequired) setSetupRequired(true);
      });
    Promise.allSettled([preview, sessionProbe]).finally(() => {
      if (!cancelled) setCheckingSession(false);
    });
    return () => {
      cancelled = true;
    };
  }, [mode, token]);

  async function confirmLink() {
    if ((!token && !hasSession) || confirming || checkingSession) return;
    setConfirming(true);
    setError("");
    setSetupRequired(false);
    try {
      const data = await exchangeAndOpenAdvertiserSession(token);
      navigate(data.redirect_to || "/profile", { replace: true });
    } catch (e) {
      setSetupRequired(!!e?.setupRequired);
      setError(e?.message || "تعذر تفعيل رابط التعديل.");
    } finally {
      setConfirming(false);
    }
  }

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    return listings.filter(listing => {
      const status = listingStatus(listing).label;
      if (statusFilter === "active" && status !== "نشط") return false;
      if (statusFilter === "hidden" && !status.includes("مخفي")) return false;
      if (statusFilter === "expired" && !listing.expired) return false;
      if (statusFilter === "review" && !["قيد المراجعة", "مرفوض"].includes(status)) return false;
      if (!text) return true;
      return [listing.title, listing.city, listing.district, listing.village, listing.category, listing.id]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(text);
    });
  }, [listings, query, statusFilter]);

  const inputStyle = {
    width: "100%",
    boxSizing: "border-box",
    padding: "11px 12px",
    borderRadius: 10,
    border: `1px solid ${DC.border}`,
    background: DC.white,
    color: DC.text,
    fontFamily: "inherit",
    fontSize: 14,
  };
  const buttonStyle = (primary = false, danger = false) => ({
    padding: "9px 11px",
    borderRadius: 10,
    border: primary || danger ? "none" : `1px solid ${DC.border}`,
    background: danger ? DC.dangerStrong : primary ? DC.primaryStrong : DC.neutralSoft,
    color: primary || danger ? "#fff" : DC.text,
    fontFamily: "inherit",
    fontSize: 12.5,
    fontWeight: 800,
    cursor: "pointer",
  });

  function startEdit(listing) {
    setEditing(listing);
    setForm({
      title: listing.title || "",
      description: listing.description || "",
      price: listing.price ?? 0,
      currency: listing.currency || "USD",
      type: listing.type || "sell",
      category: listing.category || "",
      city: listing.city || "",
      district: listing.district || "",
      village: listing.village || "",
      location_detail: listing.location_detail || "",
      rooms: listing.rooms ?? 0,
      salle: listing.salle ?? 0,
      baths: listing.baths ?? 0,
      floor: listing.floor ?? 0,
      total_area: listing.total_area ?? 0,
      net_area: listing.net_area ?? 0,
      land_area: listing.land_area ?? 0,
      build_area: listing.build_area ?? 0,
    });
    setError("");
    setNotice("");
    window.setTimeout(() => {
      document.getElementById("advertiser-edit-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  }

  function replaceListing(updated) {
    if (!updated?.id) return;
    setListings(current => current.map(item => (item.id === updated.id ? updated : item)));
    setEditing(current => (current?.id === updated.id ? updated : current));
  }

  async function runAction(key, action, payload, successMessage) {
    if (busy) return null;
    setBusy(key);
    setError("");
    setNotice("");
    try {
      const data = await advertiserAccessRequest(action, payload);
      if (data.listing) replaceListing(data.listing);
      if (successMessage) setNotice(successMessage);
      return data;
    } catch (e) {
      setSetupRequired(!!e?.setupRequired);
      setError(e?.message || "تعذر تنفيذ العملية.");
      return null;
    } finally {
      setBusy("");
    }
  }

  async function saveEdit(event) {
    event.preventDefault();
    if (!editing) return;
    const data = await runAction(
      `save-${editing.id}`,
      "update_listing",
      { listing_id: editing.id, patch: form },
      "تم حفظ تعديل الإعلان."
    );
    if (data?.listing) startEdit(data.listing);
  }

  async function uploadImages(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!editing || !files.length || busy) return;
    const { accepted, rejected } = validateImageSelection(editing.listing_images || [], files);
    if (rejected.length) setError(rejected.map(item => item.message).join(" "));
    if (!accepted.length) return;
    setBusy(`images-${editing.id}`);
    setNotice("");
    try {
      let latest = editing;
      for (let index = 0; index < accepted.length; index += 1) {
        setNotice(`جارٍ تجهيز ورفع الصورة ${index + 1} من ${accepted.length}…`);
        const processed = await processImageFile(accepted[index]);
        const imageBase64 = await fileToBase64(processed);
        const data = await advertiserAccessRequest("upload_image", {
          listing_id: editing.id,
          image_base64: imageBase64,
        });
        if (data.image) {
          latest = {
            ...latest,
            listing_images: [...(latest.listing_images || []), data.image],
            photo: latest.photo || data.image.url,
          };
          replaceListing(latest);
        }
      }
      setNotice("تم رفع الصور وربطها بالإعلان.");
    } catch (e) {
      setError(e?.message || "تعذر رفع الصورة.");
    } finally {
      setBusy("");
    }
  }

  async function logout() {
    setBusy("logout");
    try {
      await logoutAdvertiserSession();
      navigate("/", { replace: true });
    } catch (e) {
      setError(e?.message || "تعذر تسجيل الخروج.");
    } finally {
      setBusy("");
    }
  }

  async function deletePhone() {
    if (deletePhoneText.trim() !== "حذف رقمي" || busy) return;
    const data = await runAction(
      "delete-phone",
      "delete_phone",
      { confirm: true, confirm_text: deletePhoneText.trim() },
      ""
    );
    if (data) {
      clearAdvertiserSessionCache();
      const { signOut } = await import("../services/authService.js");
      await signOut().catch(() => {});
      setListings([]);
      setEditing(null);
      setDeletingPhone(false);
      setDeletePhoneText("");
      setPhoneLocal("");
      setDeletedPhoneResult(data);
    }
  }

  const shell = children => (
    <div style={{ minHeight: "100vh", background: DC.bg, color: DC.text, direction: "rtl", paddingBottom: 90 }}>
      <div
        style={{
          background: DC.primaryStrong,
          color: "#fff",
          padding: "52px 16px 24px",
          textAlign: "center",
        }}
      >
        <div style={{ fontSize: 22, fontWeight: 950 }}>🔑 تعديل إعلاناتي الكامل</div>
        <div style={{ fontSize: 13, opacity: 0.86, marginTop: 6 }}>
          إعلانات رقم واتساب نفسه، خلف صفحة «إعلاناتي»
        </div>
        {phoneLocal && (
          <div dir="ltr" style={{ fontSize: 13, fontWeight: 800, marginTop: 8 }}>
            {phoneLocal}
          </div>
        )}
      </div>
      <div style={{ maxWidth: 820, margin: "0 auto", padding: "16px 14px" }}>{children}</div>
    </div>
  );

  const alert = (
    <>
      {error && (
        <div style={{ padding: "12px 14px", borderRadius: 12, background: DC.dangerSoft, color: DC.danger, lineHeight: 1.7, fontWeight: 700, marginBottom: 12 }}>
          {setupRequired
            ? "خدمة تعديل المعلن إعلاناته لم تُفعّل بعد. يلزم أن يشغّل المدير ملف SQL الخاص بها في Supabase."
            : error}
        </div>
      )}
      {notice && (
        <div style={{ padding: "12px 14px", borderRadius: 12, background: DC.successSoft, color: DC.success, lineHeight: 1.7, fontWeight: 700, marginBottom: 12 }}>
          {notice}
        </div>
      )}
    </>
  );

  if (mode === "landing") {
    return shell(
      <div style={{ background: DC.white, border: `1px solid ${DC.border}`, borderRadius: 18, padding: 20, textAlign: "center" }}>
        <div style={{ fontSize: 42, marginBottom: 8 }}>🔑</div>
        <h1 style={{ fontSize: 19, margin: "0 0 10px" }}>إعلانك على طابو أخضر</h1>
        <p style={{ color: DC.text2, lineHeight: 1.9, fontSize: 14 }}>
          {!token && hasSession
            ? sessionPhone
              ? `جلستك محفوظة لرقم واتساب +${sessionPhone}. اضغط الزر لفتح حسابك وإعلاناتك.`
              : "جلستك محفوظة على هذا الهاتف. اضغط الزر لفتح حسابك وإعلاناتك."
            : linkPhone
              ? `إعلانك العقاري منشور على تطبيق طابو أخضر برقم واتساب +${linkPhone}. اضغط الزر لإدارة حسابك وتعديل إعلانك أو حذفه، أو حذف رقمك نهائياً من التطبيق. لا تشارك الرابط.`
              : "إعلانك العقاري منشور على تطبيق طابو أخضر برقم واتساب الموجود في الإعلان. اضغط الزر لإدارة حسابك وتعديل إعلانك أو حذفه، أو حذف رقمك نهائياً من التطبيق. لا تشارك الرابط."}
        </p>
        {alert}
        {!token && !hasSession && !checkingSession && (
          <div style={{ color: DC.danger, fontWeight: 800, lineHeight: 1.8 }}>
            الرابط ناقص. افتح رابط الجلسة كما وصلك من إدارة طابو أخضر، أو تواصل مع الإدارة ليرسل لك رابطاً جديداً.
          </div>
        )}
        <button
          type="button"
          onClick={confirmLink}
          disabled={(!token && !hasSession) || confirming || checkingSession}
          style={{
            ...buttonStyle(true),
            width: "100%",
            padding: 14,
            fontSize: 15,
            marginTop: 14,
            opacity: (!token && !hasSession) || confirming || checkingSession ? 0.65 : 1,
          }}
        >
          {confirming ? "جارٍ تأكيد الربط…" : "تأكيد الربط وفتح إعلاناتي"}
        </button>
      </div>
    );
  }

  if (deletedPhoneResult) {
    return shell(
      <div style={{ background: DC.white, border: `1px solid ${DC.border}`, borderRadius: 18, padding: 22, textAlign: "center", lineHeight: 1.9 }}>
        <div style={{ fontSize: 42 }}>✅</div>
        <h1 style={{ fontSize: 19, margin: "6px 0 8px" }}>تم حذف رقمك وإعلاناته</h1>
        <p style={{ color: DC.text2, fontSize: 14, margin: 0 }}>
          حُذف {deletedPhoneResult.deleted_listings || 0} إعلان كان رقمك رقمه
          الأساسي، وأُزيل رقمك من {deletedPhoneResult.removed_secondary || 0}{" "}
          إعلان كان فيه رقماً ثانياً. أُغلقت جلسات الرقم وروابطه، وبقي سجل
          حظر إداري واحد يمنع طلب رابط إدارة جديد لهذا الرقم حتى تلغيه
          الإدارة.
        </p>
        <button
          type="button"
          onClick={() => navigate("/", { replace: true })}
          style={{ ...buttonStyle(true), width: "100%", padding: 14, fontSize: 15, marginTop: 16 }}
        >
          العودة إلى طابو أخضر
        </button>
      </div>
    );
  }

  const primaryListingsCount = listings.filter(
    listing => listing.phone_local && listing.phone_local === phoneLocal
  ).length;
  const secondaryListingsCount = listings.filter(
    listing =>
      listing.phone2_local === phoneLocal && listing.phone_local !== phoneLocal
  ).length;
  const selectedCity = options.cities.find(city => city.name === form.city);
  const districtOptions = options.districts.filter(
    district => !selectedCity || String(district.city_id) === String(selectedCity.id)
  );
  const selectedDistrict = districtOptions.find(district => district.name === form.district);
  const villageOptions = options.villages.filter(
    village => selectedDistrict && String(village.district_id) === String(selectedDistrict.id)
  );
  const categoryNames = [...new Set([
    ...options.categories.map(category => category.name).filter(Boolean),
    form.category,
  ].filter(Boolean))];
  const typeOptions = ["want_buy", "want_rent"].includes(editing?.type)
    ? [["want_buy", "مطلوب شراء"], ["want_rent", "مطلوب إيجار"]]
    : [["sell", "للبيع"], ["rent", "للإيجار"]];

  return shell(
    <>
      {alert}
      {loading && <div style={{ textAlign: "center", padding: 40, color: DC.text2 }}>جارٍ تحميل إعلاناتك…</div>}

      {!loading && error && !phoneLocal && (
        <div style={{ background: DC.white, border: `1px solid ${DC.border}`, borderRadius: 16, padding: 20, textAlign: "center", lineHeight: 1.9 }}>
          <div style={{ fontSize: 36 }}>📱</div>
          <div style={{ fontWeight: 900, fontSize: 16 }}>لا توجد جلسة تعديل على هذا الهاتف</div>
          <p style={{ color: DC.text2, fontSize: 13.5 }}>
            افتح رابط الجلسة الذي أرسلته لك إدارة طابو أخضر. إن لم يصلك
            الرابط أو انتهت مدته، تواصل مع الإدارة ليرسل لك رابط جلسة جديداً.
          </p>
          <button type="button" onClick={() => navigate("/")} style={{ ...buttonStyle(true), padding: "12px 22px" }}>
            العودة إلى طابو أخضر
          </button>
        </div>
      )}

      {!loading && phoneLocal && (
        <>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
            <input
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder="ابحث في إعلاناتك…"
              style={{ ...inputStyle, flex: "1 1 220px" }}
            />
            <select
              value={statusFilter}
              onChange={event => setStatusFilter(event.target.value)}
              style={{ ...inputStyle, width: "auto", minWidth: 140 }}
              aria-label="فلترة بحالة الإعلان"
            >
              <option value="all">كل الحالات</option>
              <option value="active">نشط</option>
              <option value="hidden">مخفي</option>
              <option value="expired">منتهٍ</option>
              <option value="review">مراجعة / مرفوض</option>
            </select>
            <button type="button" onClick={logout} disabled={busy === "logout"} style={buttonStyle(false)}>
              تسجيل خروج المعلن
            </button>
          </div>

          <div style={{ color: DC.text2, fontSize: 13, marginBottom: 10 }}>
            {filtered.length} من {listings.length} إعلان على هذا الرقم
          </div>

          {editing && (
            <form
              id="advertiser-edit-form"
              onSubmit={saveEdit}
              style={{ background: DC.white, border: `1px solid ${DC.border}`, borderRadius: 18, padding: 16, marginBottom: 16 }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", marginBottom: 14 }}>
                <div>
                  <div style={{ fontWeight: 950, fontSize: 17 }}>تعديل الإعلان #{editing.id}</div>
                  <div style={{ color: DC.text2, fontSize: 12, marginTop: 3 }}>
                    الرقم والملكية مقفلان؛ تغيير الرقم يحتاج تحقق الرقم الجديد.
                  </div>
                </div>
                <button type="button" onClick={() => setEditing(null)} style={buttonStyle(false)}>إغلاق</button>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 12 }}>
                <Field label="العنوان" DC={DC} wide>
                  <input value={form.title || ""} onChange={e => setForm({ ...form, title: e.target.value })} style={inputStyle} required />
                </Field>
                <Field label="الوصف" DC={DC} wide>
                  <textarea value={form.description || ""} onChange={e => setForm({ ...form, description: e.target.value })} style={{ ...inputStyle, minHeight: 110, resize: "vertical" }} />
                </Field>
                <Field label="السعر" DC={DC}>
                  <input type="number" min="0" step="1" inputMode="numeric" value={form.price ?? 0} onChange={e => setForm({ ...form, price: e.target.value })} style={inputStyle} />
                </Field>
                <Field label="العملة" DC={DC}>
                  <select value={form.currency || "USD"} onChange={e => setForm({ ...form, currency: e.target.value })} style={inputStyle}>
                    <option value="USD">دولار USD</option>
                    <option value="SYP">ليرة سورية SYP</option>
                  </select>
                </Field>
                <Field label="النوع" DC={DC}>
                  <select value={form.type || "sell"} onChange={e => setForm({ ...form, type: e.target.value })} style={inputStyle}>
                    {typeOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </Field>
                <Field label="الفئة" DC={DC}>
                  <select value={form.category || ""} onChange={e => setForm({ ...form, category: e.target.value })} style={inputStyle}>
                    {categoryNames.map(name => <option key={name} value={name}>{name}</option>)}
                  </select>
                </Field>
                <Field label="المدينة" DC={DC}>
                  <select
                    value={form.city || ""}
                    onChange={e => setForm({ ...form, city: e.target.value, district: "", village: "" })}
                    style={inputStyle}
                  >
                    {form.city && !options.cities.some(city => city.name === form.city) && (
                      <option value={form.city}>{form.city}</option>
                    )}
                    {options.cities.map(city => <option key={city.id} value={city.name}>{city.name}</option>)}
                  </select>
                </Field>
                <Field label="الحي أو المنطقة" DC={DC}>
                  <select
                    value={form.district || ""}
                    onChange={e => setForm({ ...form, district: e.target.value, village: "" })}
                    style={inputStyle}
                  >
                    <option value="">— دون حي —</option>
                    {form.district && !districtOptions.some(district => district.name === form.district) && (
                      <option value={form.district}>{form.district}</option>
                    )}
                    {districtOptions.map(district => (
                      <option key={district.id} value={district.name} disabled={!!district.is_restricted}>
                        {district.name}{district.is_restricted ? " (محظورة)" : district.is_suspicious ? " (مشبوهة – مراجعة)" : ""}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="القرية" DC={DC}>
                  <select value={form.village || ""} onChange={e => setForm({ ...form, village: e.target.value })} style={inputStyle}>
                    <option value="">— دون قرية —</option>
                    {form.village && !villageOptions.some(village => village.name === form.village) && (
                      <option value={form.village}>{form.village}</option>
                    )}
                    {villageOptions.map(village => (
                      <option key={village.id} value={village.name} disabled={!!village.is_restricted}>
                        {village.name}{village.is_restricted ? " (محظورة)" : village.is_suspicious ? " (مشبوهة – مراجعة)" : ""}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="تفاصيل الموقع" DC={DC}>
                  <input value={form.location_detail || ""} onChange={e => setForm({ ...form, location_detail: e.target.value })} style={inputStyle} />
                </Field>
                {[
                  ["rooms", "الغرف"],
                  ["salle", "الصالة"],
                  ["baths", "الحمامات"],
                  ["floor", "الطابق"],
                  ["total_area", "المساحة الكلية م²"],
                  ["net_area", "المساحة الصافية م²"],
                  ["land_area", "مساحة الأرض م²"],
                  ["build_area", "مساحة البناء م²"],
                ].map(([field, label]) => (
                  <Field key={field} label={label} DC={DC}>
                    <input
                      type="number"
                      step={field.includes("area") ? "0.01" : "1"}
                      inputMode="decimal"
                      value={form[field] ?? 0}
                      onChange={e => setForm({ ...form, [field]: e.target.value })}
                      style={inputStyle}
                    />
                  </Field>
                ))}
                <Field label="رقم واتساب الإعلان (مقفل)" DC={DC}>
                  <input value={editing.phone_local || phoneLocal} readOnly dir="ltr" style={{ ...inputStyle, background: DC.neutralSoft, textAlign: "right" }} />
                </Field>
                <Field label="الملكية (مقفلة)" DC={DC}>
                  <input value={editing.ownership || "—"} readOnly style={{ ...inputStyle, background: DC.neutralSoft }} />
                </Field>
              </div>

              <div style={{ marginTop: 18 }}>
                <div style={{ fontWeight: 900, marginBottom: 8 }}>
                  الصور ({editing.listing_images?.length || 0}/{MAX_LISTING_IMAGES})
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(104px,1fr))", gap: 10 }}>
                  {(editing.listing_images || []).map(image => (
                    <div key={image.id} style={{ border: `1px solid ${image.is_main ? DC.gold : DC.border}`, borderRadius: 12, overflow: "hidden", background: DC.bg }}>
                      <img src={image.url} alt="" style={{ width: "100%", height: 82, objectFit: "cover", display: "block" }} />
                      <div style={{ display: "flex", gap: 5, padding: 6 }}>
                        <button
                          type="button"
                          disabled={!!busy || image.is_main}
                          onClick={async () => {
                            const data = await runAction(
                              `main-${image.id}`,
                              "set_main_image",
                              { listing_id: editing.id, image_id: image.id },
                              "تم تعيين الصورة الرئيسية."
                            );
                            if (data) {
                              replaceListing({
                                ...editing,
                                photo: image.url,
                                listing_images: editing.listing_images.map(row => ({ ...row, is_main: row.id === image.id })),
                              });
                            }
                          }}
                          style={{ ...buttonStyle(image.is_main), flex: 1, padding: "6px 4px", fontSize: 11 }}
                        >
                          {image.is_main ? "⭐ رئيسية" : "رئيسية"}
                        </button>
                        <button
                          type="button"
                          disabled={!!busy}
                          onClick={async () => {
                            if (!window.confirm("حذف هذه الصورة نهائياً؟")) return;
                            const data = await runAction(
                              `delete-image-${image.id}`,
                              "delete_image",
                              { listing_id: editing.id, image_id: image.id },
                              "تم حذف الصورة."
                            );
                            if (data) {
                              const remaining = editing.listing_images.filter(row => row.id !== image.id);
                              if (image.is_main && remaining.length) remaining[0] = { ...remaining[0], is_main: true };
                              replaceListing({
                                ...editing,
                                listing_images: remaining,
                                photo: remaining.find(row => row.is_main)?.url || remaining[0]?.url || null,
                              });
                            }
                          }}
                          style={{ ...buttonStyle(false, true), padding: "6px 8px", fontSize: 11 }}
                        >
                          حذف
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={IMAGE_ACCEPT_ATTR}
                  multiple
                  hidden
                  onChange={uploadImages}
                />
                <button
                  type="button"
                  disabled={!!busy || (editing.listing_images?.length || 0) >= MAX_LISTING_IMAGES}
                  onClick={() => fileInputRef.current?.click()}
                  style={{ ...buttonStyle(false), marginTop: 10, width: "100%", padding: 12 }}
                >
                  {busy === `images-${editing.id}` ? "جارٍ رفع الصور…" : "＋ إضافة صور"}
                </button>
                <div style={{ color: DC.text2, fontSize: 12, lineHeight: 1.7, marginTop: 6 }}>
                  تُضغط الصورة وتُزال بيانات موقعها قبل الرفع، ولا يُرفع الأصل.
                </div>
              </div>

              <button
                type="submit"
                disabled={busy === `save-${editing.id}`}
                style={{ ...buttonStyle(true), width: "100%", padding: 14, fontSize: 15, marginTop: 16 }}
              >
                {busy === `save-${editing.id}` ? "جارٍ الحفظ…" : "حفظ التعديلات"}
              </button>
            </form>
          )}

          <div style={{ display: "grid", gap: 12 }}>
            {filtered.map(listing => {
              const status = listingStatus(listing);
              const tone = {
                success: [DC.successSoft, DC.success],
                warn: [DC.warnSoft, DC.warn],
                danger: [DC.dangerSoft, DC.danger],
                neutral: [DC.neutralSoft, DC.text2],
              }[status.tone];
              const canToggle = listing.admin_status === "approved" && ["active", "hidden"].includes(listing.status);
              const canRenew = canToggle;
              return (
                <article
                  key={listing.id}
                  style={{ background: DC.white, border: `1px solid ${DC.border}`, borderRadius: 16, overflow: "hidden", display: "flex", minHeight: 118 }}
                >
                  <div style={{ width: 112, flexShrink: 0, background: DC.bg2 }}>
                    {listing.photo ? (
                      <img src={listing.photo} alt="" style={{ width: "100%", height: "100%", minHeight: 118, objectFit: "cover", display: "block" }} />
                    ) : (
                      <div style={{ height: "100%", minHeight: 118, display: "grid", placeItems: "center", fontSize: 34 }}>🏠</div>
                    )}
                  </div>
                  <div style={{ flex: 1, minWidth: 0, padding: 12 }}>
                    <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 900, fontSize: 14.5, lineHeight: 1.45 }}>{listing.title || "إعلان بلا عنوان"}</div>
                        <div style={{ color: DC.text2, fontSize: 12, marginTop: 3 }}>
                          {[typeLabel(listing.type), listing.category, listing.city, listing.district, listing.village].filter(Boolean).join(" · ")}
                        </div>
                      </div>
                      <span style={{ background: tone[0], color: tone[1], borderRadius: 999, padding: "4px 8px", fontSize: 11, fontWeight: 900, whiteSpace: "nowrap" }}>
                        {status.label}
                      </span>
                    </div>
                    <div style={{ display: "flex", gap: 12, flexWrap: "wrap", fontSize: 12, color: DC.text2, marginTop: 7 }}>
                      <b style={{ color: DC.primary }}>{formatPrice(listing)}</b>
                      <span>#{listing.id}</span>
                      <span>ينتهي {formatDate(listing.expires_at)}</span>
                      <span>👁 {listing.views || 0}</span>
                    </div>
                    {listing.rejection_reason && (
                      <div style={{ color: DC.danger, fontSize: 12, marginTop: 6 }}>{listing.rejection_reason}</div>
                    )}
                    <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginTop: 11 }}>
                      <button type="button" onClick={() => startEdit(listing)} style={buttonStyle(true)}>✏️ تعديل</button>
                      <button type="button" onClick={() => navigate(`/listing/${listing.id}`)} style={buttonStyle(false)}>عرض</button>
                      <button
                        type="button"
                        disabled={!canToggle || !!busy}
                        title={canToggle ? "" : "الحالة الإدارية تمنع تغيير الظهور"}
                        onClick={() => runAction(
                          `toggle-${listing.id}`,
                          "toggle_listing",
                          { listing_id: listing.id },
                          listing.status === "active" ? "تم إخفاء الإعلان." : "تم إظهار الإعلان."
                        )}
                        style={{ ...buttonStyle(false), opacity: canToggle ? 1 : 0.45 }}
                      >
                        {listing.status === "active" ? "إخفاء" : "إظهار"}
                      </button>
                      <button
                        type="button"
                        disabled={!canRenew || !!busy}
                        title={canRenew ? "" : "الحالة الإدارية تمنع التجديد"}
                        onClick={() => runAction(
                          `renew-${listing.id}`,
                          "renew_listing",
                          { listing_id: listing.id },
                          "تم تجديد الإعلان."
                        )}
                        style={{ ...buttonStyle(false), opacity: canRenew ? 1 : 0.45 }}
                      >
                        تجديد
                      </button>
                      <button type="button" onClick={() => setDeleting(listing)} style={buttonStyle(false, true)}>حذف</button>
                    </div>
                  </div>
                </article>
              );
            })}
            {!filtered.length && (
              <div style={{ textAlign: "center", color: DC.text2, padding: 30 }}>
                {listings.length
                  ? "لا إعلانات مطابقة للبحث أو الفلتر."
                  : "لا توجد إعلانات على هذا الرقم الآن."}
              </div>
            )}
          </div>

          <section
            aria-label="منطقة الخطر"
            style={{
              marginTop: 22,
              background: DC.dangerSoft,
              border: `1px solid ${DC.danger}`,
              borderRadius: 18,
              padding: 16,
            }}
          >
            <div style={{ color: DC.danger, fontWeight: 950, fontSize: 16 }}>
              ⚠️ منطقة الخطر
            </div>
            <p style={{ color: DC.text, lineHeight: 1.85, fontSize: 13.5, margin: "8px 0 12px" }}>
              حذف الرقم نهائياً يحذف {primaryListingsCount} إعلاناً رقمك رقمه
              الأساسي مع صورها، ويزيل رقمك فقط من {secondaryListingsCount}{" "}
              إعلان يظهر فيه رقماً ثانياً دون حذف إعلانات غيرك. تُحذف روابط
              الرقم وجلساته ومحاولاته، ويبقى سجل حظر إداري واحد يحمل الرقم
              لمنع طلب رابط إدارة جديد حتى تلغيه الإدارة. لا يمنع هذا ظهور
              إعلان جديد مستقبلاً إذا أُعيد نشره أو استيراده.
            </p>
            <button
              type="button"
              disabled={!!busy}
              onClick={() => {
                setDeletePhoneText("");
                setDeletingPhone(true);
              }}
              style={{ ...buttonStyle(false, true), width: "100%", padding: 13, fontSize: 14 }}
            >
              حذف رقمي نهائياً
            </button>
          </section>
        </>
      )}

      {deleting && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => !busy && setDeleting(null)}
          style={{ position: "fixed", inset: 0, zIndex: 100000, background: "rgba(0,0,0,0.52)", display: "grid", placeItems: "center", padding: 14 }}
        >
          <div
            onClick={event => event.stopPropagation()}
            style={{ width: "100%", maxWidth: 420, background: DC.white, color: DC.text, borderRadius: 18, padding: 20, textAlign: "center" }}
          >
            <div style={{ fontSize: 38 }}>🗑️</div>
            <div style={{ fontWeight: 950, fontSize: 17, marginTop: 6 }}>حذف الإعلان نهائياً؟</div>
            <p style={{ color: DC.text2, lineHeight: 1.8, fontSize: 13.5 }}>
              سيُحذف «{deleting.title}» وصوره نهائياً ولا يمكن التراجع.
            </p>
            <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
              <button type="button" onClick={() => setDeleting(null)} disabled={!!busy} style={{ ...buttonStyle(false), flex: 1, padding: 12 }}>
                إلغاء
              </button>
              <button
                type="button"
                disabled={!!busy}
                onClick={async () => {
                  const data = await runAction(
                    `delete-${deleting.id}`,
                    "delete_listing",
                    { listing_id: deleting.id, confirm: true },
                    "تم حذف الإعلان نهائياً."
                  );
                  if (data) {
                    setListings(current => current.filter(item => item.id !== deleting.id));
                    if (editing?.id === deleting.id) setEditing(null);
                    setDeleting(null);
                  }
                }}
                style={{ ...buttonStyle(false, true), flex: 1, padding: 12 }}
              >
                حذف نهائياً
              </button>
            </div>
          </div>
        </div>
      )}

      {deletingPhone && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد حذف الرقم نهائياً"
          onClick={() => !busy && setDeletingPhone(false)}
          style={{ position: "fixed", inset: 0, zIndex: 100001, background: "rgba(0,0,0,0.56)", display: "grid", placeItems: "center", padding: 14 }}
        >
          <div
            onClick={event => event.stopPropagation()}
            style={{ width: "100%", maxWidth: 440, background: DC.white, color: DC.text, borderRadius: 18, padding: 20 }}
          >
            <div style={{ fontSize: 38, textAlign: "center" }}>⚠️</div>
            <div style={{ fontWeight: 950, fontSize: 17, marginTop: 6, textAlign: "center" }}>
              حذف رقمك نهائياً؟
            </div>
            <p style={{ color: DC.text2, lineHeight: 1.85, fontSize: 13.5 }}>
              سيُحذف {primaryListingsCount} إعلاناً رقمك{" "}
              <b dir="ltr">{phoneLocal}</b> رقمه الأساسي مع صورها وعلاقاتها،
              وسيُزال رقمك فقط من {secondaryListingsCount} إعلان يظهر فيه
              رقماً ثانياً. ستُحذف روابط الرقم وجلساته ومحاولاته وسجلاته،
              ويبقى سجل حظر إداري واحد وحدث تدقيق أخير. لا يمكن التراجع،
              ولا يمنع الحذف إعادة نشر إعلان جديد بالرقم مستقبلاً.
            </p>
            <label style={{ display: "block", fontSize: 13, fontWeight: 800, marginTop: 12 }}>
              اكتب «حذف رقمي» للتأكيد
              <input
                value={deletePhoneText}
                onChange={event => setDeletePhoneText(event.target.value)}
                disabled={!!busy}
                autoComplete="off"
                style={{ ...inputStyle, marginTop: 7 }}
              />
            </label>
            <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
              <button
                type="button"
                onClick={() => setDeletingPhone(false)}
                disabled={!!busy}
                style={{ ...buttonStyle(false), flex: 1, padding: 12 }}
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={deletePhone}
                disabled={!!busy || deletePhoneText.trim() !== "حذف رقمي"}
                style={{
                  ...buttonStyle(false, true),
                  flex: 1,
                  padding: 12,
                  opacity: deletePhoneText.trim() === "حذف رقمي" && !busy ? 1 : 0.45,
                }}
              >
                {busy === "delete-phone" ? "جارٍ الحذف…" : "حذف رقمي نهائياً"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
