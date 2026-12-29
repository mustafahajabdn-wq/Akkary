import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { C, getListingTypeStyle } from "../../shared/constants/colors.js";
import { S } from "../../shared/styles/primitives.js";
import { getSupabase } from "../../shared/services/supabaseClient.js";
import { areaOf, matchScore } from "../../shared/utils/wantMatching.js";
import { formatListingPrice } from "../../shared/utils/listingFormatters.js";

// قسم مطابقة تحت الأسئلة: إعلان المطلوب يعرض العروض المطابقة كما كان
// (want_match_section_enabled يخفيه، وافتراضياً مفعّل). إعلان العرض
// (بيع/إيجار) يعرض الطلبات المطابقة فقط إن فعّلت الإدارة خيار
// show_want_matches لحساب صاحب الإعلان (الافتراضي غير مفعّل)،
// والتحقق والجلب خادمياً عبر /api/match-action حتى لا تظهر
// المطابقات لحساب غير مفعّل.
// لا تُجلب ولا تُعرض أي بيانات إدارية: لا هواتف ولا روابط مجموعات
// ولا extra_fields؛ الجلب مقيد بالحقول العامة للإعلان فقط.
const SUPPLY_TYPES = {
  want_buy: ["sell", "للبيع"],
  want_rent: ["rent", "للإيجار", "للايجار"]
};
const WANT_TYPES = {
  sell: "want_buy", "للبيع": "want_buy",
  rent: "want_rent", "للإيجار": "want_rent", "للايجار": "want_rent"
};

export default function WantMatchSection({ item, DC, enabled = true }) {
  if (!DC) DC = C;
  const [matches, setMatches] = useState(null); // null = جارٍ التحميل
  const supplyTypes = SUPPLY_TYPES[item?.type];
  const isSupply = Boolean(WANT_TYPES[item?.type]);
  const [supplyEnabled, setSupplyEnabled] = useState(false);

  useEffect(() => {
    if (isSupply) {
      if (!item?.id) { setMatches([]); return; }
      let cancelled = false;
      setMatches(null);
      fetch(`/api/match-action?a=supply_matches&d=${encodeURIComponent(item.id)}`)
        .then(r => r.json())
        .then(data => {
          if (cancelled) return;
          setSupplyEnabled(Boolean(data?.enabled));
          setMatches(Array.isArray(data?.matches) ? data.matches : []);
        })
        .catch(() => { if (!cancelled) { setSupplyEnabled(false); setMatches([]); } });
      return () => { cancelled = true; };
    }
    if (!enabled || !supplyTypes || !item?.city) {
      setMatches([]);
      return;
    }
    let cancelled = false;
    setMatches(null);
    (async () => {
      const sb = getSupabase();
      if (!sb) { if (!cancelled) setMatches([]); return; }
      const all = [];
      for (let offset = 0; offset < 3000; offset += 1000) {
        const { data, error } = await sb
          .from("listings")
          .select("id,title,city,district,type,category,price,currency,total_area,created_at")
          .eq("status", "active")
          .eq("admin_status", "approved")
          .eq("city", item.city)
          .in("type", supplyTypes)
          .neq("id", item.id)
          .order("created_at", { ascending: false })
          .range(offset, offset + 999);
        if (error || !Array.isArray(data) || data.length === 0) break;
        all.push(...data);
        if (data.length < 1000) break;
      }
      if (cancelled) return;
      const scored = all
        .map(supply => ({ supply, result: matchScore(item, supply) }))
        .filter(row => row.result)
        .sort((a, b) => b.result.score - a.result.score)
        .slice(0, 6);
      setMatches(scored);
    })().catch(() => { if (!cancelled) setMatches([]); });
    return () => { cancelled = true; };
  }, [enabled, item?.id, item?.type, item?.city]);

  if (isSupply) {
    if (!supplyEnabled) return null;
  } else if (!enabled || !supplyTypes) return null;

  // نفس نمط بطاقة الأسئلة والأجوبة في صفحة التفاصيل:
  // بطاقة بيضاء بحدود DC.border، وعنوان 15/800، وبطاقات داخلية بخلفية DC.bg.
  const sx = {
    card: S.card(DC, { padding: 14, marginTop: 10, marginBottom: 0 }),
    header: { ...S.centerBetween, marginBottom: 14 },
    title: { fontSize: 15, fontWeight: 800, color: DC.text },
    count: {
      fontSize: 11,
      fontWeight: 800,
      color: C.primary,
      background: "#E8F4F0",
      borderRadius: 20,
      padding: "3px 10px"
    },
    empty: { textAlign: "center", padding: 16, color: DC.text3, fontSize: 13 },
    item: {
      display: "block",
      background: DC.bg,
      borderRadius: 10,
      padding: "12px 14px",
      marginBottom: 12,
      color: "inherit",
      textDecoration: "none"
    },
    itemTitle: { fontSize: 13, fontWeight: 700, color: DC.text, lineHeight: 1.6 },
    score: typeStyle => ({
      fontSize: 11,
      fontWeight: 800,
      color: typeStyle.color,
      background: typeStyle.bg,
      borderRadius: 20,
      padding: "3px 10px",
      whiteSpace: "nowrap"
    }),
    meta: { fontSize: 11, color: DC.text3, marginTop: 4 },
    reasons: { fontSize: 11, color: DC.text2, marginTop: 6, lineHeight: 1.8 },
    warnings: { fontSize: 11, color: DC.text2, marginTop: 2, lineHeight: 1.8 }
  };

  return (
    <div style={sx.card}>
      <div style={sx.header}>
        <div style={sx.title}>{isSupply ? "طلبات مطابقة لهذا العرض 🔗" : "عروض مطابقة لهذا الطلب 🔗"}</div>
        {matches?.length > 0 && <span style={sx.count}>{matches.length}</span>}
      </div>
      {matches === null ? (
        <div style={sx.empty}>{isSupply ? "⏳ جارٍ البحث عن طلبات مطابقة..." : "⏳ جارٍ البحث عن عروض مطابقة..."}</div>
      ) : matches.length === 0 ? (
        <div style={sx.empty}>{isSupply ? "لا توجد طلبات مطابقة حالياً" : "لا توجد عروض مطابقة حالياً"}</div>
      ) : (
        matches.map(({ supply, result }, index) => (
          <Link
            key={supply.id}
            to={`/listing/${encodeURIComponent(supply.id)}`}
            state={{ fromApp: true }}
            style={{ ...sx.item, marginBottom: index === matches.length - 1 ? 0 : 12 }}
          >
            <div style={{ ...S.centerBetween, gap: 8, alignItems: "flex-start" }}>
              <span style={sx.itemTitle}>{supply.title || supply.category || "عرض"}</span>
              <span style={sx.score(getListingTypeStyle(supply.type))}>{result.score}% توافق</span>
            </div>
            <div style={sx.meta}>
              {[supply.city, supply.district].filter(Boolean).join(" · ")}
              {areaOf(supply) ? ` · ${areaOf(supply)} م²` : ""}
              {supply.price ? ` · ${formatListingPrice(supply)}` : ""}
            </div>
            <div style={sx.reasons}>{result.reasons.join(" · ")}</div>
            {result.warnings?.length > 0 && (
              <div style={sx.warnings}>تنبيه: {result.warnings.join(" · ")}</div>
            )}
          </Link>
        ))
      )}
    </div>
  );
}
