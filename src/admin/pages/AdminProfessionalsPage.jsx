import React from "react";
import { adminDelete, adminGet, adminPatch, adminPost } from "../services/adminApi.js";
import { fetchLocationsAdminData } from "../services/locationsAdminService.js";
import {
  SPECIALTIES, SPEC_ICON, OTHER_SPECIALTY, cleanCustomSpecialty,
  customSpecialtyOf, proSpecialties, specIcon, specialtiesForForm,
  encodeCustomInSpecialties,
} from "../../shared/services/professionalSpecialties.js";
import {
  proGallery, galleryPayload, galleryPayloadLegacy,
} from "../../shared/services/professionalGallery.js";
import { resolveProLocation }
  from "../../shared/services/professionalLocation.js";

// المهنيون — حِرفتي العام (مصطفى 2027-01-01): المعتمد يظهر عاماً
// في /professionals وبجانب إعلانات منطقته. كرت عمل احترافي
// يتولد من الحقول مباشرة. الاسم = اسم الحساب عند الربط (لا اسم ثانٍ)،
// والمدينة/المنطقة/الحي من جداول المواقع بقاعدة البيانات لا كتابة حرة.
const STATUS = { pending: "⏳ بانتظار الاعتماد", approved: "✅ معتمد", hidden: "🙈 مخفي" };
const SOURCE = { admin: "إدارة", self: "ذاتي", import: "استيراد" };
const THEMES = {
  emerald: { label:"زمردي", bg:"linear-gradient(135deg,#064E3B,#0F766E 55%,#14B8A6)", stops:["#064E3B","#14B8A6"], accent:"#F59E0B", chip:"rgba(255,255,255,.16)" },
  navy:    { label:"كحلي",  bg:"linear-gradient(135deg,#0B1F3A,#1E3A5F 55%,#2563EB)", stops:["#0B1F3A","#2563EB"], accent:"#38BDF8", chip:"rgba(255,255,255,.14)" },
  burgundy:{ label:"عنابي", bg:"linear-gradient(135deg,#3B0A1E,#7F1D3D 55%,#BE3455)", stops:["#3B0A1E","#BE3455"], accent:"#FBBF24", chip:"rgba(255,255,255,.15)" },
  graphite:{ label:"غرافيت",bg:"linear-gradient(135deg,#111827,#374151 55%,#6B7280)", stops:["#111827","#6B7280"], accent:"#F59E0B", chip:"rgba(255,255,255,.14)" },
  sand:    { label:"رملي",  bg:"linear-gradient(135deg,#78350F,#B45309 55%,#D97706)", stops:["#78350F","#D97706"], accent:"#FEF3C7", chip:"rgba(255,255,255,.18)" },
};

// مولّد تصاميم لا نهائي: بذرة واحدة تولّد تركيبة كاملة (ألوان، زاوية،
// نقش، شكل الصورة، انحناء، خط) — زر «تصميم آخر» بذرة جديدة كل مرة،
// والبذرة تُحفظ في card_seed فيبقى التصميم نفسه دائماً.
export function cardDesign(seed) {
  let a = (Number(seed) || 1) >>> 0;
  const rnd = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = arr => arr[Math.floor(rnd() * arr.length)];
  const hue = Math.floor(rnd() * 360);
  const hue2 = (hue + pick([25, 40, 55, 80, 120, 160, 200, 300])) % 360;
  const accentHue = (hue + pick([35, 45, 60, 150, 180, 210])) % 360;
  const dark = rnd() < 0.82;
  const c1 = `hsl(${hue} ${45 + rnd() * 35}% ${dark ? 10 + rnd() * 14 : 72 + rnd() * 14}%)`;
  const c2 = `hsl(${hue2} ${50 + rnd() * 40}% ${dark ? 24 + rnd() * 22 : 58 + rnd() * 18}%)`;
  const accent = `hsl(${accentHue} ${75 + rnd() * 25}% ${dark ? 58 + rnd() * 18 : 32 + rnd() * 14}%)`;
  return {
    bg: `linear-gradient(${Math.floor(rnd() * 360)}deg, ${c1}, ${c2})`,
    stops: [c1, c2], accent,
    fg: dark ? "#fff" : "#17251D",
    chip: dark ? "rgba(255,255,255,.16)" : "rgba(0,0,0,.08)",
    pattern: pick(["circles", "rings", "diagonal", "stripes", "dots", "grid", "waves", "corner", "none"]),
    radius: pick([10, 14, 18, 24, 30]),
    avatarRadius: pick(["50%", "50%", "22%", "14px", "34% 66% 60% 40%"]),
    font: pick(["inherit", "inherit", "Georgia, serif", "'Segoe UI', system-ui, sans-serif"]),
    nameWeight: pick([800, 900, 900]),
    letterSpacing: pick([0, 0, .4, .8]),
    accentBar: rnd() < .6,
    decoSize: 110 + Math.floor(rnd() * 110),
    decoX: Math.floor(rnd() * 160) - 80,
    decoY: Math.floor(rnd() * 160) - 80,
  };
}
// بلا بذرة: التصميم هو لون الاختيار نفسه حرفياً، فيطابق إطار
// اللون المحدد الكرت المعروض. بالبذرة: تركيبة «تصميم آخر»
// المولّدة، ولا لون محدداً عندها.
const designOf = p => {
  if (p.card_seed != null) return cardDesign(p.card_seed);
  const t = THEMES[p.card_theme] || THEMES.emerald;
  return { bg:t.bg, stops:t.stops, accent:t.accent, fg:"#fff",
    chip:t.chip, pattern:"none", radius:18, avatarRadius:"50%",
    font:"inherit", nameWeight:900, letterSpacing:0,
    accentBar:false, decoSize:140, decoX:0, decoY:0 };
};
const newSeed = () => Math.floor(Math.random() * 2147483646) + 1;
function Pattern({ d }) {
  const c = d.accent, base = { position:"absolute", inset:0, pointerEvents:"none" };
  if (d.pattern === "circles") return <><div style={{...base,inset:"auto",insetInlineEnd:d.decoX,top:d.decoY,width:d.decoSize,height:d.decoSize,borderRadius:"50%",background:"rgba(255,255,255,.10)"}}/>
    <div style={{...base,inset:"auto",insetInlineStart:d.decoY,bottom:-d.decoSize/2,width:d.decoSize,height:d.decoSize,borderRadius:"50%",border:`22px solid ${c}33`}}/></>;
  if (d.pattern === "rings") return <div style={{...base,background:`repeating-radial-gradient(circle at ${85+d.decoX/4}% ${d.decoY/2}%, transparent 0 26px, ${c}26 26px 28px)`}}/>;
  if (d.pattern === "diagonal") return <div style={{...base,background:`linear-gradient(${115+d.decoX/2}deg, transparent 55%, ${c}30 55.2%, ${c}30 68%, transparent 68.2%)`}}/>;
  if (d.pattern === "stripes") return <div style={{...base,background:`repeating-linear-gradient(${45+d.decoX/2}deg, transparent 0 34px, rgba(255,255,255,.07) 34px 36px)`}}/>;
  if (d.pattern === "dots") return <div style={{...base,backgroundImage:`radial-gradient(${c}55 2.2px, transparent 2.6px)`,backgroundSize:"26px 26px",opacity:.5}}/>;
  if (d.pattern === "grid") return <div style={{...base,backgroundImage:"linear-gradient(rgba(255,255,255,.09) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.09) 1px,transparent 1px)",backgroundSize:"34px 34px"}}/>;
  if (d.pattern === "waves") return <svg style={{...base,width:"100%",height:"100%"}} preserveAspectRatio="none" viewBox="0 0 400 230">
    {[0,1,2].map(i=><path key={i} d={`M0 ${150+i*26} Q 100 ${110+i*26+d.decoY/3} 200 ${150+i*26} T 400 ${150+i*26} V230 H0 Z`} fill={c} opacity={.10+i*.06}/>)}</svg>;
  if (d.pattern === "corner") return <div style={{...base,inset:"auto",insetInlineEnd:0,top:0,width:d.decoSize,height:d.decoSize,background:`linear-gradient(225deg, ${c}66, transparent 70%)`,borderEndStartRadius:"100%"}}/>;
  return null;
}
const COLUMNS = "id,user_id,name,specialties,custom_specialty,city,district,city_id,district_id,village_id,phone,whatsapp,description,tagline,experience_years,card_theme,card_seed,photo_url,photos,card_photo_url,gallery,status,source,created_at,updated_at";
const blank = () => ({ name:"", specialties:[], custom_specialty:"", city:"", district:"", city_id:"", district_id:"", village_id:"",
  phone:"", whatsapp:"", description:"", tagline:"", experience_years:"", card_theme:"emerald", card_seed:null,
  photo_url:"", gallery:[], status:"pending", source:"admin", user_id:"" });
const norm = v => String(v ?? "").replace(/[ً-ٰٟ]/g,"").replace(/ة/g,"ه").replace(/ى/g,"ي").trim().toLowerCase();
const initials = n => String(n||"؟").trim().split(/\s+/).slice(0,2).map(w=>w[0]).join("");

// كرت العمل: يتولد من الحقول، نفس الشكل بالمعاينة والقائمة والتنزيل.
export function ProfessionalCard({ p, compact=false }) {
  const t = designOf(p);
  const specs = proSpecialties(p);
  const place = [p.district, p.city].filter(Boolean).join("، ");
  return <div dir="rtl" style={{ position:"relative", overflow:"hidden", borderRadius:t.radius, background:t.bg, color:t.fg, fontFamily:t.font,
    padding: compact?14:20, boxShadow:"0 12px 32px rgba(0,0,0,.28)", aspectRatio:"1.75", display:"flex", flexDirection:"column", justifyContent:"space-between" }}>
    <Pattern d={t} />
    {t.accentBar && <div style={{ position:"absolute", insetInlineStart:0, top:0, bottom:0, width:6, background:t.accent }} />}
    <div style={{ display:"flex", gap:12, alignItems:"center", position:"relative" }}>
      {p.photo_url
        ? <img src={p.photo_url} alt="" style={{ width:compact?46:60, height:compact?46:60, borderRadius:t.avatarRadius, objectFit:"cover", border:`3px solid ${t.accent}` }} />
        : <div style={{ width:compact?46:60, height:compact?46:60, borderRadius:t.avatarRadius, background:"rgba(255,255,255,.18)", border:`3px solid ${t.accent}`,
            display:"flex", alignItems:"center", justifyContent:"center", fontSize:compact?17:22, fontWeight:900 }}>{initials(p.name)}</div>}
      <div style={{ minWidth:0 }}>
        <div style={{ fontSize:compact?17:23, fontWeight:t.nameWeight, letterSpacing:t.letterSpacing, lineHeight:1.25, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{p.name || "اسم المهني"}</div>
        <div style={{ fontSize:compact?12:14, color:t.accent, fontWeight:800 }}>
          {specs.length ? specs.map(s=>`${specIcon(s)} ${s}`).join(" · ") : "الاختصاص"}</div>
        {p.tagline && <div style={{ fontSize:compact?11:13, opacity:.92, marginTop:2 }}>{p.tagline}</div>}
      </div>
      <div style={{ marginInlineStart:"auto", textAlign:"center", fontSize:compact?10:11, fontWeight:900, lineHeight:1.5 }}>
        <div style={{ fontSize:compact?16:20 }}>🟢</div>طابو أخضر</div>
    </div>
    <div style={{ position:"relative" }}>
      <div style={{ display:"flex", gap:6, flexWrap:"wrap", marginBottom:8 }}>
        {place && <span style={{ background:t.chip, borderRadius:999, padding:"3px 10px", fontSize:compact?11:12, fontWeight:800 }}>📍 {place}</span>}
      </div>
      <div style={{ display:"flex", gap:14, flexWrap:"wrap", fontSize:compact?13:16, fontWeight:900 }} dir="ltr">
        {p.phone && <span>📞 {p.phone}</span>}
        {p.whatsapp && p.whatsapp!==p.phone && <span>💬 {p.whatsapp}</span>}
      </div>
    </div>
  </div>;
}

// تنزيل الكرت صورة PNG مرسومة بالكانفس بنفس الهوية.
function downloadCard(p) {
  const t = designOf(p);
  const c = document.createElement("canvas"); c.width=1050; c.height=600;
  const x = c.getContext("2d");
  const stops = t.stops;
  const g = x.createLinearGradient(0,0,1050,600); g.addColorStop(0,stops[0]); g.addColorStop(1,stops[1]);
  x.fillStyle=g; x.fillRect(0,0,1050,600);
  x.fillStyle="rgba(255,255,255,.10)"; x.beginPath(); x.arc(80,40,150,0,7); x.fill();
  x.globalAlpha=.35; x.strokeStyle=t.accent; x.lineWidth=44; x.beginPath(); x.arc(140,620,140,0,7); x.stroke(); x.globalAlpha=1;
  x.direction="rtl"; x.textAlign="right"; x.fillStyle=t.fg;
  x.font="900 64px system-ui, sans-serif"; x.fillText(p.name||"", 980, 150);
  x.fillStyle=t.accent; x.font="800 40px system-ui, sans-serif";
  x.fillText(proSpecialties(p).join(" · "), 980, 215);
  if (p.tagline) { x.fillStyle="rgba(255,255,255,.92)"; x.font="400 34px system-ui, sans-serif"; x.fillText(p.tagline, 980, 270); }
  x.fillStyle=t.fg; x.font="800 36px system-ui, sans-serif";
  const place=[p.district,p.city].filter(Boolean).join("، ");
  if (place) x.fillText(`📍 ${place}`, 980, 430);
  x.direction="ltr"; x.textAlign="right"; x.font="900 46px system-ui, sans-serif";
  x.fillText([p.phone,p.whatsapp&&p.whatsapp!==p.phone?p.whatsapp:""].filter(Boolean).join("   "), 980, 555);
  x.direction="rtl"; x.textAlign="left"; x.font="900 30px system-ui, sans-serif";
  x.fillText("🟢 طابو أخضر", 60, 90);
  const a=document.createElement("a"); a.download=`كرت-${p.name||"مهني"}.png`; a.href=c.toDataURL("image/png"); a.click();
}

export default function AdminProfessionalsPage({ DC }) {
  const [rows,setRows]=React.useState([]); const [loading,setLoading]=React.useState(true);
  const [error,setError]=React.useState(""); const [notice,setNotice]=React.useState("");
  const [query,setQuery]=React.useState(""); const [spec,setSpec]=React.useState("all");
  const [cityF,setCityF]=React.useState("all"); const [status,setStatus]=React.useState("all");
  const [editing,setEditing]=React.useState(null); const [saving,setSaving]=React.useState(false);
  const [loc,setLoc]=React.useState({cities:[],districts:[],villages:[]});
  const [accounts,setAccounts]=React.useState([]); const [acctQ,setAcctQ]=React.useState("");
  const [previewId,setPreviewId]=React.useState(null); const [actingId,setActingId]=React.useState(null);
  const border=DC?.border||"#DDE8E1", bg=DC?.white||"#fff", text=DC?.text||"#17251D", muted=DC?.text3||"#64748B";
  const input={width:"100%",boxSizing:"border-box",borderRadius:10,padding:"9px 10px",border:`1px solid ${border}`,background:bg,color:text,fontFamily:"inherit",fontSize:13,outline:"none"};
  const label={display:"block",fontSize:12,fontWeight:800,color:muted};
  const btn=p=>({border:p?"none":`1px solid ${border}`,borderRadius:10,padding:"9px 14px",fontFamily:"inherit",fontSize:13,fontWeight:900,cursor:"pointer",background:p?"#0F766E":bg,color:p?"#fff":text});
  const load=React.useCallback(async()=>{setLoading(true);setError("");
    try{let d;try{d=await adminGet(`/rest/v1/professionals?select=${COLUMNS}&order=created_at.desc&limit=5000`,null);}
      catch(e){ if(!/gallery|photos|card_photo_url|custom_specialty|column|schema cache/i.test(e?.message||"")) throw e;
        try{d=await adminGet(`/rest/v1/professionals?select=${COLUMNS.replace(",gallery","").replace(",custom_specialty","")}&order=created_at.desc&limit=5000`,null);}
        catch(e2){ if(!/photos|card_photo_url|column|schema cache/i.test(e2?.message||"")) throw e2;
          d=await adminGet(`/rest/v1/professionals?select=${COLUMNS.replace(",gallery","").replace(",custom_specialty","").replace(",photos","").replace(",card_photo_url","")}&order=created_at.desc&limit=5000`,null); } }
      if(!Array.isArray(d)) throw new Error("لم يرجع الجدول بيانات"); setRows(d);}
    catch(e){setError(/professionals|schema cache|does not exist|PGRST205|column/i.test(e?.message||"")
      ? "جدول professionals أو أعمدة الكرت غير موجودة بعد — نفّذ SQL المهنيين المحدّث من صفحة SQL ثم حدّث." : (e?.message||"تعذر التحميل"));}
    finally{setLoading(false);}},[]);
  React.useEffect(()=>{load();
    fetchLocationsAdminData().then(setLoc).catch(()=>{});
    adminGet("/rest/v1/profiles?select=id,name,avatar_url,phone&order=name.asc&limit=5000",[])
      .then(d=>Array.isArray(d)&&setAccounts(d)).catch(()=>{});
  },[load]);
  const cityNames=React.useMemo(()=>[...new Set(rows.map(r=>r.city).filter(Boolean))].sort(),[rows]);
  const visible=rows.filter(r=>(spec==="all"||(r.specialties||[]).some(s=>s===spec
      ||(spec===OTHER_SPECIALTY&&String(s).startsWith(OTHER_SPECIALTY+":"))))
    &&(cityF==="all"||r.city===cityF)
    &&(status==="all"||r.status===status)&&(!query.trim()||norm(`${r.name} ${r.city} ${r.district} ${r.phone} ${proSpecialties(r).join(" ")}`).includes(norm(query))));
  const set=(k,v)=>setEditing(f=>({...f,[k]:v}));
  const toggleSpec=s=>setEditing(f=>({...f,specialties:f.specialties.includes(s)?f.specialties.filter(x=>x!==s):[...f.specialties,s]}));
  const linkedAccount = editing?.user_id ? accounts.find(a=>String(a.id)===String(editing.user_id)) : null;
  const districtsOf = editing?.city_id ? loc.districts.filter(d=>String(d.city_id)===String(editing.city_id)) : [];
  const villagesOf = editing?.district_id ? loc.villages.filter(v=>String(v.district_id)===String(editing.district_id)) : [];
  function pickCity(id){ const c=loc.cities.find(x=>String(x.id)===String(id));
    setEditing(f=>({...f,city_id:id,city:c?.name||"",district_id:"",district:"",village_id:""})); }
  function pickDistrict(id){ const d=loc.districts.find(x=>String(x.id)===String(id));
    setEditing(f=>({...f,district_id:id,district:d?.name||"",village_id:""})); }
  function pickVillage(id){ const v=loc.villages.find(x=>String(x.id)===String(id));
    const d=loc.districts.find(x=>String(x.id)===String(editing?.district_id));
    setEditing(f=>({...f,village_id:id,district:v?.name||d?.name||f.district})); }
  function pickAccount(id){ const a=accounts.find(x=>String(x.id)===String(id));
    // الاسم نفسه: عند الربط يأخذ اسم الحساب وصورته، لا اسم ثانٍ.
    setEditing(f=>({...f,user_id:id,name:a?a.name:f.name,photo_url:f.photo_url||a?.avatar_url||""})); }
  async function save(){const f=editing;try{
    const name=(linkedAccount?linkedAccount.name:f.name).trim();
    if(!name) throw new Error("الاسم لازم");
    if(!f.specialties.length) throw new Error("اختر اختصاصاً واحداً على الأقل");
    const custom=cleanCustomSpecialty(f.custom_specialty);
    if(f.specialties.includes(OTHER_SPECIALTY)&&!custom) throw new Error("اكتب حرفته");
    if(!f.city_id) throw new Error("اختر المدينة من قاعدة البيانات");
    const phone=f.phone.replace(/\D/g,""); if(phone && !/^09\d{8}$/.test(phone)) throw new Error("الهاتف بصيغة 09xxxxxxxx");
    const payload={name,specialties:f.specialties,custom_specialty:f.specialties.includes(OTHER_SPECIALTY)?custom:null,city:f.city,district:f.district||null,
      city_id:Number(f.city_id),district_id:f.district_id?Number(f.district_id):null,
      village_id:f.village_id?Number(f.village_id):null,
      phone:phone||null,whatsapp:f.whatsapp.replace(/\D/g,"")||phone||null,
      description:f.description.trim()||null,tagline:f.tagline.trim()||null,
      experience_years:f.experience_years===""?null:Number(f.experience_years),
      card_theme:f.card_theme,card_seed:f.card_seed??null,photo_url:f.photo_url.trim()||null,...galleryPayload(f.gallery||[]),status:f.status,source:f.source,
      user_id:f.user_id||null,updated_at:new Date().toISOString()};
    setSaving(true);setError("");
    const doSave=pl=>f.id?adminPatch(`/rest/v1/professionals?id=eq.${f.id}`,pl,{prefer:"return=representation",responseType:"json"})
      :adminPost("/rest/v1/professionals",pl,{prefer:"return=representation"});
    let saved; try{saved=await doSave(payload);}
    catch(e){ if(!/gallery|photos|card_photo_url|custom_specialty|column|schema cache/i.test(e?.message||"")) throw e;
      // عمود gallery أو custom_specialty غير مفعّل بعد: الصور على
      // العمودين القديمين والحرفة المكتوبة داخل specialties.
      try{ const {gallery:_drop,custom_specialty:_cs,...legacy0}=payload;
        saved=await doSave({...legacy0,specialties:encodeCustomInSpecialties(legacy0.specialties,custom)}); }
      catch(e2){ if(!/photos|card_photo_url|column|schema cache/i.test(e2?.message||"")) throw e2;
        const {gallery:_g,photos:_p,card_photo_url:_c,custom_specialty:_cs2,...rest0}=payload;
        saved=await doSave({...rest0,specialties:encodeCustomInSpecialties(rest0.specialties,custom)});
        setNotice("⚠️ حُفظ الكرت بلا صور — أعمدة الصور غير مفعّلة بعد (SQL)."); } }
    const row=Array.isArray(saved)?saved[0]:saved; if(!row?.id) throw new Error("لم يؤكد الخادم الحفظ");
    setRows(rs=>f.id?rs.map(r=>r.id===row.id?row:r):[row,...rs]); setEditing(null);
    setNotice(row.status==="approved" ? `✅ حُفظ كرت «${row.name}» — ظاهر الآن في حِرفتي العام` : `✅ حُفظ كرت «${row.name}» — لا يظهر للعامة حتى يُعتمد`);
  }catch(e){setError(e?.message||"تعذر الحفظ");}finally{setSaving(false);}}
  async function remove(r){if(!window.confirm(`حذف كرت «${r.name}» نهائياً؟`))return;
    try{await adminDelete(`/rest/v1/professionals?id=eq.${r.id}`);setRows(rs=>rs.filter(x=>x.id!==r.id));setNotice(`حُذف «${r.name}»`);}
    catch(e){setError(e?.message||"تعذر الحذف");}}
  // موافقة/إخفاء مباشرة من القائمة بلا فتح التعديل وتغيير الحالة يدوياً.
  async function decide(r,next){
    const q=next==="approved"
      ? `الموافقة على «${r.name}»؟ تظهر بطاقته فوراً في حِرفتي وبجانب إعلانات منطقته.`
      : `إخفاء/رفض طلب «${r.name}»؟ لن تظهر بطاقته للعامة.`;
    if(!window.confirm(q))return;
    setActingId(r.id);setError("");
    try{
      const saved=await adminPatch(`/rest/v1/professionals?id=eq.${r.id}`,
        {status:next,updated_at:new Date().toISOString()},
        {prefer:"return=representation",responseType:"json"});
      const row=Array.isArray(saved)?saved[0]:saved;
      if(!row?.id) throw new Error("لم يؤكد الخادم التحديث");
      setRows(rs=>rs.map(x=>x.id===row.id?row:x));
      setNotice(next==="approved"
        ? `✅ اعتُمد «${row.name}» — ظاهر الآن في حِرفتي العام`
        : `🙈 أُخفي طلب «${row.name}» — لا يظهر للعامة`);
    }catch(e){setError(e?.message||"تعذر تحديث الحالة");}
    finally{setActingId(null);}
  }
  async function deletePhoto(r,url){
    if(!window.confirm("حذف هذه الصورة من صوره؟"))return;
    try{const next=proGallery(r).filter(x=>x.url!==url);
      const patch=pl=>adminPatch(`/rest/v1/professionals?id=eq.${r.id}`,
        {...pl,updated_at:new Date().toISOString()},
        {prefer:"return=representation",responseType:"json"});
      let saved; try{saved=await patch(galleryPayload(next));}
      catch(e){ if(!/gallery|column|schema cache/i.test(e?.message||"")) throw e;
        saved=await patch(galleryPayloadLegacy(next)); }
      const row=Array.isArray(saved)?saved[0]:saved;
      setRows(rs=>rs.map(x=>x.id===r.id?{...x,...galleryPayload(next),
        ...(row?.gallery?{gallery:row.gallery}:{})}:x));
      setNotice("حُذفت الصورة");}
    catch(e){setError(/gallery|photos|column|schema cache/i.test(e?.message||"")
      ?"أعمدة الصور غير مفعّلة بعد — نفّذ SQL صور المهنيين":(e?.message||"تعذر حذف الصورة"));}}
  // القائمة الموحدة: الأولى الواجهة، والموسومة «🪪 كرت» كاملة بلا قص.
  const photoThumbs=(r,editable)=>{const g=proGallery(r);return g.length>0&&
    <div style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:8}}>
      {g.map((x,i)=><div key={x.url+i} style={{position:"relative"}}>
        <a href={x.url} target="_blank" rel="noreferrer">
          <img src={x.url} alt={x.card?"صورة كرته":""} style={{width:64,height:64,objectFit:x.card?"contain":"cover",background:"#F9EEF2",borderRadius:10,border:`1px solid ${border}`}}/></a>
        {x.card&&<span style={{position:"absolute",top:3,insetInlineStart:3,background:"#7A1F3D",color:"#fff",borderRadius:999,fontSize:9,fontWeight:900,padding:"1px 6px"}}>🪪 كرت</span>}
        {i===0&&<span style={{position:"absolute",bottom:0,right:0,left:0,textAlign:"center",background:"#7A1F3D",color:"#fff",fontSize:9,fontWeight:900,padding:"1px 0",borderRadius:"0 0 10px 10px"}}>الواجهة</span>}
        {editable&&<button aria-label="حذف الصورة" onClick={()=>deletePhoto(r,x.url)}
          style={{position:"absolute",top:-6,insetInlineEnd:-6,width:22,height:22,borderRadius:"50%",
          border:"none",background:"#DC2626",color:"#fff",fontSize:12,fontWeight:900,cursor:"pointer"}}>✕</button>}
      </div>)}
    </div>;};
  const field=(t,n)=><label style={label}>{t}{n}</label>;
  const textIn=(k,p={})=><input value={editing[k]??""} onChange={e=>set(k,e.target.value)} style={{...input,marginTop:4}} {...p}/>;
  const acctMatches = acctQ.trim() ? accounts.filter(a=>norm(a.name).includes(norm(acctQ))||String(a.phone||"").includes(acctQ.trim())).slice(0,8) : [];
  return <div style={{maxWidth:980,margin:"0 auto",padding:12,color:text}}>
    <h2 style={{margin:"4px 0"}}>🪪 المهنيون — حِرفتي
      {rows.filter(r=>r.status==="pending").length>0&&<button onClick={()=>setStatus("pending")}
        style={{marginInlineStart:10,border:"none",borderRadius:999,padding:"4px 14px",cursor:"pointer",
        fontFamily:"inherit",fontSize:13,fontWeight:900,background:"#FEF3C7",color:"#92400E"}}>
        ⏳ {rows.filter(r=>r.status==="pending").length} بانتظار الاعتماد</button>}</h2>
    <p style={{fontSize:13,color:muted,lineHeight:1.8}}>املأ الحقول فيتولد <b>كرت عمل احترافي</b> مباشرة. الاسم = اسم الحساب عند الربط، والمدينة والمنطقة والحي من جداول المواقع. <b>المعتمد يظهر عاماً</b> في حِرفتي وبجانب إعلانات منطقته، وبانتظار الاعتماد والمخفي لا يظهران.</p>
    {notice&&<div style={{background:"#ECFDF5",border:"1px solid #A7F3D0",borderRadius:10,padding:10,marginBottom:10,fontSize:13}}>{notice}</div>}
    {error&&<div style={{background:"#FEF2F2",border:"1px solid #FECACA",borderRadius:10,padding:10,marginBottom:10,fontSize:13}}>❌ {error}</div>}
    <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:10}}>
      <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="🔎 ابحث: اسم، مدينة، هاتف…" style={{...input,flex:"2 1 200px",width:"auto"}}/>
      <select value={spec} onChange={e=>setSpec(e.target.value)} style={{...input,flex:"1 1 130px",width:"auto"}}><option value="all">كل الاختصاصات</option>{SPECIALTIES.map(s=><option key={s}>{s}</option>)}</select>
      <select value={cityF} onChange={e=>setCityF(e.target.value)} style={{...input,flex:"1 1 120px",width:"auto"}}><option value="all">كل المدن</option>{cityNames.map(c=><option key={c}>{c}</option>)}</select>
      <select value={status} onChange={e=>setStatus(e.target.value)} style={{...input,flex:"1 1 140px",width:"auto"}}><option value="all">كل الحالات</option>{Object.entries(STATUS).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select>
      <a href="/professionals" target="_blank" rel="noreferrer" style={{...btn(false),textDecoration:"none",display:"inline-flex",alignItems:"center"}}>👁️ معاينة حِرفتي</a>
      <button style={btn(true)} onClick={()=>{setEditing(blank());setAcctQ("");}}>+ مهني جديد</button>
    </div>
    <div style={{fontSize:12,color:muted,marginBottom:8}}>يعرض {visible.length} من {rows.length}</div>
    {editing&&<div style={{border:`1px solid ${border}`,borderRadius:14,padding:14,marginBottom:12,background:bg}}>
      <b>{editing.id?"✏️ تعديل مهني":"+ مهني جديد"} — معاينة الكرت حية</b>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(290px,1fr))",gap:16,marginTop:12,alignItems:"start"}}>
        <div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))",gap:10}}>
            {field(linkedAccount?"الاسم (من الحساب)":"الاسم *",
              <input value={linkedAccount?linkedAccount.name:editing.name} disabled={!!linkedAccount}
                onChange={e=>set("name",e.target.value)} style={{...input,marginTop:4,opacity:linkedAccount?.65:1}}/>)}
            {field("ربط بحساب (اختياري)",<input value={acctQ} onChange={e=>setAcctQ(e.target.value)}
              placeholder={linkedAccount?linkedAccount.name:"ابحث باسم الحساب أو رقمه…"} style={{...input,marginTop:4}}/>)}
          </div>
          {acctMatches.length>0&&<div style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:6}}>
            {acctMatches.map(a=><button key={a.id} onClick={()=>{pickAccount(a.id);setAcctQ("");}}
              style={{border:`1px solid ${border}`,borderRadius:999,padding:"5px 11px",fontFamily:"inherit",fontSize:12,fontWeight:800,cursor:"pointer",background:bg,color:text}}>👤 {a.name}</button>)}
          </div>}
          {linkedAccount&&<button onClick={()=>pickAccount("")} style={{...btn(false),marginTop:6,padding:"5px 11px",fontSize:12}}>فك الربط بالحساب</button>}
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:10,marginTop:10}}>
            {field("المدينة * (من قاعدة البيانات)",<select value={editing.city_id} onChange={e=>pickCity(e.target.value)} style={{...input,marginTop:4}}>
              <option value="">اختر المدينة…</option>{loc.cities.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>)}
            {field("المنطقة / الحي الرئيسي",<select value={editing.district_id} disabled={!editing.city_id} onChange={e=>pickDistrict(e.target.value)} style={{...input,marginTop:4}}>
              <option value="">—</option>{districtsOf.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select>)}
            {field("قرية / حي فرعي",<select value={editing.village_id} disabled={!editing.district_id} onChange={e=>pickVillage(e.target.value)} style={{...input,marginTop:4}}>
              <option value="">—</option>{villagesOf.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select>)}
            {field("الهاتف 09…",textIn("phone",{inputMode:"tel",dir:"ltr"}))}
            {field("واتساب (إن اختلف)",textIn("whatsapp",{inputMode:"tel",dir:"ltr"}))}
            {field("شعار قصير على الكرت",textIn("tagline",{placeholder:"مثال: خدمة سريعة وضمان سنة"}))}
            {field("صورة شخصية للكرت المصمم (رابط)",textIn("photo_url",{dir:"ltr"}))}
            {field("الحالة",<select value={editing.status} onChange={e=>set("status",e.target.value)} style={{...input,marginTop:4}}>{Object.entries(STATUS).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select>)}
            {field("المصدر",<select value={editing.source} onChange={e=>set("source",e.target.value)} style={{...input,marginTop:4}}>{Object.entries(SOURCE).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select>)}
          </div>
          <div style={{...label,marginTop:12}}>الاختصاصات *</div>
          <div style={{display:"flex",gap:6,flexWrap:"nowrap",overflowX:"auto",paddingBottom:4,scrollbarWidth:"none",marginTop:6}}>{SPECIALTIES.map(s=>
            <button key={s} onClick={()=>toggleSpec(s)} style={{border:`1px solid ${border}`,borderRadius:999,padding:"6px 12px",fontFamily:"inherit",fontSize:12,fontWeight:800,cursor:"pointer",flexShrink:0,whiteSpace:"nowrap",background:editing.specialties.includes(s)?"#0F766E":bg,color:editing.specialties.includes(s)?"#fff":text}}>{SPEC_ICON[s]} {s}</button>)}</div>
          {editing.specialties.includes(OTHER_SPECIALTY)&&<>
            <div style={{...label,marginTop:10}}>اكتب حرفته *</div>
            <input value={editing.custom_specialty??""} maxLength={60} autoFocus
              onChange={e=>set("custom_specialty",e.target.value)}
              placeholder="اكتب حرفته — مثال: حداد أبواب، عزل أسطح"
              style={{...input,marginTop:4}}/></>}
          <div style={{marginTop:12}}>
            <div style={label}>📷 صوري ({(editing.gallery||[]).length}/10) — الأولى الواجهة، اضغط صورة لتكون الواجهة، و✕ يحذف وتُحفظ مع الكرت</div>
            {(editing.gallery||[]).length===0&&<div style={{fontSize:12,color:muted,marginTop:4}}>لا صور بعد — يضيفها المهني من «كرتي».</div>}
            <div style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:6}}>
              {(editing.gallery||[]).map((x,i)=><div key={x.url+i} style={{position:"relative"}}>
                <button type="button" title="اجعلها الواجهة" onClick={()=>set("gallery",[x,...(editing.gallery||[]).filter((_,j)=>j!==i)])}
                  style={{border:"none",background:"none",padding:0,cursor:"pointer",display:"block"}}>
                  <img src={x.url} alt={x.card?"صورة كرته":""} style={{width:64,height:64,objectFit:x.card?"contain":"cover",background:"#F9EEF2",borderRadius:10,border:`1px solid ${border}`,display:"block"}}/></button>
                {x.card&&<span style={{position:"absolute",top:3,insetInlineStart:3,background:"#7A1F3D",color:"#fff",borderRadius:999,fontSize:9,fontWeight:900,padding:"1px 6px"}}>🪪 كرت</span>}
                {i===0&&<span style={{position:"absolute",bottom:0,right:0,left:0,textAlign:"center",background:"#7A1F3D",color:"#fff",fontSize:9,fontWeight:900,padding:"1px 0",borderRadius:"0 0 10px 10px"}}>الواجهة</span>}
                <button aria-label="حذف الصورة" onClick={()=>set("gallery",(editing.gallery||[]).filter((_,j)=>j!==i))}
                  style={{position:"absolute",top:-6,insetInlineEnd:-6,width:22,height:22,borderRadius:"50%",
                  border:"none",background:"#DC2626",color:"#fff",fontSize:12,fontWeight:900,cursor:"pointer"}}>✕</button>
              </div>)}
            </div></div>
          <div style={{marginTop:10}}>{field("وصف قصير",<textarea value={editing.description} onChange={e=>set("description",e.target.value)} rows={2} style={{...input,marginTop:4,resize:"vertical"}}/>)}</div>
        </div>
        <div>
          <ProfessionalCard p={{...editing,name:linkedAccount?linkedAccount.name:editing.name}} />
          <div style={{...label,marginTop:12}}>تصميم الكرت — تركيبات لا نهائية</div>
          <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:6,alignItems:"center"}}>
            <button style={btn(true)} onClick={()=>set("card_seed",newSeed())}>🎲 تصميم آخر</button>
            {editing.card_seed!=null&&<span style={{fontSize:11,color:muted}}>بذرة #{editing.card_seed} — تُحفظ مع الكرت</span>}
          </div>
          <div style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:8}}>{Object.entries(THEMES).map(([k,t])=>
            <button key={k} onClick={()=>setEditing(f=>({...f,card_theme:k,card_seed:null}))} title={t.label}
              style={{width:38,height:38,borderRadius:10,background:t.bg,cursor:"pointer",
                border:editing.card_seed==null&&editing.card_theme===k?"3px solid #F59E0B":`1px solid ${border}`}} />)}</div>
          <button style={{...btn(false),marginTop:12}} onClick={()=>downloadCard({...editing,name:linkedAccount?linkedAccount.name:editing.name})}>⬇️ تنزيل الكرت صورة</button>
        </div>
      </div>
      <div style={{display:"flex",gap:8,marginTop:14}}><button style={btn(true)} disabled={saving} onClick={save}>{saving?"جارٍ الحفظ…":"حفظ الكرت"}</button>
      <button style={btn(false)} onClick={()=>setEditing(null)}>إلغاء</button></div>
    </div>}
    {loading?<p>جارٍ التحميل…</p>:visible.length===0?<p style={{color:muted}}>لا مهنيين بعد — أضف أول كرت للاختبار.</p>:
    <div style={{display:"grid",gap:8}}>{visible.map(r=>
      <div key={r.id} style={{border:`1px solid ${border}`,borderRadius:12,padding:12,background:bg}}>
        <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
          <div style={{flex:"1 1 220px"}}><b>{r.name}</b> <span style={{fontSize:12}}>{STATUS[r.status]||r.status}</span>
            {r.status==="pending"&&r.source==="self"&&<span style={{display:"inline-block",whiteSpace:"nowrap",fontSize:11,fontWeight:900,background:"#FEF3C7",color:"#92400E",borderRadius:999,padding:"2px 9px",marginInlineStart:6}}>🆕 طلب انضمام جديد</span>}
            <div style={{fontSize:12,color:muted,marginTop:3}}>{proSpecialties(r).join(" · ")} — {r.city}{r.district?` / ${r.district}`:""}{r.phone?` — ${r.phone}`:""} — {SOURCE[r.source]||r.source}{r.user_id?" — 👤 مرتبط بحساب":""}</div>
            {r.description&&<div style={{fontSize:12,marginTop:3}}>{r.description}</div>}
            {proGallery(r).length>0&&<div style={{fontSize:12,marginTop:3}}>📷 صوره: {proGallery(r).length}{proGallery(r).some(x=>x.card)?" · 🪪 كرته بينها":""}</div>}
            {photoThumbs(r,true)}</div>
          {r.status==="pending"&&<>
            <button disabled={actingId===r.id} onClick={()=>decide(r,"approved")}
              style={{border:"none",borderRadius:10,padding:"9px 16px",fontFamily:"inherit",fontSize:13,fontWeight:900,cursor:"pointer",background:"#16A34A",color:"#fff",opacity:actingId===r.id?.6:1}}>
              {actingId===r.id?"…":"✅ موافقة"}</button>
            <button disabled={actingId===r.id} onClick={()=>decide(r,"hidden")}
              style={{border:`1px solid ${border}`,borderRadius:10,padding:"9px 14px",fontFamily:"inherit",fontSize:13,fontWeight:900,cursor:"pointer",background:bg,color:"#DC2626",opacity:actingId===r.id?.6:1}}>
              🙈 إخفاء/رفض</button>
          </>}
          <button style={btn(false)} onClick={()=>setPreviewId(previewId===r.id?null:r.id)}>🪪 الكرت</button>
          <button style={btn(false)} onClick={()=>downloadCard(r)}>⬇️</button>
          <button style={btn(false)} onClick={()=>{setEditing({...blank(),...r,specialties:specialtiesForForm(r),custom_specialty:customSpecialtyOf(r),district:r.district||"",phone:r.phone||"",whatsapp:r.whatsapp||"",
            description:r.description||"",tagline:r.tagline||"",experience_years:r.experience_years??"",card_theme:r.card_theme||"emerald",card_seed:r.card_seed??null,
            photo_url:r.photo_url||"",gallery:proGallery(r),user_id:r.user_id||"",...resolveProLocation(r,loc)});setAcctQ("");}}>✏️</button>
          <button style={btn(false)} onClick={()=>remove(r)}>🗑️</button>
        </div>
        {previewId===r.id&&<div style={{maxWidth:520,marginTop:12}}><ProfessionalCard p={r} /></div>}
      </div>)}</div>}
  </div>;
}
