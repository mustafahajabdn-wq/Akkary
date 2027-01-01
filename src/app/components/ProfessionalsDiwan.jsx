import React, { useEffect, useRef, useState } from "react";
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
import {
  SPECIALTIES, SPEC_ICON, cleanSpecialties,
} from "../../shared/services/professionalSpecialties.js";
import {
  CARD_RATIO, alignment, detectCardCorners, targetFrameCorners, warpCard,
} from "../services/cardPhotoScan.js";

// حِرفتي — مهنيون معتمدون، بتصميم بسيط متوافق مع نقش الموقع الأساسي:
// أخضر الموقع وبطاقاته البيضاء وزواياه الدائرية وأزراره، بلا حركات زائدة.
const COLUMNS = "id,name,specialties,city,district,phone,whatsapp,description,tagline,photo_url";
// صور الأعمال (حتى 10): عمود photos قد لا يكون منفذاً بعد، فكل جلب
// يجرّبه أولاً ويرجع للأعمدة القديمة عند غيابه بلا كسر الصفحة.
const COLUMNS_PHOTOS = COLUMNS + ",photos";
// صورة الكرت الورقي المصوّرة: عمود card_photo_url قد لا يكون منفذاً
// بعد، فكل جلب يجرّبه ثم يرجع للأعمدة الأقدم بلا كسر الصفحة.
const COLUMNS_CARD = COLUMNS_PHOTOS + ",card_photo_url";
export const proPhotos = p => (Array.isArray(p?.photos) ? p.photos.filter(Boolean) : []);
export const proCardPhoto = p => p?.card_photo_url || "";
const missingPhotosColumn = e =>
  /photos|card_photo_url|schema cache|column/i.test(String(e?.message || e || ""));

export async function fetchProfessional(id) {
  if (!id) return null;
  let r = await supabase.from("professionals").select(COLUMNS_CARD)
    .eq("id", id).eq("status", "approved").maybeSingle();
  if (r.error) r = await supabase.from("professionals").select(COLUMNS_PHOTOS)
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
  let { data, error } = await build(COLUMNS_CARD);
  if (error) ({ data, error } = await build(COLUMNS_PHOTOS));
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
  const specs = cleanSpecialties(p.specialties).join("، ");
  const place = [p.district, p.city].filter(Boolean).join("، ");
  const msg = quote
    ? `السلام عليكم ${p.name}، أطلب عرض سعر لخدمة ${specs} في ${place}. هل يمكنك إرسال التفاصيل والتكلفة التقريبية؟`
    : `السلام عليكم ${p.name}، رأيت بطاقتك في حِرفتي بطابو أخضر (${specs} — ${place}) وأود الاستفسار عن خدمتك.`;
  return `https://wa.me/${waNumber(p)}?text=${encodeURIComponent(msg)}`;
};
const initials = n => String(n || "؟").trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("");

// كرت المهني مثل كرت إعلان العقار تماماً: معلومات فقط بلا أزرار اتصال،
// والضغط يفتح التفاصيل حيث الاتصال/واتساب/عرض السعر. (شريط علوي، مربع صورة،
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
  const specs = cleanSpecialties(p.specialties);
  const photos = proPhotos(p);
  const cardPhoto = proCardPhoto(p);
  const cover = cardPhoto || photos[0] || p.photo_url;
  const size = compact ? 104 : 130;
  const pro = DC.isDark ? PRO.darkMain : PRO.main;
  const proSoft = DC.isDark ? PRO.darkSoft : PRO.soft;
  return (
    <article dir="rtl" onClick={open} role={canOpen ? "link" : undefined}
      tabIndex={canOpen ? 0 : undefined} aria-label={canOpen ? `فتح بطاقة ${p.name}` : undefined}
      onKeyDown={canOpen ? e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } } : undefined}
      style={{ ...CC.listingCard(DC, true), border: `1px solid ${pro}`, marginBottom: 0,
        cursor: canOpen ? "pointer" : "default" }}>
      <div style={CC.listingTopBar(pro)} />
      {/* الارتفاع أدنى لا ثابت: كثرة الحرف (حتى 8) كانت تنضغط داخل
          الارتفاع الثابت فتتداخل مع الاسم وتُقص. البطاقة تتمدد عند
          الحاجة فقط، وسطر الحرف مقصوص لسطرين بعلامة … */}
      <div style={{ display: "flex", minHeight: size, overflow: "hidden" }}>
        <div style={{ width: size, minHeight: size, alignSelf: "stretch",
          background: proSoft, flexShrink: 0, position: "relative", overflow: "hidden" }}>
          {cover ? (
            <img src={cover} alt={p.name} style={{ width: "100%", height: "100%",
              objectFit: cardPhoto ? "contain" : "cover",
              position: "absolute", inset: 0 }} />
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
        <div style={{ ...CC.listingBody, justifyContent: "flex-start", gap: 3 }}>
          <div style={{ ...CC.listingTitle(DC), fontSize: 14, flexShrink: 0 }}>{p.name}</div>
          <div title={specs.join("، ")}
            style={{ ...CC.listingPrice(DC), color: pro, fontSize: 12.5,
              whiteSpace: "normal", lineHeight: 1.5, flexShrink: 0, minWidth: 0,
              overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical", textOverflow: "ellipsis" }}>
            {specs.map(s => `${SPEC_ICON[s] || "🛠️"} ${s}`).join(" · ") || "حرفة"}
          </div>
          {p.tagline && (
            <div style={{ display: "flex", minWidth: 0, flexShrink: 0 }}>
              <span style={{ ...CC.ownershipPill(DC), background: proSoft, color: pro,
                maxWidth: "100%", boxSizing: "border-box", whiteSpace: "nowrap",
                overflow: "hidden", textOverflow: "ellipsis" }}>✦ {p.tagline}</span>
            </div>)}
          <div style={{ ...CC.listingMetaRow, marginTop: "auto", flexShrink: 0, minWidth: 0 }}>
            <span style={{ ...CC.listingLocation(DC), minWidth: 0 }}>📍{place || "—"}</span>
          </div>
          {!compact && p.description && (
            <div style={{ fontSize: 11, lineHeight: 1.6, color: DC.text3, overflow: "hidden",
              flexShrink: 0, display: "-webkit-box", WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical", textOverflow: "ellipsis" }}>
              {p.description}
            </div>)}
        </div>
      </div>
    </article>
  );
}


// رفع صور الأعمال: نفس آلية صور الإعلانات تماماً (حاوية listing-images،
// ضغط JPEG بلا علامة مائية وبلا EXIF، رفع في الخلفية عند الاختيار).
// hasCardPhoto: صورة الكرت الورقي هي الواجهة إن وجدت، وصور الشغل
// معرض بعدها فتُوسم الأولى «الأولى»؛ بلا كرت فالأولى هي الغلاف.
function WorkPhotosEditor({ DC, userId, initial = [], onChange,
  hasCardPhoto = false }) {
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
        // المعاينة من JPEG المعالجة: معاينة HEIC الأصلية مكسورة في كروم.
        patch(item.id, { preview: URL.createObjectURL(processed) });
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
        {hasCardPhoto
          ? "حتى 10 صور من شغلك — صورة كرتك هي واجهة بطاقتك، وصور الشغل معرض بعدها في صفحتك."
          : "حتى 10 صور من شغلك — الأولى غلاف بطاقتك، وكلها تظهر في صفحتك."}
        {" "}تُرفع فور اختيارها، بلا علامة مائية.
      </div>
      {items.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {items.map((item, i) => (
            <div key={item.id} style={{ width: 86 }}>
              <div style={{ position: "relative", width: 86, height: 86, borderRadius: 12,
                overflow: "hidden", border: `1px solid ${DC?.border || "#DCE6DF"}` }}>
                {item.status === "error" ? (
                  <div style={{ width: "100%", height: "100%", display: "flex",
                    alignItems: "center", justifyContent: "center", fontSize: 26,
                    background: dark ? "rgba(179,38,30,.14)" : "#FDECEA" }}>⚠️</div>
                ) : (
                  <img src={item.preview} alt="" style={{ width: "100%", height: "100%",
                    objectFit: "cover", opacity: item.status === "done" ? 1 : .55 }} />)}
                {i === 0 && <span style={{ position: "absolute", bottom: 0, right: 0, left: 0,
                  textAlign: "center", background: PRO.main, color: "#fff",
                  fontSize: 10, fontWeight: 900, padding: "2px 0" }}>{hasCardPhoto ? "الأولى" : "الغلاف"}</span>}
                {item.status === "uploading" && (
                  <span style={{ position: "absolute", top: 4, right: 4, background: "rgba(0,0,0,.65)",
                    color: "#fff", borderRadius: 999, fontSize: 11, fontWeight: 900,
                    padding: "2px 8px" }}>{item.progress}٪</span>)}
              </div>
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
      {[...new Set([msg, ...items.filter(x => x.status === "error")
        .map(x => x.error)].filter(Boolean))].map(m => (
        <div key={m} style={{ fontSize: 12.5, fontWeight: 800, color: "#B3261E" }}>{m}</div>))}
    </div>
  );
}


// «📷 صوّر كرتك»: كاميرا حية داخل الصفحة بإطار بأبعاد الكرت
// (85×55) فوق البث، وكشف حواف مستمر — الإطار رمادي/أحمر ما دام
// الكرت غير محاذٍ، ويخضرّ عند المحاذاة وعندها فقط يُفعَّل الالتقاط
// (ويُلتقط تلقائياً بعد ثبات قصير). بعد الالتقاط/الاختيار: مزامنة
// حواف تلقائية + نقاط زوايا تُسحب يدوياً + تصحيح منظور ومعاينة.
// إن رُفضت الكاميرا الحية أو لم تُدعم: اختيار صورة/كاميرا النظام
// مع نفس مزامنة الحواف بعدها. HEIC عبر processImageFile الحالي.
function CardPhotoEditor({ DC, userId, initial = "", onChange }) {
  const dark = DC?.isDark;
  const [savedUrl, setSavedUrl] = useState(initial || "");
  const [stage, setStage] = useState("idle"); // idle|camera|edit
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [imgSrc, setImgSrc] = useState("");
  const [imgSize, setImgSize] = useState({ w: 4, h: 3 });
  const [corners, setCorners] = useState(null);
  const [detected, setDetected] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [aligned, setAligned] = useState(false);
  const [near, setNear] = useState(false);
  const [edgeOk, setEdgeOk] = useState([false, false, false, false]);
  const [liveCorners, setLiveCorners] = useState(null);
  const [videoSize, setVideoSize] = useState({ w: 16, h: 9 });
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const stableSinceRef = useRef(null);
  const capturedRef = useRef(false);
  const lastCornersRef = useRef(null);
  const sourceDataRef = useRef(null);
  const previewRef = useRef(null);
  const editBoxRef = useRef(null);
  const dragRef = useRef(null);

  useEffect(() => { onChange?.(savedUrl, busy || stage === "edit"); },
    [savedUrl, busy, stage]); // eslint-disable-line react-hooks/exhaustive-deps

  const stopCamera = () => {
    streamRef.current?.getTracks?.().forEach(t => t.stop());
    streamRef.current = null;
    stableSinceRef.current = null;
  };
  useEffect(() => () => { stopCamera(); }, []); // eslint-disable-line

  async function setupEdit(blob, presetCorners) {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve; img.onerror = reject; img.src = url;
    });
    const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(2, Math.round(img.naturalWidth * scale));
    const h = Math.max(2, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    canvas.getContext("2d").drawImage(img, 0, 0, w, h);
    sourceDataRef.current =
      canvas.getContext("2d").getImageData(0, 0, w, h);
    // الكشف على نسخة مصغرة أسرع على الهاتف.
    const dScale = Math.min(1, 480 / w);
    const dCanvas = document.createElement("canvas");
    dCanvas.width = Math.max(2, Math.round(w * dScale));
    dCanvas.height = Math.max(2, Math.round(h * dScale));
    dCanvas.getContext("2d").drawImage(canvas, 0, 0, dCanvas.width, dCanvas.height);
    const found = presetCorners || detectCardCorners(
      dCanvas.getContext("2d").getImageData(0, 0, dCanvas.width, dCanvas.height));
    setImgSrc(url); setImgSize({ w, h });
    setCorners(found || targetFrameCorners(w, h));
    setDetected(Boolean(found)); setZoom(100);
    setMsg(found
      ? "✅ زامنت الحواف تلقائياً — اسحب أي نقطة لضبطها إن لزم."
      : "لم ألتقط الحواف بوضوح — حرّك نقاط الإطار إلى زوايا كرتك.");
    setStage("edit");
  }

  async function pickFile(file) {
    if (!file) return;
    try {
      setBusy(true); setMsg("جارٍ تجهيز الصورة ومزامنة حوافها…");
      const processed = await processImageFile(file);
      await setupEdit(processed, null);
    } catch (e) {
      setMsg(e?.message || "تعذر قراءة الصورة");
    } finally { setBusy(false); }
  }

  async function startCamera() {
    setMsg("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setMsg("متصفحك لا يدعم الكاميرا الحية — اختر صورة كرتك أو صوّرها بكاميرا النظام.");
      return;
    }
    try {
      capturedRef.current = false;
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" },
          width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setStage("camera"); setAligned(false); setNear(false);
      setEdgeOk([false, false, false, false]); setLiveCorners(null);
    } catch {
      setMsg("تعذر فتح الكاميرا الحية (رفض أو غير متاحة) — اختر صورة كرتك أو صوّرها بكاميرا النظام، وأزامن حوافها بعدها.");
    }
  }

  // ربط البث وكشف الحواف المستمر أثناء مرحلة الكاميرا.
  useEffect(() => {
    if (stage !== "camera") return;
    const video = videoRef.current;
    if (video && streamRef.current) {
      video.srcObject = streamRef.current;
      video.play?.().catch(() => {});
    }
    const canvas = document.createElement("canvas");
    const timer = setInterval(() => {
      const v = videoRef.current;
      if (!v || v.readyState < 2 || !v.videoWidth || capturedRef.current) return;
      setVideoSize(s => (s.w === v.videoWidth && s.h === v.videoHeight)
        ? s : { w: v.videoWidth, h: v.videoHeight });
      const scale = 320 / v.videoWidth;
      canvas.width = 320;
      canvas.height = Math.max(2, Math.round(v.videoHeight * scale));
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
      let found = null;
      try {
        found = detectCardCorners(
          ctx.getImageData(0, 0, canvas.width, canvas.height));
      } catch { found = null; }
      // تنعيم اهتزاز الكشف بين الإطارات: متوسط مع السابق إن قرب،
      // فلا يومض الإطار أخضر/أحمر بيد مهتزّة قليلاً.
      const prev = lastCornersRef.current;
      if (found && prev && found.every((c, i) =>
        Math.hypot(c.x - prev[i].x, c.y - prev[i].y) < 0.08))
        found = found.map((c, i) => ({ x: (c.x + prev[i].x) / 2,
          y: (c.y + prev[i].y) / 2 }));
      lastCornersRef.current = found;
      setLiveCorners(found);
      const target = targetFrameCorners(v.videoWidth, v.videoHeight);
      const result = alignment(found, target);
      setAligned(result.aligned); setNear(result.near);
      setEdgeOk(result.edges);
      if (result.aligned) {
        if (!stableSinceRef.current) stableSinceRef.current = Date.now();
        // التقاط تلقائي بعد ثبات المحاذاة ~0.45 ثانية.
        if (Date.now() - stableSinceRef.current >= 450) capture();
      } else {
        stableSinceRef.current = null;
      }
    }, 120);
    return () => clearInterval(timer);
  }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps

  async function capture() {
    const v = videoRef.current;
    if (!v?.videoWidth || capturedRef.current) return;
    capturedRef.current = true;
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth; canvas.height = v.videoHeight;
    canvas.getContext("2d").drawImage(v, 0, 0);
    const preset = lastCornersRef.current;
    stopCamera();
    try {
      setBusy(true);
      const blob = await new Promise(r => canvas.toBlob(r, "image/jpeg", 0.95));
      const processed = await processImageFile(
        new File([blob], "card.jpg", { type: "image/jpeg" }));
      await setupEdit(processed, preset);
    } catch (e) {
      setMsg(e?.message || "تعذر الالتقاط");
      setStage("idle");
    } finally { setBusy(false); }
  }

  // معاينة تصحيح المنظور عند تحريك النقاط.
  useEffect(() => {
    if (stage !== "edit" || !corners || !sourceDataRef.current) return;
    const timer = setTimeout(() => {
      const out = warpCard(sourceDataRef.current, corners, 510,
        Math.round(510 / CARD_RATIO));
      const canvas = previewRef.current;
      if (!out || !canvas) return;
      canvas.width = out.width; canvas.height = out.height;
      canvas.getContext("2d").putImageData(
        new ImageData(out.data, out.width, out.height), 0, 0);
    }, 90);
    return () => clearTimeout(timer);
  }, [stage, corners]);

  function pointerPos(e) {
    const rect = editBoxRef.current?.getBoundingClientRect();
    if (!rect) return null;
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
    };
  }
  function onPointerMove(e) {
    const drag = dragRef.current;
    if (!drag || !corners) return;
    const pos = pointerPos(e);
    if (!pos) return;
    if (drag.index >= 0) {
      setCorners(corners.map((c, i) => i === drag.index ? pos : c));
    } else {
      const dx = pos.x - drag.start.x, dy = pos.y - drag.start.y;
      setCorners(drag.orig.map(c => ({
        x: Math.min(1, Math.max(0, c.x + dx)),
        y: Math.min(1, Math.max(0, c.y + dy)),
      })));
    }
  }
  function applyZoom(value) {
    const factor = value / zoom;
    setZoom(value);
    if (!corners || factor === 1) return;
    const cx = corners.reduce((a, c) => a + c.x, 0) / 4;
    const cy = corners.reduce((a, c) => a + c.y, 0) / 4;
    setCorners(corners.map(c => ({
      x: Math.min(1, Math.max(0, cx + (c.x - cx) * factor)),
      y: Math.min(1, Math.max(0, cy + (c.y - cy) * factor)),
    })));
  }

  async function saveCard() {
    if (!corners || !sourceDataRef.current || busy) return;
    try {
      setBusy(true); setMsg("جارٍ حفظ صورة كرتك…");
      const out = warpCard(sourceDataRef.current, corners);
      if (!out) throw new Error("تعذر تصحيح منظور الكرت");
      const canvas = document.createElement("canvas");
      canvas.width = out.width; canvas.height = out.height;
      canvas.getContext("2d").putImageData(
        new ImageData(out.data, out.width, out.height), 0, 0);
      const blob = await new Promise(r => canvas.toBlob(r, "image/jpeg", 0.9));
      const file = new File([blob], `card-${Date.now()}.jpg`,
        { type: "image/jpeg" });
      const url = await uploadListingImageReliable(
        listingImagePath(userId, "hirfti-card", file), file, {
          getToken: async () =>
            (await supabase.auth.getSession()).data?.session?.access_token || null,
        });
      setSavedUrl(url); setStage("idle");
      setMsg("✅ صورة كرتك جاهزة — اضغط حفظ بالأسفل لتثبيتها على بطاقتك.");
    } catch (e) {
      setMsg(e?.message || "تعذر حفظ صورة الكرت");
    } finally { setBusy(false); }
  }

  const btn = (bg, color = "#fff") => ({
    border: "none", borderRadius: 9, padding: "11px 14px", cursor: "pointer",
    fontFamily: "inherit", fontSize: 13.5, fontWeight: 800, background: bg, color });
  const ghostBtn = { ...btn(dark ? "rgba(255,255,255,.08)" : "#EEF3F0",
    DC?.text || "#17251D"), border: `1px solid ${DC?.border || "#DCE6DF"}` };
  const frame = targetFrameCorners(videoSize.w, videoSize.h);
  const frameColor = aligned ? "#16A34A" : "#DC2626";
  const pct = c => `${c.x * 100},${c.y * 100}`;

  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div style={{ fontSize: 12, color: DC?.text3 || "#6B7A70", lineHeight: 1.8 }}>
        عندك كرت ورقي؟ صوّره داخل الإطار بأبعاد الكرت (85×55) —
        ما يلتقط إلا لما يصير الإطار أخضر عند محاذاة الحواف،
        وتصير صورة كرتك واجهة بطاقتك.
      </div>

      {stage === "idle" && savedUrl && (
        <div>
          <img src={savedUrl} alt="صورة كرتك" style={{ width: "100%",
            aspectRatio: "85 / 55", objectFit: "cover", borderRadius: 12,
            border: `1px solid ${DC?.border || "#DCE6DF"}` }} />
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button type="button" style={{ ...btn(PRO.main), flex: 1 }}
              onClick={startCamera}>📷 صوّر كرتك من جديد</button>
            <button type="button" style={{ ...ghostBtn, color: "#B3261E" }}
              onClick={() => { setSavedUrl("");
                setMsg("حُذفت صورة الكرت — تصير أول صورة شغل غلاف بطاقتك (أو الكرت المصمم إن لا صور) بعد الحفظ بالأسفل."); }}>
              🗑 حذف صورة الكرت</button>
          </div>
        </div>)}

      {stage === "idle" && !savedUrl && (
        <div style={{ display: "grid", gap: 8 }}>
          {/* إطار إرشادي بأبعاد الكرت قبل فتح الكاميرا */}
          <div style={{ aspectRatio: "85 / 55", borderRadius: 12,
            border: `2px dashed ${dark ? PRO.darkMain : PRO.main}`,
            background: dark ? PRO.darkSoft : PRO.soft, display: "flex",
            alignItems: "center", justifyContent: "center", fontSize: 30 }}>🪪</div>
          <button type="button" style={btn(PRO.main)} onClick={startCamera}>
            📷 صوّر كرتك
          </button>
          <div style={{ display: "flex", gap: 8 }}>
            <label style={{ ...ghostBtn, flex: 1, textAlign: "center" }}>
              📸 كاميرا النظام
              <input type="file" accept={IMAGE_ACCEPT_ATTR} capture="environment"
                hidden onChange={e => { pickFile(e.target.files?.[0]);
                  e.target.value = ""; }} />
            </label>
            <label style={{ ...ghostBtn, flex: 1, textAlign: "center" }}>
              🖼 اختر صورة كرت
              <input type="file" accept={IMAGE_ACCEPT_ATTR} hidden
                onChange={e => { pickFile(e.target.files?.[0]);
                  e.target.value = ""; }} />
            </label>
          </div>
        </div>)}

      {stage === "camera" && (
        <div style={{ display: "grid", gap: 8 }}>
          <div style={{ position: "relative", borderRadius: 14, overflow: "hidden",
            background: "#000", aspectRatio: `${videoSize.w} / ${videoSize.h}` }}>
            <video ref={videoRef} autoPlay playsInline muted
              style={{ width: "100%", height: "100%", objectFit: "fill",
                display: "block" }} />
            <svg viewBox="0 0 100 100" preserveAspectRatio="none"
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%",
                pointerEvents: "none" }}>
              {liveCorners && (
                <polygon points={liveCorners.map(pct).join(" ")}
                  fill="rgba(255,255,255,0.08)" stroke="#FACC15"
                  strokeWidth="0.7" vectorEffect="non-scaling-stroke" />)}
              {frame.map((c, i) => {
                const n = frame[(i + 1) % 4];
                return <line key={i} x1={c.x * 100} y1={c.y * 100}
                  x2={n.x * 100} y2={n.y * 100}
                  stroke={aligned || edgeOk[i] ? "#16A34A"
                    : near ? "#FACC15" : "#DC2626"}
                  strokeWidth="1.4"
                  strokeDasharray={aligned || edgeOk[i] ? "0" : "3 2"}
                  vectorEffect="non-scaling-stroke" />;
              })}
            </svg>
            {frame.map((c, i) => (
              <span key={i} style={{ position: "absolute",
                left: `${c.x * 100}%`, top: `${c.y * 100}%`,
                transform: "translate(-50%,-50%)", width: 22, height: 22,
                borderRadius: "50%", border: `3px solid ${frameColor}`,
                background: aligned ? "#16A34A" : "transparent",
                pointerEvents: "none" }} />))}
            <div style={{ position: "absolute", bottom: 8, right: 0, left: 0,
              textAlign: "center", pointerEvents: "none" }}>
              <span style={{ background: aligned ? "#16A34A" : "rgba(0,0,0,.65)",
                color: "#fff", borderRadius: 999, padding: "5px 14px",
                fontSize: 13, fontWeight: 900 }}>
                {aligned ? "✅ محاذٍ — جارٍ الالتقاط…"
                  : near ? "قريب جداً — ثبّت يدك أو التقط الآن"
                  : "حرّك الكرت حتى تحاذي حوافه الإطار"}
              </span>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" disabled={(!aligned && !near) || busy}
              onClick={capture}
              style={{ ...btn(aligned || near ? "#16A34A" : "#9CA3AF"), flex: 1,
                opacity: aligned || near ? 1 : .65,
                cursor: aligned || near ? "pointer" : "not-allowed" }}>
              📸 التقط {aligned || near ? "" : "(ينتظر اقتراب الكرت)"}
            </button>
            <button type="button" style={ghostBtn}
              onClick={() => { stopCamera(); setStage("idle"); }}>إلغاء</button>
          </div>
        </div>)}

      {stage === "edit" && corners && (
        <div style={{ display: "grid", gap: 8 }}>
          <div ref={editBoxRef}
            onPointerMove={onPointerMove}
            onPointerUp={() => { dragRef.current = null; }}
            onPointerCancel={() => { dragRef.current = null; }}
            style={{ position: "relative", margin: "0 auto", width: "100%",
              maxWidth: imgSize.w >= imgSize.h ? "100%" : 340,
              aspectRatio: `${imgSize.w} / ${imgSize.h}`,
              borderRadius: 12, overflow: "hidden", touchAction: "none",
              background: "#000" }}>
            <img src={imgSrc} alt="صورة كرتك" draggable={false}
              style={{ width: "100%", height: "100%", objectFit: "fill",
                display: "block", userSelect: "none" }} />
            <svg viewBox="0 0 100 100" preserveAspectRatio="none"
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
              <polygon points={corners.map(pct).join(" ")}
                fill="rgba(22,163,74,0.10)"
                stroke={detected ? "#16A34A" : PRO.main} strokeWidth="1"
                vectorEffect="non-scaling-stroke"
                style={{ cursor: "move" }}
                onPointerDown={e => { const pos = pointerPos(e);
                  if (pos) dragRef.current =
                    { index: -1, start: pos, orig: corners }; }} />
            </svg>
            {corners.map((c, i) => (
              <button key={i} type="button" aria-label={`زاوية الكرت ${i + 1}`}
                onPointerDown={e => { e.preventDefault();
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  dragRef.current = { index: i }; }}
                style={{ position: "absolute", left: `${c.x * 100}%`,
                  top: `${c.y * 100}%`, transform: "translate(-50%,-50%)",
                  width: 30, height: 30, borderRadius: "50%",
                  border: "3px solid #16A34A", background: "rgba(255,255,255,.9)",
                  cursor: "grab", touchAction: "none", padding: 0 }} />))}
          </div>
          <label style={{ fontSize: 12.5, fontWeight: 800,
            color: DC?.text || "#17251D" }}>
            تكبير الإطار
            <input type="range" min="70" max="115" value={zoom}
              onChange={e => applyZoom(Number(e.target.value))}
              style={{ width: "100%" }} />
          </label>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" style={{ ...ghostBtn, flex: 1 }}
              onClick={() => {
                const d = sourceDataRef.current;
                if (!d) return;
                const scale = Math.min(1, 480 / d.width);
                const c = document.createElement("canvas");
                c.width = Math.round(d.width * scale);
                c.height = Math.round(d.height * scale);
                const full = document.createElement("canvas");
                full.width = d.width; full.height = d.height;
                full.getContext("2d").putImageData(
                  new ImageData(d.data, d.width, d.height), 0, 0);
                c.getContext("2d").drawImage(full, 0, 0, c.width, c.height);
                const found = detectCardCorners(c.getContext("2d")
                  .getImageData(0, 0, c.width, c.height));
                if (found) { setCorners(found); setDetected(true); setZoom(100);
                  setMsg("✅ زامنت الحواف تلقائياً."); }
                else setMsg("لم ألتقط الحواف بوضوح — اضبط النقاط يدوياً.");
              }}>🎯 مزامنة الحواف</button>
            <button type="button" style={{ ...ghostBtn, flex: 1 }}
              onClick={() => { setCorners(targetFrameCorners(imgSize.w, imgSize.h));
                setDetected(false); setZoom(100); }}>
              ▭ إطار قص يدوي</button>
          </div>
          <div>
            <div style={{ fontSize: 12.5, fontWeight: 800, marginBottom: 5,
              color: DC?.text || "#17251D" }}>معاينة كرتك بعد تصحيح المنظور</div>
            <canvas ref={previewRef} style={{ width: "100%",
              aspectRatio: "85 / 55", borderRadius: 12, display: "block",
              border: `1px solid ${DC?.border || "#DCE6DF"}` }} />
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" disabled={busy} onClick={saveCard}
              style={{ ...btn("#16A34A"), flex: 1, opacity: busy ? .6 : 1 }}>
              {busy ? "جارٍ الحفظ…" : "✅ اعتماد صورة الكرت"}</button>
            <button type="button" style={ghostBtn}
              onClick={() => setStage("idle")}>إلغاء</button>
          </div>
        </div>)}

      {msg && <div style={{ fontSize: 12.5, fontWeight: 800, lineHeight: 1.8,
        color: msg.startsWith("✅") ? "#0B5C43" : "#B3261E" }}>{msg}</div>}
    </div>
  );
}

// «جهّز بيتك» داخل الإعلان: حرفيو منطقته، ويختفي بلا مهنيين.
export function CraftsmenSection({ item, DC }) {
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
      </div>
    </section>
  );
}

// الانضمام: نموذج واحد بسيط. الاسم والرقم من الحساب نفسه بلا إدخال؛
// إن لم يوجد رقم بالحساب يُطلب رقم واحد فقط (أي صيغة دولية).
export function JoinDiwanForm({ DC, user }) {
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
    // getSession وحده يحسم أول مرة: حدث INITIAL_SESSION قد يصل بجلسة
    // فارغة قبل استعادة الجلسة المحفوظة، فيومض طلب الدخول لحظياً.
    supabase.auth.getSession()
      .then(({ data }) => apply(data?.session))
      .catch(() => apply(null));
    const { data: sub } = supabase.auth.onAuthStateChange(
      (event, session) => { if (event !== "INITIAL_SESSION") apply(session); });
    return () => { on = false; sub?.subscription?.unsubscribe?.(); };
  }, []);
  useEffect(() => { let on = true;
    if (!authUser?.id) { setProfile(null); setMine(undefined); return; }
    // حساب جديد/متبدل: لا كرت قديم ولا نموذج قبل جلب كرت صاحبه.
    setProfile(null); setMine(undefined);
    supabase.from("profiles").select("name,phone").eq("id", authUser.id)
      .maybeSingle()
      .then(({ data }) => { if (on) setProfile(data || null); })
      .catch(() => {});
    (async () => {
      let r = await supabase.from("professionals").select(COLUMNS_CARD + ",status")
        .eq("user_id", authUser.id).limit(1);
      if (r.error) r = await supabase.from("professionals").select(COLUMNS_PHOTOS + ",status")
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
  const [cardPhoto, setCardPhoto] = useState("");
  const [cardBusy, setCardBusy] = useState(false);
  const [myCardPhoto, setMyCardPhoto] = useState(null);
  const [myCardBusy, setMyCardBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editBusy, setEditBusy] = useState(false);
  const [editMsg, setEditMsg] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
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
  const phone = editing ? f.phone.trim() : (accountPhone || f.phone.trim());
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
  // مسجل وجلب كرته لم يكتمل: تحقق فقط — لا نموذج انضمام يومض
  // لجزء من الثانية قبل ظهور «كرتي» لمن له كرت أصلاً.
  if (authUser?.id && mine === undefined) return (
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
    if (photosBusy || cardBusy)
      return setError("انتظر انتهاء رفع الصور أو اعتماد صورة الكرت ثم أرسل");
    if (digits.length < 7 || digits.length > 15)
      return setError("أدخل رقم هاتف صحيحاً بصيغة دولية، مثال: +9639xxxxxxxx أو +49xxxxxxxxx");
    try {
      setBusy(true); setError("");
      const { data: mine } = await supabase.from("professionals")
        .select("id,status").eq("user_id", authUser.id).limit(1);
      if (mine?.length)
        throw new Error("لديك بطاقة أو طلب أصلاً — عدّلها أو احذفها من «كرتي»");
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
        ...(cardPhoto ? { card_photo_url: cardPhoto } : {}),
      };
      let { error: err } = await supabase.from("professionals").insert(payload);
      if (err && (photos.length || cardPhoto) && missingPhotosColumn(err)) {
        // عمود الصور/صورة الكرت غير مفعّل بعد: يُرسل الطلب بدونهما مع
        // تنبيه واضح، ولا يضيع الطلب كله بسبب الصور.
        const { photos: _drop, card_photo_url: _dropCard, ...rest } = payload;
        ({ error: err } = await supabase.from("professionals").insert(rest));
        if (!err) setPhotosWarn(
          "وصل طلبك، لكن صورك لم تُحفظ بعد — حفظ الصور يحتاج تفعيلاً من الإدارة، أضفها من «كرتي» بعد التفعيل.");
      }
      if (err) throw new Error(/duplicate|unique/i.test(err.message || "")
        ? "لديك بطاقة أو طلب أصلاً — عدّلها أو احذفها من «كرتي»"
        : "تعذر إرسال الطلب، حاول مجدداً");
      setDone(true);
    } catch (e) { setError(e.message || "تعذر إرسال الطلب"); }
    finally { setBusy(false); }
  }

  function openEdit() {
    const city = loc.cities.find(c => c.name === mine.city);
    const district = loc.districts.find(d => d.name === mine.district
      && (!city || String(d.city_id) === String(city.id)));
    setF({ specialties: cleanSpecialties(mine.specialties),
      city_id: city ? String(city.id) : "", city: mine.city || "",
      district_id: district ? String(district.id) : "",
      district: mine.district || "", village_id: "",
      phone: mine.whatsapp || mine.phone || accountPhone || "",
      tagline: mine.tagline || "", description: mine.description || "" });
    setEditMsg(""); setEditing(true);
  }

  async function saveEdit() {
    const digits = phone.replace(/\D/g, "");
    if (!f.specialties.length) return setEditMsg("اختر حرفة واحدة على الأقل");
    if (!f.city) return setEditMsg("اختر مدينتك");
    if (digits.length < 7 || digits.length > 15)
      return setEditMsg("أدخل رقم هاتف صحيحاً بصيغة دولية، مثال: +9639xxxxxxxx");
    try {
      setEditBusy(true); setEditMsg("");
      const patch = {
        specialties: [...new Set(f.specialties)], city: f.city,
        district: f.district || null,
        city_id: f.city_id ? Number(f.city_id) : null,
        district_id: f.district_id ? Number(f.district_id) : null,
        village_id: f.village_id ? Number(f.village_id) : null,
        phone, whatsapp: phone,
        tagline: f.tagline.trim() || null,
        description: f.description.trim() || null,
        updated_at: new Date().toISOString(),
      };
      const { data, error: err } = await supabase.from("professionals")
        .update(patch).eq("user_id", authUser.id).select("id");
      if (err || !data?.length) throw new Error(
        "تعديل الكرت يحتاج تفعيلاً من الإدارة أولاً — بياناتك كما هي، عاود بعد التفعيل.");
      setMine(m => ({ ...m, ...patch }));
      setEditing(false);
      setEditMsg("✅ حُفظ تعديل كرتك");
    } catch (e) { setEditMsg(e.message || "تعذر حفظ التعديل"); }
    finally { setEditBusy(false); }
  }

  async function deleteMine() {
    if (!window.confirm(
      "حذف كرتك نهائياً؟ يختفي من حِرفتي ومن بجانب الإعلانات، ولا يمكن التراجع."))
      return;
    try {
      setDeleteBusy(true); setEditMsg("");
      const { data, error: err } = await supabase.from("professionals")
        .delete().eq("user_id", authUser.id).select("id");
      if (err || !data?.length) throw new Error(
        "حذف الكرت يحتاج تفعيلاً من الإدارة أولاً — كرتك كما هو، عاود بعد التفعيل.");
      setMine(null); setEditing(false); setDone(false);
      setMyPhotos(null); setMyCardPhoto(null);
      setF({ specialties: [], city_id: "", city: "", district_id: "",
        district: "", village_id: "", phone: "", tagline: "", description: "" });
    } catch (e) { setEditMsg(e.message || "تعذر حذف الكرت"); }
    finally { setDeleteBusy(false); }
  }

  async function saveMyPhotos() {
    if (myPhotosBusy || myCardBusy)
      return setPhotosMsg("انتظر انتهاء رفع الصور أو اعتماد صورة الكرت");
    try {
      setSavingPhotos(true); setPhotosMsg("");
      const nextPhotos = myPhotos ?? proPhotos(mine);
      const nextCard = myCardPhoto ?? proCardPhoto(mine);
      let { data, error: err } = await supabase.from("professionals")
        .update({ photos: nextPhotos, card_photo_url: nextCard || null,
          updated_at: new Date().toISOString() })
        .eq("user_id", authUser.id).select("id");
      if (err && missingPhotosColumn(err)) {
        // عمود صورة الكرت غير مفعّل بعد: احفظ صور الشغل وحدها ونبّه.
        ({ data, error: err } = await supabase.from("professionals")
          .update({ photos: nextPhotos, updated_at: new Date().toISOString() })
          .eq("user_id", authUser.id).select("id"));
        if (!err && data?.length) {
          setMine(m => ({ ...m, photos: nextPhotos }));
          setPhotosMsg("✅ حُفظت صور شغلك — صورة الكرت تحتاج تفعيلاً من الإدارة أولاً.");
          return;
        }
      }
      if (err || !data?.length) throw new Error(
        "حفظ الصور يحتاج تفعيلاً من الإدارة أولاً — صورك مرفوعة، عاود الحفظ بعد التفعيل.");
      setMine(m => ({ ...m, photos: nextPhotos, card_photo_url: nextCard }));
      setPhotosMsg("✅ حُفظت صور شغلك وصورة كرتك");
    } catch (e) { setPhotosMsg(e.message || "تعذر حفظ الصور"); }
    finally { setSavingPhotos(false); }
  }

  const cardFields = (<>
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
      {(editing || !accountPhone) && field("رقم هاتفك وواتساب *",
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
  </>);

  if (mine) return (
    <div style={{ display: "grid", gap: 12 }}>
      {heading("كرتي",
        mine.status === "approved"
          ? "✅ معتمدة وظاهرة — هكذا يرى الزبائن بطاقتك في حِرفتي وبجانب إعلانات منطقتك."
          : mine.status === "hidden"
            ? "🙈 مخفية — تواصل مع الدعم"
            : "⏳ بانتظار الاعتماد — هكذا ستظهر بطاقتك للزبائن بعد اعتماد الإدارة.")}
      <ProfessionalCard DC={DC} p={{ ...mine,
        card_photo_url: myCardPhoto ?? proCardPhoto(mine),
        photos: myPhotos ?? proPhotos(mine) }} clickable={false} />
      {!editing && (
        <button onClick={openEdit} style={{ width: "100%", borderRadius: 9,
          padding: "11px", cursor: "pointer", fontFamily: "inherit",
          fontSize: 13.5, fontWeight: 800, color: PRO.main,
          border: `1px solid ${PRO.main}`,
          background: dark ? "rgba(224,163,184,.10)" : PRO.soft }}>
          ✏️ عدّل كرتي</button>)}
      {editing && (
        <div style={{ display: "grid", gap: 12 }}>
          <div style={{ fontSize: 13, lineHeight: 1.9,
            color: DC?.text3 || "#6B7A70",
            background: dark ? "rgba(255,255,255,0.06)" : "#F4F8F5",
            borderRadius: 12, padding: "10px 12px" }}>
            👤 <b style={{ color: DC?.text || "#17251D" }}>{accountName || mine.name}</b>
            <div style={{ fontSize: 12 }}>
              اسمك من حسابك. عدّل حرفتك ومدينتك وحيّك ورقمك وشعارك ونبذتك،
              وحالة كرتك تبقى كما هي.</div>
          </div>
          {cardFields}
          <div>
            <label style={label}>معاينة بطاقتك بعد التعديل</label>
            <ProfessionalCard DC={DC} clickable={false} p={{ ...mine,
              specialties: f.specialties, city: f.city, district: f.district,
              phone, whatsapp: phone, tagline: f.tagline,
              description: f.description,
              card_photo_url: myCardPhoto ?? proCardPhoto(mine),
              photos: myPhotos ?? proPhotos(mine) }} />
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button onClick={saveEdit} disabled={editBusy} style={{ flex: 1,
              border: "none", borderRadius: 9, padding: "12px",
              cursor: editBusy ? "default" : "pointer", fontFamily: "inherit",
              fontSize: 14, fontWeight: 800, color: "#fff",
              opacity: editBusy ? .6 : 1,
              background: DC?.primaryStrong || "#0B5C43" }}>
              {editBusy ? "جارٍ الحفظ…" : "✅ احفظ التعديل"}</button>
            <button onClick={() => { setEditing(false); setEditMsg(""); }}
              disabled={editBusy} style={{ borderRadius: 9, padding: "12px 18px",
                cursor: "pointer", fontFamily: "inherit", fontSize: 13.5,
                fontWeight: 800, color: DC?.text || "#17251D",
                border: `1px solid ${DC?.border || "#DCE6DF"}`,
                background: DC?.white || (dark ? "#16241B" : "#fff") }}>
              إلغاء</button>
          </div>
        </div>)}
      {editMsg && <div style={{ fontSize: 12.5, fontWeight: 800,
        color: editMsg.startsWith("✅") ? "#0B5C43" : "#B3261E" }}>{editMsg}</div>}
      <div>
        <label style={label}>🪪 صورة كرتك الورقي</label>
        <CardPhotoEditor DC={DC} userId={authUser.id}
          initial={proCardPhoto(mine)}
          onChange={(url, busy) => { setMyCardPhoto(url); setMyCardBusy(busy); }} />
      </div>
      <div>
        <label style={label}>📷 صور شغلك</label>
        <WorkPhotosEditor DC={DC} userId={authUser.id} initial={proPhotos(mine)}
          hasCardPhoto={Boolean(myCardPhoto ?? proCardPhoto(mine))}
          onChange={(urls, busy) => { setMyPhotos(urls); setMyPhotosBusy(busy); }} />
        <button onClick={saveMyPhotos}
          disabled={savingPhotos || myPhotosBusy || myCardBusy}
          style={{ width: "100%", border: "none", borderRadius: 9, padding: "11px",
            marginTop: 10, cursor: "pointer", fontFamily: "inherit", fontSize: 13.5,
            fontWeight: 800, color: "#fff",
            opacity: savingPhotos || myPhotosBusy || myCardBusy ? .6 : 1,
            background: DC?.primaryStrong || "#0B5C43" }}>
          {myPhotosBusy || myCardBusy ? "جارٍ رفع الصور…"
            : savingPhotos ? "جارٍ الحفظ…" : "حفظ الصور وصورة الكرت"}
        </button>
        {photosMsg && <div style={{ fontSize: 12.5, fontWeight: 800, marginTop: 8,
          color: photosMsg.startsWith("✅") ? "#0B5C43" : "#B3261E" }}>{photosMsg}</div>}
      </div>
      <button onClick={deleteMine} disabled={deleteBusy} style={{ width: "100%",
        borderRadius: 9, padding: "11px", cursor: deleteBusy ? "default" : "pointer",
        fontFamily: "inherit", fontSize: 13.5, fontWeight: 800, color: "#B3261E",
        border: "1px solid #B3261E", opacity: deleteBusy ? .6 : 1,
        background: dark ? "rgba(179,38,30,.10)" : "#FDECEA" }}>
        {deleteBusy ? "جارٍ الحذف…" : "🗑 احذف كرتي"}</button>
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
      {cardFields}
      <div>
        <label style={label}>🪪 صورة كرتك الورقي</label>
        <CardPhotoEditor DC={DC} userId={authUser.id}
          onChange={(url, busy) => { setCardPhoto(url); setCardBusy(busy); }} />
      </div>
      <div>
        <label style={label}>📷 صور شغلك</label>
        <WorkPhotosEditor DC={DC} userId={authUser.id}
          hasCardPhoto={Boolean(cardPhoto)}
          onChange={(urls, busy) => { setPhotos(urls); setPhotosBusy(busy); }} />
      </div>
      <div>
        <label style={label}>معاينة بطاقتك</label>
        <ProfessionalCard DC={DC} clickable={false} p={{ name: accountName || "اسمك هنا",
          specialties: f.specialties, city: f.city, district: f.district,
          phone, whatsapp: phone, tagline: f.tagline, description: f.description,
          card_photo_url: cardPhoto, photos }} />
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
          {busy ? "جارٍ الإرسال…" : photosBusy || cardBusy
            ? "جارٍ رفع الصور…" : "أرسل طلب الانضمام"}
        </button>
      </div>
    </div>
  );
}
