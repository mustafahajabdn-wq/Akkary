import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { C } from "../../shared/constants/colors.js";
import {
  getAdminEngagementFilterOptions,
  getAdminEngagementStats,
} from "../services/engagementStatsService.js";

const UI_VERSION = "4";

const METRICS = [
  { key: "views", icon: "👁", label: "المشاهدات", color: "#0F766E", darkColor: "#5EEAD4", bg: "#ECFDF5" },
  { key: "phoneClicks", icon: "📞", label: "فتح الهاتف", color: "#1D4ED8", darkColor: "#93C5FD", bg: "#EFF6FF" },
  { key: "whatsappClicks", icon: "💬", label: "فتح واتساب", color: "#15803D", darkColor: "#86EFAC", bg: "#F0FDF4" },
  { key: "favorites", icon: "❤️", label: "إضافة للمفضلة", color: "#BE123C", darkColor: "#FDA4AF", bg: "#FFF1F2" },
  { key: "conversations", icon: "✉️", label: "بدء محادثة", color: "#7C3AED", darkColor: "#C4B5FD", bg: "#F5F3FF" },
];

const PERIODS = [
  ["all", "كل الإعلانات"],
  ["today", "منشورة اليوم"],
  ["week", "آخر 7 أيام"],
  ["month", "آخر 30 يومًا"],
];

const TYPE_LABELS = {
  sell: "للبيع",
  rent: "للإيجار",
  want_buy: "مطلوب شراء",
  want_rent: "مطلوب إيجار",
};

const EMPTY_FILTERS = {
  period: "all",
  city: "",
  type: "",
  category: "",
};

function formatNumber(value) {
  return Number(value || 0).toLocaleString("en-US");
}

function FilterSelect({ value, onChange, label, options, formatOption, DC }) {
  return (
    <label style={{ display: "grid", gap: 4, minWidth: 0 }}>
      <span style={{ fontSize: 9, fontWeight: 800, color: DC?.text3 || "#64748B" }}>{label}</span>
      <select
        value={value}
        onChange={event => onChange(event.target.value)}
        style={{
          width: "100%",
          minWidth: 0,
          border: `1px solid ${DC?.border || "#DDE8E1"}`,
          borderRadius: 10,
          padding: "8px 9px",
          background: DC?.white || "#fff",
          color: DC?.text || "#1A2E20",
          fontFamily: "inherit",
          fontSize: 11,
          fontWeight: 700,
          outline: "none",
        }}
      >
        <option value="">الكل</option>
        {options.map(option => (
          <option key={option} value={option}>
            {formatOption ? formatOption(option) : option}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function AdminEngagementOverview({ DC }) {
  const anchorRef = useRef(null);
  const [target, setTarget] = useState(null);
  const [stats, setStats] = useState(null);
  const [options, setOptions] = useState({ cities: [], types: [], categories: [] });
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestRef = useRef(0);

  useEffect(() => {
    const anchor = anchorRef.current;
    const dashboardRoot = anchor?.previousElementSibling;
    const dashboardBody = dashboardRoot?.children?.[1];

    if (!dashboardBody) return undefined;

    const mount = document.createElement("div");
    mount.dataset.adminEngagementOverview = "true";
    dashboardBody.prepend(mount);
    setTarget(mount);

    const observer = new MutationObserver(() => {
      if (!dashboardBody.contains(mount)) dashboardBody.prepend(mount);
    });

    observer.observe(dashboardBody, { childList: true });

    return () => {
      observer.disconnect();
      mount.remove();
    };
  }, []);

  useEffect(() => {
    getAdminEngagementFilterOptions()
      .then(setOptions)
      .catch(loadError => {
        console.warn("Failed to load engagement filter options", loadError);
        setError("تعذر تحميل خيارات الفلاتر");
      });
  }, []);

  async function load(nextFilters = filters) {
    const requestId = ++requestRef.current;
    setLoading(true);
    setError("");

    try {
      const nextStats = await getAdminEngagementStats(nextFilters);
      // تجاهل نتيجة طلب أقدم وصلت بعد تغيير الفلتر.
      if (requestRef.current !== requestId) return;
      setStats(nextStats);
    } catch (loadError) {
      if (requestRef.current !== requestId) return;
      console.error("Failed to load engagement stats", loadError);
      setError("تعذر تحميل إحصائيات التفاعل، والأرقام الظاهرة قديمة");
    } finally {
      if (requestRef.current === requestId) setLoading(false);
    }
  }

  useEffect(() => {
    load(filters);
  }, [filters.period, filters.city, filters.type, filters.category]);

  function updateFilter(key, value) {
    setFilters(current => ({ ...current, [key]: value }));
  }

  const hasFilters =
    filters.period !== "all" ||
    !!filters.city ||
    !!filters.type ||
    !!filters.category;

  const content = (
    <section
      data-engagement-ui-version={UI_VERSION}
      style={{
        background: DC?.white || "#fff",
        border: `1px solid ${DC?.border || "#DDE8E1"}`,
        borderRadius: 16,
        padding: 14,
        marginBottom: 14,
        boxShadow: "0 5px 16px rgba(15, 23, 42, 0.05)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
          marginBottom: 12,
        }}
      >
        <div>
          <div style={{ fontSize: 13, fontWeight: 900, color: DC?.text || "#1A2E20" }}>
            📊 تفاعل الإعلانات
            <span
              style={{
                marginRight: 6,
                fontSize: 8,
                color: "#94A3B8",
                fontWeight: 700,
              }}
            >
              v{UI_VERSION}
            </span>
          </div>
          <div style={{ fontSize: 10, color: DC?.text3 || "#64748B", marginTop: 3 }}>
            {stats ? `أرقام تراكمية ضمن ${formatNumber(stats.listings)} إعلان ظاهر للزوار مطابق للفلتر` : "جارٍ حساب أرقام التفاعل..."}
          </div>
        </div>

        <button
          type="button"
          onClick={() => load(filters)}
          disabled={loading}
          style={{
            border: `1px solid ${C.primary}`,
            background: DC?.white || "#fff",
            color: C.primary,
            borderRadius: 10,
            padding: "7px 10px",
            fontFamily: "inherit",
            fontSize: 10,
            fontWeight: 800,
            cursor: loading ? "wait" : "pointer",
            opacity: loading ? 0.65 : 1,
          }}
        >
          {loading ? "جارٍ التحديث..." : "تحديث"}
        </button>
      </div>

      <div
        style={{
          display: "flex",
          gap: 6,
          overflowX: "auto",
          paddingBottom: 4,
          marginBottom: 9,
        }}
      >
        {PERIODS.map(([value, label]) => {
          const active = filters.period === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => updateFilter("period", value)}
              style={{
                flexShrink: 0,
                border: active ? `1px solid ${C.primary}` : `1px solid ${DC?.border || "#DDE8E1"}`,
                background: active ? C.primary : DC?.white || "#fff",
                color: active ? "#fff" : DC?.text3 || "#64748B",
                borderRadius: 999,
                padding: "7px 10px",
                fontFamily: "inherit",
                fontSize: 10,
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: 7,
          marginBottom: 10,
        }}
      >
        <FilterSelect
          label="المدينة"
          DC={DC}
          value={filters.city}
          options={options.cities}
          onChange={value => updateFilter("city", value)}
        />
        <FilterSelect
          label="نوع الإعلان"
          DC={DC}
          value={filters.type}
          options={options.types}
          formatOption={value => TYPE_LABELS[value] || value}
          onChange={value => updateFilter("type", value)}
        />
        <FilterSelect
          label="الفئة"
          DC={DC}
          value={filters.category}
          options={options.categories}
          onChange={value => updateFilter("category", value)}
        />
      </div>

      {hasFilters ? (
        <button
          type="button"
          onClick={() => setFilters(EMPTY_FILTERS)}
          style={{
            width: "100%",
            border: `1px dashed ${DC?.border || "#CBD5E1"}`,
            background: DC?.bg2 || "#F8FAFC",
            color: DC?.text2 || "#475569",
            borderRadius: 10,
            padding: "7px 10px",
            fontFamily: "inherit",
            fontSize: 10,
            fontWeight: 800,
            cursor: "pointer",
            marginBottom: 10,
          }}
        >
          مسح الفلاتر
        </button>
      ) : null}

      <div
        style={{
          padding: "8px 10px",
          borderRadius: 10,
          background: DC?.warnSoft || "#FFFBEB",
          border: `1px solid ${DC?.warn || "#FDE68A"}`,
          color: DC?.isDark ? DC.warn : "#92400E",
          fontSize: 9.5,
          fontWeight: 700,
          lineHeight: 1.7,
          marginBottom: 10,
        }}
      >
        تُحسب الإعلانات الظاهرة للزوار فقط (نشطة معتمدة غير منتهية). فلتر المدة بتوقيت دمشق ويعتمد تاريخ نشر الإعلان؛ أمّا أرقام التفاعل نفسها فهي عدادات تراكمية منذ النشر. الأجهزة الفريدة ومتوسط التكرار يبدآن من تفعيل معرّف الجهاز المجهول، والأرقام القديمة بلا جهاز.
      </div>

      {error ? (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
            padding: "9px 11px",
            borderRadius: 12,
            background: DC?.dangerSoft || "#FEF2F2",
            color: DC?.isDark ? DC.danger : "#B91C1C",
            fontSize: 11,
            fontWeight: 800,
            marginBottom: 10,
          }}
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => load(filters)}
            style={{
              flexShrink: 0,
              border: "none",
              background: "transparent",
              color: "inherit",
              fontFamily: "inherit",
              fontSize: 11,
              fontWeight: 900,
              cursor: "pointer",
            }}
          >
            إعادة المحاولة
          </button>
        </div>
      ) : null}
      {(
        <div
          aria-busy={loading}
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(105px, 1fr))",
            gap: 8,
            opacity: loading && stats ? 0.55 : 1,
            transition: "opacity 0.15s",
          }}
        >
          {METRICS.map(metric => { const metricColor = DC?.isDark ? metric.darkColor : metric.color; return (
            <div
              key={metric.key}
              style={{
                background: DC?.isDark ? DC.bg2 : metric.bg,
                border: `1px solid ${metricColor}33`,
                borderRadius: 13,
                padding: "11px 9px",
                textAlign: "center",
              }}
            >
              <div style={{ fontSize: 18, marginBottom: 4 }}>{metric.icon}</div>
              <div
                dir="ltr"
                style={{
                  fontSize: 20,
                  lineHeight: 1,
                  fontWeight: 950,
                  color: metricColor,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {loading && !stats ? "—" : formatNumber(stats?.[metric.key])}
              </div>
              <div style={{ fontSize: 9.5, fontWeight: 800, color: metricColor, marginTop: 5 }}>
                {metric.label}
              </div>
              {stats?.deviceStats?.[metric.key] ? (
                <div style={{ fontSize: 9, fontWeight: 700, color: DC?.text3 || "#64748B", marginTop: 5, lineHeight: 1.6 }}>
                  📱 {formatNumber(stats.deviceStats[metric.key].uniqueDevices)} جهاز فريد
                  <br />
                  متوسط التكرار {stats.deviceStats[metric.key].averageRepeat}×
                </div>
              ) : null}
            </div>
          ); })}
        </div>
      )}
    </section>
  );

  return (
    <>
      <span ref={anchorRef} style={{ display: "none" }} />
      {target ? createPortal(content, target) : null}
    </>
  );
}
