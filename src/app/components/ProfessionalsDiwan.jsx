import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../shared/services/supabaseClient.js";
import { CC } from "../../shared/styles/componentStyles.js";
import { C } from "../../shared/constants/colors.js";
import {
  processImageFile, uploadListingImageReliable, listingImagePath,
  cleanupUploadedImages, runPool,
} from "../services/listingImageUpload.js";
import {
  IMAGE_ACCEPT_ATTR, validateImageSelection, moveItem, fileFingerprint,
} from "../services/imageUploadUtils.js";

// حِرفتي — مهنيون معتمدون، بتصميم بسيط متوافق مع نقش الموقع الأساسي:
// أخضر الموقع وبطاقاته البيضاء وزواياه الدائرية وأزراره، بلا حركات زائدة.
export const SPECIALTIES = [...new Set(["صحية","كهرباء","تركيب طاقة شمسية","مهندس","دهان","بلاط","نجارة","حدادة وألمنيوم","تكييف","بناء وإكساء","عزل","نقل عفش","حدائق"])];
export const SPEC_ICON = { "صحية":"🔧","كهرباء":"⚡","تركيب طاقة شمسية":"☀️","مهندس":"📐","دهان":"🎨","بلاط":"🧱","نجارة":"🪚","حدادة وألمنيوم":"🔩","تكييف":"❄️","بناء وإكساء":"🏗️","عزل":"🛡️","نقل عفش":"🚚","حدائق":"🌿" };
const COLUMNS = "id,name,specialties,city,district,phone,whatsapp,description,tagline,photo_url";
// صور الأعمال (حتى 10): عمود photos قد لا يكون منفذاً بعد، فكل جلب
// يجرّبه أولاً ويرجع للأعمدة القديمة عند غيابه بلا كسر الصفحة.
const COLUMNS_PHOTOS = COLUMNS + ",photos";
export const proPhotos = p => (Array.isArray(p?.photos) ? p.photos.filter(Boolean) : []);
const missingPhotosColumn = e =>
  /photos|schema cache|column/i.test(String(e?.message || e || ""));

export async function fetchProfessional(id) {
  if (!id) return null;
  let r = await supabase.from("professionals").select(COLUMNS_PHOTOS)
    .eq("id", id).eq("status", "approved").maybeSingle();
  if (r.error) r = await supabase.from("professionals").select(COLUMNS)
    .eq("id", id).eq("status", "approved").maybeSingle();
  return r.error ? null : r.data;
}

export async function fetchProfessionals({ city, district, limit = 200 } = {}) {
  const build = cols => {
    let q = supabase.from("professionals").select(cols).eq("status", "approved")
      .order("created_at", { ascending: false }).limit(limit);
    if (city) q = q.eq("city", city);
    return q;
  };
  let { data, error } = await build(COLUMNS_PHOTOS);
  if (error) ({ data, error } = await build(COLUMNS));
  if (error || !Array.isArray(data)) return [];
  if (!district) return data;
  return [...data].sort((a, b) =>
    (b.district === district ? 1 : 0) - (a.district === district ? 1 : 0));
}

// الرقم غير مشروط سوري: دولي كما هو، و09 المحلي يحوّل ل963.
export const intlNumber = raw => {
  let n = String(raw || "").replace(/\D/g, "");
  if (n.startsWith("00")) n = n.slice(2);
  if (n.startsWith("09")) n = `963${n.slice(1)}`;
  return n;
};
const waNumber = p => intlNumber(p?.whatsapp || p?.phone);
export const waLink = (p, quote = false) => {
  const specs = (p.specialties || []).join("، ");
  const place = [p.district, p.city].filter(Boolean).join("، ");
  const msg = quote
    ? `السلام عليكم ${p.name}، أطلب عرض سعر لخدمة ${specs} في ${place}. هل يمكنك إرسال التفاصيل والتكلفة التقريبية؟`
    : `السلام عليكم ${p.name}، رأيت بطاقتك في حِرفتي بطابو أخضر (${specs} — ${place}) وأود الاستفسار عن خدمتك.`;
  return `https://wa.me/${waNumber(p)}?text=${encodeURIComponent(msg)}`;
};
const initials = n => String(n || "؟").trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("");

// كرت المهني مثل كرت إعلان العقار ببنيته تماماً (شريط علوي، مربع صورة،
// عنوان، سطر مميز، شرائح، موقع) لكن بلون عنابي لا يستعمله أي نوع إعلان:
// البيع أخضر، الإيجار أزرق، مطلوب الشراء ذهبي، مطلوب الإيجار بني.
export const PRO = { main: "#7A1F3D", soft: "#F9EEF2", darkMain: "#E0A3B8",
  darkSoft: "rgba(224,163,184,0.14)" };
export function ProfessionalCard({ p, DC, compact = false, clickable = true }) {
  const navigate = useNavigate();
  if (!DC) DC = C;
  const canOpen = clickable && Boolean(p?.id);
  const open = () => { if (canOpen) navigate(`/professionals/${p.id}`); };
  const place = [p.district, p.city].filter(Boolean).join(" — ");
  const specs = [...new Set(p.specialties || [])];
  const photos = proPhotos(p);
  const cover = photos[0] || p.photo_url;
  const size = compact ? 104 : 130;
  const pro = DC.isDark ? PRO.darkMain : PRO.main;
  const proSoft = DC.isDark ? PRO.darkSoft : PRO.soft;
  const btn = (bg, color) => ({
    flex: 1, textAlign: "center", textDecoration: "none", borderRadius: 9,
    padding: "8px 4px", fontSize: 12.5, fontWeight: 800,
    background: bg, color, fontFamily: "inherit", transition: "all 0.2s",
  });
  return (
    <article dir="rtl" onClick={open} role={canOpen ? "link" : undefined}
      tabIndex={canOpen ? 0 : undefined} aria-label={canOpen ? `فتح بطاقة ${p.name}` : undefined}
      onKeyDown={canOpen ? e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } } : undefined}
      style={{ ...CC.listingCard(DC, true), border: `1px solid ${pro}`, marginBottom: 0,
        cursor: canOpen ? "pointer" : "default" }}>
      <div style={CC.listingTopBar(pro)} />
      <div style={{ display: "flex", height: size, overflow: "hidden" }}>
        <div style={{ width: size, height: size, background: proSoft, flexShrink: 0,
          position: "relative", overflow: "hidden" }}>
          {cover ? (
            <img src={cover} alt={p.name} style={{ width: "100%", height: "100%",
              objectFit: "cover", position: "absolute", inset: 0 }} />
          ) : (
            <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column",
              alignItems: "center", justifyContent: "center", gap: 2, position: "absolute", inset: 0 }}>
              <span style={{ fontSize: compact ? 26 : 32 }}>{SPEC_ICON[specs[0]] || "🛠️"}</span>
              <span style={{ fontSize: 15, fontWeight: 900, color: pro }}>{initials(p.name)}</span>
            </div>)}
          <div style={{ position: "absolute", bottom: 4, right: 0, left: 0, textAlign: "center",
            background: PRO.main, color: "white", fontSize: 8, fontWeight: 900, padding: "2px 4px" }}>
            🪪 مهني{photos.length > 1 ? ` · 📷 ${photos.length}` : ""}
          </div>
        </div>
        <div style={CC.listingBody}>
          <div style={{ ...CC.listingTitle(DC), fontSize: 14 }}>{p.name}</div>
          <div style={{ ...CC.listingPrice(DC), color: pro, whiteSpace: "normal", lineHeight: 1.5 }}>
            {specs.map(s => `${SPEC_ICON[s] || "🛠️"} ${s}`).join(" · ") || "حرفة"}
          </div>
          {p.tagline && (
            <div style={{ display: "flex" }}>
              <span style={{ ...CC.ownershipPill(DC), background: proSoft, color: pro }}>✦ {p.tagline}</span>
            </div>)}
          <div style={CC.listingMetaRow}>
            <span style={CC.listingLocation(DC)}>📍{place || "—"}</span>
          </div>
          {!compact && p.description && (
            <div style={{ fontSize: 11, lineHeight: 1.6, color: DC.text3, overflow: "hidden",
              display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>
              {p.description}
            </div>)}
        </div>
      </div>
      {(p.phone || p.whatsapp) && (
        <div style={{ display: "flex", gap: 8, padding: "0 10px 10px" }}>
          {p.phone && (
            <a href={`tel:+${intlNumber(p.phone)}`} onClick={e => e.stopPropagation()} style={btn(PRO.main, "#fff")}>
              📞 اتصال</a>)}
          <a href={waLink(p)} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()}
            style={btn(proSoft, pro)}>💬 واتساب</a>
          <a href={waLink(p, true)} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()}
            style={btn(proSoft, pro)}>🧾 عرض سعر</a>
        </div>)}
    </article>
  );
}
export const ProfessionalSealCard = ProfessionalCard;


// رفع صور الأعمال: نفس آلية صور الإعلانات تماماً (حاوية listing-images،
// ضغط JPEG بلا علامة مائية وبلا EXIF، رفع في الخلفية عند الاختيار).
export function WorkPhotosEditor({ DC, userId, initial = [], onChange }) {
  const dark = DC?.isDark;
  const [items, setItems] = useState(() => initial.filter(Boolean).map((url, i) => ({
    id: `saved-${i}-${url}`, url, preview: url, status: "done", progress: 100,
    fingerprint: url })));
  const [msg, setMsg] = useState("");
  useEffect(() => {
    onChange?.(items.filter(x => x.status === "done" && x.url).map(x => x.url),
      items.some(x => x.status === "uploading"));
  }, [items]); // eslint-disable-line react-hooks/exhaustive-deps

  async function addFiles(fileList) {
    const { accepted, rejected } = validateImageSelection(items, fileList);
    setMsg(rejected.length ? rejected[0].message : "");
    if (!accepted.length) return;
    const fresh = accepted.map(file => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, file,
      fingerprint: fileFingerprint(file), preview: URL.createObjectURL(file),
      url: "", status: "uploading", progress: 0 }));
    setItems(x => [...x, ...fresh]);
    const patch = (id, v) => setItems(x => x.map(y => y.id === id ? { ...y, ...v } : y));
    await runPool(fresh, 3, async item => {
      try {
        const processed = await processImageFile(item.file);
        const path = listingImagePath(userId, "hirfti", item.file);
        const url = await uploadListingImageReliable(path, processed, {
          getToken: async () =>
            (await supabase.auth.getSession()).data?.session?.access_token || null,
          onProgress: progress => patch(item.id, { progress }),
        });
        patch(item.id, { url, status: "done", progress: 100 });
      } catch (e) {
        patch(item.id, { status: "error", error: e?.message || "فشل الرفع" });
      }
    });
  }
  function remove(item) {
    setItems(x => x.filter(y => y.id !== item.id));
    const marker = "/listing-images/";
    if (item.url?.includes(marker))
      cleanupUploadedImages([item.url.split(marker)[1]]);
  }
  const smallBtn = { border: `1px solid ${DC?.border || "#DCE6DF"}`, borderRadius: 8,
    padding: "3px 8px", fontFamily: "inherit", fontSize: 12, fontWeight: 800,
    cursor: "pointer", background: DC?.white || (dark ? "#16241B" : "#fff"),
    color: DC?.text || "#17251D" };
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div style={{ fontSize: 12, color: DC?.text3 || "#6B7A70", lineHeight: 1.8 }}>
        حتى 10 صور من شغلك — الأولى غلاف بطاقتك، وكلها تظهر في صفحتك.
        تُرفع فور اختيارها، بلا علامة مائية.
      </div>
      {items.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {items.map((item, i) => (
            <div key={item.id} style={{ width: 86 }}>
              <div style={{ position: "relative", width: 86, height: 86, borderRadius: 12,
                overflow: "hidden", border: `1px solid ${DC?.border || "#DCE6DF"}` }}>
                <img src={item.preview} alt="" style={{ width: "100%", height: "100%",
                  objectFit: "cover", opacity: item.status === "done" ? 1 : .55 }} />
                {i === 0 && <span style={{ position: "absolute", bottom: 0, right: 0, left: 0,
                  textAlign: "center", background: PRO.main, color: "#fff",
                  fontSize: 10, fontWeight: 900, padding: "2px 0" }}>الغلاف</span>}
                {item.status === "uploading" && (
                  <span style={{ position: "absolute", top: 4, right: 4, background: "rgba(0,0,0,.65)",
                    color: "#fff", borderRadius: 999, fontSize: 11, fontWeight: 900,
                    padding: "2px 8px" }}>{item.progress}٪</span>)}
              </div>
              {item.status === "error"
                ? <div style={{ fontSize: 11, color: "#B3261E", marginTop: 4 }}>{item.error}</div>
                : null}
              <div style={{ display: "flex", gap: 4, marginTop: 4, justifyContent: "center" }}>
                <button type="button" aria-label="تقديم الصورة" style={smallBtn}
                  disabled={i === 0} onClick={() => setItems(x => moveItem(x, i, -1))}>›</button>
                <button type="button" aria-label="تأخير الصورة" style={smallBtn}
                  disabled={i === items.length - 1}
                  onClick={() => setItems(x => moveItem(x, i, 1))}>‹</button>
                <button type="button" aria-label="حذف الصورة"
                  style={{ ...smallBtn, color: "#B3261E" }}
                  onClick={() => remove(item)}>✕</button>
              </div>
            </div>))}
        </div>)}
      {items.length < 10 && (
        <label style={{ display: "block", textAlign: "center", borderRadius: 12,
          border: `1.5px dashed ${PRO.main}`, color: dark ? PRO.darkMain : PRO.main,
          padding: "13px", fontSize: 13.5, fontWeight: 900, cursor: "pointer",
          background: dark ? PRO.darkSoft : PRO.soft }}>
          📷 أضف صور شغلك ({items.length}/10)
          <input type="file" accept={IMAGE_ACCEPT_ATTR} multiple hidden
            onChange={e => { addFiles(e.target.files); e.target.value = ""; }} />
        </label>)}
      {msg && <div style={{ fontSize: 12.5, fontWeight: 800, color: "#B3261E" }}>{msg}</div>}
    </div>
  );
}

// «جهّز بيتك» داخل الإعلان: حرفيو منطقته، ويختفي بلا مهنيين.
export function CraftsmenSection({ item, DC }) {
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const city = item?.city || "";
  const district = item?.district || "";
  useEffect(() => { let on = true;
    if (!city) { setRows([]); return; }
    fetchProfessionals({ city, district, limit: 24 })
      .then(d => { if (on) setRows(d.slice(0, 6)); }).catch(() => {});
    return () => { on = false; };
  }, [city, district]);
  if (!rows.length) return null;
  return (
    <section dir="rtl" style={{ marginTop: 22 }}>
      <div style={{ fontSize: 15, fontWeight: 800, color: DC?.text || "#17251D" }}>
        🛠️ جهّز بيتك — حرفيو منطقتك
      </div>
      <div style={{ fontSize: 12, color: DC?.text3 || "#6B7A70", margin: "4px 0 10px" }}>
        مهنيون معتمدون في {district ? `${district}، ` : ""}{city}
      </div>
      <div style={{ display: "grid", gap: 10 }}>
        {rows.map(p => <ProfessionalCard key={p.id} p={p} DC={DC} compact />)}
        <button onClick={() => navigate(`/professionals?city=${encodeURIComponent(city)}`)}
          style={{ border: "none", borderRadius: 9, padding: "11px", cursor: "pointer",
            fontFamily: "inherit", fontSize: 13.5, fontWeight: 800, color: "#fff",
            background: DC?.primaryStrong || "#0B5C43", transition: "all 0.2s" }}>
          كل حرفيي {city} ‹
        </button>
      </div>
    </section>
  );
}

// الانضمام: نموذج واحد بسيط. الاسم والرقم من الحساب نفسه بلا إدخال؛
// إن لم يوجد رقم بالحساب يُطلب رقم واحد فقط (أي صيغة دولية).
export function JoinDiwanForm({ DC, user, onClose }) {
  const navigate = useNavigate();
  const dark = DC?.isDark;
  const [f, setF] = useState({ specialties: [], city_id: "", city: "",
    district_id: "", district: "", village_id: "", phone: "",
    tagline: "", description: "" });
  const [loc, setLoc] = useState({ cities: [], districts: [], villages: [] });
  const [busy, setBusy] = useState(false);
  // الحسم بجلسة Supabase الحقيقية وحدها: كل طرق دخول الموقع
  // (Google/بريد/هاتف/واتساب المعلن المرقّى) تنتهي بجلسة Supabase،
  // فصاحبها مسجل مهما اختلف user اللقطة عنه أو كان اسم حسابه
  // «طابو أخضر» أو رقمه أصفاراً نائبة. الضيف وحده بلا جلسة.
  // الهوية والإدخال بمعرّف الجلسة نفسه (auth.uid) لا بمعرّف اللقطة،
  // فتطابق سياسة RLS دائماً.
  const [authUser, setAuthUser] = useState(undefined); // undefined=فحص
  const [profile, setProfile] = useState(null);
  const [mine, setMine] = useState(undefined);
  useEffect(() => { let on = true;
    const apply = session => { if (on) setAuthUser(session?.user || null); };
    supabase.auth.getSession()
      .then(({ data }) => apply(data?.session))
      .catch(() => apply(null));
    const { data: sub } = supabase.auth.onAuthStateChange(
      (_event, session) => apply(session));
    return () => { on = false; sub?.subscription?.unsubscribe?.(); };
  }, []);
  useEffect(() => { let on = true;
    if (!authUser?.id) { setProfile(null); setMine(undefined); return; }
    supabase.from("profiles").select("name,phone").eq("id", authUser.id)
      .maybeSingle()
      .then(({ data }) => { if (on) setProfile(data || null); })
      .catch(() => {});
    (async () => {
      let r = await supabase.from("professionals").select(COLUMNS_PHOTOS + ",status")
        .eq("user_id", authUser.id).limit(1);
      if (r.error) r = await supabase.from("professionals").select(COLUMNS + ",status")
        .eq("user_id", authUser.id).limit(1);
      if (on) setMine(r.data?.[0] || null);
    })().catch(() => { if (on) setMine(null); });
    return () => { on = false; };
  }, [authUser?.id]);
  const sameAccount = user?.id && authUser?.id && user.id === authUser.id;
  const accountName = String(
    profile?.name || (sameAccount ? user?.name : "") ||
    authUser?.user_metadata?.name || authUser?.user_metadata?.full_name ||
    authUser?.email?.split("@")[0] || "").trim();
  const rawPhone = String(
    profile?.phone || (sameAccount ? (user?.advertiserPhone || user?.phone) : "") ||
    authUser?.app_metadata?.advertiser_whatsapp_phone || authUser?.phone || "").trim();
  // رقم أصفار نائب = لا رقم، فيُطلب رقم واحد بدل رفض المسجل كله.
  const accountPhone = /^0+$/.test(rawPhone.replace(/\D/g, "")) ? "" : rawPhone;
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [photos, setPhotos] = useState([]);
  const [photosBusy, setPhotosBusy] = useState(false);
  const [photosWarn, setPhotosWarn] = useState("");
  const [myPhotos, setMyPhotos] = useState(null);
  const [myPhotosBusy, setMyPhotosBusy] = useState(false);
  const [savingPhotos, setSavingPhotos] = useState(false);
  const [photosMsg, setPhotosMsg] = useState("");
  useEffect(() => { let on = true;
    Promise.all([
      supabase.from("cities").select("id,name").order("name").limit(100),
      supabase.from("districts").select("id,name,city_id").order("name").limit(1000),
      supabase.from("villages").select("id,name,district_id").order("name").limit(5000),
    ]).then(([c, d, v]) => { if (on) setLoc({
      cities: c.data || [], districts: d.data || [], villages: v.data || [] }); })
      .catch(() => {});
    return () => { on = false; };
  }, []);
  const set = (k, v) => setF(x => ({ ...x, [k]: v }));
  const toggleSpec = s => setF(x => ({ ...x,
    specialties: x.specialties.includes(s)
      ? x.specialties.filter(y => y !== s) : [...x.specialties, s] }));
  const districtsOf = f.city_id
    ? loc.districts.filter(d => String(d.city_id) === String(f.city_id)) : [];
  const villagesOf = f.district_id
    ? loc.villages.filter(v => String(v.district_id) === String(f.district_id)) : [];
  const phone = accountPhone || f.phone.trim();
  const input = { width: "100%", boxSizing: "border-box", borderRadius: 12, padding: "11px 13px",
    border: `1px solid ${DC?.border || (dark ? "#26382D" : "#DCE6DF")}`,
    fontFamily: "inherit", fontSize: 14, outline: "none",
    background: DC?.white || (dark ? "#16241B" : "#fff"), color: DC?.text || "#17251D" };
  const label = { display: "block", fontSize: 12.5, fontWeight: 800, marginBottom: 5,
    color: DC?.text || "#17251D" };
  const field = (text, node) => (
    <div><label style={label}>{text}</label>{node}</div>);
  // عنوان التبويب بحسب الحالة: «كرتي» وسطر حالته لمن له كرت،
  // وعنوان الانضمام لمن لا كرت له فقط.
  const heading = (title, sub) => (
    <div>
      <h2 style={{ margin: "0 0 4px", fontSize: 17, fontWeight: 900 }}>{title}</h2>
      {sub && <div style={{ fontSize: 12.5, color: DC?.text3 || "#6B7A70" }}>{sub}</div>}
    </div>);

  if (authUser === undefined) return (
    <p style={{ textAlign: "center", padding: 24, fontSize: 13.5,
      color: DC?.text3 || "#6B7A70" }}>جارٍ التحقق من حسابك…</p>);
  if (!authUser?.id) return (
    <div style={{ display: "grid", gap: 12 }}>
      {heading("انضم إلى حِرفتي", "املأ بياناتك، وتظهر بطاقتك بعد اعتماد الإدارة")}
    <div style={{ textAlign: "center", padding: "20px 14px" }}>
      <div style={{ fontSize: 36 }}>🪪</div>
      <p style={{ fontSize: 13.5, lineHeight: 1.9, color: DC?.text3 || "#6B7A70" }}>
        سجل دخولك أولاً — اسمك ورقمك يأتيان من حسابك
      </p>
      <button onClick={() => navigate("/login")} style={{ border: "none", borderRadius: 9,
        padding: "11px 26px", cursor: "pointer", fontFamily: "inherit", fontSize: 13.5,
        fontWeight: 800, color: "#fff", background: DC?.primaryStrong || "#0B5C43" }}>
        تسجيل الدخول</button>
    </div>
    </div>);

  async function submit() {
    const digits = phone.replace(/\D/g, "");
    if (!accountName) return setError("حسابك بلا اسم — أضف اسمك من حسابي ثم عاود");
    if (!f.specialties.length) return setError("اختر حرفة واحدة على الأقل");
    if (!f.city) return setError("اختر مدينتك");
    if (photosBusy) return setError("انتظر انتهاء رفع الصور ثم أرسل");
    if (digits.length < 7 || digits.length > 15)
      return setError("أدخل رقم هاتف صحيحاً بصيغة دولية، مثال: +9639xxxxxxxx أو +49xxxxxxxxx");
    try {
      setBusy(true); setError("");
      const { data: mine } = await supabase.from("professionals")
        .select("id,status").eq("user_id", authUser.id).limit(1);
      if (mine?.length)
        throw new Error("لديك بطاقة أو طلب أصلاً — لتعديلها تواصل مع الدعم");
      const { data: existing } = await supabase.from("professionals")
        .select("id").eq("phone", phone).limit(1);
      if (existing?.length)
        throw new Error("هذا الرقم مسجل أصلاً — لتعديل بطاقتك تواصل مع الدعم");
      const payload = {
        user_id: authUser.id, name: accountName,
        specialties: [...new Set(f.specialties)], city: f.city,
        district: f.district || null,
        city_id: f.city_id ? Number(f.city_id) : null,
        district_id: f.district_id ? Number(f.district_id) : null,
        village_id: f.village_id ? Number(f.village_id) : null,
        phone, whatsapp: phone,
        tagline: f.tagline.trim() || null, description: f.description.trim() || null,
        status: "pending", source: "self",
        ...(photos.length ? { photos } : {}),
      };
      let { error: err } = await supabase.from("professionals").insert(payload);
      if (err && photos.length && missingPhotosColumn(err)) {
        // عمود الصور غير مفعّل بعد: يُرسل الطلب بلا صور مع تنبيه واضح،
        // ولا يضيع الطلب كله بسبب الصور.
        const { photos: _drop, ...rest } = payload;
        ({ error: err } = await supabase.from("professionals").insert(rest));
        if (!err) setPhotosWarn(
          "وصل طلبك، لكن صور شغلك لم تُحفظ بعد — حفظ الصور يحتاج تفعيلاً من الإدارة، أضفها من «كرتي» بعد التفعيل.");
      }
      if (err) throw new Error(/duplicate|unique/i.test(err.message || "")
        ? "لديك بطاقة أو طلب أصلاً — لتعديلها تواصل مع الدعم"
        : "تعذر إرسال الطلب، حاول مجدداً");
      setDone(true);
    } catch (e) { setError(e.message || "تعذر إرسال الطلب"); }
    finally { setBusy(false); }
  }

  async function saveMyPhotos() {
    if (myPhotosBusy) return setPhotosMsg("انتظر انتهاء رفع الصور");
    try {
      setSavingPhotos(true); setPhotosMsg("");
      const { data, error: err } = await supabase.from("professionals")
        .update({ photos: myPhotos ?? proPhotos(mine),
          updated_at: new Date().toISOString() })
        .eq("user_id", authUser.id).select("id");
      if (err || !data?.length) throw new Error(
        "حفظ الصور يحتاج تفعيلاً من الإدارة أولاً — صورك مرفوعة، عاود الحفظ بعد التفعيل.");
      setMine(m => ({ ...m, photos: myPhotos ?? proPhotos(m) }));
      setPhotosMsg("✅ حُفظت صور شغلك");
    } catch (e) { setPhotosMsg(e.message || "تعذر حفظ الصور"); }
    finally { setSavingPhotos(false); }
  }

  if (mine) return (
    <div style={{ display: "grid", gap: 12 }}>
      {heading("كرتي",
        mine.status === "approved"
          ? "✅ معتمدة وظاهرة — هكذا يرى الزبائن بطاقتك في حِرفتي وبجانب إعلانات منطقتك."
          : mine.status === "hidden"
            ? "🙈 مخفية — تواصل مع الدعم"
            : "⏳ بانتظار الاعتماد — هكذا ستظهر بطاقتك للزبائن بعد اعتماد الإدارة.")}
      <ProfessionalCard DC={DC} p={{ ...mine,
        photos: myPhotos ?? proPhotos(mine) }} clickable={false} />
      <div>
        <label style={label}>📷 صور شغلك</label>
        <WorkPhotosEditor DC={DC} userId={authUser.id} initial={proPhotos(mine)}
          onChange={(urls, busy) => { setMyPhotos(urls); setMyPhotosBusy(busy); }} />
        <button onClick={saveMyPhotos} disabled={savingPhotos || myPhotosBusy}
          style={{ width: "100%", border: "none", borderRadius: 9, padding: "11px",
            marginTop: 10, cursor: "pointer", fontFamily: "inherit", fontSize: 13.5,
            fontWeight: 800, color: "#fff",
            opacity: savingPhotos || myPhotosBusy ? .6 : 1,
            background: DC?.primaryStrong || "#0B5C43" }}>
          {myPhotosBusy ? "جارٍ رفع الصور…" : savingPhotos ? "جارٍ الحفظ…" : "حفظ الصور"}
        </button>
        {photosMsg && <div style={{ fontSize: 12.5, fontWeight: 800, marginTop: 8,
          color: photosMsg.startsWith("✅") ? "#0B5C43" : "#B3261E" }}>{photosMsg}</div>}
      </div>
    </div>);

  if (done) return (
    <div style={{ display: "grid", gap: 12 }}>
      {heading("كرتي", "⏳ بانتظار الاعتماد")}
    <div style={{ textAlign: "center", padding: "24px 14px" }}>
      <div style={{ fontSize: 40 }}>✅</div>
      <h3 style={{ fontSize: 18, fontWeight: 900, margin: "10px 0 6px" }}>وصل طلبك</h3>
      <p style={{ fontSize: 13.5, lineHeight: 1.9, color: DC?.text3 || "#6B7A70" }}>
        بطاقتك تظهر في حِرفتي وبجانب إعلانات منطقتك بعد اعتماد الإدارة.
      </p>
      {photosWarn && <p style={{ fontSize: 13, lineHeight: 1.9, fontWeight: 800,
        color: "#92400E" }}>{photosWarn}</p>}
      {onClose && <button onClick={onClose} style={{ border: "none", borderRadius: 9, padding: "10px 24px",
        cursor: "pointer", fontFamily: "inherit", fontSize: 13.5, fontWeight: 800, color: "#fff",
        background: DC?.primaryStrong || "#0B5C43" }}>إغلاق</button>}
    </div>
    </div>);

  return (
    <div style={{ display: "grid", gap: 12 }}>
      {heading("انضم إلى حِرفتي", "املأ بياناتك، وتظهر بطاقتك بعد اعتماد الإدارة")}
      <div style={{ fontSize: 13, lineHeight: 1.9, color: DC?.text3 || "#6B7A70",
        background: dark ? "rgba(255,255,255,0.06)" : "#F4F8F5", borderRadius: 12,
        padding: "10px 12px" }}>
        👤 <b style={{ color: DC?.text || "#17251D" }}>{accountName || "حسابك"}</b>
        {accountPhone && <> · <span dir="ltr">{accountPhone}</span></>}
        <div style={{ fontSize: 12 }}>اسمك ورقمك من حسابك، كما يراهما الزبائن.</div>
      </div>
      <div>
        <label style={label}>حرفتك *</label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
          {SPECIALTIES.map(s => {
            const active = f.specialties.includes(s);
            return (
              <button key={s} type="button" onClick={() => toggleSpec(s)} style={{
                border: `1px solid ${active ? (DC?.primaryStrong || "#0B5C43")
                  : (DC?.border || "#DCE6DF")}`,
                borderRadius: 20, padding: "7px 12px", fontFamily: "inherit", fontSize: 12.5,
                fontWeight: 800, cursor: "pointer", transition: "all 0.2s",
                background: active ? (DC?.primaryStrong || "#0B5C43")
                  : (DC?.white || (dark ? "#16241B" : "#fff")),
                color: active ? "#fff" : (DC?.text || "#17251D") }}>
                {SPEC_ICON[s]} {s}
              </button>);
          })}
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {field("المدينة *",
          <select style={input} value={f.city_id} onChange={e => {
            const c = loc.cities.find(x => String(x.id) === e.target.value);
            setF(x => ({ ...x, city_id: e.target.value, city: c?.name || "",
              district_id: "", district: "", village_id: "" })); }}>
            <option value="">اختر المدينة</option>
            {loc.cities.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>)}
        {field("المنطقة / الحي",
          <select style={input} value={f.district_id} disabled={!districtsOf.length}
            onChange={e => {
              const d = districtsOf.find(x => String(x.id) === e.target.value);
              setF(x => ({ ...x, district_id: e.target.value, district: d?.name || "",
                village_id: "" })); }}>
            <option value="">—</option>
            {districtsOf.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>)}
      </div>
      {villagesOf.length > 0 && field("القرية / الحي الفرعي",
        <select style={input} value={f.village_id}
          onChange={e => set("village_id", e.target.value)}>
          <option value="">—</option>
          {villagesOf.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
        </select>)}
      {!accountPhone && field("رقم هاتفك وواتساب *",
        <input style={input} dir="ltr" inputMode="tel" value={f.phone}
          onChange={e => set("phone", e.target.value)}
          placeholder="+963 9xx xxx xxx أو أي رقم دولي" />)}
      {field("شعار قصير",
        <input style={input} value={f.tagline}
          onChange={e => set("tagline", e.target.value)}
          placeholder="مثال: شغل نظيف وضمان سنة" />)}
      {field("نبذة عن عملك",
        <textarea style={{ ...input, minHeight: 76, resize: "vertical" }} value={f.description}
          onChange={e => set("description", e.target.value)}
          placeholder="ماذا تعمل، وأين، وما يميزك؟" />)}
      <div>
        <label style={label}>📷 صور شغلك</label>
        <WorkPhotosEditor DC={DC} userId={authUser.id}
          onChange={(urls, busy) => { setPhotos(urls); setPhotosBusy(busy); }} />
      </div>
      <div>
        <label style={label}>معاينة بطاقتك</label>
        <ProfessionalCard DC={DC} clickable={false} p={{ name: accountName || "اسمك هنا",
          specialties: f.specialties, city: f.city, district: f.district,
          phone, whatsapp: phone, tagline: f.tagline, description: f.description,
          photos }} />
      </div>
      {error && <div style={{ fontSize: 13, fontWeight: 800, color: "#B3261E",
        background: dark ? "rgba(179,38,30,.14)" : "#FDECEA", borderRadius: 12,
        padding: "10px 12px" }}>{error}</div>}
      <div style={{ display: "flex", gap: 10 }}>
        <button onClick={submit} disabled={busy} style={{ flex: 1, border: "none",
          borderRadius: 9, padding: "12px", cursor: busy ? "default" : "pointer",
          fontFamily: "inherit", fontSize: 14, fontWeight: 800, color: "#fff",
          opacity: busy ? .6 : 1, background: DC?.primaryStrong || "#0B5C43",
          transition: "all 0.2s" }}>
          {busy ? "جارٍ الإرسال…" : photosBusy ? "جارٍ رفع الصور…" : "أرسل طلب الانضمام"}
        </button>
        {onClose && <button onClick={onClose} style={{ border: `1px solid ${DC?.border || "#DCE6DF"}`,
          borderRadius: 9, padding: "12px 20px", cursor: "pointer", fontFamily: "inherit",
          fontSize: 14, fontWeight: 800, background: "none",
          color: DC?.text || "#17251D" }}>إلغاء</button>}
      </div>
    </div>
  );
}
