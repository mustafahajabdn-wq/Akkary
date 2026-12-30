import React, { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { adminGet, adminPost } from "../services/adminApi.js";

// إدارة خريطة الفنادق: تعديل العنوان/السعر التقريبي/الهاتف/الإخفاء لكل
// فندق. التعديلات في app_settings بمفتاح hotel_overrides، والإظهار العام
// بمفتاح hotel_map_enabled (افتراضياً مفعّل). لا جدول جديد.
export default function AdminHotelsPage({ user, DC }) {
  const [items,setItems]=useState([]); const [overrides,setOverrides]=useState({});
  const [query,setQuery]=useState(""); const [editKey,setEditKey]=useState("");
  const [form,setForm]=useState({address:"",priceApprox:"",phone:"",visible:true}); const [msg,setMsg]=useState("");
  useEffect(()=>{
    fetch("/api/area-page?hotels=1").then(r=>r.json()).then(d=>setItems(d.items||[])).catch(()=>{});
    adminGet("/rest/v1/app_settings?select=value&key=eq.hotel_overrides",[])
      .then(rows=>{try{setOverrides(JSON.parse(rows?.[0]?.value||"{}"))}catch{setOverrides({})}}).catch(()=>{});
  },[]);
  const shown=useMemo(()=>items.filter(i=>!query||`${i.name} ${i.city} ${i.address}`.includes(query.trim())).slice(0,80),[items,query]);
  if(user?.role!=="admin") return <Navigate to="/admin/dashboard" replace/>;
  const persist=async(next,ok)=>{try{await adminPost("/rest/v1/app_settings?on_conflict=key",{key:"hotel_overrides",value:JSON.stringify(next),label:"تعديلات خريطة الفنادق"},{prefer:"resolution=merge-duplicates,return=minimal"});setOverrides(next);setMsg(ok)}catch(e){setMsg(`❌ ${e.message}`)}};
  const openEdit=(i)=>{setEditKey(i.key);setForm({address:i.address||"",priceApprox:i.priceApprox||"",phone:i.phone||"",visible:overrides[i.key]?.visible!==false})};
  const save=()=>persist({...overrides,[editKey]:{...form,priceDate:form.priceApprox?new Date().toISOString().slice(0,10):"",priceSource:"إدارة الموقع"}},"✅ حُفظ. يظهر للعامة بعد تحديث ذاكرة الخادم (حتى ساعة).");
  const reset=()=>{const n={...overrides};delete n[editKey];persist(n,"✅ أُلغي التعديل.")};
  const input={width:"100%",padding:9,borderRadius:10,border:"1px solid #ccc",marginBottom:8,boxSizing:"border-box"};
  return (<div dir="rtl" style={{padding:14,maxWidth:820,margin:"0 auto",color:DC?.text}}>
    <h2>🏨 الفنادق — العنوان والسعر والهاتف</h2>
    <p style={{fontSize:13,opacity:.8}}>{items.length} فندقاً من خرائط مفتوحة وروابط. حرّر العنوان أو السعر التقريبي أو الهاتف أو اخفِ فندقاً. إظهار الخريطة كلها من الإعدادات ← «خريطة الفنادق».</p>
    <input style={input} value={query} onChange={e=>setQuery(e.target.value)} placeholder="ابحث عن فندق أو مدينة…"/>
    {msg&&<div style={{marginBottom:10}}>{msg}</div>}
    {shown.map(i=>(<div key={i.key} style={{border:"1px solid #ddd",borderRadius:12,padding:10,marginBottom:8}}>
      <b>{i.name}</b> — {i.city}{i.priceApprox?` · ${i.priceApprox}`:""}{i.phone?` · ${i.phone}`:""}
      {overrides[i.key]&&<span> ✏️ معدّل</span>}
      <button onClick={()=>openEdit(i)} style={{float:"left",padding:"4px 12px",borderRadius:8}}>تحرير</button>
      {editKey===i.key&&<div style={{marginTop:12}}>
        <label>العنوان</label><input style={input} value={form.address} onChange={e=>setForm({...form,address:e.target.value})}/>
        <label>السعر التقريبي (مثال: نحو 20$ لليلة)</label><input style={input} value={form.priceApprox} onChange={e=>setForm({...form,priceApprox:e.target.value})}/>
        <label>الهاتف</label><input style={input} value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/>
        <label style={{display:"block",marginBottom:8}}><input type="checkbox" checked={form.visible} onChange={e=>setForm({...form,visible:e.target.checked})}/> ظاهر في الخريطة العامة</label>
        <button onClick={save} style={{padding:"8px 18px",borderRadius:10,marginInlineEnd:8}}>حفظ</button>
        <button onClick={reset} style={{padding:"8px 18px",borderRadius:10}}>إلغاء التعديل</button>
      </div>}
    </div>))}
    {!items.length&&<div>جارٍ التحميل… إن بقي فارغاً فالخادم لم ينتشر بعد.</div>}
  </div>);
}
