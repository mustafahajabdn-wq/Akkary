import React, { useEffect, useMemo, useState } from "react";
import { adminGet } from "../services/adminApi.js";
import { BackButton } from "../../shared/components/common/BackButton.jsx";
import { C } from "../../shared/constants/colors.js";
import { S } from "../../shared/styles/primitives.js";

const PAGE_SIZE = 1000;
const DEMAND_WORDS = ["مطلوب", "طلب شراء", "طلب استئجار", "ابحث عن", "نبحث عن", "للبحث عن", "شراء عقار", "استئجار"];
const SUPPLY_WORDS = ["للبيع", "للإيجار", "للايجار", "معروض", "متوفر", "بيع", "إيجار", "ايجار"];
const ASSET_WORDS = ["أرض", "ارض", "مزرعة", "مستودع", "هنغار", "مصنع", "محل", "تجاري", "فندق", "مشروع", "بناء", "مبنى", "معمل"];

function norm(value) {
  return String(value || "").toLowerCase().replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
    .replace(/[^\u0600-\u06FFa-z0-9]+/g, " ").trim();
}
function textOf(item) {
  return norm([item.title, item.category, item.type, item.city, item.district].filter(Boolean).join(" "));
}
function includesAny(text, words) {
  return words.some(word => text.includes(norm(word)));
}
function intentOf(item) {
  const text = textOf(item);
  if (includesAny(text, DEMAND_WORDS)) return "demand";
  if (includesAny(text, SUPPLY_WORDS)) return "supply";
  return "unknown";
}
function transactionOf(item) {
  const text = textOf(item);
  if (text.includes("ايجار") || text.includes("استئجار") || text.includes("للايجار")) return "rent";
  if (text.includes("بيع") || text.includes("شراء") || text.includes("للبيع")) return "sale";
  return "unknown";
}
function locationOf(item) {
  return norm([item.city, item.district].filter(Boolean).join(" "));
}
function categoryOf(item) {
  return norm([item.type, item.category].filter(Boolean).join(" "));
}
function matchScore(demand, supply) {
  const reasons = [];
  let score = 35;
  const a = locationOf(demand);
  const b = locationOf(supply);
  if (a && b && a === b) { score += 35; reasons.push("تطابق المدينة والمنطقة"); }
  else if (a && b && (a.includes(b) || b.includes(a))) { score += 22; reasons.push("تقارب الموقع"); }
  const ca = categoryOf(demand);
  const cb = categoryOf(supply);
  if (ca && cb && (ca === cb || ca.includes(cb) || cb.includes(ca))) { score += 25; reasons.push("تقارب نوع العقار"); }
  else if (ca && cb && ca.split(" ").some(w => w.length > 3 && cb.includes(w))) { score += 14; reasons.push("كلمات مشتركة في التصنيف"); }
  const ta = transactionOf(demand);
  const tb = transactionOf(supply);
  if (ta !== "unknown" && tb !== "unknown" && ta !== tb) return null;
  if (ta !== "unknown" && ta === tb) { score += 5; reasons.push(ta === "rent" ? "الطلب والعرض للإيجار" : "الطلب والعرض للبيع"); }
  return score >= 55 ? { score: Math.min(score, 98), reasons } : null;
}
function listingLabel(item) {
  return item.title || item.category || item.type || "إعلان بدون عنوان";
}
function ListingMini({ item }) {
  return <div style={{ border: "1px solid #E2E8F0", borderRadius: 12, padding: 12, minWidth: 0, background: "#fff" }}>
    <div style={{ fontSize: 13, fontWeight: 900, color: "#172B20", lineHeight: 1.6 }}>{listingLabel(item)}</div>
    <div style={{ fontSize: 11, color: "#64748B", marginTop: 5 }}>{[item.city, item.district, item.category || item.type].filter(Boolean).join(" · ") || "الموقع/التصنيف غير محدد"}</div>
    <div style={{ fontSize: 10, color: "#94A3B8", marginTop: 5 }}>رقم الإعلان: {item.id}</div>
  </div>;
}

export default function InvestmentOpportunitiesPage({ setPage, DC }) {
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    let alive = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const all = [];
        for (let offset = 0; ; offset += PAGE_SIZE) {
          const rows = await adminGet(
            `/rest/v1/listings?select=id,title,city,district,type,category,price,currency,status,admin_status,created_at&status=eq.active&admin_status=eq.approved&order=created_at.desc&limit=${PAGE_SIZE}&offset=${offset}`,
            []
          );
          if (!Array.isArray(rows) || rows.length === 0) break;
          all.push(...rows);
          if (rows.length < PAGE_SIZE) break;
        }
        if (alive) setListings(all);
      } catch (e) {
        if (alive) setError(e?.message || "تعذر تحميل الإعلانات");
      } finally {
        if (alive) setLoading(false);
      }
    }
    load();
    return () => { alive = false; };
  }, []);

  const analysis = useMemo(() => {
    const demands = listings.filter(item => intentOf(item) === "demand");
    const supplies = listings.filter(item => intentOf(item) === "supply");
    const pairs = [];
    const used = new Set();
    for (const demand of demands) {
      for (const supply of supplies) {
        if (String(demand.id) === String(supply.id)) continue;
        const result = matchScore(demand, supply);
        if (!result) continue;
        const key = [demand.id, supply.id].sort().join(":");
        if (used.has(key)) continue;
        used.add(key);
        pairs.push({ demand, supply, ...result, key });
      }
    }
    pairs.sort((a, b) => b.score - a.score);
    const opportunities = listings.filter(item => {
      const t = textOf(item);
      return includesAny(t, ASSET_WORDS) && !["demand"].includes(intentOf(item));
    }).map(item => {
      const t = textOf(item);
      const reasons = [];
      if (includesAny(t, ["أرض", "ارض", "مزرعة"])) reasons.push("قد تكون مناسبة للتطوير أو الاستثمار الزراعي");
      if (includesAny(t, ["محل", "تجاري", "مستودع", "هنغار"])) reasons.push("أصل تجاري قابل لدراسة الاستخدام أو التأجير");
      if (includesAny(t, ["مصنع", "معمل"])) reasons.push("قد يمثل فرصة تشغيل أو شراكة إنتاجية");
      if (includesAny(t, ["فندق", "مشروع", "بناء", "مبنى"])) reasons.push("يستحق مراجعة جدوى الاستخدام والاستثمار");
      return { item, reasons: reasons.length ? reasons : ["يحتاج مراجعة يدوية لتحديد جدواه"] };
    });
    return { pairs, opportunities, demands: demands.length, supplies: supplies.length };
  }, [listings]);

  const allRows = useMemo(() => {
    const rows = [];
    if (tab === "all" || tab === "matches") analysis.pairs.forEach(pair => rows.push({ kind: "match", data: pair }));
    if (tab === "all" || tab === "opportunities") analysis.opportunities.forEach(op => rows.push({ kind: "opportunity", data: op }));
    const needle = norm(query);
    return rows.filter(row => {
      if (!needle) return true;
      const source = row.kind === "match"
        ? [listingLabel(row.data.demand), listingLabel(row.data.supply), row.data.demand.city, row.data.supply.city].join(" ")
        : [listingLabel(row.data.item), row.data.item.city, row.data.item.district].join(" ");
      return norm(source).includes(needle);
    });
  }, [analysis, tab, query]);

  const buttonStyle = active => ({
    border: active ? "1px solid #1F6B46" : "1px solid #DDE8E1",
    background: active ? "#E8F4F0" : "#fff",
    color: active ? "#155B3A" : "#64748B",
    borderRadius: 20, padding: "8px 12px", fontFamily: "inherit",
    fontSize: 11, fontWeight: 800, cursor: "pointer"
  });

  return <div style={S.pageShell(DC)}>
    <div style={S.primaryHero(C.primary)}>
      <div style={{ position: "absolute", top: 14, right: 14 }}>
        <BackButton onPress={() => setPage("adminDashboard")} />
      </div>
      <div style={{ position: "relative", zIndex: 1, paddingTop: 14 }}>
        <div style={{ fontSize: 11, color: "rgba(255,255,255,.72)", fontWeight: 800 }}>تحليل الإعلانات واكتشاف الفرص</div>
        <div style={{ fontSize: 21, color: "#fff", fontWeight: 900, marginTop: 5 }}>💡 الفرص الاستثمارية والمطابقات</div>
        <div style={{ fontSize: 11, color: "rgba(255,255,255,.78)", marginTop: 7 }}>قراءة الإعلانات النشطة المنشورة فقط — دون تعديل بياناتها</div>
      </div>
    </div>
    <div style={{ padding: 14, paddingBottom: 80 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 8, marginBottom: 14 }}>
        {[
          ["إعلانات مفحوصة", listings.length],
          ["مطابقات مرشحة", analysis.pairs.length],
          ["فرص مستقلة", analysis.opportunities.length]
        ].map(([label, value]) => <div key={label} style={{ background: "#fff", border: "1px solid #DDE8E1", borderRadius: 12, padding: 11 }}>
          <div style={{ color: "#64748B", fontSize: 10, fontWeight: 700 }}>{label}</div>
          <div style={{ color: "#173B29", fontSize: 20, fontWeight: 900, marginTop: 4 }}>{loading ? "…" : value}</div>
        </div>)}
      </div>
      <div style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 12, padding: 11, marginBottom: 12, fontSize: 11, color: "#475569", lineHeight: 1.8 }}>
        المطابقات والفرص هنا اقتراحات آلية أولية وليست صفقات مؤكدة. تعتمد على الكلمات والموقع والتصنيف، ويجب مراجعة التفاصيل والأسعار قبل اعتماد أي فرصة.
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
        <button style={buttonStyle(tab === "all")} onClick={() => setTab("all")}>الكل</button>
        <button style={buttonStyle(tab === "matches")} onClick={() => setTab("matches")}>مطابقات الإعلانات ({analysis.pairs.length})</button>
        <button style={buttonStyle(tab === "opportunities")} onClick={() => setTab("opportunities")}>فرص مستقلة ({analysis.opportunities.length})</button>
      </div>
      <input value={query} onChange={e => setQuery(e.target.value)} placeholder="ابحث بالعنوان أو المدينة..." style={{ width: "100%", boxSizing: "border-box", padding: 11, border: "1px solid #DDE8E1", borderRadius: 11, fontFamily: "inherit", marginBottom: 12, fontSize: 12 }} />
      {loading ? <div style={{ textAlign: "center", padding: 30, color: "#64748B" }}>⏳ جارٍ تحليل الإعلانات...</div>
        : error ? <div style={{ color: "#B91C1C", background: "#FEF2F2", padding: 12, borderRadius: 10, fontSize: 12 }}>{error}</div>
        : allRows.length === 0 ? <div style={{ textAlign: "center", padding: 28, color: "#64748B", fontSize: 12 }}>لا توجد نتائج مطابقة حالياً.</div>
        : <div style={{ display: "grid", gap: 10 }}>
          {allRows.map(row => row.kind === "match" ? <div key={row.data.key} style={{ background: "#fff", border: "1px solid #DDE8E1", borderRadius: 14, padding: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", marginBottom: 9 }}>
              <strong style={{ color: "#173B29", fontSize: 12 }}>🔗 مطابقة طلب مع عرض</strong>
              <span style={{ background: row.data.score >= 80 ? "#DCFCE7" : "#FEF3C7", color: row.data.score >= 80 ? "#166534" : "#92400E", borderRadius: 20, padding: "4px 8px", fontSize: 10, fontWeight: 900 }}>{row.data.score}% تقارب</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 8 }}>
              <div><div style={{ fontSize: 10, color: "#64748B", marginBottom: 5 }}>الطلب</div><ListingMini item={row.data.demand} /></div>
              <div><div style={{ fontSize: 10, color: "#64748B", marginBottom: 5 }}>العرض</div><ListingMini item={row.data.supply} /></div>
            </div>
            <div style={{ marginTop: 8, fontSize: 10, color: "#64748B" }}>أسباب الترشيح: {row.data.reasons.join(" · ")}</div>
          </div> : <div key={row.data.item.id} style={{ background: "#fff", border: "1px solid #DDE8E1", borderRadius: 14, padding: 12 }}>
            <div style={{ fontSize: 12, fontWeight: 900, color: "#173B29", marginBottom: 8 }}>🌱 فرصة استثمارية محتملة</div>
            <ListingMini item={row.data.item} />
            <div style={{ marginTop: 8, fontSize: 10, color: "#64748B" }}>سبب الترشيح: {row.data.reasons.join(" · ")}</div>
          </div>)}
        </div>}
      <div style={{ marginTop: 14, fontSize: 10, color: "#94A3B8", lineHeight: 1.7 }}>
        ملاحظة تقنية: هذه النسخة تحليلية للقراءة فقط. لا تحفظ المطابقات ولا تغيّر حالة الإعلان أو بياناته، ولا تعتبر نسبة التقارب احتمالاً مؤكداً لنجاح الصفقة.
      </div>
    </div>
  </div>;
}
