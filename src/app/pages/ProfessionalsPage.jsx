import React, { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  SPECIALTIES, SPEC_ICON, ProfessionalCard, fetchProfessionals, JoinDiwanForm,
} from "../components/ProfessionalsDiwan.jsx";
import { supabase } from "../../shared/services/supabaseClient.js";

// حِرفتي — صفحة المهنيين العامة بتصميم الموقع الأساسي البسيط:
// ترويسة خضراء كالرئيسية، بحث، شرائح اختصاصات، وبطاقات كبطاقات الإعلانات.
const norm = v => String(v ?? "").replace(/[ً-ٰٟ]/g, "").replace(/ة/g, "ه")
  .replace(/ى/g, "ي").trim().toLowerCase();

export default function ProfessionalsPage({ DC, user }) {
  const [params, setParams] = useSearchParams();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  // التبويب حالة محلية مستقرة: اختيار المستخدم لا يرجع وحده أبداً.
  const [tab, setTabState] = useState(() => params.get("tab") === "card" ? "card" : "search");
  const tabTouched = useRef(Boolean(params.get("tab")));
  const setTab = v => { tabTouched.current = true; setTabState(v);
    const next = new URLSearchParams(params); next.set("tab", v);
    setParams(next, { replace: true }); };
  const spec = params.get("spec") || "all";
  const city = params.get("city") || "all";
  const dark = DC?.isDark;

  useEffect(() => { let on = true;
    fetchProfessionals({ limit: 500 })
      .then(d => { if (on) setRows(d); })
      .catch(() => {})
      .finally(() => { if (on) setLoading(false); });
    return () => { on = false; };
  }, []);

  useEffect(() => { let on = true;
    if (tabTouched.current) return;
    supabase.auth.getSession().then(async ({ data }) => {
      const uid = data?.session?.user?.id;
      if (!uid || !on) return;
      const { data: mine } = await supabase.from("professionals")
        .select("id").eq("user_id", uid).limit(1);
      if (on && mine?.length && !tabTouched.current) setTabState("card");
    }).catch(() => {});
    return () => { on = false; };
    // مرة واحدة عند الفتح فقط
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    border: `1px solid ${active ? (DC?.primaryStrong || "#0B5C43") : (DC?.border || "#DCE6DF")}`,
    borderRadius: 20, padding: "7px 13px", fontFamily: "inherit", fontSize: 12.5,
    fontWeight: 800, cursor: "pointer", whiteSpace: "nowrap", transition: "all 0.2s",
    background: active ? (DC?.primaryStrong || "#0B5C43")
      : (DC?.white || (dark ? "#16241B" : "#fff")),
    color: active ? "#fff" : (DC?.text || "#17251D"),
  });
  return (
    <div dir="rtl" style={{ background: DC?.bg, minHeight: "100vh", paddingBottom: 90,
      color: DC?.text || "#17251D" }}>
      {/* ترويسة كترويسة الرئيسية */}
      <header style={{
        background: dark ? "linear-gradient(160deg,#16241B,#1E3327)" : (DC?.primary || "#0B5C43"),
        padding: "28px 20px 24px", textAlign: "center", color: "#fff" }}>
        <h1 style={{ margin: 0, fontSize: 26, fontWeight: 900 }}>
          حِرفتي
        </h1>
        <p style={{ margin: "8px 0 0", fontSize: 13.5, lineHeight: 1.9,
          color: "rgba(255,255,255,0.85)" }}>
          مهنيو سوريا المعتمدون
        </p>
      </header>

      <div style={{ maxWidth: 860, margin: "0 auto", padding: "14px 14px 0" }}>
        {/* تبويبان: البحث عن حرفي / كرتي */}
        <div style={{ display: "flex", gap: 6, marginBottom: 14, padding: 5,
          borderRadius: 12, background: DC?.white || (dark ? "#16241B" : "#fff"),
          border: `1px solid ${DC?.border || "#E6EDE8"}`,
          boxShadow: dark ? "none" : "0 2px 10px rgba(0,0,0,0.06)" }}>
          {[["search", "🔎 ابحث عن حرفي"], ["card", "🪪 كرتي"]].map(([v, t]) => (
            <button key={v} onClick={() => setTab(v)}
              style={{ flex: 1, border: "none", borderRadius: 9, padding: "11px 8px",
                cursor: "pointer", fontFamily: "inherit", fontSize: 14, fontWeight: 900,
                transition: "all 0.2s",
                background: tab === v ? (DC?.primaryStrong || "#0B5C43") : "transparent",
                color: tab === v ? "#fff" : (DC?.text || "#17251D") }}>
              {t}</button>))}
        </div>

        <div style={{ display: tab === "search" ? "block" : "none" }}>
        <>
        {/* بحث */}
        <div style={{ background: DC?.white || (dark ? "#16241B" : "#fff"),
          border: dark ? `1px solid ${DC?.border || "#26382D"}` : "none",
          borderRadius: 12, padding: "11px 14px", display: "flex", alignItems: "center",
          gap: 8, boxShadow: dark ? "none" : "0 2px 10px rgba(0,0,0,0.08)" }}>
          <span style={{ fontSize: 16, color: DC?.text3 || "#6B7A70" }}>🔎</span>
          <input value={query} onChange={e => setQuery(e.target.value)}
            placeholder="ابحث: اسم، حي، اختصاص…"
            style={{ flex: 1, border: "none", outline: "none", background: "none",
              fontFamily: "inherit", fontSize: 13.5, color: DC?.text || "#17251D" }} />
        </div>

        {/* شرائح الاختصاصات */}
        <div style={{ display: "flex", gap: 7, overflowX: "auto", padding: "12px 2px 4px",
          scrollbarWidth: "none" }}>
          <button style={chip(spec === "all")} onClick={() => setParam("spec", "all")}>
            كل الحرف</button>
          {SPECIALTIES.map(s => (
            <button key={s} style={chip(spec === s)} onClick={() => setParam("spec", s)}>
              {SPEC_ICON[s]} {s}</button>))}
        </div>
        {cities.length > 1 && (
          <div style={{ display: "flex", gap: 7, overflowX: "auto", padding: "8px 2px 4px",
            scrollbarWidth: "none" }}>
            <button style={chip(city === "all")} onClick={() => setParam("city", "all")}>
              كل المدن</button>
            {cities.map(c => (
              <button key={c} style={chip(city === c)} onClick={() => setParam("city", c)}>
                📍 {c}</button>))}
          </div>)}

        </>
        {loading ? (
          <p style={{ textAlign: "center", padding: 40, color: DC?.text3 || "#6B7A70",
            fontSize: 13.5 }}>جارٍ التحميل…</p>
        ) : visible.length === 0 ? (
          <div style={{ textAlign: "center", padding: "40px 20px" }}>
            <div style={{ fontSize: 40 }}>🛠️</div>
            <div style={{ fontSize: 15, fontWeight: 700, marginTop: 10 }}>
              {rows.length ? "لا مهني يطابق بحثك" : "لا مهنيين معتمدين بعد"}
            </div>
            {rows.length > 0 && (
              <p style={{ fontSize: 12.5, color: DC?.text3 || "#6B7A70", marginTop: 6,
                lineHeight: 1.8 }}>جرّب اختصاصاً أو مدينة أخرى.</p>)}
          </div>
        ) : (
          <>
            <div style={{ fontSize: 12, color: DC?.text3 || "#6B7A70", margin: "10px 2px" }}>
              يعرض {visible.length} من {rows.length} مهنياً
              {city !== "all" ? ` في ${city}` : ""}{spec !== "all" ? ` — ${spec}` : ""}
            </div>
            <div style={{ display: "grid", gap: 12,
              gridTemplateColumns: "repeat(auto-fill,minmax(320px,1fr))" }}>
              {visible.map(p => <ProfessionalCard key={p.id} p={p} DC={DC} />)}
            </div>
          </>
        )}

        </div>

        {/* تبويب كرتي: نموذج الانضمام/البطاقة وحالتها */}
        <div style={{ display: tab === "card" ? "block" : "none" }}>
          <section style={{ borderRadius: 16, padding: "18px 16px",
            background: DC?.white || (dark ? "#16241B" : "#fff"),
            border: `1px solid ${DC?.border || "#E6EDE8"}`,
            boxShadow: dark ? "none" : "0 2px 10px rgba(0,0,0,0.06)" }}>
            <h2 style={{ margin: "0 0 4px", fontSize: 17, fontWeight: 900 }}>
              انضم إلى حِرفتي</h2>
            <div style={{ fontSize: 12.5, color: DC?.text3 || "#6B7A70", marginBottom: 14 }}>
              املأ بياناتك، وتظهر بطاقتك بعد اعتماد الإدارة
            </div>
            <JoinDiwanForm DC={DC} user={user} />
          </section>
        </div>
      </div>
    </div>
  );
}
