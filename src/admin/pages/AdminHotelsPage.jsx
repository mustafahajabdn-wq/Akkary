import React, { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { adminGet, adminPost } from "../services/adminApi.js";

// إدارة خريطة الفنادق: فلتر مدينة + بحث + ترتيب، وتحرير العنوان/السعر
// التقريبي/الهاتف/المميزات/عدد الناصحين/الإخفاء لكل فندق. التعديلات في
// app_settings بمفتاح hotel_overrides، والإظهار العام بمفتاح
// hotel_map_enabled (افتراضياً مفعّل). لا جدول جديد.
const PAGE = 60;
const SORTS = [
  ["rec", "👍 الأكثر نصحاً"],
  ["name", "الاسم أ–ي"],
  ["city", "المدينة ثم الاسم"],
  ["price", "💵 السعر المذكور أولاً"],
  ["phone", "📞 الهاتف المذكور أولاً"],
];

export default function AdminHotelsPage({ user, DC }) {
  const [items, setItems] = useState(null);
  const [overrides, setOverrides] = useState({});
  const [city, setCity] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("rec");
  const [limit, setLimit] = useState(PAGE);
  const [editKey, setEditKey] = useState("");
  const [form, setForm] = useState({ address: "", priceApprox: "", phone: "", features: "", recommendations: 0, visible: true });
  const [msg, setMsg] = useState("");

  useEffect(() => {
    fetch("/api/area-page?hotels=1").then((r) => r.json())
      .then((d) => setItems(d.items || [])).catch(() => setItems([]));
    adminGet("/rest/v1/app_settings?select=value&key=eq.hotel_overrides", [])
      .then((rows) => { try { setOverrides(JSON.parse(rows?.[0]?.value || "{}")); } catch { setOverrides({}); } })
      .catch(() => {});
  }, []);

  const all = items || [];
  // المخفية لا تأتي من الخادم؛ تُعرض من التعديلات المحفوظة (فيها الاسم
  // والمدينة منذ هذا التحديث) حتى يمكن إظهارها مجدداً.
  const hidden = useMemo(() => Object.entries(overrides)
    .filter(([k, ov]) => ov?.visible === false && !all.some((i) => i.key === k))
    .map(([k, ov]) => ({ key: k, name: ov.name || k, city: ov.city || "", address: ov.address || "",
      phone: ov.phone || "", priceApprox: ov.priceApprox || "", features: ov.features || [],
      recommendations: ov.recommendations || 0, hidden: true })),
  [overrides, all]);

  const cities = useMemo(() => {
    const counts = new Map();
    [...all, ...hidden].forEach((i) => { if (i.city) counts.set(i.city, (counts.get(i.city) || 0) + 1); });
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ar"));
  }, [all, hidden]);

  const filtered = useMemo(() => {
    const q = query.trim();
    const rows = [...all, ...hidden].filter((i) =>
      (!city || i.city === city) &&
      (!q || `${i.name} ${i.city} ${i.address} ${i.phone} ${(i.features || []).join(" ")}`.includes(q)));
    const byName = (a, b) => String(a.name).localeCompare(String(b.name), "ar");
    if (sort === "rec") rows.sort((a, b) => (b.recommendations || 0) - (a.recommendations || 0) || byName(a, b));
    else if (sort === "name") rows.sort(byName);
    else if (sort === "city") rows.sort((a, b) => String(a.city).localeCompare(String(b.city), "ar") || byName(a, b));
    else if (sort === "price") rows.sort((a, b) => Boolean(b.priceApprox) - Boolean(a.priceApprox) || (b.recommendations || 0) - (a.recommendations || 0));
    else if (sort === "phone") rows.sort((a, b) => Boolean(b.phone) - Boolean(a.phone) || (b.recommendations || 0) - (a.recommendations || 0));
    return rows;
  }, [all, hidden, city, query, sort]);

  if (user?.role !== "admin") return <Navigate to="/admin/dashboard" replace />;

  const persist = async (next, ok) => {
    try {
      await adminPost("/rest/v1/app_settings?on_conflict=key",
        { key: "hotel_overrides", value: JSON.stringify(next), label: "تعديلات خريطة الفنادق" },
        { prefer: "resolution=merge-duplicates,return=minimal" });
      setOverrides(next); setMsg(ok);
    } catch (e) { setMsg(`❌ ${e.message}`); }
  };
  const openEdit = (i) => {
    setEditKey(editKey === i.key ? "" : i.key);
    setForm({ address: i.address || "", priceApprox: i.priceApprox || "", phone: i.phone || "",
      features: (i.features || []).join("، "), recommendations: i.recommendations || 0,
      visible: !i.hidden && overrides[i.key]?.visible !== false });
  };
  const save = (i) => persist({ ...overrides, [i.key]: { ...form, name: i.name, city: i.city,
    features: form.features.split(/[،,\n]/).map((x) => x.trim()).filter(Boolean),
    priceDate: form.priceApprox ? new Date().toISOString().slice(0, 10) : "",
    priceSource: form.priceApprox ? "إدارة الموقع" : "" } },
    "✅ حُفظ. يظهر للعامة بعد تحديث ذاكرة الخادم (حتى ساعة).");
  const reset = (i) => { const n = { ...overrides }; delete n[i.key]; persist(n, "✅ أُلغي التعديل وعاد الأصل."); };

  const card = DC?.card || "#fff", text = DC?.text || "#111827", muted = DC?.muted || "#6b7280";
  const border = DC?.border || "#e5e7eb";
  const input = { width: "100%", padding: "10px 12px", borderRadius: 10, border: `1px solid ${border}`,
    background: card, color: text, fontSize: 14, boxSizing: "border-box" };
  const label = { display: "block", fontSize: 12.5, fontWeight: 700, margin: "10px 0 4px", color: muted };
  const chip = (bg, fg) => ({ background: bg, color: fg, borderRadius: 999, padding: "2px 9px",
    fontSize: 12, fontWeight: 700, whiteSpace: "nowrap" });
  const stats = [
    [`🏨 ${all.length + hidden.length} فندقاً`, "#eff6ff", "#1d4ed8"],
    [`🏙️ ${cities.length} مدينة`, "#f5f3ff", "#6d28d9"],
    [`💵 ${all.filter((i) => i.priceApprox).length} بسعر`, "#ecfdf5", "#047857"],
    [`📞 ${all.filter((i) => i.phone).length} بهاتف`, "#fffbeb", "#b45309"],
    [`👍 ${all.filter((i) => i.recommendations > 0).length} نُصح به`, "#fdf2f8", "#be185d"],
    ...(hidden.length ? [[`🙈 ${hidden.length} مخفي`, "#fef2f2", "#b91c1c"]] : []),
  ];

  return (
    <div dir="rtl" style={{ padding: "14px 12px 40px", maxWidth: 900, margin: "0 auto", color: text }}>
      <h2 style={{ margin: "2px 0 4px", fontSize: 21 }}>🏨 الفنادق</h2>
      <p style={{ fontSize: 13, color: muted, margin: "0 0 12px", lineHeight: 1.8 }}>
        العنوان والسعر التقريبي والهاتف والمميزات وعدد الناصحين لكل فندق.
        إظهار الخريطة كلها من الإعدادات ← «خريطة الفنادق».
      </p>

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
        {stats.map(([t, bg, fg]) => <span key={t} style={chip(bg, fg)}>{t}</span>)}
      </div>

      <div style={{ position: "sticky", top: 0, zIndex: 5, background: DC?.bg || card,
        padding: "8px 0 10px", marginBottom: 6 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 8 }}>
          <select aria-label="فلتر المدينة" value={city}
            onChange={(e) => { setCity(e.target.value); setLimit(PAGE); }} style={input}>
            <option value="">🏙️ كل المدن ({all.length + hidden.length})</option>
            {cities.map(([c, n]) => <option key={c} value={c}>{c} ({n})</option>)}
          </select>
          <select aria-label="الترتيب" value={sort}
            onChange={(e) => { setSort(e.target.value); setLimit(PAGE); }} style={input}>
            {SORTS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
          <input aria-label="بحث" value={query} placeholder="🔎 ابحث: اسم، عنوان، هاتف، كهرباء…"
            onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); }} style={input} />
        </div>
        <div style={{ fontSize: 12.5, color: muted, marginTop: 7 }}>
          {items === null ? "جارٍ التحميل…" :
            `يظهر ${Math.min(limit, filtered.length)} من ${filtered.length}` +
            (city ? ` في ${city}` : "") + (query.trim() ? ` لبحث «${query.trim()}»` : "")}
          {(city || query) && (
            <button onClick={() => { setCity(""); setQuery(""); setLimit(PAGE); }}
              style={{ marginInlineStart: 8, border: "none", background: "none", color: "#2563eb",
                fontWeight: 700, cursor: "pointer", fontSize: 12.5 }}>✕ مسح الفلاتر</button>)}
        </div>
      </div>

      {msg && <div style={{ background: "#ecfdf5", color: "#065f46", borderRadius: 10,
        padding: "9px 12px", fontSize: 13, marginBottom: 10 }}>{msg}</div>}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(min(100%,340px),1fr))", gap: 10 }}>
        {filtered.slice(0, limit).map((i) => (
          <article key={i.key} style={{ background: card, border: `1px solid ${border}`,
            borderRadius: 14, padding: 13, opacity: i.hidden ? 0.65 : 1 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 800, fontSize: 15.5, lineHeight: 1.5 }}>{i.name}</div>
                <div style={{ fontSize: 12.5, color: muted }}>🏙️ {i.city || "مدينة غير مذكورة"}{i.stars ? ` · ⭐ ${i.stars}` : ""}</div>
              </div>
              <button onClick={() => openEdit(i)} style={{ flexShrink: 0, padding: "6px 14px",
                borderRadius: 9, border: `1px solid ${border}`, background: card, color: text,
                fontWeight: 700, cursor: "pointer", fontSize: 13 }}>
                {editKey === i.key ? "إغلاق" : "✏️ تحرير"}
              </button>
            </div>

            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "9px 0 2px" }}>
              {i.recommendations > 0 && <span style={chip("#fdf2f8", "#be185d")}>👍 نصح به {i.recommendations}</span>}
              {i.priceApprox && <span style={chip("#ecfdf5", "#047857")}>💵 {i.priceApprox}{i.priceDate ? ` · ${i.priceDate}` : ""}</span>}
              {i.hidden && <span style={chip("#fef2f2", "#b91c1c")}>🙈 مخفي عن العامة</span>}
              {overrides[i.key] && !i.hidden && <span style={chip("#fffbeb", "#b45309")}>✏️ معدّل</span>}
            </div>

            <div style={{ fontSize: 13, lineHeight: 1.9, marginTop: 4 }}>
              <div>📍 {i.address || i.addressApprox || "العنوان غير مذكور"}</div>
              {i.lat!=null&&i.lng!=null?<div>🧭 الإحداثيات: <span dir="ltr">{Number(i.lat).toFixed(6)}, {Number(i.lng).toFixed(6)}</span> ({i.geoPrecision==="exact"?"دقيقة":i.geoPrecision==="neighborhood"?"تقريبية للحي":"تقريبية للمدينة"}) · <a href={`https://www.openstreetmap.org/?mlat=${i.lat}&mlon=${i.lng}#map=16/${i.lat}/${i.lng}`} target="_blank" rel="noreferrer">افتح على الخريطة</a></div>:<div>🧭 الإحداثيات غير معروفة</div>}
              {i.summary && <div style={{ background: "#fffbeb", color: "#92400e", borderRadius: 10, padding: "7px 10px", marginTop: 6 }}>💬 {i.summary}</div>}
              <div>{i.phone
                ? <>📞 <a href={`tel:${String(i.phone).split("/")[0].trim()}`} dir="ltr" style={{ color: "#2563eb" }}>{i.phone}</a></>
                : <span style={{ color: muted }}>📞 الهاتف غير مذكور</span>}</div>
              {!i.priceApprox && <div style={{ color: muted }}>💵 السعر غير مذكور بمصدرنا</div>}
            </div>

            {(i.features || []).length > 0 && (
              <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 7 }}>
                {i.features.map((f) => (
                  <span key={f} style={{ background: DC?.bg || "#f3f4f6", color: text,
                    borderRadius: 999, padding: "2px 9px", fontSize: 12 }}>{f}</span>))}
              </div>)}

            {editKey === i.key && (
              <div style={{ marginTop: 12, borderTop: `1px dashed ${border}`, paddingTop: 4 }}>
                <label style={label}>العنوان</label>
                <input style={input} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <div>
                    <label style={label}>السعر التقريبي</label>
                    <input style={input} placeholder="نحو 20$ لليلة" value={form.priceApprox}
                      onChange={(e) => setForm({ ...form, priceApprox: e.target.value })} />
                  </div>
                  <div>
                    <label style={label}>الهاتف</label>
                    <input style={input} dir="ltr" value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                  </div>
                </div>
                <label style={label}>المميزات — افصل بفاصلة</label>
                <textarea style={{ ...input, minHeight: 58, resize: "vertical" }} value={form.features}
                  placeholder="⚡ كهرباء 24 ساعة، 📶 إنترنت، 🧹 نظافة، 🛎️ خدمة جيدة، 🔥 تدفئة، ❄️ تكييف، 🚿 ماء ساخن، 🛡️ أمان، 🌆 إطلالة"
                  onChange={(e) => setForm({ ...form, features: e.target.value })} />
                <label style={label}>عدد من نصحوا به بالتعليقات</label>
                <input style={input} type="number" min="0" value={form.recommendations}
                  onChange={(e) => setForm({ ...form, recommendations: Number(e.target.value) || 0 })} />
                <label style={{ display: "flex", gap: 8, alignItems: "center", margin: "12px 0", fontSize: 13.5 }}>
                  <input type="checkbox" checked={form.visible}
                    onChange={(e) => setForm({ ...form, visible: e.target.checked })} />
                  ظاهر في الخريطة العامة
                </label>
                <div style={{ display: "flex", gap: 8 }}>
                  <button onClick={() => save(i)} style={{ flex: 1, padding: "10px 0", borderRadius: 10,
                    border: "none", background: "#2563eb", color: "#fff", fontWeight: 800, cursor: "pointer" }}>حفظ</button>
                  <button onClick={() => reset(i)} style={{ flex: 1, padding: "10px 0", borderRadius: 10,
                    border: `1px solid ${border}`, background: card, color: text, fontWeight: 700, cursor: "pointer" }}>
                    إلغاء التعديل</button>
                </div>
              </div>)}
          </article>))}
      </div>

      {items !== null && filtered.length === 0 && (
        <div style={{ textAlign: "center", color: muted, padding: 28, fontSize: 14 }}>
          لا فنادق مطابقة{city ? ` في ${city}` : ""}. جرّب مسح الفلاتر.
        </div>)}
      {filtered.length > limit && (
        <button onClick={() => setLimit(limit + PAGE)} style={{ display: "block", margin: "16px auto 0",
          padding: "11px 30px", borderRadius: 11, border: "none", background: "#2563eb",
          color: "#fff", fontWeight: 800, cursor: "pointer", fontSize: 14 }}>
          عرض المزيد ({filtered.length - limit} باقٍ)
        </button>)}
    </div>
  );
}
