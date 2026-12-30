import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { C } from "../../shared/constants/colors.js";
import { S } from "../../shared/styles/primitives.js";
import { areaOf, isWantListingType, matchCounterpartTypes } from "../../shared/utils/wantMatching.js";
import { formatListingPrice } from "../../shared/utils/listingFormatters.js";

// مطابقة تحت الأسئلة باتجاهيها، بتصميم بسيط: بطاقات تنزلق أفقياً.
// لا تظهر إلا بتفعيل الإدارة لاتجاهها لحساب صاحب الإعلان (الافتراضي مطفأ)
// والمفتاح العام للموقع؛ التحقق خادمياً عبر /api/match-action.
// لا هواتف ولا بيانات إدارية أبداً.
export default function WantMatchSection({ item, DC, enabled = true, supplyEnabled = true }) {
  if (!DC) DC = C;
  const [matches, setMatches] = useState(null);
  const [matchEnabled, setMatchEnabled] = useState(false);
  const isWant = isWantListingType(item?.type);
  const isSupply = Boolean(matchCounterpartTypes(item?.type)) && !isWant;

  useEffect(() => {
    if (!item?.id || (!isSupply && !isWant) || (isWant && !enabled) || (isSupply && !supplyEnabled)) {
      setMatchEnabled(false); setMatches([]); return;
    }
    let cancelled = false;
    setMatches(null);
    fetch(`/api/match-action?a=${isWant ? "want_matches" : "supply_matches"}&d=${encodeURIComponent(item.id)}`)
      .then(r => r.json())
      .then(data => {
        if (cancelled) return;
        setMatchEnabled(Boolean(data?.enabled));
        setMatches(Array.isArray(data?.matches) ? data.matches.slice(0, 10) : []);
      })
      .catch(() => { if (!cancelled) { setMatchEnabled(false); setMatches([]); } });
    return () => { cancelled = true; };
  }, [enabled, supplyEnabled, isSupply, isWant, item?.id]);

  if (!matchEnabled || (matches !== null && matches.length === 0)) return null;

  return (
    <div style={S.card(DC, { padding: 14, marginTop: 10, marginBottom: 0 })}>
      <div style={{ ...S.centerBetween, marginBottom: 12 }}>
        <div style={{ fontSize: 15, fontWeight: 900, color: DC.text }}>
          {isSupply ? "🎯 طلبات تناسب عرضك" : "🎯 عروض تناسب طلبك"}
        </div>
        {matches?.length > 0 && <span style={{ fontSize: 11, fontWeight: 900, color: "#166534", background: "#DCFCE7", borderRadius: 20, padding: "3px 10px" }}>{matches.length}</span>}
      </div>
      {matches === null ? (
        <div style={{ display: "flex", gap: 10, overflow: "hidden" }}>
          {[0, 1].map(i => <div key={i} style={{ flex: "0 0 72%", height: 92, borderRadius: 14, background: DC.bg, opacity: .6 }} />)}
        </div>
      ) : (
        <div style={{ display: "flex", gap: 10, overflowX: "auto", scrollSnapType: "x mandatory", paddingBottom: 4, WebkitOverflowScrolling: "touch" }}>
          {matches.map(({ supply, result }) => (
            <Link key={supply.id} to={`/listing/${encodeURIComponent(supply.id)}`} state={{ fromApp: true }}
              style={{ flex: "0 0 72%", maxWidth: 300, scrollSnapAlign: "start", background: DC.bg, borderRadius: 14, padding: 13, color: "inherit", textDecoration: "none", boxSizing: "border-box" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}>
                <span style={{ fontSize: 13.5, fontWeight: 800, color: DC.text, lineHeight: 1.55 }}>{supply.title || supply.category || "عرض"}</span>
                <span style={{ fontSize: 12, fontWeight: 900, color: result.score >= 80 ? "#166534" : "#B45309", background: result.score >= 80 ? "#DCFCE7" : "#FEF3C7", borderRadius: 20, padding: "3px 9px", whiteSpace: "nowrap" }}>{result.score}%</span>
              </div>
              <div style={{ fontSize: 11.5, color: DC.text3, marginTop: 6 }}>
                📍 {[supply.city, supply.district].filter(Boolean).join(" · ")}
                {areaOf(supply) ? ` · ${areaOf(supply)}م²` : ""}
              </div>
              {supply.price ? <div style={{ fontSize: 13, fontWeight: 900, color: C.primary, marginTop: 5 }}>{formatListingPrice(supply)}</div> : null}
              <div style={{ fontSize: 11, color: DC.text2, marginTop: 6, lineHeight: 1.7 }}>
                {result.reasons.slice(0, 2).join(" · ")}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
