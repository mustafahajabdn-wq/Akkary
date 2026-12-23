import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { getSupabase } from "../../shared/services/supabaseClient.js";
import { areaOf, matchScore } from "../../shared/utils/wantMatching.js";
import { formatListingPrice } from "../../shared/utils/listingFormatters.js";

// قسم مطابقة تلقائي يظهر عند فتح إعلان مطلوب (want_buy/want_rent).
// للإدارة فقط: منطق المطابقة هو منطق الفرص الاستثمارية نفسه، وإظهاره
// للعامة يكشف المطابقات ويتجاوز دور الإدارة في التواصل.
// يُلغى من الإعدادات العامة: want_match_section_enabled = false
const SUPPLY_TYPES = {
  want_buy: ["sell", "للبيع"],
  want_rent: ["rent", "للإيجار", "للايجار"]
};

export default function WantMatchSection({ item, user, enabled = true }) {
  const location = useLocation();
  const [matches, setMatches] = useState(null); // null = جارٍ التحميل
  const isAdmin = user?.role === "admin" || user?.isAdmin === true;
  const supplyTypes = SUPPLY_TYPES[item?.type];

  useEffect(() => {
    if (!enabled || !isAdmin || !supplyTypes || !item?.city) {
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
          .select("id,title,city,district,type,category,price,currency,extra_fields,total_area,created_at")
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
  }, [enabled, isAdmin, item?.id, item?.type, item?.city]);

  if (!enabled || !isAdmin || !supplyTypes) return null;

  return (
    <div style={{ margin: "12px 14px 0", background: "#F0FDF4", border: "1.5px solid #BBE3C8", borderRadius: 14, padding: 12, direction: "rtl" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <strong style={{ fontSize: 13, color: "#14532D" }}>🔗 عروض مطابقة لهذا الطلب</strong>
        <span style={{ fontSize: 10, fontWeight: 800, color: "#166534", background: "#DCFCE7", borderRadius: 20, padding: "3px 8px" }}>للإدارة فقط</span>
      </div>
      {matches === null ? (
        <div style={{ fontSize: 11, color: "#64748B" }}>⏳ جارٍ البحث عن عروض مطابقة...</div>
      ) : matches.length === 0 ? (
        <div style={{ fontSize: 11, color: "#64748B", lineHeight: 1.8 }}>
          لا توجد عروض مطابقة حالياً بنفس المدينة ونوع العقار والعملية.
        </div>
      ) : (
        <div style={{ display: "grid", gap: 8 }}>
          {matches.map(({ supply, result }) => (
            <Link
              key={supply.id}
              to={`/listing/${encodeURIComponent(supply.id)}`}
              state={{ from: location.pathname }}
              style={{ display: "block", background: "#fff", border: "1px solid #D7E8DE", borderRadius: 11, padding: 10, color: "inherit", textDecoration: "none" }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
                <span style={{ fontSize: 12.5, fontWeight: 900, color: "#172B20", lineHeight: 1.6 }}>{supply.title || supply.category || "عرض"}</span>
                <span style={{ fontSize: 11, fontWeight: 900, color: "#166534", whiteSpace: "nowrap" }}>{result.score}% توافق</span>
              </div>
              <div style={{ fontSize: 11, color: "#64748B", marginTop: 4 }}>
                {[supply.city, supply.district].filter(Boolean).join(" · ")}
                {areaOf(supply) ? ` · ${areaOf(supply)} م²` : ""}
                {supply.price ? ` · ${formatListingPrice(supply)}` : ""}
              </div>
              <div style={{ fontSize: 10, color: "#475569", marginTop: 5, lineHeight: 1.8 }}>{result.reasons.join(" · ")}</div>
              {result.warnings?.length > 0 && (
                <div style={{ fontSize: 10, color: "#92400E", marginTop: 3, lineHeight: 1.7 }}>تنبيه: {result.warnings.join(" · ")}</div>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
