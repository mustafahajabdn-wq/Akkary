import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { C } from "../../shared/constants/colors.js";
import {
  fetchListingCountsByDay,
  fetchListingsByDay,
} from "../services/listingService.js";

// تقويم الإعلانات: زر بلونه الخاص (بنفسجي، لا يشبه ألوان الأنواع)
// بجانب مربعات الأنواع، يفتح شاشة كاملة بنمط تقويم الطاقة:
// الأشهر تتمرر طولياً واحداً تحت الآخر (الحالي ثم السابق بالتمرير لأسفل)،
// وكل يوم مربع ملون بعدد الإعلانات المنشورة فيه، ونقر اليوم يعرض إعلاناته.
// العرض لا يتجاوز شاشة الهاتف أبداً: أعمدة minmax(0,1fr) وأسماء أيام قصيرة.
export const CALENDAR_COLOR = "#7C3AED";
const CALENDAR_COLOR_DARK = "#A78BFA";
const MAX_MONTHS_BACK = 60;

// عبارة البطاقة الخلفية لورقة اليوم: تُغيَّر من هنا فقط.
// لاحقاً يمكن جعلها عبارة لكل يوم (مصفوفة بتاريخ اليوم) دون لمس بقية الكود.
const DAY_SHEET_BACK_TEXT = "أهلاً بك";

const MONTHS = [
  "كانون الثاني", "شباط", "آذار", "نيسان", "أيار", "حزيران",
  "تموز", "آب", "أيلول", "تشرين الأول", "تشرين الثاني", "كانون الأول",
];
// أسماء قصيرة حتى لا تدفع الأعمدة العرض خارج الشاشة على الهاتف.
const WEEKDAYS = ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];
const WEEKDAYS_FULL = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const HIJRI_MONTHS = [
  "محرم", "صفر", "ربيع الأول", "ربيع الثاني", "جمادى الأولى", "جمادى الثانية",
  "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة",
];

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

// التاريخ الهجري اليوم بتوقيت دمشق، أرقامه إنجليزية دائماً.
function damascusHijriToday() {
  try {
    const parts = new Intl.DateTimeFormat("en-u-ca-islamic", {
      timeZone: "Asia/Damascus",
      year: "numeric",
      month: "numeric",
      day: "numeric",
    }).formatToParts(new Date());
    const get = type => Number(parts.find(p => p.type === type)?.value);
    const year = get("year");
    const month = get("month");
    const day = get("day");
    if (!year || !month || !day) return null;
    return { year, month, day };
  } catch {
    return null;
  }
}

function shiftMonth(year, month, delta) {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

const monthKey = ({ year, month }) => `${year}-${month}`;

function formatPrice(item) {
  const price = Number(item?.priceNum ?? item?.price) || 0;
  if (!price) return "السعر عند التواصل";
  const cur = item?.currency === "SYP" ? "ل.س" : "$";
  return `${price.toLocaleString("en-US")} ${cur}`;
}

export default function ListingsCalendarButton({ DC = C }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  // ورقة اليوم تتحدث تلقائياً كل يوم (فحص كل دقيقة يكفي لعبور منتصف الليل).
  const [today, setToday] = useState(damascusToday);
  useEffect(() => {
    const timer = setInterval(() => {
      setToday(prev => {
        const next = damascusToday();
        return next.year === prev.year && next.month === prev.month && next.day === prev.day
          ? prev
          : next;
      });
    }, 60000);
    return () => clearInterval(timer);
  }, []);
  // الأشهر المعروضة من الأحدث إلى الأقدم، تُضاف بالتمرير لأسفل.
  const [months, setMonths] = useState([]);
  // بيانات كل شهر: { counts, total, loading, error }
  const [monthData, setMonthData] = useState({});
  const [selected, setSelected] = useState(null); // { year, month, day }
  const [dayItems, setDayItems] = useState([]);
  const [dayTotal, setDayTotal] = useState(0);
  const [dayLoading, setDayLoading] = useState(false);
  const [dayError, setDayError] = useState("");
  const loadingRef = useRef(new Set());
  const scrollRef = useRef(null);
  const sentinelRef = useRef(null);

  const accent = DC.isDark ? CALENDAR_COLOR_DARK : CALENDAR_COLOR;

  const loadMonth = useCallback(async ({ year, month }) => {
    const key = `${year}-${month}`;
    if (loadingRef.current.has(key)) return;
    loadingRef.current.add(key);
    setMonthData(prev => ({
      ...prev,
      [key]: { counts: prev[key]?.counts || {}, total: prev[key]?.total || 0, loading: true, error: "" },
    }));
    try {
      const counts = (await fetchListingCountsByDay(year, month)) || {};
      const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
      setMonthData(prev => ({ ...prev, [key]: { counts, total, loading: false, error: "" } }));
    } catch {
      setMonthData(prev => ({
        ...prev,
        [key]: { counts: {}, total: 0, loading: false, error: "تعذر تحميل هذا الشهر؛ حاول مرة أخرى." },
      }));
    } finally {
      loadingRef.current.delete(key);
    }
  }, []);

  // عند الفتح: الشهر الحالي والذي قبله، من الأعلى.
  useEffect(() => {
    if (!open) return;
    const current = { year: today.year, month: today.month };
    const initial = [current, shiftMonth(current.year, current.month, -1)];
    setMonths(initial);
    setSelected(null);
    setDayItems([]);
    setDayError("");
    initial.forEach(loadMonth);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [open, today, loadMonth]);

  // التمرير لأسفل يضيف الشهر السابق واحداً تلو الآخر.
  useEffect(() => {
    if (!open || !sentinelRef.current || !scrollRef.current) return undefined;
    const observer = new IntersectionObserver(
      entries => {
        if (!entries.some(e => e.isIntersecting)) return;
        setMonths(prev => {
          if (prev.length >= MAX_MONTHS_BACK) return prev;
          const last = prev[prev.length - 1];
          if (!last) return prev;
          const next = shiftMonth(last.year, last.month, -1);
          loadMonth(next);
          return [...prev, next];
        });
      },
      { root: scrollRef.current, rootMargin: "500px 0px" }
    );
    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [open, months.length, loadMonth]);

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

  const openDay = async (year, month, day, count) => {
    if (selected?.year === year && selected?.month === month && selected?.day === day) {
      setSelected(null);
      setDayItems([]);
      return;
    }
    setSelected({ year, month, day });
    setDayItems([]);
    setDayTotal(0);
    setDayError("");
    if (!count) return;
    setDayLoading(true);
    try {
      const { items, total } = await fetchListingsByDay(year, month, day);
      setDayItems(items);
      setDayTotal(total);
    } catch {
      setDayItems([]);
      setDayError("تعذر تحميل إعلانات هذا اليوم؛ حاول مرة أخرى.");
    } finally {
      setDayLoading(false);
    }
  };

  const loadMoreDay = async () => {
    if (!selected || dayLoading) return;
    setDayLoading(true);
    try {
      const { items, total } = await fetchListingsByDay(selected.year, selected.month, selected.day, {
        offset: dayItems.length,
      });
      setDayItems(prev => [...prev, ...items]);
      setDayTotal(total);
    } catch {
      setDayError("تعذر تحميل المزيد؛ حاول مرة أخرى.");
    } finally {
      setDayLoading(false);
    }
  };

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
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 99999,
            background: DC.bg,
            display: "flex",
            alignItems: "stretch",
            justifyContent: "center",
            overflowX: "hidden",
          }}
        >
          <div
            ref={scrollRef}
            dir="rtl"
            style={{
              width: "100%",
              maxWidth: "min(760px, 100vw)",
              height: "100dvh",
              overflowY: "auto",
              overflowX: "hidden",
              background: DC.bg,
              color: DC.text,
              padding: "calc(14px + env(safe-area-inset-top)) 12px calc(18px + env(safe-area-inset-bottom))",
              boxSizing: "border-box",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8, maxWidth: "100%" }}>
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

            <DaySheet DC={DC} today={today} />

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "center",
                gap: "6px 14px",
                marginTop: 14,
                fontSize: 12,
                color: DC.text2,
                maxWidth: "100%",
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

            {months.map(({ year, month }) => (
              <MonthSection
                key={monthKey({ year, month })}
                DC={DC}
                accent={accent}
                today={today}
                year={year}
                month={month}
                data={monthData[monthKey({ year, month })]}
                selected={selected}
                dayItems={dayItems}
                dayTotal={dayTotal}
                dayLoading={dayLoading}
                dayError={dayError}
                onRetry={() => loadMonth({ year, month })}
                onOpenDay={openDay}
                onLoadMoreDay={loadMoreDay}
                onOpenListing={id => {
                  setOpen(false);
                  navigate(`/listing/${id}`, { state: { fromApp: true } });
                }}
              />
            ))}

            <div
              ref={sentinelRef}
              style={{ textAlign: "center", color: DC.text2, fontSize: 13, padding: "18px 0 6px" }}
            >
              {months.length >= MAX_MONTHS_BACK ? "انتهت الأشهر" : "مرّر لأسفل للشهر السابق…"}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ورقة اليوم أعلى التقويم بنمط ورقة التقويم العربية الصغيرة:
// إطار أخضر، اسم اليوم بخط عربي أخضر، الهجري والميلادي بأرقام إنجليزية.
// النقر يقلبها لبطاقة خلفية فيها DAY_SHEET_BACK_TEXT، والنقر ثانية يعيدها.
function DaySheet({ DC, today }) {
  const [flipped, setFlipped] = useState(false);
  const hijri = useMemo(damascusHijriToday, [today]);
  const weekday = WEEKDAYS_FULL[new Date(Date.UTC(today.year, today.month - 1, today.day)).getUTCDay()];
  const green = DC.isDark ? "#4CC38A" : "#1B7A43";
  const paper = DC.isDark ? "#16211B" : "#FFFDF4";
  const ink = DC.isDark ? "#E6EFE8" : "#1A1A1A";

  const face = {
    position: "absolute",
    inset: 0,
    backfaceVisibility: "hidden",
    WebkitBackfaceVisibility: "hidden",
    background: paper,
    border: `2px solid ${green}`,
    borderRadius: 10,
    boxSizing: "border-box",
    overflow: "hidden",
    display: "flex",
    flexDirection: "column",
  };

  return (
    <div style={{ display: "flex", justifyContent: "center", marginTop: 16 }}>
      <button
        type="button"
        aria-label={flipped ? "إعادة ورقة اليوم" : "ورقة اليوم: انقر لقلبها"}
        onClick={() => setFlipped(f => !f)}
        style={{
          width: "min(300px, 86vw)",
          height: 168,
          padding: 0,
          border: "none",
          background: "transparent",
          cursor: "pointer",
          perspective: 800,
          WebkitTapHighlightColor: "transparent",
        }}
      >
        <span
          style={{
            position: "relative",
            display: "block",
            width: "100%",
            height: "100%",
            transformStyle: "preserve-3d",
            transition: "transform .55s ease",
            transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
          }}
        >
          {/* الوجه الأمامي: ورقة اليوم */}
          <span style={face}>
            <span
              style={{
                display: "flex",
                alignItems: "stretch",
                borderBottom: `1.5px solid ${green}`,
                minHeight: 62,
              }}
            >
              <span
                style={{
                  width: 44,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  writingMode: "vertical-rl",
                  fontSize: 11,
                  fontWeight: 700,
                  color: green,
                  borderInlineEnd: `1.5px solid ${green}`,
                  padding: "4px 0",
                }}
              >
                هجري {hijri ? hijri.year : ""}
              </span>
              <span
                style={{
                  flex: 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 38,
                  fontWeight: 900,
                  color: green,
                  lineHeight: 1.15,
                  padding: "2px 4px",
                }}
              >
                {weekday}
              </span>
              <span
                style={{
                  width: 44,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  writingMode: "vertical-rl",
                  fontSize: 11,
                  fontWeight: 700,
                  color: ink,
                  borderInlineStart: `1.5px solid ${green}`,
                  padding: "4px 0",
                }}
              >
                غربي {today.year}
              </span>
            </span>
            <span style={{ display: "flex", borderBottom: `1.5px solid ${green}` }}>
              <span
                style={{
                  flex: 1,
                  textAlign: "center",
                  fontSize: 15,
                  fontWeight: 800,
                  color: green,
                  padding: "5px 4px",
                  borderInlineEnd: `1.5px solid ${green}`,
                }}
              >
                {hijri ? HIJRI_MONTHS[hijri.month - 1] : ""}
              </span>
              <span
                style={{
                  flex: 1,
                  textAlign: "center",
                  fontSize: 15,
                  fontWeight: 800,
                  color: ink,
                  padding: "5px 4px",
                }}
              >
                {MONTHS[today.month - 1]}
              </span>
            </span>
            <span style={{ display: "flex", flex: 1 }}>
              <span
                style={{
                  flex: 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 44,
                  fontWeight: 900,
                  color: green,
                  background: DC.isDark ? "rgba(76,195,138,.14)" : "#E3F2E4",
                  borderInlineEnd: `1.5px solid ${green}`,
                  lineHeight: 1,
                }}
              >
                {hijri ? hijri.day : ""}
              </span>
              <span
                style={{
                  flex: 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 44,
                  fontWeight: 900,
                  color: ink,
                  lineHeight: 1,
                }}
              >
                {today.day}
              </span>
            </span>
          </span>

          {/* البطاقة الخلفية */}
          <span
            style={{
              ...face,
              transform: "rotateY(180deg)",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              padding: 16,
              textAlign: "center",
            }}
          >
            <span style={{ fontSize: 30, fontWeight: 900, color: green, lineHeight: 1.4 }}>
              {DAY_SHEET_BACK_TEXT}
            </span>
            <span style={{ fontSize: 12, color: DC.text2 }}>انقر للإعادة</span>
          </span>
        </span>
      </button>
    </div>
  );
}

function MonthSection({
  DC, accent, today, year, month, data, selected,
  dayItems, dayTotal, dayLoading, dayError,
  onRetry, onOpenDay, onLoadMoreDay, onOpenListing,
}) {
  const counts = data?.counts || {};
  const loading = !data || data.loading;
  const isCurrentMonth = year === today.year && month === today.month;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const selectedHere = selected?.year === year && selected?.month === month ? selected.day : null;

  const cells = [];
  for (let i = 0; i < firstWeekday; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) cells.push(day);

  return (
    <section style={{ marginTop: 26, maxWidth: "100%", boxSizing: "border-box" }}>
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: 8,
          flexWrap: "wrap",
          maxWidth: "100%",
        }}
      >
        <div style={{ fontSize: 24, fontWeight: 900, minWidth: 0 }}>
          {MONTHS[month - 1]} {year}
        </div>
        <div style={{ fontSize: 13, color: DC.text2 }}>
          مجموع الشهر{" "}
          <strong style={{ color: accent, fontSize: 17 }}>
            {loading ? "…" : (data?.total || 0).toLocaleString("en-US")}
          </strong>{" "}
          إعلاناً
        </div>
      </div>

      {data?.error && (
        <div
          style={{
            marginTop: 12,
            padding: "10px 12px",
            borderRadius: 12,
            background: DC.dangerSoft,
            color: DC.danger,
            fontSize: 13,
            display: "flex",
            alignItems: "center",
            gap: 8,
            maxWidth: "100%",
            boxSizing: "border-box",
          }}
        >
          <span style={{ flex: 1, minWidth: 0 }}>{data.error}</span>
          <button
            type="button"
            onClick={onRetry}
            style={{
              border: "none",
              background: "transparent",
              color: DC.danger,
              fontWeight: 800,
              cursor: "pointer",
              fontSize: 13,
              flexShrink: 0,
            }}
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
          gap: 6,
          marginTop: 14,
          width: "100%",
          maxWidth: "100%",
          boxSizing: "border-box",
          opacity: loading ? 0.45 : 1,
          transition: "opacity .15s",
        }}
      >
        {WEEKDAYS.map(name => (
          <div
            key={name}
            style={{
              textAlign: "center",
              fontSize: 11,
              color: DC.text2,
              paddingBottom: 2,
              minWidth: 0,
              overflow: "hidden",
              whiteSpace: "nowrap",
              textOverflow: "ellipsis",
            }}
          >
            {name}
          </div>
        ))}
        {cells.map((day, index) => {
          if (!day) return <div key={`blank-${index}`} style={{ minWidth: 0 }} />;
          const count = counts[day] || 0;
          const future = isCurrentMonth && day > today.day;
          const isToday = isCurrentMonth && day === today.day;
          const isSelected = selectedHere === day;
          const { bg, fg } = future
            ? { bg: DC.neutralSoft, fg: DC.text3 }
            : dayColor(count, DC);
          return (
            <button
              key={day}
              type="button"
              disabled={future || loading}
              aria-label={`${day} ${MONTHS[month - 1]} ${year}: ${count} إعلاناً`}
              onClick={() => onOpenDay(year, month, day, count)}
              style={{
                border: "none",
                background: "transparent",
                padding: 0,
                cursor: future ? "default" : "pointer",
                display: "flex",
                flexDirection: "column",
                alignItems: "stretch",
                gap: 3,
                minWidth: 0,
                width: "100%",
                boxSizing: "border-box",
              }}
            >
              <span
                style={{
                  textAlign: "center",
                  fontSize: 13,
                  fontWeight: isToday ? 900 : 600,
                  color: isToday ? "#FFFFFF" : DC.text2,
                  background: isToday ? accent : "transparent",
                  borderRadius: 999,
                  padding: isToday ? "1px 0" : 0,
                  lineHeight: 1.35,
                  overflow: "hidden",
                  whiteSpace: "nowrap",
                }}
              >
                {isToday ? `اليوم ${day}` : day}
              </span>
              <span
                style={{
                  width: "100%",
                  aspectRatio: "1 / 0.95",
                  borderRadius: 10,
                  background: bg,
                  color: fg,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: count >= 1000 ? 11 : count >= 100 ? 13 : 15,
                  fontWeight: 800,
                  boxSizing: "border-box",
                  overflow: "hidden",
                  border: isSelected || isToday
                    ? `3px solid ${accent}`
                    : "3px solid transparent",
                  boxShadow: isToday ? `0 0 0 2px ${DC.bg}, 0 0 0 4.5px ${accent}` : "none",
                }}
              >
                {future ? "" : loading ? "…" : count || ""}
              </span>
            </button>
          );
        })}
      </div>

      {selectedHere && (
        <div style={{ marginTop: 16, maxWidth: "100%" }}>
          <div style={{ fontSize: 15, fontWeight: 900 }}>
            إعلانات {selectedHere} {MONTHS[month - 1]} {year}
            <span style={{ color: accent }}> · {(counts[selectedHere] || 0).toLocaleString("en-US")}</span>
          </div>
          {dayError && (
            <div style={{ color: DC.danger, fontSize: 13, marginTop: 10 }}>{dayError}</div>
          )}
          {dayLoading && dayItems.length === 0 && (
            <div style={{ color: DC.text2, fontSize: 13, marginTop: 10 }}>جاري التحميل…</div>
          )}
          {!dayLoading && dayItems.length === 0 && !dayError && (
            <div style={{ color: DC.text2, fontSize: 13, marginTop: 10 }}>
              لا إعلانات منشورة في هذا اليوم.
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
            {dayItems.map(item => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenListing(item.id)}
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
                  maxWidth: "100%",
                  boxSizing: "border-box",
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
                <span aria-hidden="true" style={{ color: DC.text3, fontSize: 18, flexShrink: 0 }}>‹</span>
              </button>
            ))}
          </div>
          {dayItems.length < dayTotal && (
            <button
              type="button"
              disabled={dayLoading}
              onClick={onLoadMoreDay}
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
                boxSizing: "border-box",
              }}
            >
              {dayLoading ? "جاري التحميل…" : `عرض المزيد (${dayItems.length} من ${dayTotal})`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
