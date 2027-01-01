import { buildAdminHeaders, buildSupabaseUrl } from "./_lib/adminUtils.js";
import { isValidDemandToken } from "./_lib/matchToken.js";
import { applyMatchOptout, normalizePhone, readMatchOptouts } from "./_lib/matchOptouts.js";
import { matchScore, matchCounterpartTypes, isWantListingType, isShowWantMatchesEnabled, isGlobalMatchEnabled } from "../src/shared/utils/wantMatching.js";
import { SMART_ALERT_SETTING_KEYS, parseSmartAlertSettings } from "../src/shared/services/smartAlerts.js";

// روابط خيارات رسالة التطابقات: المزيد / إيقاف / احذف رقمي.
// GET يعرض صفحة تأكيد فقط ولا ينفّذ شيئاً، حتى لا تُفعّل معاينة واتساب
// للرابط أو ماسحات الروابط الإجراء عند إرسال الرسالة. التنفيذ عند POST
// من زر التأكيد، وبعد التحقق خادمياً من الرمز السرّي الخاص بالطلب
// (مشتق بـHMAC خادمياً ولا يُحفظ في قاعدة البيانات). حالة الإيقاف وطلبات
// المزيد تُحفظ في جدول match_optouts (صف لكل إجراء)، مع قراءة المفتاح
// القديم investment_match_optouts_v1 احتياطاً وترحيله عند أول كتابة.
const ALERT_ACTIONS = {
  alert_more: {
    title: "المزيد من التنبيهات",
    confirm: "نعم، جدّد تنبيهي واستمر",
    doneTitle: "تم تجديد تنبيهك ✓",
    doneText: "سنستمر بإرسال الإعلانات المطابقة لتنبيهك عبر واتساب."
  },
  alert_stop: {
    title: "إيقاف هذا التنبيه",
    confirm: "نعم، أوقف هذا التنبيه",
    doneTitle: "تم إيقاف التنبيه ✓",
    doneText: "لن تصلك إعلانات مطابقة لهذا التنبيه بعد الآن. يمكنك إعادة تشغيله من «تنبيهاتي» في حسابك."
  },
  alert_delete: {
    title: "حذف رقمك نهائياً",
    confirm: "نعم، احذف رقمي نهائياً من رسائل التنبيهات",
    doneTitle: "تم حذف رقمك نهائياً ✓",
    doneText: "لن تصلك رسائل تنبيهات أو تطابقات بعد الآن. إعلاناتك في التطبيق لم تُحذف."
  }
};

const ACTIONS = {
  more: {
    title: "طلب المزيد من العروض",
    confirm: "نعم، أريد عروضاً مطابقة إضافية",
    doneTitle: "تم تسجيل طلبك ✓",
    doneText: "سنرسل لك عروضاً مطابقة إضافية قريباً عبر واتساب."
  },
  stop: {
    title: "إيقاف التطابقات لهذا البحث",
    confirm: "نعم، أوقف التطابقات لهذا البحث",
    doneTitle: "تم إيقاف التطابقات لهذا البحث ✓",
    doneText: "لن تصلك عروض مطابقة لهذا الطلب بعد الآن. إعلاناتك في التطبيق كما هي."
  },
  delete: {
    title: "حذف رقمك نهائياً",
    confirm: "نعم، احذف رقمي نهائياً من رسائل التطابقات",
    doneTitle: "تم حذف رقمك نهائياً ✓",
    doneText: "لن تصلك رسائل تطابقات بعد الآن. إعلاناتك في التطبيق لم تُحذف."
  }
};

function page({ title, text, form = null, status = 200 }) {
  const formHtml = form
    ? `<form method="post" action="/api/match-action">
        <input type="hidden" name="d" value="${form.d}">
        <input type="hidden" name="a" value="${form.a}">
        <input type="hidden" name="t" value="${form.t}">
        <button type="submit" class="btn">${form.confirm}</button>
      </form>`
    : "";
  return {
    status,
    html: `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="robots" content="noindex,nofollow">
  <meta name="theme-color" content="#1A4A2E">
  <title>${title} | طابو أخضر</title>
  <style>
    *{box-sizing:border-box}body{margin:0;min-height:100vh;background:#F4F7F5;color:#1A1A1A;font-family:Tajawal,Arial,sans-serif;direction:rtl}.hero{background:#1A4A2E;color:#fff;padding:42px 16px 52px}.home{display:inline-block;border-radius:20px;background:rgba(255,255,255,.18);color:#fff;padding:7px 14px;font-size:13px;font-weight:800;text-decoration:none}.title{margin:22px 0 6px;font-size:22px;font-weight:950}.wrap{margin-top:-28px;padding:0 14px 40px}.card{max-width:520px;margin:0 auto;background:#fff;border:1px solid #E0DBD0;border-radius:20px;padding:22px 18px;box-shadow:0 10px 28px rgba(0,0,0,.08);text-align:center}.text{margin:0 0 18px;color:#444;font-size:15px;line-height:1.9}.btn{display:block;width:100%;border:0;border-radius:16px;background:#1A4A2E;color:#fff;padding:15px 0;font:inherit;font-size:16px;font-weight:950;cursor:pointer}
  </style>
</head>
<body>
<header class="hero"><a class="home" href="/">🏠 الرئيسية</a><h1 class="title">${title}</h1></header>
<main class="wrap"><section class="card"><p class="text">${text}</p>${formHtml}</section></main>
</body>
</html>`
  };
}

function sendPage(res, { status, html }) {
  res.statusCode = status;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
  res.end(html);
}

function invalidPage() {
  return page({
    title: "الرابط غير صالح",
    text: "هذا الرابط غير صالح أو لم يعد يعمل. يمكنك الرد على رسالة واتساب بكلمة: المزيد، أو إيقاف، أو احذف رقمي.",
    status: 403
  });
}

async function phoneOfDemand(demandId) {
  const response = await fetch(
    buildSupabaseUrl(`/rest/v1/listings?select=phone,phone2&id=eq.${encodeURIComponent(demandId)}&limit=1`),
    { headers: buildAdminHeaders() }
  );
  if (!response.ok) return "";
  const rows = await response.json().catch(() => []);
  const row = Array.isArray(rows) ? rows[0] : null;
  return normalizePhone(row?.phone) || normalizePhone(row?.phone2);
}

async function readParams(req) {
  if (req.method === "POST") {
    if (req.body && typeof req.body === "object") return req.body;
    const chunks = [];
    for await (const chunk of req) chunks.push(Buffer.from(chunk));
    const raw = Buffer.concat(chunks).toString("utf8");
    return Object.fromEntries(new URLSearchParams(raw));
  }
  const url = new URL(req.url || "/", "https://www.blabladar.com");
  return Object.fromEntries(url.searchParams);
}

// مطابقة الإعلان مع الطرف المقابل باتجاهيها: عرض←طلبات وطلب←عروض.
// لا تُعرض إلا إن فعّلت الإدارة خيار اتجاهها لحساب صاحب الإعلان:
// العرض show_supply_want_matches والطلب show_want_supply_matches،
// منفصلين والافتراضي غير مفعّل (قبل لصق SQL يعود للقديم إن وُجد).
// وفوقهما المفتاحان العامان للموقع كله (want/supply_match_section_enabled،
// الافتراضي مفعّل): إطفاء العام يخفي المطابقة خادمياً مهما كان خيار اليوزر.
// التحقق هنا خادمياً، ولا تُرجع أي مطابقة لحساب غير مفعّل.
async function listingMatches(res, listingId, expectedWant) {
  const send = payload => {
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.end(JSON.stringify(payload));
  };
  const fields = "id,user_id,title,city,district,type,category,price,currency,total_area,created_at";
  const listingRes = await fetch(
    buildSupabaseUrl(`/rest/v1/listings?select=${fields}&id=eq.${encodeURIComponent(listingId)}&status=eq.active&admin_status=eq.approved&limit=1`),
    { headers: buildAdminHeaders() }
  );
  const listings = listingRes.ok ? await listingRes.json().catch(() => []) : [];
  const listing = Array.isArray(listings) ? listings[0] : null;
  const counterpartTypes = listing ? matchCounterpartTypes(listing.type) : null;
  if (!listing || !counterpartTypes || isWantListingType(listing.type) !== expectedWant || !listing.user_id || !listing.city) {
    return send({ enabled: false, matches: [] });
  }
  const settingsRes = await fetch(
    buildSupabaseUrl(`/rest/v1/app_settings?select=key,value&key=in.("want_match_section_enabled","supply_match_section_enabled")`),
    { headers: buildAdminHeaders() }
  ).catch(() => null);
  const settingRows = settingsRes?.ok ? await settingsRes.json().catch(() => []) : [];
  if (!isGlobalMatchEnabled(settingRows, expectedWant)) {
    return send({ enabled: false, matches: [] });
  }
  let profileRes = await fetch(
    buildSupabaseUrl(`/rest/v1/profiles?select=show_supply_want_matches,show_want_supply_matches&id=eq.${encodeURIComponent(listing.user_id)}&limit=1`),
    { headers: buildAdminHeaders() }
  );
  if (!profileRes.ok) {
    profileRes = await fetch(
      buildSupabaseUrl(`/rest/v1/profiles?select=show_want_matches&id=eq.${encodeURIComponent(listing.user_id)}&limit=1`),
      { headers: buildAdminHeaders() }
    );
  }
  const profiles = profileRes.ok ? await profileRes.json().catch(() => []) : [];
  if (!Array.isArray(profiles) || !isShowWantMatchesEnabled(profiles[0], expectedWant)) {
    return send({ enabled: false, matches: [] });
  }
  const typeFilter = `in.(${counterpartTypes.map(t => `"${t}"`).join(",")})`;
  const counterparts = [];
  for (let offset = 0; offset < 3000; offset += 1000) {
    const r = await fetch(
      buildSupabaseUrl(`/rest/v1/listings?select=${fields}&status=eq.active&admin_status=eq.approved&city=eq.${encodeURIComponent(listing.city)}&type=${encodeURIComponent(typeFilter)}&id=neq.${encodeURIComponent(listing.id)}&order=created_at.desc&offset=${offset}&limit=1000`),
      { headers: buildAdminHeaders() }
    );
    const rows = r.ok ? await r.json().catch(() => []) : [];
    if (!Array.isArray(rows) || rows.length === 0) break;
    counterparts.push(...rows);
    if (rows.length < 1000) break;
  }
  const matches = counterparts
    .map(other => ({
      supply: other,
      result: expectedWant ? matchScore(listing, other) : matchScore(other, listing)
    }))
    .filter(row => row.result)
    .sort((a, b) => b.result.score - a.result.score)
    .slice(0, 6)
    .map(({ supply: other, result }) => ({
      supply: {
        id: other.id, title: other.title, city: other.city,
        district: other.district, type: other.type, category: other.category,
        price: other.price, currency: other.currency, total_area: other.total_area
      },
      result
    }));
  return send({ enabled: true, matches });
}


// إعدادات التنبيهات الذكية للواجهة العامة تُقرأ خادمياً بمفتاح
// service_role لا من العميل: سياسة RLS على app_settings قائمة بيضاء
// لا تشمل مفاتيح smart_alerts_*، فكانت القراءة العامة تعود بلا صفوف
// ويُفسَّر الغياب إظهاراً رغم ضبط الإدارة false. هنا تصل القيمة
// المخزنة كما هي، والغياب/العطل = enabled:false (إغلاق آمن).
async function smartAlertSettings(res) {
  const send = payload => {
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.end(JSON.stringify(payload));
  };
  try {
    const r = await fetch(
      buildSupabaseUrl(`/rest/v1/app_settings?select=key,value&key=in.(${SMART_ALERT_SETTING_KEYS.map(k => `"${k}"`).join(",")})`),
      { headers: buildAdminHeaders() }
    );
    const rows = r.ok ? await r.json().catch(() => []) : [];
    const map = Object.fromEntries(
      (Array.isArray(rows) ? rows : []).map(row => [row.key, row.value])
    );
    return send(parseSmartAlertSettings(map));
  } catch {
    return send(parseSmartAlertSettings({}));
  }
}

// روابط رسالة التنبيه الذكي: d = معرّف التسليم، t = رمزه السرّي.
// نفس نمط التأكيد: GET عرض فقط، والتنفيذ عند POST.
async function alertAction(req, res, params) {
  const deliveryId = String(params.d ?? "").trim();
  const action = String(params.a ?? "").trim();
  const token = String(params.t ?? "").trim();
  const spec = ALERT_ACTIONS[action];
  if (!/^[0-9a-f-]{36}$/i.test(deliveryId) || !/^[0-9a-f-]{36}$/i.test(token)) {
    return sendPage(res, invalidPage());
  }
  const r = await fetch(
    buildSupabaseUrl(`/rest/v1/alert_deliveries?select=id,alert_id,user_id,phone,token&id=eq.${deliveryId}&limit=1`),
    { headers: buildAdminHeaders() }
  );
  const rows = r.ok ? await r.json().catch(() => []) : [];
  const delivery = Array.isArray(rows) ? rows[0] : null;
  if (!delivery || String(delivery.token) !== token) {
    return sendPage(res, invalidPage());
  }
  if (req.method !== "POST") {
    return sendPage(res, page({
      title: spec.title,
      text: "اضغط الزر التالي لتأكيد طلبك.",
      form: { d: deliveryId, a: action, t: token, confirm: spec.confirm }
    }));
  }
  const patch = async (path, body) => fetch(buildSupabaseUrl(path), {
    method: "PATCH",
    headers: buildAdminHeaders({ "Content-Type": "application/json", Prefer: "return=minimal" }),
    body: JSON.stringify(body),
  });
  if (action === "alert_stop") {
    await patch(`/rest/v1/alerts?id=eq.${delivery.alert_id}`, { status: "paused" });
  } else if (action === "alert_more") {
    // تغيير expires_at يُجدّد بمدة الإعدادات العامة في قاعدة البيانات
    await patch(`/rest/v1/alerts?id=eq.${delivery.alert_id}`, {
      status: "active", expires_at: new Date().toISOString(),
    });
  } else if (action === "alert_delete") {
    await patch(`/rest/v1/alerts?user_id=eq.${delivery.user_id}`, { status: "paused" });
    const phone = normalizePhone(delivery.phone);
    if (phone) {
      await applyMatchOptout({
        action: "block_phone", phone, demandId: null,
        source: "alert_link", actor: "user_link"
      }).catch(() => {});
    }
  }
  return sendPage(res, page({ title: spec.doneTitle, text: spec.doneText }));
}

export default async function handler(req, res) {
  try {
    const params = await readParams(req);
    if (String(params.a ?? "") === "smart_alert_settings") {
      return smartAlertSettings(res);
    }
    if (["supply_matches", "want_matches"].includes(String(params.a ?? ""))) {
      const listingId = String(params.d ?? "").trim();
      if (!/^\d+$/.test(listingId)) {
        res.statusCode = 400;
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        return res.end(JSON.stringify({ enabled: false, matches: [] }));
      }
      return listingMatches(res, listingId, String(params.a) === "want_matches");
    }
    if (ALERT_ACTIONS[String(params.a ?? "")]) {
      return alertAction(req, res, params);
    }
    const demandId = String(params.d ?? "").trim();
    const action = String(params.a ?? "").trim();
    const token = String(params.t ?? "").trim();
    if (!/^\d+$/.test(demandId) || !ACTIONS[action] || token.length < 32) {
      return sendPage(res, invalidPage());
    }

    if (!isValidDemandToken(demandId, token)) {
      return sendPage(res, invalidPage());
    }
    const { state: optouts } = await readMatchOptouts();

    const spec = ACTIONS[action];
    if (req.method !== "POST") {
      // تأكيد فقط؛ لا تنفيذ عند فتح الرابط أو معاينته.
      return sendPage(res, page({
        title: spec.title,
        text: "اضغط الزر التالي لتأكيد طلبك.",
        form: { d: demandId, a: action, t: token, confirm: spec.confirm }
      }));
    }

    if (action === "stop") {
      const phone = await phoneOfDemand(demandId);
      await applyMatchOptout({
        action: "stop_search", phone, demandId, source: "user_link", actor: "user_link"
      });
    } else if (action === "delete") {
      const phone = await phoneOfDemand(demandId);
      if (!phone) return sendPage(res, invalidPage());
      await applyMatchOptout({
        action: "block_phone", phone, demandId, source: "user_link", actor: "user_link"
      });
    } else if (action === "more") {
      const phone = await phoneOfDemand(demandId);
      if (optouts.stopped_searches[demandId] || (phone && optouts.blocked_phones[phone])) {
        return sendPage(res, page({
          title: "الإرسال موقوف",
          text: "رسائل التطابقات موقوفة لهذا الطلب، فلن نرسل عروضاً إضافية. للاستفسار ردّ على رسالة واتساب."
        }));
      }
      await applyMatchOptout({
        action: "more_request", phone, demandId, source: "user_link", actor: "user_link"
      });
    }
    return sendPage(res, page({ title: spec.doneTitle, text: spec.doneText }));
  } catch {
    return sendPage(res, page({
      title: "حدث خطأ",
      text: "تعذر تنفيذ طلبك الآن. حاول مرة أخرى، أو ردّ على رسالة واتساب بكلمة: المزيد، أو إيقاف، أو احذف رقمي.",
      status: 500
    }));
  }
}
