import React, { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { adminGet, adminPost } from "../services/adminApi.js";

// إدارة خريطة أفضلية الأحياء: الدرجة والمحاسن/المساوئ محسوبة تلقائياً
// من الخدمات والأسعار وحالة الملكية، وهنا يحررها المدير الكامل لكل
// حي/قرية. التعديلات في app_settings بمفتاح neighborhood_overrides
// (JSON بمفتاح district:ID أو village:ID)، والإظهار العام بمفتاح
// neighborhood_map_enabled (افتراضياً مفعّل).
export default function AdminNeighborhoodsPage({ user, DC }) {
  const [items, setItems] = useState([]);
  const [overrides, setOverrides] = useState({});
  const [query, setQuery] = useState("");
  const [editKey, setEditKey] = useState("");
  const [form, setForm] = useState({ score: "", pros: "", cons: "", visible: true });
  const [msg, setMsg] = useState("");

  useEffect(() => {
    fetch("/api/area-page?neighborhoods=1").then((r) => r.json())
      .then((d) => setItems(d.items || [])).catch(() => {});
    adminGet("/rest/v1/app_settings?select=value&key=eq.neighborhood_overrides", [])
      .then((rows) => { try { setOverrides(JSON.parse(rows?.[0]?.value || "{}")); } catch { setOverrides({}); } })
      .catch(() => {});
  }, []);

  const shown = useMemo(() => items.filter((i) =>
    !query || `${i.name} ${i.city}`.includes(query.trim())).slice(0, 80), [items, query]);

  if (user?.role !== "admin") return <Navigate to="/admin/dashboard" replace />;

  const openEdit = (i) => {
    const ov = overrides[i.key] || {};
    setEditKey(i.key);
    setForm({
      score: ov.score ?? "",
      pros: (ov.pros || i.pros || []).join("\n"),
      cons: (ov.cons || i.cons || []).join("\n"),
      visible: ov.visible !== false,
    });
  };

  const save = async () => {
    const next = { ...overrides };
    next[editKey] = {
      score: form.score === "" ? null : Number(form.score),
      pros: form.pros.split("\n").map((s) => s.trim()).filter(Boolean),
      cons: form.cons.split("\n").map((s) => s.trim()).filter(Boolean),
      visible: form.visible,
    };
    try {
      await adminPost("/rest/v1/app_settings?on_conflict=key", {
        key: "neighborhood_overrides",
        value: JSON.stringify(next),
        label: "تعديلات خريطة أفضلية الأحياء",
      }, { prefer: "resolution=merge-duplicates,return=minimal" });
      setOverrides(next);
      setMsg("✅ حُفظ. يظهر للعامة بعد تحديث ذاكرة الخادم (حتى ساعة).");
    } catch (e) { setMsg(`❌ ${e.message}`); }
  };

  const reset = async () => {
    const next = { ...overrides };
    delete next[editKey];
    try {
      await adminPost("/rest/v1/app_settings?on_conflict=key", {
        key: "neighborhood_overrides", value: JSON.stringify(next),
        label: "تعديلات خريطة أفضلية الأحياء",
      }, { prefer: "resolution=merge-duplicates,return=minimal" });
      setOverrides(next); setMsg("✅ أُلغي التعديل وعاد للحساب التلقائي.");
    } catch (e) { setMsg(`❌ ${e.message}`); }
  };

  const input = { width: "100%", padding: 9, borderRadius: 10, border: "1px solid #ccc", marginBottom: 8, boxSizing: "border-box" };
  return (
    <div dir="rtl" style={{ padding: 14, maxWidth: 820, margin: "0 auto", color: DC?.text }}>
      <h2>🏘️ أفضلية الأحياء — المحاسن والمساوئ</h2>
      <p style={{ fontSize: 13, opacity: 0.8 }}>
        الدرجة تلقائية من الخدمات (6) وحالة أصل الملكية (4). حرّر أي حي:
        درجة بديلة، محاسن/مساوئ (سطر لكل واحدة)، أو إخفاؤه من الخريطة العامة.
        إظهار الخريطة كلها من الإعدادات ← «خريطة أفضلية الأحياء».
      </p>
      <input style={input} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ابحث عن حي أو قرية…" />
      {msg && <div style={{ marginBottom: 10 }}>{msg}</div>}
      {shown.map((i) => (
        <div key={i.key} style={{ border: "1px solid #ddd", borderRadius: 12, padding: 10, marginBottom: 8 }}>
          <b>{i.name}</b> — {i.city} · {i.score}/10 (تلقائي {i.autoScore})
          {overrides[i.key] && <span> ✏️ معدّل</span>}
          <button onClick={() => openEdit(i)} style={{ float: "left", padding: "4px 12px", borderRadius: 8 }}>تحرير</button>
          {editKey === i.key && (
            <div style={{ marginTop: 12 }}>
              <label>درجة بديلة 0–10 (فارغ = تلقائي)</label>
              <input style={input} type="number" min="0" max="10" step="0.1" value={form.score}
                onChange={(e) => setForm({ ...form, score: e.target.value })} />
              <label>✅ المحاسن — سطر لكل واحدة</label>
              <textarea style={input} rows={4} value={form.pros}
                onChange={(e) => setForm({ ...form, pros: e.target.value })} />
              <label>⚠️ المساوئ — سطر لكل واحدة</label>
              <textarea style={input} rows={4} value={form.cons}
                onChange={(e) => setForm({ ...form, cons: e.target.value })} />
              <label style={{ display: "block", marginBottom: 8 }}>
                <input type="checkbox" checked={form.visible}
                  onChange={(e) => setForm({ ...form, visible: e.target.checked })} /> ظاهر في الخريطة العامة
              </label>
              <button onClick={save} style={{ padding: "8px 18px", borderRadius: 10, marginInlineEnd: 8 }}>حفظ</button>
              <button onClick={reset} style={{ padding: "8px 18px", borderRadius: 10 }}>إلغاء التعديل</button>
            </div>
          )}
        </div>
      ))}
      {!items.length && <div>جارٍ التحميل… إن بقي فارغاً فالخريطة مخفية من الإعدادات أو الخادم لم ينتشر بعد.</div>}
    </div>
  );
}
