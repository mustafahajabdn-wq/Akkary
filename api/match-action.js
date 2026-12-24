import { timingSafeEqual } from "node:crypto";
import { buildAdminHeaders, buildSupabaseUrl } from "./_lib/adminUtils.js";

// روابط خيارات رسالة التطابقات: المزيد / إيقاف / احذف رقمي.
// GET يعرض صفحة تأكيد فقط ولا ينفّذ شيئاً، حتى لا تُفعّل معاينة واتساب
// للرابط أو ماسحات الروابط الإجراء عند إرسال الرسالة. التنفيذ عند POST
// من زر التأكيد، وبعد التحقق خادمياً من الرمز السرّي الخاص بالطلب
// والمحفوظ في app_settings تحت investment_match_optouts_v1.
const OPTOUTS_KEY = "investment_match_optouts_v1";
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

function parseJsonValue(value) {
  if (value && typeof value === "object") return value;
  if (typeof value !== "string" || !value.trim()) return null;
  try { return JSON.parse(value); } catch { return null; }
}

function normalizePhone(value) {
  let digits = String(value ?? "").replace(/\D/g, "");
  if (!digits || digits === "0999999999") return "";
  if (digits.startsWith("00963")) digits = digits.slice(2);
  else if (digits.startsWith("09")) digits = "963" + digits.slice(1);
  else if (/^9\d{8}$/.test(digits)) digits = "963" + digits;
  return /^9639\d{8}$/.test(digits) && digits !== "963999999999" ? digits : "";
}

async function readOptouts() {
  const response = await fetch(
    buildSupabaseUrl(`/rest/v1/app_settings?select=value&key=eq.${OPTOUTS_KEY}&limit=1`),
    { headers: buildAdminHeaders() }
  );
  if (!response.ok) throw new Error("Unable to read match opt-outs");
  const rows = await response.json().catch(() => []);
  const parsed = parseJsonValue(Array.isArray(rows) ? rows[0]?.value : null) || {};
  return {
    stopped_searches: parsed.stopped_searches && typeof parsed.stopped_searches === "object" ? parsed.stopped_searches : {},
    blocked_phones: parsed.blocked_phones && typeof parsed.blocked_phones === "object" ? parsed.blocked_phones : {},
    tokens: parsed.tokens && typeof parsed.tokens === "object" ? parsed.tokens : {},
    more_requests: parsed.more_requests && typeof parsed.more_requests === "object" ? parsed.more_requests : {}
  };
}

async function writeOptouts(value) {
  const response = await fetch(buildSupabaseUrl("/rest/v1/app_settings?on_conflict=key"), {
    method: "POST",
    headers: buildAdminHeaders({
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal"
    }),
    body: JSON.stringify({ key: OPTOUTS_KEY, value: JSON.stringify(value) })
  });
  if (!response.ok) throw new Error("Unable to save match opt-outs");
}

async function phoneOfDemand(demandId, tokenEntry) {
  const saved = normalizePhone(tokenEntry?.phone);
  if (saved) return saved;
  const response = await fetch(
    buildSupabaseUrl(`/rest/v1/listings?select=phone,phone2&id=eq.${encodeURIComponent(demandId)}&limit=1`),
    { headers: buildAdminHeaders() }
  );
  if (!response.ok) return "";
  const rows = await response.json().catch(() => []);
  const row = Array.isArray(rows) ? rows[0] : null;
  return normalizePhone(row?.phone) || normalizePhone(row?.phone2);
}

function tokenMatches(expected, given) {
  if (typeof expected !== "string" || typeof given !== "string") return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && a.length >= 32 && timingSafeEqual(a, b);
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

export default async function handler(req, res) {
  try {
    const params = await readParams(req);
    const demandId = String(params.d ?? "").trim();
    const action = String(params.a ?? "").trim();
    const token = String(params.t ?? "").trim();
    if (!/^\d+$/.test(demandId) || !ACTIONS[action] || token.length < 32) {
      return sendPage(res, invalidPage());
    }

    const optouts = await readOptouts();
    const tokenEntry = optouts.tokens[demandId];
    if (!tokenMatches(tokenEntry?.token, token)) {
      return sendPage(res, invalidPage());
    }

    const spec = ACTIONS[action];
    if (req.method !== "POST") {
      // تأكيد فقط؛ لا تنفيذ عند فتح الرابط أو معاينته.
      return sendPage(res, page({
        title: spec.title,
        text: "اضغط الزر التالي لتأكيد طلبك.",
        form: { d: demandId, a: action, t: token, confirm: spec.confirm }
      }));
    }

    const now = new Date().toISOString();
    if (action === "stop") {
      optouts.stopped_searches[demandId] = { stopped_at: now, stopped_by: "user_link" };
      delete optouts.more_requests[demandId];
    } else if (action === "delete") {
      const phone = await phoneOfDemand(demandId, tokenEntry);
      if (!phone) return sendPage(res, invalidPage());
      optouts.blocked_phones[phone] = { blocked_at: now, blocked_by: "user_link" };
      delete optouts.more_requests[demandId];
    } else if (action === "more") {
      const phone = normalizePhone(tokenEntry?.phone);
      if (optouts.stopped_searches[demandId] || (phone && optouts.blocked_phones[phone])) {
        return sendPage(res, page({
          title: "الإرسال موقوف",
          text: "رسائل التطابقات موقوفة لهذا الطلب، فلن نرسل عروضاً إضافية. للاستفسار ردّ على رسالة واتساب."
        }));
      }
      const previous = optouts.more_requests[demandId];
      optouts.more_requests[demandId] = {
        requested_at: now,
        count: (Number(previous?.count) || 0) + 1
      };
    }
    await writeOptouts(optouts);
    return sendPage(res, page({ title: spec.doneTitle, text: spec.doneText }));
  } catch {
    return sendPage(res, page({
      title: "حدث خطأ",
      text: "تعذر تنفيذ طلبك الآن. حاول مرة أخرى، أو ردّ على رسالة واتساب بكلمة: المزيد، أو إيقاف، أو احذف رقمي.",
      status: 500
    }));
  }
}
