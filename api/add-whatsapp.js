import { FALLBACK_WA, cleanPhone, fetchWhatsappOffer } from "./_lib/whatsappOffer.js";

function page(waNumber) {
  const safeNumber = cleanPhone(waNumber) || FALLBACK_WA;

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="robots" content="noindex,nofollow">
  <meta name="theme-color" content="#1A4A2E">
  <title>أعلن عبر واتساب | طابو أخضر</title>
  <style>
    *{box-sizing:border-box}body{margin:0;min-height:100vh;background:#F4F7F5;color:#1A1A1A;font-family:Tajawal,Arial,sans-serif;direction:rtl}.hero{background:#1A4A2E;color:#fff;padding:42px 16px 52px}.home{display:inline-block;border-radius:20px;background:rgba(255,255,255,.18);color:#fff;padding:7px 14px;font-size:13px;font-weight:800;text-decoration:none}.title{margin:22px 0 6px;font-size:22px;font-weight:950}.sub{margin:0;color:rgba(255,255,255,.78);font-size:13px;line-height:1.8}.wrap{margin-top:-28px;padding:0 14px 40px}.card{max-width:620px;margin:0 auto 14px;background:#fff;border:1px solid #E0DBD0;border-radius:20px;padding:18px 16px;box-shadow:0 10px 28px rgba(0,0,0,.08)}.section-label{margin:0 0 12px;color:#737373;font-size:11px;font-weight:900;letter-spacing:1px;text-transform:uppercase}.chips{display:flex;flex-wrap:wrap;gap:7px}.choice input{position:absolute;opacity:0;pointer-events:none}.choice span{display:inline-block;border:1.5px solid #E0DBD0;border-radius:20px;background:#fff;color:#555;padding:7px 14px;font-size:13px;font-weight:700}.choice input:checked+span{border-color:#1A4A2E;background:#1A4A2E;color:#fff;font-weight:950}label{display:block;margin:0 0 14px}.label{display:block;margin:0 0 6px;padding-right:2px;color:#1A4A2E;font-size:12px;font-weight:900}input[type=text],input[type=number],select,textarea{width:100%;border:1.5px solid #E0DBD0;border-radius:12px;background:#fff;color:#1A1A1A;padding:11px 13px;font:inherit;font-size:14px;outline:0;direction:rtl}textarea{min-height:105px;resize:vertical;line-height:1.7}.note{max-width:620px;margin:0 auto 14px;border-radius:12px;background:#FEF3C7;color:#92400E;padding:10px 14px;font-size:12px;line-height:1.7}.send{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;max-width:620px;margin:0 auto;border:0;border-radius:16px;background:#25D366;color:#fff;padding:15px 0;font:inherit;font-size:16px;font-weight:950;box-shadow:0 4px 16px rgba(37,211,102,.35)}.sent{display:none;max-width:620px;margin:0 auto 14px;border:1px solid #BBF7D0;border-radius:16px;background:#F0FDF4;color:#166534;padding:12px 14px;font-size:13px;line-height:1.8;text-align:center}
  </style>
</head>
<body>
<header class="hero"><a class="home" href="/">🏠 الرئيسية</a><h1 class="title">أعلن بدون تسجيل دخول</h1><p class="sub">املأ التفاصيل وسنرسلها مباشرة عبر واتساب 💬</p></header>
<main class="wrap">
<section class="card"><p class="section-label">نوع العرض</p><div class="chips">
<label class="choice"><input type="radio" name="offer" value="للبيع" checked><span>للبيع</span></label>
<label class="choice"><input type="radio" name="offer" value="للإيجار"><span>للإيجار</span></label>
<label class="choice"><input type="radio" name="offer" value="مطلوب شراء"><span>مطلوب شراء</span></label>
<label class="choice"><input type="radio" name="offer" value="مطلوب إيجار"><span>مطلوب إيجار</span></label>
</div></section>
<section class="card"><p class="section-label">نوع العقار</p><div class="chips">
<label class="choice"><input type="radio" name="type" value="شقة" checked><span>شقة</span></label>
<label class="choice"><input type="radio" name="type" value="منزل"><span>منزل</span></label>
<label class="choice"><input type="radio" name="type" value="أرض"><span>أرض</span></label>
<label class="choice"><input type="radio" name="type" value="محل تجاري"><span>محل تجاري</span></label>
<label class="choice"><input type="radio" name="type" value="مكتب"><span>مكتب</span></label>
<label class="choice"><input type="radio" name="type" value="مستودع"><span>مستودع</span></label>
<label class="choice"><input type="radio" name="type" value="فيلا"><span>فيلا</span></label>
<label class="choice"><input type="radio" name="type" value="استوديو"><span>استوديو</span></label>
<label class="choice"><input type="radio" name="type" value="غرفة"><span>غرفة</span></label>
<label class="choice"><input type="radio" name="type" value="عقار آخر"><span>عقار آخر</span></label>
</div></section>
<section class="card"><p class="section-label">الموقع</p><label><span class="label">المدينة *</span><select id="city"><option value="">اختر المدينة</option><option>دمشق</option><option>حلب</option><option>حمص</option><option>حماة</option><option>اللاذقية</option><option>طرطوس</option><option>دير الزور</option><option>الرقة</option><option>إدلب</option><option>الحسكة</option><option>درعا</option><option>القنيطرة</option><option>ريف دمشق</option></select></label><label><span class="label">الحي أو المنطقة</span><input id="district" type="text" placeholder="مثال: المزة، الفردوس..."></label></section>
<section class="card"><p class="section-label">التفاصيل</p><label><span class="label">المساحة (م²)</span><input id="area" type="number" inputmode="numeric" placeholder="مثال: 120"></label><label><span class="label">السعر</span><input id="price" type="text" placeholder="مثال: 50,000$ أو 500,000 ليرة"></label><label><span class="label">وصف الإعلان *</span><textarea id="desc" placeholder="اكتب تفاصيل إضافية عن العقار..."></textarea></label></section>
<div class="note">📸 بعد إرسال الرسالة، يمكنك إضافة صور العقار مباشرة في محادثة واتساب.</div><div id="sent" class="sent">تم فتح واتساب. تحقق من التطبيق وأرسل الرسالة المُعدّة.</div><button id="send" class="send" type="button"><span>💬</span> إرسال عبر واتساب</button>
</main>
<script>
(function(){
var waNumber=${JSON.stringify(safeNumber)};
function one(q){return document.querySelector(q)}
function val(id){var el=document.getElementById(id);return el&&el.value?String(el.value).trim():""}
function checked(name,fallback){var el=one('input[name="'+name+'"]:checked');return el?el.value:fallback}
function message(){var city=val("city"),district=val("district"),area=val("area"),price=val("price"),desc=val("desc")||"(لم يُكتب وصف)";var loc=city?city+(district?" — "+district:""):"(لم يُحدَّد)";var lines=["إعلان عقاري — "+checked("offer","للبيع"),"النوع: "+checked("type","شقة"),"الموقع: "+loc,area?"المساحة: "+area+" م²":null,price?"السعر: "+price:null,"التفاصيل: "+desc,"","— أُرسل عبر طابو أخضر"];var out=[];for(var i=0;i<lines.length;i++){if(lines[i]!==null)out.push(lines[i])}return out.join("\\n")}
function openUrl(url){if(/FBAN|FBAV|FB_IAB|Instagram/i.test(navigator.userAgent||"")){window.location.href=url;return}var w=null;try{w=window.open(url,"_blank","noopener,noreferrer")}catch(e){}if(!w)window.location.href=url}
document.getElementById("send").onclick=function(){if(!waNumber||waNumber==="963000000000"){alert("تعذر تحميل رقم واتساب حاليًا.");return}document.getElementById("sent").style.display="block";openUrl("https://api.whatsapp.com/send?phone="+encodeURIComponent(waNumber)+"&text="+encodeURIComponent(message()))};
}());
</script>
</body>
</html>`;
}

function geoHeader(req, name) {
  const value = String(req.headers?.[name] || "").trim();
  if (!value) return "";
  try {
    return decodeURIComponent(value).slice(0, 80);
  } catch {
    return value.slice(0, 80);
  }
}

export default async function handler(req, res) {
  // نقطة الإعداد القديمة /api/add-whatsapp-config تُعاد كتابتها إلى
  // ?config=1 هنا، حتى لا تستهلك دالة Vercel مستقلة من حدّ الدوال.
  const url = new URL(req.url || "/", "https://www.blabladar.com");
  // بلد الزائر ومدينته التقريبية من ترويسات Vercel الجغرافية،
  // مدموجة هنا حتى لا تستهلك دالة مستقلة. لا يُقرأ IP ولا يُحفظ؛
  // المدينة تقريبية وقد تكون مدينة مزود الاتصال لا الزائر.
  if (url.searchParams.get("geo") === "1") {
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.end(
      JSON.stringify({
        country: geoHeader(req, "x-vercel-ip-country"),
        city: geoHeader(req, "x-vercel-ip-city"),
        region: geoHeader(req, "x-vercel-ip-country-region"),
      })
    );
    return;
  }
  if (url.searchParams.get("config") === "1") {
    const whatsapp_offer = await fetchWhatsappOffer("", "add-whatsapp-config");
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.end(JSON.stringify({ whatsapp_offer: whatsapp_offer || FALLBACK_WA }));
    return;
  }

  const waNumber = await fetchWhatsappOffer();
  res.statusCode = 200;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  res.end(page(waNumber));
}
