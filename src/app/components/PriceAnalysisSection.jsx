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
// عند قلة عيّنات الحي عن 3 يبقى ظاهراً غير فعّال مع ذكر ذلك،
// ويُخفى فقط عند عدم أهلية الإعلان أو تعذر الجلب.
export default function PriceAnalysisSection({ item, DC }) {
  if (!DC) DC = C;
  const eligibility = priceAnalysisEligibility(item);
  const [analysis, setAnalysis] = useState(null);

  useEffect(() => {
    setAnalysis(null);
    if (!eligibility) return;
    let cancelled = false;
    fetchPriceAnalysisSamples({
      city: item.city,
      category: item.category,
      typeVariants: LISTING_TYPE_VARIANTS[eligibility.typeKey],
    })
      .then(samples => {
        if (!cancelled) setAnalysis(analyzePrice(item, samples));
      })
      .catch(() => {
        if (!cancelled) setAnalysis(null);
      });
    return () => { cancelled = true; };
    // item يتغير مرجعه مع تحديثات الصفحة؛ الجلب على هوية الإعلان وحقوله المؤثرة فقط.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id, item?.city, item?.district, item?.category, item?.type, item?.price, item?.currency, item?.total_area, item?.net_area, item?.land_area]);

  if (!eligibility || !analysis) return null;

  // عيّنات الحي أقل من 3: القسم ظاهر لكن غير فعّال، مع ذكر السبب.
  if (analysis.insufficient) {
    return (
      <div
        aria-disabled="true"
        style={{
          ...S.card(DC, { padding: 14, marginTop: 10, marginBottom: 0 }),
          opacity: 0.65,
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
            غير فعّال
          </span>
        </div>
        <div style={{ fontSize: 12, color: DC.text2, lineHeight: 1.8 }}>
          عيّنات {analysis.district} أقل من 3 (المتوفرة {analysis.count})،
          فلا يمكن حساب متوسط موثوق لسعر المتر بعد. يفعّل تلقائياً عند توفر
          3 إعلانات مقارنة فأكثر في الحي.
        </div>
      </div>
    );
  }

  const { currency, typeKey } = analysis;
  const diffRounded = Math.round(Math.abs(analysis.diffPct));
  const isCheaper = analysis.diffPct < -0.5;
  const isPricier = analysis.diffPct > 0.5;
  const diffLabel = isCheaper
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
  const ownPos = rangeSpan > 0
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
        <span style={sx.value}>{formatPerMeter(analysis.ownPerMeter, currency, typeKey)}</span>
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
      <div style={sx.rowLast}>
        <span style={sx.label}>سعر تقريبي بوسيط الحي لمساحته</span>
        <span style={sx.value}>
          {formatMoney(analysis.estimatedPrice, currency)}
          {typeKey === "rent" ? "/شهر" : ""}
        </span>
      </div>

      {ownPos !== null && (
        <div style={sx.barWrap}>
          <div style={sx.bar}>
            <span style={{ ...sx.medianMark, right: `${medianPos}%` }} />
            <span style={{ ...sx.ownMark, right: `${ownPos}%` }} />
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
      </div>
    </div>
  );
}
