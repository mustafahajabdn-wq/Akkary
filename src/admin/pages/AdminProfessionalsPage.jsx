import React from "react";
import { adminDelete, adminGet, adminPatch, adminPost } from "../services/adminApi.js";

// المهنيون — إدارة فقط للاختبار (مصطفى 2026-12-31): بطاقة مهني
// (صحية/كهرباء/مهندس...) في جدول professionals المستقل، بلا ظهور
// عام بعد. الكتابة عبر وسيط الإدارة للمدير الكامل فقط خادمياً.
const SPECIALTIES = ["صحية","كهرباء","مهندس","دهان","بلاط","نجارة","حدادة وألمنيوم","تكييف","بناء وإكساء","عزل","نقل عفش","حدائق"];
const STATUS = { pending: "⏳ بانتظار الاعتماد", approved: "✅ معتمد", hidden: "🙈 مخفي" };
const SOURCE = { admin: "إدارة", self: "ذاتي", import: "استيراد" };
const COLUMNS = "id,user_id,name,specialties,city,district,phone,whatsapp,description,photo_url,status,source,created_at,updated_at";
const blank = () => ({ name:"", specialties:[], city:"", district:"", phone:"", whatsapp:"", description:"", photo_url:"", status:"pending", source:"admin", user_id:"" });
const norm = v => String(v ?? "").replace(/[ً-ٰٟ]/g,"").replace(/ة/g,"ه").replace(/ى/g,"ي").trim().toLowerCase();

export default function AdminProfessionalsPage({ DC }) {
  const [rows,setRows]=React.useState([]); const [loading,setLoading]=React.useState(true);
  const [error,setError]=React.useState(""); const [notice,setNotice]=React.useState("");
  const [query,setQuery]=React.useState(""); const [spec,setSpec]=React.useState("all");
  const [city,setCity]=React.useState("all"); const [status,setStatus]=React.useState("all");
  const [editing,setEditing]=React.useState(null); const [saving,setSaving]=React.useState(false);
  const border=DC?.border||"#DDE8E1", bg=DC?.white||"#fff", text=DC?.text||"#17251D", muted=DC?.text3||"#64748B";
  const input={width:"100%",boxSizing:"border-box",borderRadius:10,padding:"9px 10px",border:`1px solid ${border}`,background:bg,color:text,fontFamily:"inherit",fontSize:13,outline:"none"};
  const label={display:"block",fontSize:12,fontWeight:800,color:muted};
  const btn=p=>({border:p?"none":`1px solid ${border}`,borderRadius:10,padding:"9px 14px",fontFamily:"inherit",fontSize:13,fontWeight:900,cursor:"pointer",background:p?"#0F766E":bg,color:p?"#fff":text});
  const load=React.useCallback(async()=>{setLoading(true);setError("");
    try{const d=await adminGet(`/rest/v1/professionals?select=${COLUMNS}&order=created_at.desc&limit=5000`,null);
      if(!Array.isArray(d)) throw new Error("لم يرجع الجدول بيانات"); setRows(d);}
    catch(e){setError(/professionals|schema cache|does not exist|PGRST205/i.test(e?.message||"")
      ? "جدول professionals غير موجود بعد — نفّذ SQL المهنيين من صفحة SQL ثم حدّث." : (e?.message||"تعذر التحميل"));}
    finally{setLoading(false);}},[]);
  React.useEffect(()=>{load();},[load]);
  const cities=React.useMemo(()=>[...new Set(rows.map(r=>r.city).filter(Boolean))].sort(),[rows]);
  const visible=rows.filter(r=>(spec==="all"||(r.specialties||[]).includes(spec))&&(city==="all"||r.city===city)
    &&(status==="all"||r.status===status)&&(!query.trim()||norm(`${r.name} ${r.city} ${r.district} ${r.phone} ${(r.specialties||[]).join(" ")}`).includes(norm(query))));
  const set=(k,v)=>setEditing(f=>({...f,[k]:v}));
  const toggleSpec=s=>setEditing(f=>({...f,specialties:f.specialties.includes(s)?f.specialties.filter(x=>x!==s):[...f.specialties,s]}));
  async function save(){const f=editing;try{
    if(!f.name.trim()) throw new Error("الاسم لازم");
    if(!f.specialties.length) throw new Error("اختر اختصاصاً واحداً على الأقل");
    if(!f.city.trim()) throw new Error("المدينة لازمة");
    const phone=f.phone.replace(/\D/g,""); if(phone && !/^09\d{8}$/.test(phone)) throw new Error("الهاتف بصيغة 09xxxxxxxx");
    const payload={name:f.name.trim(),specialties:f.specialties,city:f.city.trim(),district:f.district.trim()||null,
      phone:phone||null,whatsapp:f.whatsapp.replace(/\D/g,"")||phone||null,description:f.description.trim()||null,
      photo_url:f.photo_url.trim()||null,status:f.status,source:f.source,user_id:f.user_id.trim()||null,
      updated_at:new Date().toISOString()};
    setSaving(true);setError("");
    const saved=f.id?await adminPatch(`/rest/v1/professionals?id=eq.${f.id}`,payload,{prefer:"return=representation",responseType:"json"})
      :await adminPost("/rest/v1/professionals",payload,{prefer:"return=representation"});
    const row=Array.isArray(saved)?saved[0]:saved; if(!row?.id) throw new Error("لم يؤكد الخادم الحفظ");
    setRows(rs=>f.id?rs.map(r=>r.id===row.id?row:r):[row,...rs]); setEditing(null);
    setNotice(`✅ حُفظ «${row.name}» — بالإدارة فقط، لا يظهر للعامة بعد`);
  }catch(e){setError(e?.message||"تعذر الحفظ");}finally{setSaving(false);}}
  async function remove(r){if(!window.confirm(`حذف بطاقة «${r.name}» نهائياً؟`))return;
    try{await adminDelete(`/rest/v1/professionals?id=eq.${r.id}`);setRows(rs=>rs.filter(x=>x.id!==r.id));setNotice(`حُذفت «${r.name}»`);}
    catch(e){setError(e?.message||"تعذر الحذف");}}
  const field=(t,n)=><label style={label}>{t}{n}</label>;
  const textIn=(k,p={})=><input value={editing[k]??""} onChange={e=>set(k,e.target.value)} style={{...input,marginTop:4}} {...p}/>;
  return <div style={{maxWidth:980,margin:"0 auto",padding:12,color:text}}>
    <h2 style={{margin:"4px 0"}}>🔧 المهنيون — إدارة فقط للاختبار</h2>
    <p style={{fontSize:13,color:muted,lineHeight:1.8}}>بطاقات صحية وكهرباء ومهندسين وغيرهم في جدول <b>professionals</b>. لا تظهر للعامة بعد؛ الاعتماد هنا للاختبار أولاً.</p>
    {notice&&<div style={{background:"#ECFDF5",border:"1px solid #A7F3D0",borderRadius:10,padding:10,marginBottom:10,fontSize:13}}>{notice}</div>}
    {error&&<div style={{background:"#FEF2F2",border:"1px solid #FECACA",borderRadius:10,padding:10,marginBottom:10,fontSize:13}}>❌ {error}</div>}
    <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:10}}>
      <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="🔎 ابحث: اسم، مدينة، هاتف…" style={{...input,flex:"2 1 200px",width:"auto"}}/>
      <select value={spec} onChange={e=>setSpec(e.target.value)} style={{...input,flex:"1 1 130px",width:"auto"}}><option value="all">كل الاختصاصات</option>{SPECIALTIES.map(s=><option key={s}>{s}</option>)}</select>
      <select value={city} onChange={e=>setCity(e.target.value)} style={{...input,flex:"1 1 120px",width:"auto"}}><option value="all">كل المدن</option>{cities.map(c=><option key={c}>{c}</option>)}</select>
      <select value={status} onChange={e=>setStatus(e.target.value)} style={{...input,flex:"1 1 140px",width:"auto"}}><option value="all">كل الحالات</option>{Object.entries(STATUS).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select>
      <button style={btn(true)} onClick={()=>setEditing(blank())}>+ مهني جديد</button>
    </div>
    <div style={{fontSize:12,color:muted,marginBottom:8}}>يعرض {visible.length} من {rows.length}</div>
    {editing&&<div style={{border:`1px solid ${border}`,borderRadius:14,padding:14,marginBottom:12,background:bg}}>
      <b>{editing.id?"✏️ تعديل مهني":"+ مهني جديد"}</b>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(170px,1fr))",gap:10,marginTop:10}}>
        {field("الاسم *",textIn("name"))}{field("المدينة *",textIn("city"))}{field("الحي / المنطقة",textIn("district"))}
        {field("الهاتف 09…",textIn("phone",{inputMode:"tel",dir:"ltr"}))}{field("واتساب (إن اختلف)",textIn("whatsapp",{inputMode:"tel",dir:"ltr"}))}
        {field("رابط الصورة",textIn("photo_url",{dir:"ltr"}))}
        {field("الحالة",<select value={editing.status} onChange={e=>set("status",e.target.value)} style={{...input,marginTop:4}}>{Object.entries(STATUS).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select>)}
        {field("المصدر",<select value={editing.source} onChange={e=>set("source",e.target.value)} style={{...input,marginTop:4}}>{Object.entries(SOURCE).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select>)}
      </div>
      <div style={{...label,marginTop:12}}>الاختصاصات *</div>
      <div style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:6}}>{SPECIALTIES.map(s=>
        <button key={s} onClick={()=>toggleSpec(s)} style={{border:`1px solid ${border}`,borderRadius:999,padding:"6px 12px",fontFamily:"inherit",fontSize:12,fontWeight:800,cursor:"pointer",background:editing.specialties.includes(s)?"#0F766E":bg,color:editing.specialties.includes(s)?"#fff":text}}>{s}</button>)}</div>
      <div style={{marginTop:10}}>{field("وصف قصير",<textarea value={editing.description} onChange={e=>set("description",e.target.value)} rows={2} style={{...input,marginTop:4,resize:"vertical"}}/>)}</div>
      <div style={{display:"flex",gap:8,marginTop:12}}><button style={btn(true)} disabled={saving} onClick={save}>{saving?"جارٍ الحفظ…":"حفظ"}</button>
      <button style={btn(false)} onClick={()=>setEditing(null)}>إلغاء</button></div>
    </div>}
    {loading?<p>جارٍ التحميل…</p>:visible.length===0?<p style={{color:muted}}>لا مهنيين بعد — أضف أول بطاقة للاختبار.</p>:
    <div style={{display:"grid",gap:8}}>{visible.map(r=>
      <div key={r.id} style={{border:`1px solid ${border}`,borderRadius:12,padding:12,background:bg,display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
        <div style={{flex:"1 1 220px"}}><b>{r.name}</b> <span style={{fontSize:12}}>{STATUS[r.status]||r.status}</span>
          <div style={{fontSize:12,color:muted,marginTop:3}}>{(r.specialties||[]).join(" · ")} — {r.city}{r.district?` / ${r.district}`:""}{r.phone?` — ${r.phone}`:""} — {SOURCE[r.source]||r.source}</div>
          {r.description&&<div style={{fontSize:12,marginTop:3}}>{r.description}</div>}</div>
        <button style={btn(false)} onClick={()=>setEditing({...blank(),...r,district:r.district||"",phone:r.phone||"",whatsapp:r.whatsapp||"",description:r.description||"",photo_url:r.photo_url||"",user_id:r.user_id||""})}>✏️</button>
        <button style={btn(false)} onClick={()=>remove(r)}>🗑️</button>
      </div>)}</div>}
  </div>;
}
