import { buildAdminHeaders, buildSupabaseUrl } from "./_lib/adminUtils.js";
import { isValidDemandToken } from "./_lib/matchToken.js";
import { applyMatchOptout, normalizePhone, readMatchOptouts } from "./_lib/matchOptouts.js";
import { matchScore } from "../src/shared/utils/wantMatching.js";

// روابط خيارات رسالة التطابقات: المزيد / إيقاف / احذف رقمي.
// GET يعرض صفحة تأكيد فقط ولا ينفّذ شيئاً، حتى لا تُفعّل معاينة واتساب
// للرابط أو ماسحات الروابط الإجراء عند إرسال الرسالة. التنفيذ عند POST
// من زر التأكيد، وبعد التحقق خادمياً من الرمز السرّي الخاص بالطلب
// (مشتق بـHMAC خادمياً ولا يُحفظ في قاعدة البيانات). حالة الإيقاف وطلبات
// المزيد تُحفظ في جدول match_optouts (صف لكل إجراء)، مع قراءة المفتاح
// القديم investment_match_optouts_v1 احتياطاً وترحيله عند أول كتابة.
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

// مطابقة العرض مع المطلوب: لا تُعرض إلا إن فعّلت الإدارة
// show_want_matches لحساب صاحب إعلان العرض (الافتراضي غير مفعّل،
// وقبل لصق SQL العمود يعود معطّلاً). التحقق هنا خادمياً، ولا تُرجع
// أي مطابقة لحساب غير مفعّل.
const WANT_TYPE_OF_SUPPLY = {
  sell: "want_buy", "للبيع": "want_buy",
  rent: "want_rent", "للإيجار": "want_rent", "للايجار": "want_rent"
};

async function supplyMatches(res, listingId) {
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
  const supply = Array.isArray(listings) ? listings[0] : null;
  const wantType = supply ? WANT_TYPE_OF_SUPPLY[supply.type] : null;
  if (!supply || !wantType || !supply.user_id || !supply.city) {
    return send({ enabled: false, matches: [] });
  }
  const profileRes = await fetch(
    buildSupabaseUrl(`/rest/v1/profiles?select=show_want_matches&id=eq.${encodeURIComponent(supply.user_id)}&limit=1`),
    { headers: buildAdminHeaders() }
  );
  const profiles = profileRes.ok ? await profileRes.json().catch(() => []) : [];
  if (!Array.isArray(profiles) || profiles[0]?.show_want_matches !== true) {
    return send({ enabled: false, matches: [] });
  }
  const demands = [];
  for (let offset = 0; offset < 3000; offset += 1000) {
    const r = await fetch(
      buildSupabaseUrl(`/rest/v1/listings?select=${fields}&status=eq.active&admin_status=eq.approved&city=eq.${encodeURIComponent(supply.city)}&type=eq.${wantType}&id=neq.${encodeURIComponent(supply.id)}&order=created_at.desc&offset=${offset}&limit=1000`),
      { headers: buildAdminHeaders() }
    );
    const rows = r.ok ? await r.json().catch(() => []) : [];
    if (!Array.isArray(rows) || rows.length === 0) break;
    demands.push(...rows);
    if (rows.length < 1000) break;
  }
  const matches = demands
    .map(demand => ({ supply: demand, result: matchScore(demand, supply) }))
    .filter(row => row.result)
    .sort((a, b) => b.result.score - a.result.score)
    .slice(0, 6)
    .map(({ supply: demand, result }) => ({
      supply: {
        id: demand.id, title: demand.title, city: demand.city,
        district: demand.district, type: demand.type, category: demand.category,
        price: demand.price, currency: demand.currency, total_area: demand.total_area
      },
      result
    }));
  return send({ enabled: true, matches });
}

export default async function handler(req, res) {
  try {
    const params = await readParams(req);
    if (String(params.a ?? "") === "supply_matches") {
      const listingId = String(params.d ?? "").trim();
      if (!/^\d+$/.test(listingId)) {
        res.statusCode = 400;
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        return res.end(JSON.stringify({ enabled: false, matches: [] }));
      }
      return supplyMatches(res, listingId);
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
