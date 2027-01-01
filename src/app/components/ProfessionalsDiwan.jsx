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
export const quoteLink = (p, { work, city, note } = {}) => {
  const msg = `السلام عليكم ${p.name}، أطلب عرض سعر من ديوان الحرفة:\n` +
    `• نوع العمل: ${work || (p.specialties || []).join("، ")}\n` +
    `• المدينة: ${city || p.city || ""}` +
    (note ? `\n• ملاحظة: ${note}` : "") +
    `\nهل يمكنك إرسال التفاصيل والتكلفة التقريبية؟`;
  return `https://wa.me/${waNumber(p)}?text=${encodeURIComponent(msg)}`;
};
const initials = n => String(n || "؟").trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("");

// نجمة ثمانية — ختم الديوان.
// حركات الديوان: CSS فقط، تُحقن مرة واحدة.
export function DiwanStyles() {
  return <style>{`
    @keyframes diwan-spin { to { transform: rotate(360deg); } }
    @keyframes diwan-spin-rev { to { transform: rotate(-360deg); } }
    @keyframes diwan-marquee { from { transform: translateX(0); } to { transform: translateX(50%); } }
    @keyframes diwan-pulse { 0%,100% { box-shadow: 0 0 0 0 rgba(231,198,90,.55); } 50% { box-shadow: 0 0 0 9px rgba(231,198,90,0); } }
    @keyframes diwan-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
    .diwan-card-in { animation: diwan-rise .55s ease both; }
    @media (prefers-reduced-motion: reduce) {
      .diwan-anim, .diwan-anim * { animation: none !important; transition: none !important; }
    }`}</style>;
}

export function SealStar({ size = 54, color = GOLD2, inner = GREEN, spin = 0, turn = null }) {
  const pts = [];
  for (let i = 0; i < 16; i++) {
    const r = i % 2 ? 34 : 48, a = (Math.PI / 8) * i - Math.PI / 2;
    pts.push(`${50 + r * Math.cos(a)},${50 + r * Math.sin(a)}`);
  }
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" style={{ flexShrink: 0,
      transition: "transform .8s cubic-bezier(.34,1.4,.4,1)",
      transform: turn !== null ? `rotate(${turn}deg)` : undefined,
      animation: spin ? `diwan-spin ${spin}s linear infinite` : undefined }}>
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
  const [flipped, setFlipped] = useState(false);
  const [work, setWork] = useState(specs[0] || "");
  const [qCity, setQCity] = useState(p.city || "");
  const [note, setNote] = useState("");
  const place = [p.district, p.city].filter(Boolean).join("، ");
  const btn = (bg, color) => ({
    flex: 1, textAlign: "center", textDecoration: "none", border: "none", cursor: "pointer",
    borderRadius: 12, padding: compact ? "8px 4px" : "10px 6px",
    fontSize: compact ? 12 : 13, fontWeight: 900, background: bg, color, fontFamily: "inherit",
  });
  const face = {
    gridArea: "1 / 1", backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden",
    position: "relative", overflow: "hidden", borderRadius: 22,
    background: dark ? "#122019" : "#FFFDF6", color: DC?.text || "#17251D",
    border: `1px solid ${dark ? "rgba(231,198,90,.35)" : "rgba(201,162,39,.45)"}`,
    boxShadow: "0 14px 34px rgba(6,57,43,.16)", padding: compact ? 14 : 18,
  };
  const qInput = { width: "100%", boxSizing: "border-box", borderRadius: 11, padding: "9px 11px",
    border: "1px solid rgba(201,162,39,.55)", fontFamily: "inherit", fontSize: 13.5, outline: "none",
    background: dark ? "#0D1712" : "#FFFDF6", color: DC?.text || "#17251D" };
  return (
    <article dir="rtl" className="diwan-card-in diwan-anim" style={{ perspective: 1200 }}>
      <div style={{ display: "grid", transformStyle: "preserve-3d",
        transition: "transform .7s cubic-bezier(.3,1.2,.35,1)",
        transform: flipped ? "rotateY(180deg)" : "none" }}>
        {/* الوجه: ختم الحرفة */}
        <div style={face} aria-hidden={flipped}>
          <div style={{ position: "absolute", insetInlineStart: 0, top: 0, bottom: 0, width: 5,
            background: `linear-gradient(${GOLD2}, ${GOLD}, ${GREEN2})` }} />
          <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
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
                <SealStar size={compact ? 26 : 32} spin={24} />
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
            {(p.whatsapp || p.phone) && (
              <button onClick={() => setFlipped(true)}
                style={{ ...btn(`linear-gradient(135deg,${GOLD2},${GOLD})`, GREEN),
                  animation: "diwan-pulse 2.6s ease-in-out infinite" }}>
                🧾 عرض سعر ⟳</button>)}
          </div>
        </div>
        {/* الخلف: طلب عرض سعر سريع */}
        <div style={{ ...face, transform: "rotateY(180deg)", ...mashrabiya, color: "#fff" }}
          aria-hidden={!flipped}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
            <SealStar size={38} />
            <div>
              <div style={{ fontSize: 16, fontWeight: 900 }}>اطلب عرض سعر من {p.name}</div>
              <div style={{ fontSize: 12, color: GOLD2, fontWeight: 800 }}>ثلاث لمسات وتصل رسالتك واتساب جاهزة</div>
            </div>
          </div>
          <div style={{ display: "grid", gap: 9 }}>
            <select style={qInput} value={work} onChange={e => setWork(e.target.value)} aria-label="نوع العمل">
              {(specs.length ? specs : SPECIALTIES).map(s =>
                <option key={s} value={s}>{SPEC_ICON[s] || "🔧"} {s}</option>)}
            </select>
            <input style={qInput} value={qCity} onChange={e => setQCity(e.target.value)}
              placeholder="مدينتك / حيّك" aria-label="المدينة" />
            <input style={qInput} value={note} onChange={e => setNote(e.target.value)}
              placeholder="ملاحظة سريعة (اختياري): مثال شقة 3 غرف" aria-label="ملاحظة" />
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 13 }}>
            <a href={quoteLink(p, { work, city: qCity, note })} target="_blank" rel="noreferrer"
              style={btn("#1FA855", "#fff")}>💬 أرسل واتساب</a>
            <button onClick={() => setFlipped(false)}
              style={btn("rgba(231,198,90,.18)", GOLD2)}>⟲ رجوع للبطاقة</button>
          </div>
        </div>
      </div>
    </article>
  );
}

// عجلة الحرفة: اختصاصات كأقمار حول ختم دوّار، اختيار يفلتر فوراً.
export function CraftWheel({ spec, onSelect, DC }) {
  const items = ["all", ...SPECIALTIES];
  const idx = Math.max(0, items.indexOf(spec));
  const size = 292, R = 118, center = size / 2;
  const dark = DC?.isDark;
  return (
    <div dir="rtl" className="diwan-anim" style={{ display: "flex", flexDirection: "column",
      alignItems: "center", padding: "6px 0 2px" }}>
      <div style={{ position: "relative", width: size, height: size, maxWidth: "92vw" }}>
        <div style={{ position: "absolute", inset: 14, borderRadius: "50%",
          border: `1.5px dashed ${dark ? "rgba(231,198,90,.45)" : "rgba(201,162,39,.65)"}`,
          animation: "diwan-spin 70s linear infinite" }} />
        <div style={{ position: "absolute", inset: 44, borderRadius: "50%",
          border: `1px solid ${dark ? "rgba(231,198,90,.22)" : "rgba(201,162,39,.35)"}`,
          animation: "diwan-spin-rev 90s linear infinite" }} />
        <div style={{ position: "absolute", left: "50%", top: "50%",
          transform: "translate(-50%,-50%)", textAlign: "center", width: 132 }}>
          <div style={{ display: "flex", justifyContent: "center" }}>
            <SealStar size={74} turn={idx * (360 / items.length)} />
          </div>
          <div style={{ fontSize: 15, fontWeight: 900, marginTop: 4, color: DC?.text || "#17251D" }}>
            {spec === "all" ? "كل الحرف" : `${SPEC_ICON[spec] || ""} ${spec}`}
          </div>
          <div style={{ fontSize: 11, opacity: .7, fontWeight: 800 }}>أدر العجلة واختر حرفتك</div>
        </div>
        {items.map((s, i) => {
          const a = (2 * Math.PI * i) / items.length - Math.PI / 2;
          const x = center + R * Math.cos(a), y = center + R * Math.sin(a);
          const active = s === spec;
          return (
            <button key={s} onClick={() => onSelect(s)} title={s === "all" ? "كل الحرف" : s}
              aria-label={s === "all" ? "كل الحرف" : s} style={{
                position: "absolute", left: x, top: y, width: active ? 58 : 48, height: active ? 58 : 48,
                transform: "translate(-50%,-50%)", borderRadius: "50%", cursor: "pointer",
                border: `2px solid ${active ? GOLD : (dark ? "rgba(231,198,90,.4)" : "rgba(201,162,39,.55)")}`,
                background: active ? `linear-gradient(135deg,${GREEN2},${GREEN})`
                  : (dark ? "#122019" : "#FFFDF6"),
                color: active ? GOLD2 : (DC?.text || "#17251D"), fontFamily: "inherit",
                display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                gap: 0, lineHeight: 1.05, padding: 2,
                transition: "all .35s cubic-bezier(.34,1.5,.4,1)",
                boxShadow: active ? "0 10px 24px rgba(6,57,43,.4)" : "0 4px 12px rgba(6,57,43,.14)",
                animation: active ? "diwan-pulse 2.6s ease-in-out infinite" : undefined, zIndex: active ? 2 : 1 }}>
              <span style={{ fontSize: active ? 19 : 16 }}>{s === "all" ? "✦" : SPEC_ICON[s]}</span>
              <span style={{ fontSize: 7.5, fontWeight: 900, maxWidth: 52, overflow: "hidden",
                textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {s === "all" ? "الكل" : s.split(" ")[0]}</span>
            </button>);
        })}
      </div>
    </div>
  );
}

// شريط حرف متحرك في الترويسة.
export function CraftsMarquee() {
  const row = [...SPECIALTIES, ...SPECIALTIES];
  return (
    <div dir="rtl" className="diwan-anim" style={{ overflow: "hidden", marginTop: 16,
      borderTop: "1px solid rgba(231,198,90,.35)", borderBottom: "1px solid rgba(231,198,90,.35)",
      padding: "7px 0", maskImage: "linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent)",
      WebkitMaskImage: "linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent)" }}>
      <div style={{ display: "flex", gap: 26, width: "max-content",
        animation: "diwan-marquee 36s linear infinite" }}>
        {row.map((s, i) => (
          <span key={i} style={{ fontSize: 13, fontWeight: 900, color: GOLD2, whiteSpace: "nowrap" }}>
            {SPEC_ICON[s]} {s} <span style={{ opacity: .55 }}>✦</span>
          </span>))}
      </div>
    </div>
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

// رحلة نقش الختم — انضمام بمراحل: الحرفة، الهوية، المكان، الختم.
// كل مرحلة تنقش جزءاً من نجمة الختم ذهبياً، والبطاقة تكتمل أمام المهني.
// الإدخال pending بمصدر self حصراً، ويظهر بعد اعتماد الإدارة.
const JOIN_THEMES = {
  emerald: { label: "زمردي", bg: "linear-gradient(135deg,#064E3B,#0F766E 55%,#14B8A6)" },
  navy: { label: "كحلي", bg: "linear-gradient(135deg,#0B1F3A,#1E3A5F 55%,#2563EB)" },
  burgundy: { label: "عنابي", bg: "linear-gradient(135deg,#3B0A1E,#7F1D3D 55%,#BE3455)" },
  graphite: { label: "غرافيت", bg: "linear-gradient(135deg,#111827,#374151 55%,#6B7280)" },
  sand: { label: "رملي", bg: "linear-gradient(135deg,#78350F,#B45309 55%,#D97706)" },
};
function seedDesign(seed) {
  let a = (Number(seed) || 1) >>> 0;
  const rnd = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const hue = Math.floor(rnd() * 360), hue2 = (hue + 40 + Math.floor(rnd() * 160)) % 360;
  return `linear-gradient(${Math.floor(rnd() * 360)}deg, hsl(${hue} 60% 16%), hsl(${hue2} 65% 32%))`;
}
const JOIN_STEPS = [
  { key: "craft", title: "حرفتك", hint: "المس أقمار حرفتك — واحداً أو أكثر" },
  { key: "identity", title: "هويتك", hint: "اسمك ورقمك كما يراهما الزبائن" },
  { key: "place", title: "مكانك", hint: "أين تعمل؟ بطاقتك تظهر بجانب بيوت منطقتك" },
  { key: "seal", title: "ختمك", hint: "اختر تصميم بطاقتك وراجعها قبل النقش" },
];

export function JoinDiwanForm({ DC, onClose }) {
  const dark = DC?.isDark;
  const [step, setStep] = useState(0);
  const [f, setF] = useState({ name: "", specialties: [], city_id: "", city: "",
    district_id: "", district: "", village_id: "", phone: "", whatsapp: "",
    experience_years: "", tagline: "", description: "",
    card_theme: "emerald", card_seed: null });
  const [loc, setLoc] = useState({ cities: [], districts: [], villages: [] });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [stamped, setStamped] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => { let on = true;
    Promise.all([
      supabase.from("cities").select("id,name").order("name").limit(100),
      supabase.from("districts").select("id,name,city_id").order("name").limit(1000),
      supabase.from("villages").select("id,name,district_id").order("name").limit(5000),
    ]).then(([c, d, v]) => { if (on) setLoc({
      cities: c.data || [], districts: d.data || [], villages: v.data || [] }); })
      .catch(() => {});
    return () => { on = false; };
  }, []);
  const set = (k, v) => setF(x => ({ ...x, [k]: v }));
  const toggleSpec = s => setF(x => ({ ...x,
    specialties: x.specialties.includes(s) ? x.specialties.filter(y => y !== s) : [...x.specialties, s] }));
  const districtsOf = f.city_id ? loc.districts.filter(d => String(d.city_id) === String(f.city_id)) : [];
  const villagesOf = f.district_id ? loc.villages.filter(v => String(v.district_id) === String(f.district_id)) : [];
  const input = { width: "100%", boxSizing: "border-box", borderRadius: 12, padding: "11px 13px",
    border: `1px solid rgba(201,162,39,.55)`, fontFamily: "inherit", fontSize: 14, outline: "none",
    background: dark ? "#0D1712" : "#FFFDF6", color: DC?.text || "#17251D" };
  const label = { display: "block", fontSize: 12.5, fontWeight: 900, marginBottom: 5, opacity: .85 };
  const phone = f.phone.replace(/\D/g, "");
  const whatsapp = f.whatsapp.replace(/\D/g, "") || phone;
  const valid = [
    () => f.specialties.length ? "" : "اختر حرفة واحدة على الأقل",
    () => !f.name.trim() ? "اكتب اسمك"
      : !/^09\d{8}$/.test(phone) ? "رقم الهاتف بصيغة سورية: 09xxxxxxxx"
      : !/^09\d{8}$/.test(whatsapp) ? "رقم الواتساب بصيغة سورية: 09xxxxxxxx" : "",
    () => f.city ? "" : "اختر مدينتك",
    () => "",
  ];
  const next = () => { const e = valid[step](); if (e) { setError(e); return; }
    setError(""); setStep(s => Math.min(3, s + 1)); };
  const back = () => { setError(""); setStep(s => Math.max(0, s - 1)); };
  async function submit() {
    try {
      setBusy(true); setError("");
      const { data: existing } = await supabase.from("professionals")
        .select("id").eq("phone", phone).limit(1);
      if (existing?.length) throw new Error("هذا الرقم مسجل في الديوان أصلاً — إن أردت تعديل بطاقتك تواصل مع الدعم");
      const { error: err } = await supabase.from("professionals").insert({
        name: f.name.trim(), specialties: f.specialties, city: f.city,
        district: f.district || null,
        city_id: f.city_id ? Number(f.city_id) : null,
        district_id: f.district_id ? Number(f.district_id) : null,
        village_id: f.village_id ? Number(f.village_id) : null,
        phone, whatsapp,
        experience_years: f.experience_years === "" ? null : Number(f.experience_years),
        tagline: f.tagline.trim() || null, description: f.description.trim() || null,
        card_theme: f.card_theme, card_seed: f.card_seed,
        status: "pending", source: "self",
      });
      if (err) throw new Error(/duplicate|unique/i.test(err.message || "")
        ? "هذا الرقم مسجل في الديوان أصلاً — إن أردت تعديل بطاقتك تواصل مع الدعم"
        : "تعذر إرسال الطلب، حاول مجدداً");
      setStamped(true);
      setTimeout(() => setDone(true), 1600);
    } catch (e) { setError(e.message || "تعذر إرسال الطلب"); }
    finally { setBusy(false); }
  }
  // ختم يُنقش: نجمة ثمانية تمتلئ ذهبياً بمقدار المراحل المنجزة.
  const progress = done || stamped ? 1 : step / 4;
  const sealPts = [];
  for (let i = 0; i < 16; i++) { const r = i % 2 ? 34 : 48, a = (Math.PI / 8) * i - Math.PI / 2;
    sealPts.push(`${50 + r * Math.cos(a)},${50 + r * Math.sin(a)}`); }
  const previewBg = f.card_seed != null ? seedDesign(f.card_seed)
    : JOIN_THEMES[f.card_theme]?.bg;
  const preview = (
    <div style={{ position: "relative", borderRadius: 22, padding: 3, background: previewBg,
      transition: "all .5s ease", transform: `scale(${0.94 + progress * 0.06})`,
      boxShadow: "0 16px 38px rgba(6,57,43,.28)" }}>
      <ProfessionalSealCard DC={DC} p={{ name: f.name || "اسمك هنا", specialties: f.specialties,
        city: f.city, district: f.district, phone: f.phone, whatsapp: f.whatsapp || f.phone,
        tagline: f.tagline, description: f.description,
        experience_years: f.experience_years === "" ? null : Number(f.experience_years) }} />
      {stamped && (
        <div className="diwan-stamp" style={{ position: "absolute", inset: 0, display: "flex",
          alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
          <div style={{ border: `4px solid ${GOLD}`, color: dark ? GOLD2 : "#8A6D14",
            borderRadius: 16, padding: "10px 22px", fontSize: 22, fontWeight: 900,
            background: "rgba(247,241,223,.88)", transform: "rotate(-9deg)",
            boxShadow: "0 10px 30px rgba(0,0,0,.25)" }}>⏳ بانتظار الاعتماد</div>
        </div>)}
    </div>);
  if (done) return (
    <div style={{ textAlign: "center", padding: "26px 14px" }}>
      <div style={{ display: "flex", justifyContent: "center" }}><SealStar size={76} spin={18} /></div>
      <h3 style={{ fontSize: 21, fontWeight: 900, margin: "12px 0 6px" }}>وصل طلبك إلى الديوان ✅</h3>
      <p style={{ fontSize: 14, lineHeight: 1.9, opacity: .88 }}>
        نُقش ختمك وبطاقتك بانتظار الاعتماد — تظهر في ديوان الحرفة وبجانب إعلانات منطقتك بعد اعتماد الإدارة.
      </p>
      <button onClick={onClose} style={{ border: "none", borderRadius: 14, padding: "11px 26px",
        cursor: "pointer", fontFamily: "inherit", fontSize: 14, fontWeight: 900, color: "#fff",
        background: `linear-gradient(135deg,${GREEN2},${GREEN})` }}>إغلاق</button>
    </div>);
  return (
    <div className="diwan-anim">
      <style>{`
        @keyframes diwan-stamp-in { 0% { opacity: 0; transform: scale(2.4) rotate(6deg); }
          55% { opacity: 1; transform: scale(.94) rotate(-2deg); }
          100% { opacity: 1; transform: scale(1) rotate(0); } }
        .diwan-stamp { animation: diwan-stamp-in .55s cubic-bezier(.2,1.4,.3,1) both; }
        @keyframes diwan-step-in { from { opacity: 0; transform: translateX(-18px); }
          to { opacity: 1; transform: none; } }
        .diwan-step { animation: diwan-step-in .4s ease both; }`}</style>
      {/* تقدم النقش */}
      <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 16 }}>
        <svg width={64} height={64} viewBox="0 0 100 100" aria-hidden="true" style={{ flexShrink: 0 }}>
          <defs><clipPath id="diwan-engrave">
            <rect x="0" y={100 - progress * 100} width="100" height={progress * 100}
              style={{ transition: "all .7s ease" }} /></clipPath></defs>
          <polygon points={sealPts.join(" ")} fill="none"
            stroke={dark ? "rgba(231,198,90,.35)" : "rgba(201,162,39,.4)"} strokeWidth="3" />
          <polygon points={sealPts.join(" ")} fill={GOLD2} clipPath="url(#diwan-engrave)"
            style={{ transition: "all .7s ease" }} />
          <circle cx="50" cy="50" r="26" fill={GREEN} stroke={GOLD} strokeWidth="2" />
          <text x="50" y="59" textAnchor="middle" fontSize="24" fontWeight="900" fill={GOLD2}>ح</text>
        </svg>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 17, fontWeight: 900 }}>
            رحلة نقش الختم — {JOIN_STEPS[step].title}
            <span style={{ fontSize: 12, opacity: .65, fontWeight: 800 }}> ({step + 1} من 4)</span>
          </div>
          <div style={{ fontSize: 12.5, opacity: .8, fontWeight: 700, marginTop: 2 }}>
            {JOIN_STEPS[step].hint}</div>
          <div style={{ display: "flex", gap: 5, marginTop: 9 }}>
            {JOIN_STEPS.map((s, i) => (
              <button key={s.key} disabled={i > step} onClick={() => i < step && setStep(i)}
                aria-label={s.title} style={{ flex: 1, height: 7, borderRadius: 99, border: "none",
                  cursor: i < step ? "pointer" : "default", padding: 0,
                  background: i <= step ? `linear-gradient(90deg,${GOLD2},${GOLD})`
                    : (dark ? "rgba(231,198,90,.18)" : "rgba(201,162,39,.22)"),
                  transition: "all .5s ease" }} />))}
          </div>
        </div>
      </div>

      <div key={step} className="diwan-step">
        {step === 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center",
            padding: "8px 0 4px" }}>
            {SPECIALTIES.map(s => {
              const on = f.specialties.includes(s);
              return (
                <button key={s} onClick={() => toggleSpec(s)} aria-pressed={on} style={{
                  width: on ? 86 : 76, height: on ? 86 : 76, borderRadius: "50%", cursor: "pointer",
                  border: `2px solid ${on ? GOLD : "rgba(201,162,39,.5)"}`,
                  background: on ? `linear-gradient(135deg,${GREEN2},${GREEN})`
                    : (dark ? "#0D1712" : "#FFFDF6"),
                  color: on ? GOLD2 : (DC?.text || "#17251D"), fontFamily: "inherit",
                  display: "flex", flexDirection: "column", alignItems: "center",
                  justifyContent: "center", gap: 2, lineHeight: 1.15, padding: 4,
                  transition: "all .35s cubic-bezier(.34,1.5,.4,1)",
                  boxShadow: on ? "0 12px 26px rgba(6,57,43,.4)" : "0 4px 12px rgba(6,57,43,.12)",
                  animation: on ? "diwan-pulse 2.6s ease-in-out infinite" : undefined }}>
                  <span style={{ fontSize: on ? 26 : 22 }}>{SPEC_ICON[s]}</span>
                  <span style={{ fontSize: 10, fontWeight: 900 }}>{s}</span>
                </button>); })}
          </div>)}
        {step === 1 && (
          <div style={{ display: "grid", gap: 12 }}>
            <label style={label}>الاسم الكامل *
              <input style={input} value={f.name} onChange={e => set("name", e.target.value)}
                placeholder="مثال: أبو محمد الحلبي" /></label>
            <div style={{ display: "grid", gap: 12, gridTemplateColumns: "1fr 1fr" }}>
              <label style={label}>رقم الهاتف *
                <input style={input} dir="ltr" inputMode="tel" value={f.phone}
                  onChange={e => set("phone", e.target.value)} placeholder="09xxxxxxxx" /></label>
              <label style={label}>واتساب (إن اختلف)
                <input style={input} dir="ltr" inputMode="tel" value={f.whatsapp}
                  onChange={e => set("whatsapp", e.target.value)} placeholder="09xxxxxxxx" /></label>
            </div>
            <div style={{ display: "grid", gap: 12, gridTemplateColumns: "1fr 2fr" }}>
              <label style={label}>سنوات الخبرة
                <input style={input} type="number" min="0" max="70" inputMode="numeric"
                  value={f.experience_years} onChange={e => set("experience_years", e.target.value)} /></label>
              <label style={label}>شعار قصير على بطاقتك
                <input style={input} value={f.tagline} maxLength={80}
                  onChange={e => set("tagline", e.target.value)}
                  placeholder="مثال: خدمة سريعة وضمان سنة" /></label>
            </div>
            <label style={label}>نبذة عن عملك
              <textarea style={{ ...input, resize: "vertical" }} rows={3} maxLength={500}
                value={f.description} onChange={e => set("description", e.target.value)}
                placeholder="ماذا تقدم؟ أين تعمل؟ هل يوجد ضمان؟" /></label>
          </div>)}
        {step === 2 && (
          <div style={{ display: "grid", gap: 12 }}>
            <label style={label}>المدينة *
              {loc.cities.length
                ? <select style={input} value={f.city_id} onChange={e => {
                    const c = loc.cities.find(x => String(x.id) === e.target.value);
                    setF(x => ({ ...x, city_id: e.target.value, city: c?.name || "",
                      district_id: "", district: "", village_id: "" })); }}>
                    <option value="">اختر المدينة…</option>
                    {loc.cities.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                : <input style={input} value={f.city} onChange={e => set("city", e.target.value)} />}</label>
            <label style={label}>المنطقة / الحي
              {districtsOf.length
                ? <select style={input} value={f.district_id} onChange={e => {
                    const d = loc.districts.find(x => String(x.id) === e.target.value);
                    setF(x => ({ ...x, district_id: e.target.value, district: d?.name || "", village_id: "" })); }}>
                    <option value="">—</option>
                    {districtsOf.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                : <input style={input} value={f.district} onChange={e => set("district", e.target.value)}
                    placeholder="حيك أو منطقتك" />}</label>
            {villagesOf.length > 0 && (
              <label style={label}>قرية / حي فرعي
                <select style={input} value={f.village_id} onChange={e => {
                  const v = loc.villages.find(x => String(x.id) === e.target.value);
                  setF(x => ({ ...x, village_id: e.target.value, district: v?.name || x.district })); }}>
                  <option value="">—</option>
                  {villagesOf.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                </select></label>)}
            <p style={{ fontSize: 12.5, opacity: .8, lineHeight: 1.9, margin: 0 }}>
              📍 بطاقتك تظهر في قسم «جهّز بيتك» بجانب كل إعلان في منطقتك.
            </p>
          </div>)}
        {step === 3 && (
          <div>
            <div style={{ ...label, marginBottom: 8 }}>تصميم بطاقتك</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              {Object.entries(JOIN_THEMES).map(([k, t]) => (
                <button key={k} title={t.label} aria-label={t.label}
                  onClick={() => setF(x => ({ ...x, card_theme: k, card_seed: null }))}
                  style={{ width: 46, height: 46, borderRadius: "50%", cursor: "pointer",
                    background: t.bg, padding: 0,
                    border: f.card_seed == null && f.card_theme === k
                      ? `3px solid ${GOLD}` : "1px solid rgba(201,162,39,.5)",
                    transition: "all .3s ease",
                    transform: f.card_seed == null && f.card_theme === k ? "scale(1.15)" : "none" }} />))}
              <button onClick={() => set("card_seed", Math.floor(Math.random() * 2147483646) + 1)}
                style={{ border: `1px solid ${GOLD}`, borderRadius: 999, padding: "10px 18px",
                  cursor: "pointer", fontFamily: "inherit", fontSize: 13.5, fontWeight: 900,
                  background: f.card_seed != null ? `linear-gradient(135deg,${GOLD2},${GOLD})` : "transparent",
                  color: f.card_seed != null ? GREEN : (dark ? GOLD2 : "#8A6D14") }}>
                🎲 تصميم آخر</button>
              {f.card_seed != null && (
                <span style={{ fontSize: 11.5, opacity: .75, fontWeight: 800 }}>
                  تصميمك الخاص #{f.card_seed}</span>)}
            </div>
            <div style={{ ...label, margin: "16px 0 8px" }}>راجع بطاقتك قبل النقش</div>
            <div style={{ fontSize: 13, lineHeight: 2, fontWeight: 700, marginBottom: 10 }}>
              {f.specialties.map(s => `${SPEC_ICON[s]} ${s}`).join(" · ")} — {f.name}
              {" — "}{[f.district, f.city].filter(Boolean).join("، ")} — {phone}
            </div>
          </div>)}
      </div>

      <div style={{ ...label, margin: "18px 0 8px" }}>
        بطاقتك تُنقش… {Math.round(progress * 100)}٪</div>
      {preview}
      {error && <div style={{ background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: 12,
        padding: 11, marginTop: 14, fontSize: 13.5, fontWeight: 800, color: "#991B1B" }}>❌ {error}</div>}
      <div style={{ display: "flex", gap: 9, marginTop: 16 }}>
        {step > 0 && (
          <button onClick={back} disabled={busy || stamped}
            style={{ border: `1px solid rgba(201,162,39,.6)`, borderRadius: 14,
              padding: "13px 20px", cursor: "pointer", fontFamily: "inherit", fontSize: 14,
              fontWeight: 900, background: "transparent", color: DC?.text || "#17251D" }}>
            ⟲ رجوع</button>)}
        {step < 3
          ? <button onClick={next} style={{ flex: 1, border: "none", borderRadius: 14,
              padding: "13px", cursor: "pointer", fontFamily: "inherit", fontSize: 15,
              fontWeight: 900, color: GREEN,
              background: `linear-gradient(135deg,${GOLD2},${GOLD})` }}>
              التالي: {JOIN_STEPS[step + 1].title} ‹</button>
          : <button disabled={busy || stamped} onClick={submit}
              style={{ flex: 1, border: "none", borderRadius: 14, padding: "13px",
                cursor: busy ? "wait" : "pointer", fontFamily: "inherit", fontSize: 15,
                fontWeight: 900, color: "#fff", opacity: busy ? .7 : 1,
                background: `linear-gradient(135deg,${GREEN2},${GREEN})`,
                animation: stamped ? undefined : "diwan-pulse 2.6s ease-in-out infinite" }}>
              {stamped ? "نُقش ختمك ✅" : busy ? "جارٍ نقش ختمك…" : "🪪 انقش ختمي وأرسل الطلب"}</button>}
        <button onClick={onClose} disabled={busy}
          style={{ border: "none", borderRadius: 14, padding: "13px 16px", cursor: "pointer",
            fontFamily: "inherit", fontSize: 14, fontWeight: 800, background: "transparent",
            color: DC?.text || "#17251D", opacity: .75 }}>إلغاء</button>
      </div>
      <p style={{ fontSize: 12, opacity: .75, lineHeight: 1.8, marginTop: 10 }}>
        يظهر طلبك في الديوان بعد اعتماد الإدارة، ورقمك يظهر للزبائن للاتصال والواتساب.
      </p>
    </div>
  );
}
