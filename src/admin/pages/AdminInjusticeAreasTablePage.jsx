import React from "react";
import { adminDelete, adminGet, adminPatch, adminPost } from "../services/adminApi.js";
import { clearInjusticeAreasCache } from "../../shared/services/injusticeAreasService.js";

// تبويب جدول مناطق الظلم (مصطفى 2026-12-31): الجدول نفسه
// injustice_areas قابلاً للتعديل من الصفحة، للمدير الكامل فقط.
// الكتابة عبر وسيط الإدارة الذي يرفض غير المدير الكامل خادمياً،
// والحفظ يمسح كاش الخريطة فتظهر التعديلات عند الرجوع لها.

const COLUMNS = "id,slug,name,governorate,level,category,confidence,lat,lng,radius_m,reason,source,source_url,aliases,district_id,village_id,location_link_note,restitution_status,status_after_fall,status_source,status_source_url,status_date,boundary_source,is_published,updated_at";
const LEVELS = { banned: "🔴 محظورة", review: "🟡 مشبوهة" };
const CONFIDENCE = { high: "ثقة عالية", medium: "ثقة متوسطة", low: "ثقة منخفضة" };
const CATEGORIES = {
  regulation: "تنظيم ناقل للملكية", expropriation: "استملاك", seizure: "استيلاء / مصادرة",
  flooding: "غمر سدود", awqaf: "أوقاف", displacement: "تهجير / منع عودة",
  agrarian: "إصلاح زراعي / حزام", mixed: "مختلط / مراجعة",
};
const RESTITUTION = {
  restored: "✅ رُدت كاملة", partially_restored: "🟢 رُدت جزئياً",
  in_progress: "🔄 استرداد جارٍ/متنازع", blocked: "⛔ الاسترداد معطّل",
  new_displacement: "🔴 تهجير جديد", unknown: "❔ لا دليل خاص",
};
const PAGE = 50;
const blank = () => ({
  slug: "", name: "", governorate: "", level: "review", category: "mixed",
  confidence: "medium", lat: "", lng: "", radius_m: "", reason: "", source: "",
  source_url: "", aliases: "", district_id: "", village_id: "", location_link_note: "",
  restitution_status: "unknown", status_after_fall: "", status_source: "",
  status_source_url: "", status_date: "", boundary_source: "", is_published: true,
});
const toForm = r => ({
  ...blank(), ...r,
  lat: r.lat ?? "", lng: r.lng ?? "", radius_m: r.radius_m ?? "",
  district_id: r.district_id ?? "", village_id: r.village_id ?? "",
  aliases: Array.isArray(r.aliases) ? r.aliases.join("، ") : "",
  status_date: String(r.status_date || "").slice(0, 10),
});
const norm = v => String(v ?? "").replace(/[ً-ٰٟ]/g, "").replace(/ة/g, "ه").replace(/ى/g, "ي").trim().toLowerCase();

export default function AdminInjusticeAreasTablePage({ DC }) {
  const [rows, setRows] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [notice, setNotice] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [level, setLevel] = React.useState("all");
  const [category, setCategory] = React.useState("all");
  const [confidence, setConfidence] = React.useState("all");
  const [governorate, setGovernorate] = React.useState("all");
  const [published, setPublished] = React.useState("all");
  const [shown, setShown] = React.useState(PAGE);
  const [editing, setEditing] = React.useState(null); // form أو null
  const [saving, setSaving] = React.useState(false);

  const border = DC?.border || "#DDE8E1";
  const bg = DC?.white || "#fff";
  const text = DC?.text || "#17251D";
  const muted = DC?.text3 || "#64748B";
  const input = {
    width: "100%", boxSizing: "border-box", borderRadius: 10, padding: "9px 10px",
    border: `1px solid ${border}`, background: bg, color: text,
    fontFamily: "inherit", fontSize: 13, outline: "none",
  };
  const label = { display: "block", fontSize: 12, fontWeight: 800, color: muted };
  const btn = (primary) => ({
    border: primary ? "none" : `1px solid ${border}`, borderRadius: 10,
    padding: "9px 14px", fontFamily: "inherit", fontSize: 13, fontWeight: 900,
    cursor: "pointer", background: primary ? "#0F766E" : bg, color: primary ? "#fff" : text,
  });

  const load = React.useCallback(async () => {
    setLoading(true); setError("");
    try {
      const data = await adminGet(`/rest/v1/injustice_areas?select=${COLUMNS}&order=governorate.asc,name.asc&limit=5000`, null);
      if (!Array.isArray(data)) throw new Error("لم يرجع الجدول بيانات");
      setRows(data);
    } catch (e) { setError(e?.message || "تعذر تحميل الجدول"); }
    finally { setLoading(false); }
  }, []);
  React.useEffect(() => { load(); }, [load]);
  React.useEffect(() => { setShown(PAGE); }, [query, level, category, confidence, governorate, published]);

  const governorates = React.useMemo(
    () => [...new Set(rows.map(r => r.governorate).filter(Boolean))].sort(), [rows]);
  const visible = React.useMemo(() => rows.filter(r =>
    (level === "all" || r.level === level) &&
    (category === "all" || r.category === category) &&
    (confidence === "all" || r.confidence === confidence) &&
    (governorate === "all" || r.governorate === governorate) &&
    (published === "all" || String(r.is_published) === published) &&
    (!query.trim() || norm(`${r.name} ${r.governorate} ${r.reason} ${r.source}`).includes(norm(query)))
  ), [rows, level, category, confidence, governorate, published, query]);

  const set = (k, v) => setEditing(f => ({ ...f, [k]: v }));

  async function save() {
    const f = editing;
    const num = (v, name, min, max) => {
      if (v === "" || v == null) return null;
      const n = Number(v);
      if (!Number.isFinite(n) || n < min || n > max) throw new Error(`${name} غير صحيح`);
      return n;
    };
    try {
      if (!f.name.trim() || !f.governorate.trim()) throw new Error("الاسم والمحافظة لازمان");
      if (!f.id && !/^[a-z0-9][a-z0-9_-]*$/.test(f.slug.trim()))
        throw new Error("المعرّف slug بأحرف لاتينية صغيرة وأرقام و- _ فقط");
      if (f.district_id !== "" && f.village_id !== "")
        throw new Error("رابط موقع واحد فقط: منطقة أو قرية، لا الاثنان");
      for (const [v, name] of [[f.source_url, "رابط المصدر"], [f.status_source_url, "رابط مصدر ما بعد السقوط"]])
        if (v.trim() && !/^https?:\/\//.test(v.trim())) throw new Error(`${name} يجب أن يبدأ بـ http`);
      const payload = {
        name: f.name.trim(), governorate: f.governorate.trim(), level: f.level,
        category: f.category, confidence: f.confidence,
        lat: num(f.lat, "خط العرض", -90, 90), lng: num(f.lng, "خط الطول", -180, 180),
        radius_m: num(f.radius_m, "نصف القطر", 0, 100000),
        reason: f.reason.trim() || null, source: f.source.trim() || null,
        source_url: f.source_url.trim() || null,
        aliases: f.aliases.split(/[،,]/).map(s => s.trim()).filter(Boolean),
        district_id: num(f.district_id, "معرّف المنطقة", 1, 1e12),
        village_id: num(f.village_id, "معرّف القرية", 1, 1e12),
        location_link_note: f.location_link_note.trim() || null,
        restitution_status: f.restitution_status,
        status_after_fall: f.status_after_fall.trim() || null,
        status_source: f.status_source.trim() || null,
        status_source_url: f.status_source_url.trim() || null,
        status_date: f.status_date || null,
        boundary_source: f.boundary_source.trim() || null,
        is_published: Boolean(f.is_published),
        updated_at: new Date().toISOString(),
      };
      setSaving(true); setError("");
      let saved;
      if (f.id) {
        saved = await adminPatch(`/rest/v1/injustice_areas?id=eq.${f.id}`, payload,
          { prefer: "return=representation", responseType: "json" });
      } else {
        saved = await adminPost("/rest/v1/injustice_areas", { ...payload, slug: f.slug.trim() },
          { prefer: "return=representation" });
      }
      const row = Array.isArray(saved) ? saved[0] : saved;
      if (!row?.id) throw new Error("لم يؤكد الخادم الحفظ");
      setRows(rs => f.id ? rs.map(r => r.id === row.id ? row : r) : [...rs, row]);
      clearInjusticeAreasCache();
      setEditing(null);
      setNotice(`✅ حُفظت «${row.name}» في جدول injustice_areas`);
    } catch (e) { setError(e?.message || "تعذر الحفظ"); }
    finally { setSaving(false); }
  }

  async function remove(row) {
    if (!window.confirm(`حذف «${row.name}» نهائياً من جدول مناطق الظلم؟`)) return;
    try {
      await adminDelete(`/rest/v1/injustice_areas?id=eq.${row.id}`);
      setRows(rs => rs.filter(r => r.id !== row.id));
      clearInjusticeAreasCache();
      setNotice(`حُذفت «${row.name}»`);
    } catch (e) { setError(e?.message || "تعذر الحذف"); }
  }

  const field = (title, node) => <label style={label}>{title}{node}</label>;
  const textIn = (k, props = {}) => (
    <input value={editing[k] ?? ""} onChange={e => set(k, e.target.value)}
      style={{ ...input, marginTop: 4 }} {...props} />);
  const areaIn = (k, rowsN = 3) => (
    <textarea value={editing[k] ?? ""} onChange={e => set(k, e.target.value)} rows={rowsN}
      style={{ ...input, marginTop: 4, resize: "vertical", lineHeight: 1.7 }} />);
  const selectIn = (k, options) => (
    <select value={editing[k]} onChange={e => set(k, e.target.value)} style={{ ...input, marginTop: 4 }}>
      {Object.entries(options).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
    </select>);
  const group = title => (
    <div style={{ gridColumn: "1 / -1", fontSize: 13, fontWeight: 900, color: text, marginTop: 8 }}>{title}</div>);

  return (
    <div style={{ padding: "12px 14px 90px", maxWidth: 1500, margin: "0 auto" }}>
      <style>{`
        .ia-table{width:100%;border-collapse:collapse;font-size:13px}
        .ia-table th,.ia-table td{padding:9px 10px;border-bottom:1px solid ${border};text-align:right;vertical-align:top}
        .ia-table thead th{position:sticky;top:0;background:${bg};font-size:12px;color:${muted};z-index:1}
        .ia-table tbody tr:hover{background:rgba(15,118,110,.05)}
        @media (max-width:700px){.ia-hide{display:none}}
      `}</style>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <div style={{ fontSize: 14, fontWeight: 900, color: text }}>
          📋 جدول مناطق الظلم <span style={{ color: muted, fontSize: 12 }}>({visible.length} من {rows.length})</span>
        </div>
        <span style={{ flex: 1 }} />
        <button type="button" style={btn(false)} onClick={load}>↻ تحديث</button>
        <button type="button" style={btn(true)} onClick={() => { setEditing(blank()); setNotice(""); }}>+ منطقة جديدة</button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 8, marginTop: 10 }}>
        <input value={query} onChange={e => setQuery(e.target.value)} placeholder="🔎 ابحث بالاسم أو السبب أو المصدر…"
          style={{ ...input, gridColumn: "span 2" }} />
        {[
          ["المستوى", level, setLevel, LEVELS],
          ["نوع الظلم", category, setCategory, CATEGORIES],
          ["الثقة", confidence, setConfidence, CONFIDENCE],
          ["المحافظة", governorate, setGovernorate, Object.fromEntries(governorates.map(g => [g, g]))],
          ["النشر", published, setPublished, { true: "منشورة", false: "غير منشورة" }],
        ].map(([title, value, setter, options]) => (
          <label key={title} style={label}>{title}
            <select value={value} onChange={e => setter(e.target.value)} style={{ ...input, marginTop: 4 }}>
              <option value="all">الكل</option>
              {Object.entries(options).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
          </label>
        ))}
      </div>

      {notice && <div style={{ marginTop: 10, fontSize: 13, fontWeight: 800, color: "#0F766E" }}>{notice}</div>}
      {error && <div style={{ marginTop: 10, fontSize: 13, fontWeight: 800, color: "#DC2626" }}>⚠️ {error}</div>}

      <div style={{ marginTop: 12, border: `1px solid ${border}`, borderRadius: 14, background: bg, overflowX: "auto" }}>
        {loading ? <div style={{ padding: 24, textAlign: "center", fontWeight: 800 }}>جارٍ تحميل الجدول…</div>
        : !visible.length ? <div style={{ padding: 24, textAlign: "center", fontWeight: 800, color: muted }}>لا نتائج مطابقة</div>
        : (
          <table className="ia-table">
            <thead><tr>
              <th>المنطقة</th><th>المحافظة</th><th>المستوى</th>
              <th className="ia-hide">نوع الظلم</th><th className="ia-hide">الثقة</th>
              <th className="ia-hide">رابط الموقع</th><th>النشر</th><th>تعديل</th>
            </tr></thead>
            <tbody>
              {visible.slice(0, shown).map(r => (
                <tr key={r.id}>
                  <td>
                    <div style={{ fontWeight: 900, color: text }}>{r.name}</div>
                    <div style={{ fontSize: 11, color: muted, direction: "ltr", textAlign: "right" }}>{r.slug}</div>
                    {r.reason && <div style={{ fontSize: 12, color: muted, lineHeight: 1.6, marginTop: 2 }}>{r.reason}</div>}
                  </td>
                  <td>{r.governorate}</td>
                  <td style={{ whiteSpace: "nowrap", fontWeight: 800 }}>{LEVELS[r.level] || r.level}</td>
                  <td className="ia-hide">{CATEGORIES[r.category] || r.category || "—"}</td>
                  <td className="ia-hide" style={{ whiteSpace: "nowrap" }}>{CONFIDENCE[r.confidence] || r.confidence || "—"}</td>
                  <td className="ia-hide" style={{ whiteSpace: "nowrap" }}>
                    {r.village_id != null ? `قرية #${r.village_id}` : r.district_id != null ? `منطقة #${r.district_id}` : "بلا رابط"}
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>{r.is_published ? "✅ منشورة" : "🙈 مخفية"}</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <button type="button" aria-label={`تعديل ${r.name}`} title="تعديل"
                      onClick={() => { setEditing(toForm(r)); setNotice(""); }}
                      style={{ ...btn(false), padding: "6px 10px" }}>✏️</button>{" "}
                    <button type="button" aria-label={`حذف ${r.name}`} title="حذف"
                      onClick={() => remove(r)}
                      style={{ ...btn(false), padding: "6px 10px", color: "#DC2626" }}>🗑️</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {visible.length > shown && (
        <button type="button" style={{ ...btn(false), display: "block", margin: "12px auto 0" }}
          onClick={() => setShown(s => s + PAGE)}>
          عرض المزيد ({visible.length - shown} باقية)
        </button>
      )}

      {editing && (
        <div role="dialog" aria-modal="true" style={{
          position: "fixed", inset: 0, zIndex: 200, background: "rgba(15,23,42,.55)",
          display: "flex", alignItems: "flex-end", justifyContent: "center",
        }} onClick={() => !saving && setEditing(null)}>
          <div onClick={e => e.stopPropagation()} style={{
            background: bg, color: text, width: "100%", maxWidth: 860, maxHeight: "92vh",
            overflowY: "auto", borderRadius: "18px 18px 0 0", padding: 16, boxSizing: "border-box",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ fontSize: 15, fontWeight: 900 }}>
                {editing.id ? `✏️ تعديل: ${editing.name}` : "➕ منطقة ظلم جديدة"}
              </div>
              <span style={{ flex: 1 }} />
              <button type="button" aria-label="إغلاق" onClick={() => setEditing(null)}
                style={{ ...btn(false), padding: "6px 11px" }}>✕</button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))", gap: 10, marginTop: 12 }}>
              {group("الأساسيات")}
              {field("الاسم *", textIn("name"))}
              {field("المحافظة *", textIn("governorate"))}
              {field("المعرّف slug", editing.id
                ? <input value={editing.slug} disabled style={{ ...input, marginTop: 4, opacity: .6, direction: "ltr", textAlign: "left" }} />
                : textIn("slug", { dir: "ltr", placeholder: "latin-slug" }))}
              {field("المستوى", selectIn("level", LEVELS))}
              {field("نوع الظلم", selectIn("category", CATEGORIES))}
              {field("درجة الثقة", selectIn("confidence", CONFIDENCE))}
              <label style={{ ...label, display: "flex", alignItems: "center", gap: 8, paddingTop: 22 }}>
                <input type="checkbox" checked={Boolean(editing.is_published)}
                  onChange={e => set("is_published", e.target.checked)} />
                منشورة (تُطبق على الإعلانات)
              </label>

              {group("الموقع والرابط")}
              {field("خط العرض lat", textIn("lat", { inputMode: "decimal", dir: "ltr" }))}
              {field("خط الطول lng", textIn("lng", { inputMode: "decimal", dir: "ltr" }))}
              {field("نصف القطر بالمتر", textIn("radius_m", { inputMode: "numeric", dir: "ltr" }))}
              {field("معرّف المنطقة district_id", textIn("district_id", { inputMode: "numeric", dir: "ltr" }))}
              {field("معرّف القرية village_id", textIn("village_id", { inputMode: "numeric", dir: "ltr" }))}
              {field("مصدر الحدود", textIn("boundary_source"))}
              <div style={{ gridColumn: "1 / -1" }}>{field("ملاحظة الرابط", textIn("location_link_note"))}</div>

              {group("السبب والمصدر")}
              <div style={{ gridColumn: "1 / -1" }}>{field("سبب الظلم", areaIn("reason"))}</div>
              {field("المصدر", textIn("source"))}
              {field("رابط المصدر", textIn("source_url", { dir: "ltr", placeholder: "https://…" }))}
              <div style={{ gridColumn: "1 / -1" }}>{field("أسماء بديلة (بفاصلة)", textIn("aliases"))}</div>

              {group("بعد السقوط")}
              {field("حالة الاسترداد", selectIn("restitution_status", RESTITUTION))}
              {field("تاريخ الحالة", textIn("status_date", { type: "date" }))}
              <div style={{ gridColumn: "1 / -1" }}>{field("تفاصيل ما بعد السقوط", areaIn("status_after_fall", 2))}</div>
              {field("مصدر الحالة", textIn("status_source"))}
              {field("رابط مصدر الحالة", textIn("status_source_url", { dir: "ltr", placeholder: "https://…" }))}
            </div>

            {error && <div style={{ marginTop: 12, fontSize: 13, fontWeight: 800, color: "#DC2626" }}>⚠️ {error}</div>}
            <div style={{ display: "flex", gap: 8, marginTop: 16, position: "sticky", bottom: 0, background: bg, paddingTop: 8 }}>
              <button type="button" style={{ ...btn(true), flex: 1 }} disabled={saving} onClick={save}>
                {saving ? "جارٍ الحفظ…" : "💾 حفظ في قاعدة البيانات"}
              </button>
              <button type="button" style={btn(false)} disabled={saving} onClick={() => setEditing(null)}>إلغاء</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
