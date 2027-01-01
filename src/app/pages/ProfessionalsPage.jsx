import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  SPECIALTIES, SPEC_ICON, GREEN, GREEN2, GOLD, GOLD2, CREAM,
  SealStar, mashrabiya, ProfessionalSealCard, fetchProfessionals, JoinDiwanForm,
  DiwanStyles, CraftWheel, CraftsMarquee,
} from "../components/ProfessionalsDiwan.jsx";

// ديوان الحرفة — صفحة المهنيين العامة: ختم حرفة لكل مهني معتمد،
// بحث وفلاتر اختصاص ومدينة، واتصال وواتساب وعرض سعر مباشرة.
const norm = v => String(v ?? "").replace(/[ً-ٰٟ]/g, "").replace(/ة/g, "ه")
  .replace(/ى/g, "ي").trim().toLowerCase();

export default function ProfessionalsPage({ DC }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [joining, setJoining] = useState(false);
  const spec = params.get("spec") || "all";
  const city = params.get("city") || "all";
  const dark = DC?.isDark;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!rows.length) { setShown(0); return; }
    let v = 0; const step = Math.max(1, Math.ceil(rows.length / 24));
    const t = setInterval(() => { v += step;
      if (v >= rows.length) { setShown(rows.length); clearInterval(t); } else setShown(v); }, 45);
    return () => clearInterval(t);
  }, [rows.length]);

  useEffect(() => { let on = true;
    fetchProfessionals({ limit: 500 })
      .then(d => { if (on) setRows(d); })
      .catch(() => {})
      .finally(() => { if (on) setLoading(false); });
    return () => { on = false; };
  }, []);

  const cities = useMemo(() =>
    [...new Set(rows.map(r => r.city).filter(Boolean))].sort(), [rows]);
  const visible = rows.filter(r =>
    (spec === "all" || (r.specialties || []).includes(spec)) &&
    (city === "all" || r.city === city) &&
    (!query.trim() || norm(`${r.name} ${r.city} ${r.district || ""} ${(r.specialties || []).join(" ")} ${r.tagline || ""}`)
      .includes(norm(query))));
  const setParam = (k, v) => {
    const next = new URLSearchParams(params);
    if (v === "all") next.delete(k); else next.set(k, v);
    setParams(next, { replace: true });
  };
  const chip = active => ({
    border: `1px solid ${active ? GOLD : (dark ? "rgba(231,198,90,.35)" : "rgba(201,162,39,.5)")}`,
    borderRadius: 999, padding: "7px 13px", fontFamily: "inherit", fontSize: 12.5,
    fontWeight: 900, cursor: "pointer", whiteSpace: "nowrap",
    background: active ? `linear-gradient(135deg,${GREEN2},${GREEN})` : (dark ? "#122019" : "#FFFDF6"),
    color: active ? GOLD2 : (DC?.text || "#17251D"),
  });

  return (
    <div dir="rtl" style={{ maxWidth: 860, margin: "0 auto", padding: "0 12px 90px",
      color: DC?.text || "#17251D" }}>
      <DiwanStyles />
      {/* ترويسة الديوان */}
      <header style={{ ...mashrabiya, margin: "12px -12px 0", padding: "30px 20px 26px",
        color: "#fff", textAlign: "center", position: "relative", overflow: "hidden",
        borderBottom: `3px solid ${GOLD}` }}>
        <div style={{ display: "flex", justifyContent: "center" }}><SealStar size={86} spin={40} /></div>
        <h1 style={{ margin: "10px 0 4px", fontSize: 38, fontWeight: 900, lineHeight: 1.2 }}>
          ديوان <span style={{ color: GOLD2 }}>الحرفة</span>
        </h1>
        <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.9, opacity: .95 }}>
          حيث يسكن البيت، تسكن الحرفة — مهنيو سوريا المعتمدون
          <br />صحية وكهرباء وطاقة شمسية وإكساء، بختم طابو أخضر
        </p>
        <div style={{ marginTop: 14 }}>
          <button onClick={() => setJoining(true)} style={{
            border: `1px solid ${GOLD}`, borderRadius: 999, padding: "9px 22px", cursor: "pointer",
            fontFamily: "inherit", fontSize: 13.5, fontWeight: 900, color: GREEN,
            background: `linear-gradient(135deg,${GOLD2},${GOLD})` }}>
            🪪 أنت مهني؟ انضم إلى الديوان
          </button>
        </div>
        <CraftsMarquee />
        {!loading && rows.length > 0 && (
          <div style={{ marginTop: 12, display: "inline-block", background: "rgba(231,198,90,.16)",
            border: `1px solid ${GOLD}`, borderRadius: 999, padding: "4px 16px",
            fontSize: 13, fontWeight: 900, color: GOLD2 }}>
            ✦ {shown} مهنياً معتمداً في الديوان
          </div>)}
      </header>

      {/* بحث وفلاتر */}
      <div style={{ position: "sticky", top: 0, zIndex: 5, padding: "12px 0 8px",
        background: DC?.bg || (dark ? "#0D1712" : "#F7F3E8") }}>
        <input value={query} onChange={e => setQuery(e.target.value)}
          placeholder="🔎 ابحث: اسم، حي، اختصاص…"
          style={{ width: "100%", boxSizing: "border-box", borderRadius: 16, padding: "13px 16px",
            border: `1.5px solid ${GOLD}`, fontFamily: "inherit", fontSize: 15, outline: "none",
            background: dark ? "#122019" : "#FFFDF6", color: DC?.text || "#17251D" }} />
      </div>
      <CraftWheel spec={spec} DC={DC} onSelect={s => setParam("spec", s)} />
      {cities.length > 1 && (
        <div style={{ display: "flex", gap: 7, overflowX: "auto", padding: "4px 2px",
          scrollbarWidth: "none" }}>
          <button style={chip(city === "all")} onClick={() => setParam("city", "all")}>كل المدن</button>
          {cities.map(c => (
            <button key={c} style={chip(city === c)} onClick={() => setParam("city", c)}>📍 {c}</button>))}
        </div>)}

      {loading ? (
        <p style={{ textAlign: "center", padding: 40, opacity: .75 }}>يُفتح الديوان…</p>
      ) : visible.length === 0 ? (
        <div style={{ textAlign: "center", padding: "44px 18px", borderRadius: 24, marginTop: 14,
          border: `1.5px dashed ${GOLD}`, background: dark ? "#122019" : "#FFFDF6" }}>
          <div style={{ display: "flex", justifyContent: "center" }}><SealStar size={72} /></div>
          <h2 style={{ fontSize: 22, fontWeight: 900, margin: "12px 0 6px" }}>
            {rows.length ? "لا حرفي يطابق بحثك بعد" : "الديوان يفتح أبوابه"}
          </h2>
          <p style={{ fontSize: 14, lineHeight: 1.9, opacity: .85, margin: "0 0 16px" }}>
            {rows.length
              ? "جرّب اختصاصاً أو مدينة أخرى، أو تواصل مع الدعم لنصلك بحرفي منطقتك."
              : "أول أختام الحرفة تُنقش الآن. أنت مهني؟ انضم إلى الديوان واجعل بطاقتك بجانب بيوت سوريا."}
          </p>
          <button onClick={() => setJoining(true)} style={{
            border: "none", borderRadius: 14, padding: "12px 26px", cursor: "pointer",
            fontFamily: "inherit", fontSize: 14.5, fontWeight: 900, color: GREEN,
            background: `linear-gradient(135deg,${GOLD2},${GOLD})` }}>
            🪪 انضم كمهني
          </button>
        </div>
      ) : (
        <>
          <div style={{ fontSize: 12.5, opacity: .75, margin: "6px 2px 10px", fontWeight: 800 }}>
            يعرض {visible.length} من {rows.length} مهنياً
            {city !== "all" ? ` في ${city}` : ""}{spec !== "all" ? ` — ${spec}` : ""}
          </div>
          <div style={{ display: "grid", gap: 14,
            gridTemplateColumns: "repeat(auto-fill,minmax(320px,1fr))" }}>
            {visible.map(p => <ProfessionalSealCard key={p.id} p={p} DC={DC} />)}
          </div>
          <div style={{ textAlign: "center", marginTop: 26, padding: "20px 16px", borderRadius: 22,
            background: dark ? "#122019" : CREAM, border: `1px solid rgba(201,162,39,.5)` }}>
            <div style={{ fontSize: 17, fontWeight: 900 }}>أنت صاحب حرفة؟</div>
            <p style={{ fontSize: 13.5, lineHeight: 1.9, opacity: .85, margin: "6px 0 12px" }}>
              اختم اسمك في الديوان، ليظهر بجانب إعلانات منطقتك وبيوتها الجديدة.
            </p>
            <button onClick={() => setJoining(true)} style={{
              border: "none", borderRadius: 14, padding: "11px 24px", cursor: "pointer",
              fontFamily: "inherit", fontSize: 14, fontWeight: 900, color: "#fff",
              background: `linear-gradient(135deg,${GREEN2},${GREEN})` }}>
              🪪 انضم كمهني
            </button>
          </div>
        </>
      )}
      {joining && (
        <section style={{ marginTop: 22, borderRadius: 24, padding: "20px 16px",
          border: `1.5px solid ${GOLD}`, background: dark ? "#122019" : "#FFFDF6",
          boxShadow: "0 18px 40px rgba(6,57,43,.18)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
            <SealStar size={48} />
            <div>
              <h2 style={{ margin: 0, fontSize: 21, fontWeight: 900 }}>انضم إلى ديوان الحرفة</h2>
              <div style={{ fontSize: 12.5, opacity: .8, fontWeight: 800 }}>
                املأ بطاقتك، وتظهر بعد اعتماد الإدارة
              </div>
            </div>
          </div>
          <JoinDiwanForm DC={DC} onClose={() => setJoining(false)} />
        </section>)}
    </div>
  );
}
