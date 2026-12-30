import React, { useEffect, useState } from "react";
import { C } from "../../shared/constants/colors.js";
import { S } from "../../shared/styles/primitives.js";
import { fetchPriceAnalysisSamples } from "../services/listingService.js";
import {
  LISTING_TYPE_VARIANTS,
  LOCATION_CLASS_LABELS,
  analyzePrice,
  formatMoney,
  formatPerMeter,
  priceAnalysisEligibility,
} from "../../shared/utils/priceAnalysis.js";

// قسم «تحليل السعر» تحت الأسئلة في تبويبة الأسئلة بصفحة الإعلان:
// سعر متر الإعلان مقابل وسيط عيّنات من الحي نفسه، مقسمة بحسب الموقع
// (شارع رئيسي/فرعي/خلفي) لأن بيتاً على الشارع لا يقارن ببيت خلفي.
// يبقى ظاهراً لكل إعلان: بلا سعر يعرض وسيط الحي ونطاقاً تقديرياً
// لمساحته مع تعطيل المقارنة، وعند قلة العيّنات أو نقص البيانات أو
// تعذر الجلب يبقى ظاهراً غير فعّال مع ذكر السبب.
export default function PriceAnalysisSection({ item, DC }) {
  if (!DC) DC = C;
  const eligibility = priceAnalysisEligibility(item);
  const [analysis, setAnalysis] = useState(null);
  const [loadState, setLoadState] = useState("loading");

  useEffect(() => {
    setAnalysis(null);
    if (!eligibility || eligibility.missing.length) {
      setLoadState("ready");
      if (eligibility) setAnalysis(analyzePrice(item, []));
      return;
    }
    setLoadState("loading");
    let cancelled = false;
    fetchPriceAnalysisSamples({
      city: item.city,
      category: item.category,
      typeVariants: LISTING_TYPE_VARIANTS[eligibility.typeKey],
    })
      .then(samples => {
        if (!cancelled) {
          setAnalysis(analyzePrice(item, samples));
          setLoadState("ready");
        }
      })
      .catch(() => {
        if (!cancelled) setLoadState("error");
      });
    return () => { cancelled = true; };
    // item يتغير مرجعه مع تحديثات الصفحة؛ الجلب على هوية الإعلان وحقوله المؤثرة فقط.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id, item?.city, item?.district, item?.category, item?.type, item?.price, item?.currency, item?.total_area, item?.net_area, item?.land_area]);

  const shell = (badge, body) => (
    <div
      aria-disabled="true"
      style={{
        ...S.card(DC, { padding: 14, marginTop: 10, marginBottom: 0 }),
        opacity: 0.75,
      }}
    >
      <div style={{ ...S.centerBetween, gap: 8, marginBottom: 8 }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: DC.text }}>{"تحليل السعر 📊"}</div>
        <span
          style={{
            fontSize: 11,
            fontWeight: 800,
            color: DC.text2,
            background: DC.neutralSoft,
            borderRadius: 20,
            padding: "3px 10px",
            whiteSpace: "nowrap",
          }}
        >
          {badge}
        </span>
      </div>
      <div style={{ fontSize: 12, color: DC.text2, lineHeight: 1.8 }}>{body}</div>
    </div>
  );

  if (!eligibility) {
    return shell("غير فعّال", "نوع هذا الإعلان غير مصنّف بيعاً أو إيجاراً أو طلباً، فلا يمكن اختيار عيّنات مقارنة له بعد.");
  }
  if (loadState === "loading" || !analysis) {
    return shell("جارٍ التحميل", "جارٍ حساب وسيط سعر المتر في الحي…");
  }
  if (loadState === "error") {
    return shell("غير فعّال", "تعذّر جلب عيّنات الحي الآن. أعد فتح الإعلان للمحاولة مجدداً.");
  }
  if (analysis.unavailable) {
    const missingLabels = { city: "المدينة", district: "الحي", category: "نوع العقار" };
    const missing = analysis.missing.map(key => missingLabels[key]).join(" و");
    return shell(
      "غير فعّال",
      `ينقص الإعلان تحديد ${missing}، فلا يمكن حساب وسيط حي موثوق له بعد.`
    );
  }

  // عيّنات الحي أقل من 3: القسم ظاهر لكن غير فعّال، مع ذكر السبب.
  if (analysis.insufficient) {
    return shell(
      "غير فعّال",
      <>
        عيّنات {analysis.district} أقل من 3 (المتوفرة {analysis.count})،
        فلا يمكن حساب متوسط موثوق لسعر المتر بعد. يفعّل تلقائياً عند توفر
        3 إعلانات مقارنة فأكثر في الحي.
        {analysis.comparisonReason === "no_price" && " وسعر هذا الإعلان غير مذكور، فالمقارنة معطّلة أيضاً."}
      </>
    );
  }

  const { currency, typeKey } = analysis;
  const comparisonAvailable = analysis.comparisonAvailable && analysis.diffPct !== null;
  const diffRounded = comparisonAvailable ? Math.round(Math.abs(analysis.diffPct)) : 0;
  const isCheaper = comparisonAvailable && analysis.diffPct < -0.5;
  const isPricier = comparisonAvailable && analysis.diffPct > 0.5;
  const diffLabel = !comparisonAvailable
    ? "المقارنة غير فعّالة"
    : isCheaper
      ? `أرخص من الوسيط ${diffRounded}٪`
      : isPricier
        ? `أغلى من الوسيط ${diffRounded}٪`
        : "قريب من الوسيط";
  const diffStyle = {
    fontSize: 11,
    fontWeight: 800,
    color: isCheaper ? DC.success : isPricier ? DC.danger : DC.text2,
    background: isCheaper ? DC.successSoft : isPricier ? DC.dangerSoft : DC.neutralSoft,
    borderRadius: 20,
    padding: "3px 10px",
    whiteSpace: "nowrap",
  };

  const scopeLabel = analysis.scope === "class"
    ? `${LOCATION_CLASS_LABELS[analysis.locationClass]} في ${analysis.district}`
    : `كل مواقع ${analysis.district}`;

  // موضع سعر المتر داخل النطاق، من اليمين (الأدنى) إلى اليسار (الأعلى).
  const rangeSpan = analysis.max - analysis.min;
  const ownPos = comparisonAvailable && rangeSpan > 0
    ? Math.min(100, Math.max(0, ((analysis.ownPerMeter - analysis.min) / rangeSpan) * 100))
    : null;
  const medianPos = rangeSpan > 0
    ? Math.min(100, Math.max(0, ((analysis.median - analysis.min) / rangeSpan) * 100))
    : null;

  const sx = {
    card: S.card(DC, { padding: 14, marginTop: 10, marginBottom: 0 }),
    header: { ...S.centerBetween, gap: 8, marginBottom: 12 },
    title: { fontSize: 15, fontWeight: 800, color: DC.text },
    row: {
      ...S.centerBetween,
      gap: 8,
      padding: "8px 0",
      borderBottom: `1px solid ${DC.border}`,
    },
    rowLast: { ...S.centerBetween, gap: 8, padding: "8px 0 0" },
    label: { fontSize: 12, color: DC.text2 },
    value: { fontSize: 13, fontWeight: 800, color: DC.text, whiteSpace: "nowrap" },
    barWrap: { marginTop: 14 },
    bar: {
      position: "relative",
      height: 8,
      borderRadius: 20,
      background: DC.neutralSoft,
    },
    medianMark: {
      position: "absolute",
      top: -3,
      width: 2,
      height: 14,
      borderRadius: 2,
      background: DC.text3,
      transform: "translateX(50%)",
    },
    ownMark: {
      position: "absolute",
      top: "50%",
      width: 14,
      height: 14,
      borderRadius: "50%",
      background: DC.primaryStrong,
      border: `2px solid ${DC.white}`,
      boxSizing: "border-box",
      transform: "translate(50%, -50%)",
    },
    barLabels: {
      ...S.centerBetween,
      marginTop: 6,
      fontSize: 11,
      color: DC.text3,
    },
    note: { fontSize: 11, color: DC.text3, lineHeight: 1.8, marginTop: 10 },
    few: {
      fontSize: 11,
      fontWeight: 700,
      color: DC.warn,
      background: DC.warnSoft,
      borderRadius: 8,
      padding: "6px 10px",
      marginTop: 10,
    },
  };

  return (
    <div style={sx.card}>
      <div style={sx.header}>
        <div style={sx.title}>{"تحليل السعر 📊"}</div>
        <span style={diffStyle}>{diffLabel}</span>
      </div>

      <div style={sx.row}>
        <span style={sx.label}>سعر متر هذا الإعلان</span>
        <span style={sx.value}>
          {comparisonAvailable
            ? formatPerMeter(analysis.ownPerMeter, currency, typeKey)
            : analysis.comparisonReason === "no_price"
              ? "السعر غير مذكور"
              : analysis.comparisonReason === "no_area"
                ? "المساحة غير مذكورة"
                : "ميزانية طلب لا سعر عرض"}
        </span>
      </div>
      <div style={sx.row}>
        <span style={sx.label}>وسيط سعر المتر ({scopeLabel})</span>
        <span style={sx.value}>{formatPerMeter(analysis.median, currency, typeKey)}</span>
      </div>
      <div style={sx.row}>
        <span style={sx.label}>نطاق أسعار المتر</span>
        <span style={sx.value}>
          {formatPerMeter(analysis.min, currency, typeKey)} – {formatPerMeter(analysis.max, currency, typeKey)}
        </span>
      </div>
      <div style={sx.row}>
        <span style={sx.label}>عدد العيّنات المقارنة</span>
        <span style={sx.value}>{analysis.count}</span>
      </div>
      {analysis.estimatedPrice !== null ? (
        <>
          <div style={sx.row}>
            <span style={sx.label}>تقدير بوسيط الحي لمساحته</span>
            <span style={sx.value}>
              {formatMoney(analysis.estimatedPrice, currency)}
              {typeKey === "rent" ? "/شهر" : ""}
            </span>
          </div>
          <div style={sx.rowLast}>
            <span style={sx.label}>النطاق التقديري لمساحته</span>
            <span style={sx.value}>
              {formatMoney(analysis.estimatedMin, currency)} – {formatMoney(analysis.estimatedMax, currency)}
              {typeKey === "rent" ? "/شهر" : ""}
            </span>
          </div>
        </>
      ) : (
        <div style={sx.rowLast}>
          <span style={sx.label}>التقدير لمساحته</span>
          <span style={sx.value}>المساحة غير مذكورة</span>
        </div>
      )}

      {medianPos !== null && (
        <div style={sx.barWrap}>
          <div style={sx.bar}>
            <span style={{ ...sx.medianMark, right: `${medianPos}%` }} />
            {ownPos !== null && <span style={{ ...sx.ownMark, right: `${ownPos}%` }} />}
          </div>
          <div style={sx.barLabels}>
            <span>الأدنى {formatPerMeter(analysis.min, currency, typeKey)}</span>
            <span>الوسيط</span>
            <span>الأعلى {formatPerMeter(analysis.max, currency, typeKey)}</span>
          </div>
        </div>
      )}

      {analysis.fewSamples && (
        <div style={sx.few}>
          عيّنات قليلة لفئة موقع هذا الإعلان ({LOCATION_CLASS_LABELS[analysis.locationClass]})،
          فالمقارنة بمتوسط الحي كله.
        </div>
      )}

      <div style={sx.note}>
        مقارنة بإعلانات {analysis.category} {typeKey === "rent" ? "للإيجار" : "للبيع"} النشطة في{" "}
        {analysis.district}، بعد استبعاد الأسعار الشاذة. الأسعار المعلنة لا أسعار البيع الفعلية،
        ويبقى الفرق بحسب الشارع والإكساء والطابق.
        {!comparisonAvailable && " التقدير أعلاه من وسيط الحي ونطاقه، وليس سعر هذا الإعلان."}
      </div>
    </div>
  );
}
