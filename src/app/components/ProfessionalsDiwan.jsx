import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../shared/services/supabaseClient.js";

// ديوان الحرفة — مهنيون معتمدون مترابطون مع الإعلانات والأحياء.
// الهوية: ختم حرفة ثماني النجوم، قوس مشربية، أخضر طابو وذهبي.
export const SPECIALTIES = ["صحية","كهرباء","تركيب طاقة شمسية","مهندس","دهان","بلاط","نجارة","حدادة وألمنيوم","تكييف","بناء وإكساء","عزل","نقل عفش","حدائق"];
export const SPEC_ICON = { "صحية":"🔧","كهرباء":"⚡","تركيب طاقة شمسية":"☀️","مهندس":"📐","دهان":"🎨","بلاط":"🧱","نجارة":"🪚","حدادة وألمنيوم":"🔩","تكييف":"❄️","بناء وإكساء":"🏗️","عزل":"🛡️","نقل عفش":"🚚","حدائق":"🌿" };
const COLUMNS = "id,name,specialties,city,district,phone,whatsapp,description,tagline,experience_years,card_theme,card_seed,photo_url";
export const GREEN = "#06392B", GREEN2 = "#0B5C43", GOLD = "#C9A227", GOLD2 = "#E7C65A", CREAM = "#F7F1DF";

export async function fetchProfessionals({ city, district, limit = 200 } = {}) {
  let q = supabase.from("professionals").select(COLUMNS).eq("status", "approved")
    .order("experience_years", { ascending: false, nullsFirst: false }).limit(limit);
  if (city) q = q.eq("city", city);
  const { data, error } = await q;
  if (error || !Array.isArray(data)) return [];
  if (!district) return data;
  // حرفيو الحي نفسه أولاً، ثم بقية المدينة.
  return [...data].sort((a, b) =>
    (b.district === district ? 1 : 0) - (a.district === district ? 1 : 0));
}

export async function fetchProfessionalsCount() {
  const { count, error } = await supabase.from("professionals")
    .select("id", { count: "exact", head: true }).eq("status", "approved");
  return error ? null : count;
}

const waNumber = p => {
  const n = String(p?.whatsapp || p?.phone || "").replace(/\D/g, "");
  return n.startsWith("09") ? `963${n.slice(1)}` : n;
};
export const waLink = (p, quote = false) => {
  const specs = (p.specialties || []).join("، ");
  const place = [p.district, p.city].filter(Boolean).join("، ");
  const msg = quote
    ? `السلام عليكم ${p.name}، أطلب عرض سعر لخدمة ${specs} في ${place}. هل يمكنك إرسال التفاصيل والتكلفة التقريبية؟`
    : `السلام عليكم ${p.name}، رأيت بطاقتك في ديوان الحرفة بطابو أخضر (${specs} — ${place}) وأود الاستفسار عن خدمتك.`;
  return `https://wa.me/${waNumber(p)}?text=${encodeURIComponent(msg)}`;
};
const initials = n => String(n || "؟").trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("");

// نجمة ثمانية — ختم الديوان.
export function SealStar({ size = 54, color = GOLD2, inner = GREEN }) {
  const pts = [];
  for (let i = 0; i < 16; i++) {
    const r = i % 2 ? 34 : 48, a = (Math.PI / 8) * i - Math.PI / 2;
    pts.push(`${50 + r * Math.cos(a)},${50 + r * Math.sin(a)}`);
  }
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" style={{ flexShrink: 0 }}>
      <polygon points={pts.join(" ")} fill="none" stroke={color} strokeWidth="3" />
      <circle cx="50" cy="50" r="27" fill={inner} stroke={color} strokeWidth="2" />
      <text x="50" y="59" textAnchor="middle" fontSize="24" fontWeight="900" fill={color}>ح</text>
    </svg>
  );
}

// نقشة مشربية: شبكة نجوم ثمانية خفيفة فوق الأخضر الداكن.
export const mashrabiya = {
  backgroundColor: GREEN,
  backgroundImage:
    "radial-gradient(circle at 50% 50%, rgba(231,198,90,.16) 0 2px, transparent 3px)," +
    "repeating-linear-gradient(45deg, rgba(231,198,90,.07) 0 1px, transparent 1px 26px)," +
    "repeating-linear-gradient(-45deg, rgba(231,198,90,.07) 0 1px, transparent 1px 26px)," +
    `linear-gradient(160deg, ${GREEN} 0%, ${GREEN2} 70%, #0E7A57 130%)`,
  backgroundSize: "26px 26px, 37px 37px, 37px 37px, cover",
};

export function ProfessionalSealCard({ p, DC, compact = false }) {
  const dark = DC?.isDark;
  const specs = p.specialties || [];
  const place = [p.district, p.city].filter(Boolean).join("، ");
  const btn = (bg, color) => ({
    flex: 1, textAlign: "center", textDecoration: "none", borderRadius: 12,
    padding: compact ? "8px 4px" : "10px 6px", fontSize: compact ? 12 : 13,
    fontWeight: 900, background: bg, color, fontFamily: "inherit",
  });
  return (
    <article dir="rtl" style={{
      position: "relative", overflow: "hidden", borderRadius: 22,
      background: dark ? "#122019" : "#FFFDF6", color: DC?.text || "#17251D",
      border: `1px solid ${dark ? "rgba(231,198,90,.35)" : "rgba(201,162,39,.45)"}`,
      boxShadow: "0 14px 34px rgba(6,57,43,.16)", padding: compact ? 14 : 18,
    }}>
      <div style={{ position: "absolute", insetInlineStart: 0, top: 0, bottom: 0, width: 5,
        background: `linear-gradient(${GOLD2}, ${GOLD}, ${GREEN2})` }} />
      <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
        {/* صورة بقوس مشربية */}
        <div style={{ position: "relative", flexShrink: 0 }}>
          {p.photo_url
            ? <img src={p.photo_url} alt={p.name} loading="lazy" style={{
                width: compact ? 58 : 72, height: compact ? 72 : 88, objectFit: "cover",
                borderRadius: "999px 999px 14px 14px", border: `2px solid ${GOLD}` }} />
            : <div style={{
                width: compact ? 58 : 72, height: compact ? 72 : 88, ...mashrabiya,
                borderRadius: "999px 999px 14px 14px", border: `2px solid ${GOLD}`,
                display: "flex", alignItems: "center", justifyContent: "center",
                color: GOLD2, fontSize: compact ? 20 : 25, fontWeight: 900 }}>{initials(p.name)}</div>}
          <div style={{ position: "absolute", bottom: -8, insetInlineEnd: -8 }}>
            <SealStar size={compact ? 26 : 32} />
          </div>
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <h3 style={{ margin: 0, fontSize: compact ? 17 : 20, fontWeight: 900, lineHeight: 1.3 }}>{p.name}</h3>
          <div style={{ color: dark ? GOLD2 : "#8A6D14", fontWeight: 900, fontSize: compact ? 12 : 13, marginTop: 2 }}>
            {specs.map(s => `${SPEC_ICON[s] || "🔧"} ${s}`).join(" · ")}
          </div>
          {p.tagline && <div style={{ fontSize: compact ? 12 : 13, opacity: .85, marginTop: 3 }}>«{p.tagline}»</div>}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
            {place && <span style={{ background: dark ? "rgba(231,198,90,.14)" : CREAM, borderRadius: 999,
              padding: "3px 10px", fontSize: 11.5, fontWeight: 800 }}>📍 {place}</span>}
            {Number(p.experience_years) > 0 && <span style={{ background: dark ? "rgba(231,198,90,.14)" : CREAM,
              borderRadius: 999, padding: "3px 10px", fontSize: 11.5, fontWeight: 800 }}>
              ⭐ خبرة {p.experience_years} سنة</span>}
          </div>
        </div>
      </div>
      {!compact && p.description && (
        <p style={{ fontSize: 13, lineHeight: 1.8, opacity: .88, margin: "12px 0 0" }}>{p.description}</p>)}
      <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
        {p.phone && <a href={`tel:${p.phone}`} style={btn(GREEN2, "#fff")}>📞 اتصال</a>}
        {(p.whatsapp || p.phone) && <a href={waLink(p)} target="_blank" rel="noreferrer"
          style={btn("#1FA855", "#fff")}>💬 واتساب</a>}
        {!compact && (p.whatsapp || p.phone) && <a href={waLink(p, true)} target="_blank" rel="noreferrer"
          style={btn(`linear-gradient(135deg,${GOLD2},${GOLD})`, GREEN)}>🧾 عرض سعر</a>}
      </div>
    </article>
  );
}

// مربع الرئيسية — بوابة الديوان.
export function DiwanBanner({ DC }) {
  const navigate = useNavigate();
  const [count, setCount] = useState(null);
  useEffect(() => { let on = true;
    fetchProfessionalsCount().then(c => { if (on) setCount(c); }).catch(() => {});
    return () => { on = false; }; }, []);
  return (
    <button onClick={() => navigate("/professionals")} dir="rtl" style={{
      ...mashrabiya, width: "100%", boxSizing: "border-box", cursor: "pointer",
      border: `1px solid ${GOLD}`, borderRadius: 24, padding: "18px 18px 16px",
      color: "#fff", fontFamily: "inherit", textAlign: "right",
      boxShadow: "0 18px 40px rgba(6,57,43,.35)", position: "relative", overflow: "hidden",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <SealStar size={62} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12, color: GOLD2, fontWeight: 900, letterSpacing: .4 }}>
            صحية · كهرباء · طاقة شمسية · إكساء…
          </div>
          <div style={{ fontSize: 26, fontWeight: 900, lineHeight: 1.25 }}>ديوان الحرفة</div>
          <div style={{ fontSize: 13, opacity: .92, lineHeight: 1.7 }}>
            حرفيو سوريا المعتمدون، بجانب بيتك الجديد
            {count ? ` — ${count} مهنياً معتمداً` : ""}
          </div>
        </div>
        <div style={{ fontSize: 22, color: GOLD2, fontWeight: 900 }}>‹</div>
      </div>
    </button>
  );
}

// قسم الإعلان: حرفيو منطقة العقار نفسه.
export function CraftsmenSection({ item, DC }) {
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const city = item?.city || "";
  const district = item?.district || "";
  useEffect(() => { let on = true;
    if (!city) { setRows([]); return; }
    fetchProfessionals({ city, district, limit: 24 })
      .then(d => { if (on) setRows(d.slice(0, 6)); }).catch(() => {});
    return () => { on = false; };
  }, [city, district]);
  if (!rows.length) return null;
  return (
    <section dir="rtl" style={{ marginTop: 22 }}>
      <div style={{ ...mashrabiya, borderRadius: "22px 22px 0 0", border: `1px solid ${GOLD}`,
        borderBottom: "none", padding: "14px 16px", color: "#fff",
        display: "flex", alignItems: "center", gap: 12 }}>
        <SealStar size={44} />
        <div>
          <div style={{ fontSize: 19, fontWeight: 900 }}>جهّز بيتك — حرفيو منطقتك</div>
          <div style={{ fontSize: 12.5, color: GOLD2, fontWeight: 800 }}>
            مهنيون معتمدون في {district ? `${district}، ` : ""}{city}
          </div>
        </div>
      </div>
      <div style={{ border: `1px solid ${GOLD}`, borderTop: "none", borderRadius: "0 0 22px 22px",
        padding: 12, display: "grid", gap: 10,
        background: DC?.isDark ? "rgba(18,32,25,.6)" : "#FBF7EA" }}>
        {rows.map(p => <ProfessionalSealCard key={p.id} p={p} DC={DC} compact />)}
        <button onClick={() => navigate(`/professionals?city=${encodeURIComponent(city)}`)}
          style={{ border: "none", borderRadius: 14, padding: "12px", cursor: "pointer",
            fontFamily: "inherit", fontSize: 14, fontWeight: 900, color: "#fff",
            background: `linear-gradient(135deg, ${GREEN2}, ${GREEN})` }}>
          كل حرفيي {city} في ديوان الحرفة ‹
        </button>
      </div>
    </section>
  );
}
