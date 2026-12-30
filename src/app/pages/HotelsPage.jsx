import React, { useEffect, useMemo, useRef, useState } from "react";
import { ensureLeafletLoaded } from "../../shared/utils/leafletLoader.js";

// خريطة الفنادق: اسم/عنوان/سعر تقريبي/هاتف إن وُجد مصدر.
// البيانات من /api/area-page?hotels=1 (OpenStreetMap + روابط + تعديلات الإدارة).
export default function HotelsPage({ DC }) {
  const [data, setData] = useState(null);
  const [city, setCity] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const mapRef = useRef(null), mapInst = useRef(null), layerRef = useRef(null);
  useEffect(() => { fetch("/api/area-page?hotels=1").then(r=>r.json()).then(setData).catch(()=>setData({enabled:true,items:[]})); }, []);
  const items = data?.items || [];
  const cities = useMemo(()=>[...new Set(items.map(i=>i.city).filter(Boolean))].sort(),[items]);
  const shown = useMemo(()=>items.filter(i=>(!city||i.city===city)&&(!query||`${i.name} ${i.city} ${i.address} ${(i.features||[]).join(" ")}`.includes(query.trim()))).sort((a,b)=>(b.recommendations||0)-(a.recommendations||0)),[items,city,query]);
  useEffect(()=>{
    if(!data?.enabled||!mapRef.current) return; let cancelled=false;
    ensureLeafletLoaded({addZFix:true}).then(L=>{
      if(cancelled||!mapRef.current) return;
      if(!mapInst.current){ mapInst.current=L.map(mapRef.current,{scrollWheelZoom:false}).setView([34.8,38],7);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{attribution:"© OpenStreetMap"}).addTo(mapInst.current);
        layerRef.current=L.layerGroup().addTo(mapInst.current); }
      layerRef.current.clearLayers();
      shown.filter(i=>i.lat!=null&&i.lng!=null).slice(0,500).forEach(i=>{ L.circleMarker([i.lat,i.lng],{radius:7,color:"#fff",weight:1.5,fillColor:i.priceApprox?"#16a34a":"#2563eb",fillOpacity:.9})
        .addTo(layerRef.current).bindTooltip(i.name).on("click",()=>setSelected(i)); });
      if(shown.length) mapInst.current.fitBounds(L.latLngBounds(shown.filter(i=>i.lat!=null&&i.lng!=null).slice(0,500).map(i=>[i.lat,i.lng])).pad(.08));
      setTimeout(()=>mapInst.current?.invalidateSize(),60);
    }).catch(()=>{});
    return ()=>{cancelled=true};
  },[data,shown]);
  const card={background:DC?.card||"#fff",color:DC?.text||"#111",borderRadius:14,padding:14,marginBottom:10,boxShadow:"0 1px 6px rgba(0,0,0,.08)"};
  const detail=(i)=>(<div style={{fontSize:13,marginTop:6,lineHeight:1.9}}>
    <div>📍 {i.address||i.addressApprox||i.city}</div>
    {i.lat!=null&&i.lng!=null?<div>🧭 الإحداثيات: <span dir="ltr">{Number(i.lat).toFixed(6)}, {Number(i.lng).toFixed(6)}</span> ({i.geoPrecision==="exact"?"دقيقة":i.geoPrecision==="neighborhood"?"تقريبية للحي":"تقريبية للمدينة"}) · <a href={`https://www.openstreetmap.org/?mlat=${i.lat}&mlon=${i.lng}#map=16/${i.lat}/${i.lng}`} target="_blank" rel="noreferrer">افتح على الخريطة</a></div>:<div>🧭 الإحداثيات غير معروفة</div>}
    {i.summary&&<div style={{background:"#fffbeb",borderRadius:10,padding:"7px 10px",marginTop:6}}>💬 {i.summary}</div>}
    {i.priceApprox?<div>💵 السعر التقريبي: <b>{i.priceApprox}</b>{i.priceDate?` (${i.priceDate})`:""}</div>:<div>💵 السعر: غير مذكور بمصدرنا</div>}
    {i.phone?<div>📞 <a href={`tel:${i.phone.split("/")[0].trim()}`} dir="ltr">{i.phone}</a></div>:<div>📞 الهاتف: غير مذكور</div>}
    {i.stars&&<div>⭐ {i.stars} نجوم</div>}
    {i.recommendations>0&&<div>👍 نصح به {i.recommendations} بالتعليقات</div>}
    {(i.features||[]).length>0&&<div style={{display:"flex",gap:5,flexWrap:"wrap",marginTop:4}}>{i.features.map(f=><span key={f} style={{background:"#f3f4f6",borderRadius:999,padding:"2px 9px",fontSize:12}}>{f}</span>)}</div>}
    <div style={{opacity:.6,fontSize:12}}>المصدر: {i.source}{i.priceSource?` · السعر: ${i.priceSource}`:""}</div>
  </div>);
  if(!data) return <div style={{padding:24,textAlign:"center"}}>جارٍ تحميل الفنادق…</div>;
  if(!data.enabled) return <div style={{padding:24,textAlign:"center"}}>خريطة الفنادق مخفية حالياً.</div>;
  return (<div dir="rtl" style={{padding:"14px 12px 90px",maxWidth:860,margin:"0 auto"}}>
    <h1 style={{fontSize:22,margin:"4px 0"}}>🏨 خريطة الفنادق</h1>
    <p style={{opacity:.75,fontSize:13,marginTop:0}}>فنادق سوريا من خرائط مفتوحة وروابط مجمعة. السعر تقريبي بتاريخ مصدره إن ذُكر، والهاتف إن وُجد — تأكد قبل الحجز.</p>
    <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:10}}>
      <select value={city} onChange={e=>setCity(e.target.value)} style={{padding:"9px 10px",borderRadius:10}}>
        <option value="">كل المدن</option>{cities.map(c=><option key={c} value={c}>{c}</option>)}
      </select>
      <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="ابحث عن فندق أو عنوان…"
        style={{flex:1,minWidth:160,padding:"9px 10px",borderRadius:10,border:"1px solid #ccc"}}/>
    </div>
    <div ref={mapRef} style={{height:340,borderRadius:16,overflow:"hidden",marginBottom:12}}/>
    <div style={{fontSize:13,opacity:.8,marginBottom:10}}>{shown.length} فندقاً — الأخضر له سعر تقريبي مذكور. اضغط نقطة أو بطاقة.</div>
    {selected&&<div style={{...card,border:"2px solid #2563eb"}}><b>{selected.name}</b> — {selected.city}{detail(selected)}</div>}
    {shown.slice(0,100).map(i=>(<button key={i.key} onClick={()=>setSelected(i)} style={{...card,display:"block",width:"100%",textAlign:"right",border:"none",cursor:"pointer"}}>
      <b>{i.name}</b> <span style={{opacity:.7}}>{i.city}</span>
      {i.priceApprox&&<span style={{float:"left",background:"#16a34a",color:"#fff",borderRadius:999,padding:"2px 10px"}}>{i.priceApprox}</span>}
      {detail(i)}
    </button>))}
  </div>);
}
