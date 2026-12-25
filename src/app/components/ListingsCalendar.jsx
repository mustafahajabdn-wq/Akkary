import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { C } from "../../shared/constants/colors.js";
import {
  fetchListingCountsByDay,
  fetchListingsByDay,
} from "../services/listingService.js";

// تقويم الإعلانات: زر بلونه الخاص (بنفسجي، لا يشبه ألوان الأنواع)
// بجانب مربعات الأنواع، يفتح تقويماً شهرياً كل يوم فيه مربع ملون
// بعدد الإعلانات المنشورة فيه، ونقر اليوم يعرض إعلاناته.
export const CALENDAR_COLOR = "#7C3AED";
const CALENDAR_COLOR_DARK = "#A78BFA";

const MONTHS = [
  "كانون الثاني", "شباط", "آذار", "نيسان", "أيار", "حزيران",
  "تموز", "آب", "أيلول", "تشرين الأول", "تشرين الثاني", "كانون الأول",
];
const WEEKDAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

// لون المربع بحسب العدد، بنمط صورة الطاقة: أزرق قليل، أصفر متوسط، أحمر كثير.
function dayColor(count, DC) {
  if (!count) return { bg: DC.neutralSoft, fg: DC.text3 };
  if (count < 10) return { bg: DC.isDark ? "#2F6FB2" : "#1E88E5", fg: "#FFFFFF" };
  if (count < 50) return { bg: DC.isDark ? "#C98A12" : "#F5A623", fg: "#FFFFFF" };
  return { bg: DC.isDark ? "#C23B4E" : "#E0245E", fg: "#FFFFFF" };
}

function damascusToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Damascus",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = type => Number(parts.find(p => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day") };
}

function formatPrice(item) {
  const price = Number(item?.priceNum ?? item?.price) || 0;
  if (!price) return "السعر عند التواصل";
  const cur = item?.currency === "SYP" ? "ل.س" : "$";
  return `${price.toLocaleString("en-US")} ${cur}`;
}

export default function ListingsCalendarButton({ DC = C }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const today = useMemo(damascusToday, []);
  const [view, setView] = useState({ year: today.year, month: today.month });
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedDay, setSelectedDay] = useState(null);
  const [dayItems, setDayItems] = useState([]);
  const [dayTotal, setDayTotal] = useState(0);
  const [dayLoading, setDayLoading] = useState(false);
  const requestRef = useRef(0);

  const accent = DC.isDark ? CALENDAR_COLOR_DARK : CALENDAR_COLOR;
  const isCurrentMonth = view.year === today.year && view.month === today.month;
  const daysInMonth = new Date(Date.UTC(view.year, view.month, 0)).getUTCDate();
  const firstWeekday = new Date(Date.UTC(view.year, view.month - 1, 1)).getUTCDay();
  const monthTotal = useMemo(
    () => Object.values(counts).reduce((sum, n) => sum + n, 0),
    [counts]
  );

  const loadCounts = useCallback(async () => {
    const request = ++requestRef.current;
    setLoading(true);
    setError("");
    try {
      const result = await fetchListingCountsByDay(view.year, view.month);
      if (requestRef.current !== request) return;
      setCounts(result || {});
    } catch {
      if (requestRef.current !== request) return;
      setCounts({});
      setError("تعذر تحميل التقويم؛ حاول مرة أخرى.");
    } finally {
      if (requestRef.current === request) setLoading(false);
    }
  }, [view.year, view.month]);

  useEffect(() => {
    if (!open) return;
    setSelectedDay(null);
    setDayItems([]);
    loadCounts();
  }, [open, loadCounts]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = e => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const moveMonth = delta => {
    setView(v => {
      const date = new Date(Date.UTC(v.year, v.month - 1 + delta, 1));
      const next = { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
      if (next.year > today.year || (next.year === today.year && next.month > today.month)) {
        return v;
      }
      return next;
    });
  };

  const openDay = async day => {
    if (selectedDay === day) {
      setSelectedDay(null);
      setDayItems([]);
      return;
    }
    setSelectedDay(day);
    setDayItems([]);
    setDayTotal(0);
    if (!counts[day]) return;
    setDayLoading(true);
    try {
      const { items, total } = await fetchListingsByDay(view.year, view.month, day);
      setDayItems(items);
      setDayTotal(total);
    } catch {
      setDayItems([]);
      setError("تعذر تحميل إعلانات هذا اليوم؛ حاول مرة أخرى.");
    } finally {
      setDayLoading(false);
    }
  };

  const loadMoreDay = async () => {
    if (!selectedDay || dayLoading) return;
    setDayLoading(true);
    try {
      const { items, total } = await fetchListingsByDay(view.year, view.month, selectedDay, {
        offset: dayItems.length,
      });
      setDayItems(prev => [...prev, ...items]);
      setDayTotal(total);
    } catch {
      setError("تعذر تحميل المزيد؛ حاول مرة أخرى.");
    } finally {
      setDayLoading(false);
    }
  };

  const cells = [];
  for (let i = 0; i < firstWeekday; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) cells.push(day);

  return (
    <>
      <button
        type="button"
        title="تقويم الإعلانات"
        aria-label="تقويم الإعلانات: كم إعلاناً نُشر كل يوم"
        onClick={() => setOpen(true)}
        style={{
          width: 28,
          height: 28,
          borderRadius: 9,
          border: `1px solid ${DC.border}`,
          background: DC.white,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 0,
          cursor: "pointer",
          flexShrink: 0,
        }}
      >
        <span
          aria-hidden="true"
          style={{
            width: 15,
            height: 15,
            borderRadius: 5,
            background: accent,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round">
            <rect x="3" y="5" width="18" height="16" rx="3" />
            <path d="M3 10h18M8 3v4M16 3v4" />
          </svg>
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تقويم الإعلانات"
          onClick={() => setOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 99999,
            background: DC.bg,
            display: "flex",
            alignItems: "stretch",
            justifyContent: "center",
          }}
        >
          <div
            dir="rtl"
            onClick={e => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 760,
              height: "100dvh",
              overflowY: "auto",
              background: DC.bg,
              color: DC.text,
              borderRadius: 0,
              padding: "calc(14px + env(safe-area-inset-top)) 16px calc(18px + env(safe-area-inset-bottom))",
              boxSizing: "border-box",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span
                aria-hidden="true"
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 11,
                  background: accent,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round">
                  <rect x="3" y="5" width="18" height="16" rx="3" />
                  <path d="M3 10h18M8 3v4M16 3v4" />
                </svg>
              </span>
              <div style={{ flex: 1, minWidth: 0, textAlign: "center" }}>
                <div style={{ fontSize: 23, fontWeight: 900 }}>تقويم الإعلانات</div>
                <div style={{ fontSize: 13, color: DC.text2, marginTop: 2 }}>كم إعلاناً نُشر كل يوم</div>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setOpen(false)}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 11,
                  border: `1px solid ${DC.border}`,
                  background: DC.white,
                  color: DC.text,
                  fontSize: 16,
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                ✕
              </button>
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "center",
                gap: "6px 14px",
                marginTop: 16,
                fontSize: 12,
                color: DC.text2,
              }}
            >
              {[
                [dayColor(1, DC).bg, "1–9"],
                [dayColor(10, DC).bg, "10–49"],
                [dayColor(50, DC).bg, "50+"],
                [dayColor(0, DC).bg, "لا إعلانات"],
              ].map(([bg, label]) => (
                <span key={label} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                  <span style={{ width: 11, height: 11, borderRadius: "50%", background: bg, display: "block" }} />
                  {label}
                </span>
              ))}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 16 }}>
              <button
                type="button"
                aria-label="الشهر السابق"
                onClick={() => moveMonth(-1)}
                style={navButtonStyle(DC)}
              >
                ›
              </button>
              <div style={{ flex: 1, textAlign: "center" }}>
                <div style={{ fontSize: 22, fontWeight: 900 }}>
                  {MONTHS[view.month - 1]} {view.year}
                </div>
                <div style={{ fontSize: 13, color: DC.text2, marginTop: 2 }}>
                  مجموع الشهر{" "}
                  <strong style={{ color: accent, fontSize: 16 }}>
                    {loading ? "…" : monthTotal.toLocaleString("en-US")}
                  </strong>{" "}
                  إعلاناً
                </div>
              </div>
              <button
                type="button"
                aria-label="الشهر التالي"
                disabled={isCurrentMonth}
                onClick={() => moveMonth(1)}
                style={{ ...navButtonStyle(DC), opacity: isCurrentMonth ? 0.35 : 1 }}
              >
                ‹
              </button>
            </div>

            {error && (
              <div
                style={{
                  marginTop: 14,
                  padding: "10px 12px",
                  borderRadius: 12,
                  background: DC.dangerSoft,
                  color: DC.danger,
                  fontSize: 13,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <span style={{ flex: 1 }}>{error}</span>
                <button
                  type="button"
                  onClick={loadCounts}
                  style={{
                    border: "none",
                    background: "transparent",
                    color: DC.danger,
                    fontWeight: 800,
                    cursor: "pointer",
                    fontSize: 13,
                  }}
                >
                  إعادة المحاولة
                </button>
              </div>
            )}

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(7, 1fr)",
                gap: 8,
                marginTop: 18,
                opacity: loading ? 0.45 : 1,
                transition: "opacity .15s",
              }}
            >
              {WEEKDAYS.map(name => (
                <div
                  key={name}
                  style={{ textAlign: "center", fontSize: 12, color: DC.text2, paddingBottom: 2 }}
                >
                  {name}
                </div>
              ))}
              {cells.map((day, index) => {
                if (!day) return <div key={`blank-${index}`} />;
                const count = counts[day] || 0;
                const future = isCurrentMonth && day > today.day;
                const isToday = isCurrentMonth && day === today.day;
                const selected = selectedDay === day;
                const { bg, fg } = future
                  ? { bg: DC.neutralSoft, fg: DC.text3 }
                  : dayColor(count, DC);
                return (
                  <button
                    key={day}
                    type="button"
                    disabled={future || loading}
                    aria-label={`${day} ${MONTHS[view.month - 1]}: ${count} إعلاناً`}
                    onClick={() => openDay(day)}
                    style={{
                      border: "none",
                      background: "transparent",
                      padding: 0,
                      cursor: future ? "default" : "pointer",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "stretch",
                      gap: 3,
                    }}
                  >
                    <span
                      style={{
                        textAlign: "center",
                        fontSize: 14,
                        fontWeight: isToday ? 900 : 600,
                        color: isToday ? accent : DC.text2,
                      }}
                    >
                      {day}
                    </span>
                    <span
                      style={{
                        minHeight: 58,
                        aspectRatio: "1 / 0.92",
                        borderRadius: 12,
                        background: bg,
                        color: fg,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: count >= 1000 ? 13 : 17,
                        fontWeight: 800,
                        boxSizing: "border-box",
                        border: selected
                          ? `2.5px solid ${accent}`
                          : isToday
                            ? `2px solid ${accent}`
                            : "2.5px solid transparent",
                      }}
                    >
                      {future ? "" : loading ? "…" : count || ""}
                    </span>
                  </button>
                );
              })}
            </div>

            {selectedDay && (
              <div style={{ marginTop: 18 }}>
                <div style={{ fontSize: 15, fontWeight: 900 }}>
                  إعلانات {selectedDay} {MONTHS[view.month - 1]} {view.year}
                  <span style={{ color: accent }}> · {(counts[selectedDay] || 0).toLocaleString("en-US")}</span>
                </div>
                {dayLoading && dayItems.length === 0 && (
                  <div style={{ color: DC.text2, fontSize: 13, marginTop: 10 }}>جاري التحميل…</div>
                )}
                {!dayLoading && dayItems.length === 0 && (
                  <div style={{ color: DC.text2, fontSize: 13, marginTop: 10 }}>
                    لا إعلانات منشورة في هذا اليوم.
                  </div>
                )}
                <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
                  {dayItems.map(item => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        navigate(`/listing/${item.id}`, { state: { fromApp: true } });
                      }}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        textAlign: "right",
                        border: `1px solid ${DC.border}`,
                        background: DC.white,
                        color: DC.text,
                        borderRadius: 14,
                        padding: 8,
                        cursor: "pointer",
                      }}
                    >
                      {item.photo ? (
                        <img
                          src={item.photo}
                          alt=""
                          loading="lazy"
                          style={{
                            width: 54,
                            height: 54,
                            borderRadius: 10,
                            objectFit: "cover",
                            flexShrink: 0,
                            background: DC.neutralSoft,
                          }}
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          style={{
                            width: 54,
                            height: 54,
                            borderRadius: 10,
                            background: DC.neutralSoft,
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: 22,
                            flexShrink: 0,
                          }}
                        >
                          🏠
                        </span>
                      )}
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span
                          style={{
                            display: "block",
                            fontSize: 14,
                            fontWeight: 800,
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {item.title}
                        </span>
                        <span style={{ display: "block", fontSize: 12, color: DC.text2, marginTop: 3 }}>
                          {[item.city, item.district, item.category].filter(Boolean).join(" · ")}
                        </span>
                        <span style={{ display: "block", fontSize: 13, fontWeight: 800, color: DC.primary, marginTop: 3 }}>
                          {formatPrice(item)}
                        </span>
                      </span>
                      <span aria-hidden="true" style={{ color: DC.text3, fontSize: 18 }}>‹</span>
                    </button>
                  ))}
                </div>
                {dayItems.length < dayTotal && (
                  <button
                    type="button"
                    disabled={dayLoading}
                    onClick={loadMoreDay}
                    style={{
                      width: "100%",
                      marginTop: 10,
                      padding: "11px 0",
                      borderRadius: 12,
                      border: `1px solid ${accent}`,
                      background: "transparent",
                      color: accent,
                      fontWeight: 800,
                      fontSize: 14,
                      cursor: "pointer",
                    }}
                  >
                    {dayLoading ? "جاري التحميل…" : `عرض المزيد (${dayItems.length} من ${dayTotal})`}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function navButtonStyle(DC) {
  return {
    width: 38,
    height: 38,
    borderRadius: 12,
    border: `1px solid ${DC.border}`,
    background: DC.white,
    color: DC.text,
    fontSize: 22,
    lineHeight: 1,
    cursor: "pointer",
    flexShrink: 0,
  };
}
