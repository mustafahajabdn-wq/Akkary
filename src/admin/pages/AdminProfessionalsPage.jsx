import React from "react";
import { adminDelete, adminGet, adminPatch, adminPost } from "../services/adminApi.js";
import { fetchLocationsAdminData } from "../services/locationsAdminService.js";

// المهنيون — إدارة فقط للاختبار (مصطفى 2026-12-31): كرت عمل احترافي
// يتولد من الحقول مباشرة. الاسم = اسم الحساب عند الربط (لا اسم ثانٍ)،
// والمدينة/المنطقة/الحي من جداول المواقع بقاعدة البيانات لا كتابة حرة.
const SPECIALTIES = ["صحية","كهرباء","مهندس","دهان","بلاط","نجارة","حدادة وألمنيوم","تكييف","بناء وإكساء","عزل","نقل عفش","حدائق"];
const SPEC_ICON = { "صحية":"🔧","كهرباء":"⚡","مهندس":"📐","دهان":"🎨","بلاط":"🧱","نجارة":"🪚","حدادة وألمنيوم":"🔩","تكييف":"❄️","بناء وإكساء":"🏗️","عزل":"🛡️","نقل عفش":"🚚","حدائق":"🌿" };
const STATUS = { pending: "⏳ بانتظار الاعتماد", approved: "✅ معتمد", hidden: "🙈 مخفي" };
const SOURCE = { admin: "إدارة", self: "ذاتي", import: "استيراد" };
const THEMES = {
  emerald: { label:"زمردي", bg:"linear-gradient(135deg,#064E3B,#0F766E 55%,#14B8A6)", accent:"#F59E0B", chip:"rgba(255,255,255,.16)" },
  navy:    { label:"كحلي",  bg:"linear-gradient(135deg,#0B1F3A,#1E3A5F 55%,#2563EB)", accent:"#38BDF8", chip:"rgba(255,255,255,.14)" },
  burgundy:{ label:"عنابي", bg:"linear-gradient(135deg,#3B0A1E,#7F1D3D 55%,#BE3455)", accent:"#FBBF24", chip:"rgba(255,255,255,.15)" },
  graphite:{ label:"غرافيت",bg:"linear-gradient(135deg,#111827,#374151 55%,#6B7280)", accent:"#F59E0B", chip:"rgba(255,255,255,.14)" },
  sand:    { label:"رملي",  bg:"linear-gradient(135deg,#78350F,#B45309 55%,#D97706)", accent:"#FEF3C7", chip:"rgba(255,255,255,.18)" },
};
const COLUMNS = "id,user_id,name,specialties,city,district,city_id,district_id,village_id,phone,whatsapp,description,tagline,experience_years,card_theme,photo_url,status,source,created_at,updated_at";
const blank = () => ({ name:"", specialties:[], city:"", district:"", city_id:"", district_id:"", village_id:"",
  phone:"", whatsapp:"", description:"", tagline:"", experience_years:"", card_theme:"emerald",
  photo_url:"", status:"pending", source:"admin", user_id:"" });
const norm = v => String(v ?? "").replace(/[ً-ٰٟ]/g,"").replace(/ة/g,"ه").replace(/ى/g,"ي").trim().toLowerCase();
const initials = n => String(n||"؟").trim().split(/\s+/).slice(0,2).map(w=>w[0]).join("");

// كرت العمل: يتولد من الحقول، نفس الشكل بالمعاينة والقائمة والتنزيل.
export function ProfessionalCard({ p, compact=false }) {
  const t = THEMES[p.card_theme] || THEMES.emerald;
  const specs = p.specialties || [];
  const place = [p.district, p.city].filter(Boolean).join("، ");
  return <div dir="rtl" style={{ position:"relative", overflow:"hidden", borderRadius:18, background:t.bg, color:"#fff",
    padding: compact?14:20, boxShadow:"0 12px 32px rgba(0,0,0,.28)", fontFamily:"inherit", aspectRatio:"1.75", display:"flex", flexDirection:"column", justifyContent:"space-between" }}>
    <div style={{ position:"absolute", insetInlineEnd:-46, top:-46, width:150, height:150, borderRadius:"50%", background:"rgba(255,255,255,.10)" }} />
    <div style={{ position:"absolute", insetInlineEnd:34, bottom:-70, width:130, height:130, borderRadius:"50%", border:`22px solid ${t.accent}33` }} />
    <div style={{ display:"flex", gap:12, alignItems:"center", position:"relative" }}>
      {p.photo_url
        ? <img src={p.photo_url} alt="" style={{ width:compact?46:60, height:compact?46:60, borderRadius:"50%", objectFit:"cover", border:`3px solid ${t.accent}` }} />
        : <div style={{ width:compact?46:60, height:compact?46:60, borderRadius:"50%", background:"rgba(255,255,255,.18)", border:`3px solid ${t.accent}`,
            display:"flex", alignItems:"center", justifyContent:"center", fontSize:compact?17:22, fontWeight:900 }}>{initials(p.name)}</div>}
      <div style={{ minWidth:0 }}>
        <div style={{ fontSize:compact?17:23, fontWeight:900, lineHeight:1.25, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{p.name || "اسم المهني"}</div>
        <div style={{ fontSize:compact?12:14, color:t.accent, fontWeight:800 }}>
          {specs.length ? specs.map(s=>`${SPEC_ICON[s]||"🔧"} ${s}`).join(" · ") : "الاختصاص"}</div>
        {p.tagline && <div style={{ fontSize:compact?11:13, opacity:.92, marginTop:2 }}>{p.tagline}</div>}
      </div>
      <div style={{ marginInlineStart:"auto", textAlign:"center", fontSize:compact?10:11, fontWeight:900, lineHeight:1.5 }}>
        <div style={{ fontSize:compact?16:20 }}>🟢</div>طابو أخضر</div>
    </div>
    <div style={{ position:"relative" }}>
      <div style={{ display:"flex", gap:6, flexWrap:"wrap", marginBottom:8 }}>
        {place && <span style={{ background:t.chip, borderRadius:999, padding:"3px 10px", fontSize:compact?11:12, fontWeight:800 }}>📍 {place}</span>}
        {Number(p.experience_years)>0 && <span style={{ background:t.chip, borderRadius:999, padding:"3px 10px", fontSize:compact?11:12, fontWeight:800 }}>⭐ خبرة {p.experience_years} سنة</span>}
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
  const t = THEMES[p.card_theme] || THEMES.emerald;
  const c = document.createElement("canvas"); c.width=1050; c.height=600;
  const x = c.getContext("2d");
  const stops = { emerald:["#064E3B","#14B8A6"], navy:["#0B1F3A","#2563EB"], burgundy:["#3B0A1E","#BE3455"], graphite:["#111827","#6B7280"], sand:["#78350F","#D97706"] }[p.card_theme] || ["#064E3B","#14B8A6"];
  const g = x.createLinearGradient(0,0,1050,600); g.addColorStop(0,stops[0]); g.addColorStop(1,stops[1]);
  x.fillStyle=g; x.fillRect(0,0,1050,600);
  x.fillStyle="rgba(255,255,255,.10)"; x.beginPath(); x.arc(80,40,150,0,7); x.fill();
  x.strokeStyle=t.accent+"55"; x.lineWidth=44; x.beginPath(); x.arc(140,620,140,0,7); x.stroke();
  x.direction="rtl"; x.textAlign="right"; x.fillStyle="#fff";
  x.font="900 64px system-ui, sans-serif"; x.fillText(p.name||"", 980, 150);
  x.fillStyle=t.accent; x.font="800 40px system-ui, sans-serif";
  x.fillText((p.specialties||[]).join(" · "), 980, 215);
  if (p.tagline) { x.fillStyle="rgba(255,255,255,.92)"; x.font="400 34px system-ui, sans-serif"; x.fillText(p.tagline, 980, 270); }
  x.fillStyle="#fff"; x.font="800 36px system-ui, sans-serif";
  const place=[p.district,p.city].filter(Boolean).join("، ");
  if (place) x.fillText(`📍 ${place}`, 980, 430);
  if (Number(p.experience_years)>0) x.fillText(`⭐ خبرة ${p.experience_years} سنة`, 980, 485);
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
  const [previewId,setPreviewId]=React.useState(null);
  const border=DC?.border||"#DDE8E1", bg=DC?.white||"#fff", text=DC?.text||"#17251D", muted=DC?.text3||"#64748B";
  const input={width:"100%",boxSizing:"border-box",borderRadius:10,padding:"9px 10px",border:`1px solid ${border}`,background:bg,color:text,fontFamily:"inherit",fontSize:13,outline:"none"};
  const label={display:"block",fontSize:12,fontWeight:800,color:muted};
  const btn=p=>({border:p?"none":`1px solid ${border}`,borderRadius:10,padding:"9px 14px",fontFamily:"inherit",fontSize:13,fontWeight:900,cursor:"pointer",background:p?"#0F766E":bg,color:p?"#fff":text});
  const load=React.useCallback(async()=>{setLoading(true);setError("");
    try{const d=await adminGet(`/rest/v1/professionals?select=${COLUMNS}&order=created_at.desc&limit=5000`,null);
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
  const visible=rows.filter(r=>(spec==="all"||(r.specialties||[]).includes(spec))&&(cityF==="all"||r.city===cityF)
    &&(status==="all"||r.status===status)&&(!query.trim()||norm(`${r.name} ${r.city} ${r.district} ${r.phone} ${(r.specialties||[]).join(" ")}`).includes(norm(query))));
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
    setEditing(f=>({...f,village_id:id,district:v?.name||f.district})); }
  function pickAccount(id){ const a=accounts.find(x=>String(x.id)===String(id));
    // الاسم نفسه: عند الربط يأخذ اسم الحساب وصورته، لا اسم ثانٍ.
    setEditing(f=>({...f,user_id:id,name:a?a.name:f.name,photo_url:f.photo_url||a?.avatar_url||""})); }
  async function save(){const f=editing;try{
    const name=(linkedAccount?linkedAccount.name:f.name).trim();
    if(!name) throw new Error("الاسم لازم");
    if(!f.specialties.length) throw new Error("اختر اختصاصاً واحداً على الأقل");
    if(!f.city_id) throw new Error("اختر المدينة من قاعدة البيانات");
    const phone=f.phone.replace(/\D/g,""); if(phone && !/^09\d{8}$/.test(phone)) throw new Error("الهاتف بصيغة 09xxxxxxxx");
    const payload={name,specialties:f.specialties,city:f.city,district:f.district||null,
      city_id:Number(f.city_id),district_id:f.district_id?Number(f.district_id):null,
      village_id:f.village_id?Number(f.village_id):null,
      phone:phone||null,whatsapp:f.whatsapp.replace(/\D/g,"")||phone||null,
      description:f.description.trim()||null,tagline:f.tagline.trim()||null,
      experience_years:f.experience_years===""?null:Number(f.experience_years),
      card_theme:f.card_theme,photo_url:f.photo_url.trim()||null,status:f.status,source:f.source,
      user_id:f.user_id||null,updated_at:new Date().toISOString()};
    setSaving(true);setError("");
    const saved=f.id?await adminPatch(`/rest/v1/professionals?id=eq.${f.id}`,payload,{prefer:"return=representation",responseType:"json"})
      :await adminPost("/rest/v1/professionals",payload,{prefer:"return=representation"});
    const row=Array.isArray(saved)?saved[0]:saved; if(!row?.id) throw new Error("لم يؤكد الخادم الحفظ");
    setRows(rs=>f.id?rs.map(r=>r.id===row.id?row:r):[row,...rs]); setEditing(null);
    setNotice(`✅ حُفظ كرت «${row.name}» — بالإدارة فقط، لا يظهر للعامة بعد`);
  }catch(e){setError(e?.message||"تعذر الحفظ");}finally{setSaving(false);}}
  async function remove(r){if(!window.confirm(`حذف كرت «${r.name}» نهائياً؟`))return;
    try{await adminDelete(`/rest/v1/professionals?id=eq.${r.id}`);setRows(rs=>rs.filter(x=>x.id!==r.id));setNotice(`حُذف «${r.name}»`);}
    catch(e){setError(e?.message||"تعذر الحذف");}}
  const field=(t,n)=><label style={label}>{t}{n}</label>;
  const textIn=(k,p={})=><input value={editing[k]??""} onChange={e=>set(k,e.target.value)} style={{...input,marginTop:4}} {...p}/>;
  const acctMatches = acctQ.trim() ? accounts.filter(a=>norm(a.name).includes(norm(acctQ))||String(a.phone||"").includes(acctQ.trim())).slice(0,8) : [];
  return <div style={{maxWidth:980,margin:"0 auto",padding:12,color:text}}>
    <h2 style={{margin:"4px 0"}}>🔧 المهنيون — إدارة فقط للاختبار</h2>
    <p style={{fontSize:13,color:muted,lineHeight:1.8}}>املأ الحقول فيتولد <b>كرت عمل احترافي</b> مباشرة. الاسم = اسم الحساب عند الربط، والمدينة والمنطقة والحي من جداول المواقع. لا يظهر للعامة بعد.</p>
    {notice&&<div style={{background:"#ECFDF5",border:"1px solid #A7F3D0",borderRadius:10,padding:10,marginBottom:10,fontSize:13}}>{notice}</div>}
    {error&&<div style={{background:"#FEF2F2",border:"1px solid #FECACA",borderRadius:10,padding:10,marginBottom:10,fontSize:13}}>❌ {error}</div>}
    <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:10}}>
      <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="🔎 ابحث: اسم، مدينة، هاتف…" style={{...input,flex:"2 1 200px",width:"auto"}}/>
      <select value={spec} onChange={e=>setSpec(e.target.value)} style={{...input,flex:"1 1 130px",width:"auto"}}><option value="all">كل الاختصاصات</option>{SPECIALTIES.map(s=><option key={s}>{s}</option>)}</select>
      <select value={cityF} onChange={e=>setCityF(e.target.value)} style={{...input,flex:"1 1 120px",width:"auto"}}><option value="all">كل المدن</option>{cityNames.map(c=><option key={c}>{c}</option>)}</select>
      <select value={status} onChange={e=>setStatus(e.target.value)} style={{...input,flex:"1 1 140px",width:"auto"}}><option value="all">كل الحالات</option>{Object.entries(STATUS).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select>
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
            {field("سنوات الخبرة",textIn("experience_years",{inputMode:"numeric",type:"number",min:0,max:70}))}
            {field("شعار قصير على الكرت",textIn("tagline",{placeholder:"مثال: خدمة سريعة وضمان سنة"}))}
            {field("رابط الصورة",textIn("photo_url",{dir:"ltr"}))}
            {field("الحالة",<select value={editing.status} onChange={e=>set("status",e.target.value)} style={{...input,marginTop:4}}>{Object.entries(STATUS).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select>)}
            {field("المصدر",<select value={editing.source} onChange={e=>set("source",e.target.value)} style={{...input,marginTop:4}}>{Object.entries(SOURCE).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select>)}
          </div>
          <div style={{...label,marginTop:12}}>الاختصاصات *</div>
          <div style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:6}}>{SPECIALTIES.map(s=>
            <button key={s} onClick={()=>toggleSpec(s)} style={{border:`1px solid ${border}`,borderRadius:999,padding:"6px 12px",fontFamily:"inherit",fontSize:12,fontWeight:800,cursor:"pointer",background:editing.specialties.includes(s)?"#0F766E":bg,color:editing.specialties.includes(s)?"#fff":text}}>{SPEC_ICON[s]} {s}</button>)}</div>
          <div style={{marginTop:10}}>{field("وصف قصير",<textarea value={editing.description} onChange={e=>set("description",e.target.value)} rows={2} style={{...input,marginTop:4,resize:"vertical"}}/>)}</div>
        </div>
        <div>
          <ProfessionalCard p={{...editing,name:linkedAccount?linkedAccount.name:editing.name}} />
          <div style={{...label,marginTop:12}}>قالب الكرت</div>
          <div style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:6}}>{Object.entries(THEMES).map(([k,t])=>
            <button key={k} onClick={()=>set("card_theme",k)} title={t.label}
              style={{width:38,height:38,borderRadius:10,background:t.bg,cursor:"pointer",
                border:editing.card_theme===k?"3px solid #F59E0B":`1px solid ${border}`}} />)}</div>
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
            <div style={{fontSize:12,color:muted,marginTop:3}}>{(r.specialties||[]).join(" · ")} — {r.city}{r.district?` / ${r.district}`:""}{r.phone?` — ${r.phone}`:""} — {SOURCE[r.source]||r.source}{r.user_id?" — 👤 مرتبط بحساب":""}</div>
            {r.description&&<div style={{fontSize:12,marginTop:3}}>{r.description}</div>}</div>
          <button style={btn(false)} onClick={()=>setPreviewId(previewId===r.id?null:r.id)}>🪪 الكرت</button>
          <button style={btn(false)} onClick={()=>downloadCard(r)}>⬇️</button>
          <button style={btn(false)} onClick={()=>{setEditing({...blank(),...r,district:r.district||"",phone:r.phone||"",whatsapp:r.whatsapp||"",
            description:r.description||"",tagline:r.tagline||"",experience_years:r.experience_years??"",card_theme:r.card_theme||"emerald",
            photo_url:r.photo_url||"",user_id:r.user_id||"",city_id:r.city_id??"",district_id:r.district_id??"",village_id:r.village_id??""});setAcctQ("");}}>✏️</button>
          <button style={btn(false)} onClick={()=>remove(r)}>🗑️</button>
        </div>
        {previewId===r.id&&<div style={{maxWidth:520,marginTop:12}}><ProfessionalCard p={r} /></div>}
      </div>)}</div>}
  </div>;
}
