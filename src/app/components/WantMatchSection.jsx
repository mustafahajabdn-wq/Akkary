import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { C, getListingTypeStyle } from "../../shared/constants/colors.js";
import { S } from "../../shared/styles/primitives.js";
import { areaOf, isWantListingType, matchCounterpartTypes } from "../../shared/utils/wantMatching.js";
import { formatListingPrice } from "../../shared/utils/listingFormatters.js";

// قسم مطابقة تحت الأسئلة باتجاهيه: إعلان الطلب يعرض العروض المطابقة،
// وإعلان العرض (بيع/إيجار) يعرض الطلبات المطابقة. لا يظهر أيٌّ منهما
// إلا إن فعّلت الإدارة خيار اتجاهه المنفصل لحساب صاحب الإعلان
// (الافتراضي غير مفعّل)، والتحقق والجلب خادمياً عبر /api/match-action
// حتى لا تظهر المطابقات لحساب غير مفعّل أو قبل لصق SQL.
// المفتاحان العامان للموقع كله بوابة إضافية لكل اتجاه: want_match_section_enabled
// للطلب وsupply_match_section_enabled للعرض؛ إطفاء العام يخفي قسمه مهما كان خيار اليوزر.
// لا تُجلب ولا تُعرض أي بيانات إدارية: لا هواتف ولا روابط مجموعات
// ولا extra_fields؛ الجلب مقيد بالحقول العامة للإعلان فقط.
export default function WantMatchSection({ item, DC, enabled = true, supplyEnabled = true }) {
  if (!DC) DC = C;
  const [matches, setMatches] = useState(null); // null = جارٍ التحميل
  const isWant = isWantListingType(item?.type);
  const isSupply = Boolean(matchCounterpartTypes(item?.type)) && !isWant;
  const [matchEnabled, setMatchEnabled] = useState(false);

  useEffect(() => {
    if (!item?.id || (!isSupply && !isWant) || (isWant && !enabled) || (isSupply && !supplyEnabled)) {
      setMatchEnabled(false);
      setMatches([]);
      return;
    }
    let cancelled = false;
    setMatches(null);
    fetch(`/api/match-action?a=${isWant ? "want_matches" : "supply_matches"}&d=${encodeURIComponent(item.id)}`)
      .then(r => r.json())
      .then(data => {
        if (cancelled) return;
        setMatchEnabled(Boolean(data?.enabled));
        setMatches(Array.isArray(data?.matches) ? data.matches : []);
      })
      .catch(() => { if (!cancelled) { setMatchEnabled(false); setMatches([]); } });
    return () => { cancelled = true; };
  }, [enabled, supplyEnabled, isSupply, isWant, item?.id]);

  if (!matchEnabled) return null;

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
