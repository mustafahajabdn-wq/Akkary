import React, { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { C } from "../../shared/constants/colors.js";
import { DS } from "./DetailPage.styles.js";
import {
  PRO, fetchProfessional, intlNumber, waLink, proPhotos, proCardPhoto,
} from "../components/ProfessionalsDiwan.jsx";
import {
  SPEC_ICON, cleanSpecialties,
} from "../../shared/services/professionalSpecialties.js";
import { ImageGallery } from "../../shared/components/common/ImageGallery.jsx";

// تفاصيل المهني بنفس شكل صفحة تفاصيل الإعلان العادية تماماً:
// صورة علوية وزر رجوع ومشاركة، تبويبا التفاصيل/الوصف، جدول معلومات،
// وأزرار اتصال سفلية ثابتة — وبيانات المهني مكان بيانات العقار،
// بتمييزه العنابي وشريط «🪪 مهني».
const initials = n => String(n || "؟").trim().split(/\s+/).slice(0, 2)
  .map(w => w[0]).join("");

export default function ProfessionalDetailPage({ DC }) {
  if (!DC) DC = C;
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [p, setP] = useState(undefined); // undefined=تحميل، null=غير موجود
  const [tab, setTab] = useState("details");
  const [shared, setShared] = useState(false);

  useEffect(() => { let on = true;
    setP(undefined);
    fetchProfessional(id)
      .then(d => { if (on) setP(d); })
      .catch(() => { if (on) setP(null); });
    return () => { on = false; };
  }, [id]);

  useEffect(() => {
    if (p?.name) document.title = `${p.name} — حِرفتي | طابو أخضر`;
  }, [p?.name]);

  const goBack = () => {
    if (location.key && location.key !== "default") navigate(-1);
    else navigate("/");
  };

  if (p === undefined) return (
    <div style={DS.loadingShell(DC)}>
      <div style={DS.loadingInner(DC)}>
        <div style={DS.loadingIcon}>🪪</div>
        <div style={DS.loadingText}>جارٍ تحميل بطاقة المهني…</div>
      </div>
    </div>);

  if (!p) return (
    <div style={DS.loadingShell(DC)}>
      <div style={DS.loadingInner(DC)}>
        <div style={DS.icon48Mb12}>🪪</div>
        <div style={DS.errorTitle(DC)}>البطاقة غير موجودة</div>
        <div style={DS.errorText}>ربما لم تُعتمد بعد أو حُذفت.</div>
        <button onClick={() => navigate("/")}
          style={DS.homeButton}>ابحث عن حرفي من الرئيسية</button>
      </div>
    </div>);

  const specs = cleanSpecialties(p.specialties);
  const place = [p.district, p.city].filter(Boolean).join(" — ");
  const pro = DC.isDark ? PRO.darkMain : PRO.main;
  const proSoft = DC.isDark ? PRO.darkSoft : PRO.soft;
  const phoneLabel = p.phone || p.whatsapp || "";
  const photos = proPhotos(p);
  const cardPhoto = proCardPhoto(p);
  // صورة الكرت الورقي واجهة التفاصيل أولاً وتُعرض كاملة contain
  // بلا قص كما في البطاقة، وصور الشغل معرض بعدها cover.
  const gallery = [...new Set([cardPhoto, ...photos].filter(Boolean))];
  const galleryImages = gallery.length ? gallery
    : (p.photo_url ? [p.photo_url] : []);
  const rows = [
    ["الاسم", p.name],
    ["الاختصاصات", specs.map(s => `${SPEC_ICON[s] || "🛠️"} ${s}`).join(" · ") || "حرفة"],
    ["المدينة", p.city],
    ["المنطقة / الحي", p.district],
    ["الشعار", p.tagline],
    ["صورة كرته", cardPhoto ? "🪪 موجودة" : ""],
    ["صور أعماله", photos.length ? `📷 ${photos.length}` : ""],
    ["الحالة", "🪪 مهني معتمد في حِرفتي"],
  ].filter(([, v]) => v);

  const share = async () => {
    const url = window.location.href;
    const data = { title: `${p.name} — حِرفتي`,
      text: `${p.name} — ${specs.join("، ")}${place ? ` في ${place}` : ""}`, url };
    try {
      if (navigator.share) { await navigator.share(data); return; }
      throw new Error("no-share");
    } catch (e) {
      if (e?.name === "AbortError") return;
      try {
        await navigator.clipboard.writeText(url);
        setShared(true);
        setTimeout(() => setShared(false), 2000);
      } catch {}
    }
  };

  return (
    <div style={DS.pageShell(DC)}>
      <div style={DS.scrollContent}>
        {/* الصورة العلوية كما في الإعلان */}
        <div style={DS.heroShell}>
          {galleryImages.length ? (
            <ImageGallery images={galleryImages}
              containImages={cardPhoto ? [cardPhoto] : []}
              containBackground={proSoft} />
          ) : (
            <div style={{ ...DS.heroFallback,
              background: `linear-gradient(135deg,${PRO.main},#4A1226)`,
              flexDirection: "column", gap: 8, color: "#fff" }}>
              <span style={{ fontSize: 76 }}>{SPEC_ICON[specs[0]] || "🛠️"}</span>
              <span style={{ fontSize: 30, fontWeight: 900 }}>{initials(p.name)}</span>
              <span style={{ fontSize: 14, fontWeight: 800, opacity: .9 }}>{p.name}</span>
            </div>)}

          <div style={DS.heroTopBar}>
            <button onClick={goBack} style={DS.heroBackButton} aria-label="رجوع">→</button>
            <div style={DS.heroMeta}>
              {[p.city, p.district, specs[0]].filter(Boolean).join(" · ")}
            </div>
            <div style={{ ...DS.sellerButton, cursor: "default" }}>
              <div style={{ ...DS.sellerAvatar, background: PRO.main, color: "#fff" }}>🪪</div>
              <div style={{ textAlign: "right" }}>
                <div style={DS.sellerName}>مهني</div>
                <div style={DS.sellerLink}>معتمد في حِرفتي</div>
              </div>
            </div>
          </div>

          <div style={DS.heroLeftActions}>
            <button onClick={share} style={DS.shareButton} aria-label="مشاركة البطاقة">
              {shared ? "نُسخ الرابط ✓" : "مشاركة"}
            </button>
          </div>

        </div>

        {/* تبويبان كتبويبات الإعلان */}
        <div style={{ display: "flex", borderBottom: "2px solid " + DC.border,
          background: DC.white, position: "sticky", top: 0, zIndex: 20 }}>
          {[["details", "التفاصيل"], ["desc", "الوصف"]].map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} style={{
              flex: 1, padding: "11px 0", border: "none",
              borderBottom: tab === k ? `3px solid ${pro}` : "3px solid transparent",
              fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: "inherit",
              background: DC.white, color: tab === k ? pro : DC.text3,
              transition: "all 0.2s" }}>
              {l}
            </button>))}
        </div>

        {tab === "details" && (
          <div style={{ padding: "12px 14px" }}>
            <div style={{ background: DC.white, borderRadius: 12, overflow: "hidden",
              border: "1px solid " + DC.border }}>
              {rows.map(([label, value], i) => (
                <div key={label} style={{ display: "flex", justifyContent: "space-between",
                  alignItems: "center", padding: "11px 14px", gap: 12,
                  borderBottom: i < rows.length - 1 ? "1px solid " + DC.border : "none",
                  background: i % 2 === 0 ? DC.white : DC.bg }}>
                  <span style={{ fontSize: 13, color: DC.text3, flexShrink: 0 }}>{label}</span>
                  <span style={{ fontSize: 13, fontWeight: 700, textAlign: "left",
                    wordBreak: "break-word",
                    color: label === "الاختصاصات" ? pro : DC.text }}>{value}</span>
                </div>))}
            </div>
            {p.tagline && (
              <div style={DS.heroChipRow}>
                <span style={DS.softChip(pro, proSoft)}>✦ {p.tagline}</span>
                {place && <span style={DS.softChip(pro, proSoft)}>📍 {place}</span>}
              </div>)}
          </div>
        )}

        {tab === "desc" && (
          <div style={DS.descWrap}>
            <div style={DS.descCard(DC)}>
              <div style={DS.descHeader}>
                <h1 style={{ ...DS.descTitle(DC), margin: 0 }}>{p.name}</h1>
              </div>
              <div style={DS.descText(DC)}>
                {p.description || p.tagline ||
                  `${specs.join("، ")}${place ? ` في ${place}` : ""}`}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* أزرار سفلية ثابتة كأزرار الإعلان */}
      {(p.phone || p.whatsapp) && (
        <div style={DS.footerBar(DC)}>
          <div style={DS.actionsRow}>
            <a href={waLink(p, true)} target="_blank" rel="noreferrer"
              style={{ ...DS.chatButton, background: PRO.main, minWidth: 0,
                textDecoration: "none" }}>
              🧾 عرض سعر
            </a>
            {p.phone && (
              <a href={`tel:+${intlNumber(p.phone)}`}
                style={{ ...DS.phoneButton(DC), border: `1.5px solid ${pro}`,
                  color: pro, minWidth: 0, minHeight: 58, textDecoration: "none" }}>
                <span>📞</span>
                <span style={DS.phoneLabel}>{phoneLabel}</span>
              </a>)}
            <a href={waLink(p)} target="_blank" rel="noreferrer"
              style={{ ...DS.whatsappButton, minWidth: 0, minHeight: 58,
                textDecoration: "none" }}>
              <span>💬</span>
              <span style={DS.phoneLabel}>{phoneLabel}</span>
            </a>
          </div>
        </div>)}
    </div>
  );
}
