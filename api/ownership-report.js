import { createHash } from "node:crypto";
import {
  buildAdminHeaders,
  buildSupabaseUrl,
  getHeader,
  readJsonBody,
  sendJson,
} from "./_lib/adminUtils.js";
import { INJUSTICE_AREAS } from "../src/shared/data/injusticeAreas.js";
import { findInjusticeAreaStatus } from "./_lib/injusticeAreasLogic.js";

// بلاغ إشكال ملكية في منطقة الإعلان، من زر «⚖️ إبلاغ عن إشكال ملكية
// في المنطقة» في صفحة التفاصيل. الكتابة خادمياً بمفتاح service_role
// في جدول ownership_reports (لا وصول للزوار إليه مباشرة). المدينة
// والحي يؤخذان من الإعلان نفسه خادمياً لا من المتصفح. حماية الإغراق:
// بصمة مشفرة لعنوان المبلّغ، بلاغ واحد منه على الإعلان نفسه كل 24
// ساعة، و5 بلاغات منه في الساعة، و20 بلاغاً على الإعلان في اليوم.
// عند 3 بلاغات مفتوحة على الإعلان يُخفى تلقائياً
// (admin_status = hidden_by_reports) إن كان معتمداً.
// إن لم يُنشأ الجدول بعد (ملف supabase/ownership_reports.sql) يرد
// 503 برسالة واضحة ولا ينكسر شيء.
const REPORT_TYPES = new Set([
  "awqaf",
  "expropriation",
  "possession",
  "agrarian_reform",
  "disputed",
  "other",
]);
const OPEN_STATUSES = "new,reviewing";
const HIDE_THRESHOLD = 3;
const NOT_READY_MESSAGE =
  "خدمة بلاغات الملكية غير مفعّلة بعد. حاول لاحقاً، أو تواصل معنا عبر واتساب الصفحة.";

function normalizePhone(value) {
  let digits = String(value ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00963")) digits = digits.slice(2);
  else if (digits.startsWith("09")) digits = "963" + digits.slice(1);
  else if (/^9\d{8}$/.test(digits)) digits = "963" + digits;
  return /^9639\d{8}$/.test(digits) && digits !== "963999999999" ? digits : "";
}

function reporterHash(req) {
  const forwarded = String(getHeader(req, "x-forwarded-for") || "");
  const ip = forwarded.split(",")[0].trim() || String(getHeader(req, "x-real-ip") || "");
  const agent = String(getHeader(req, "user-agent") || "");
  if (!ip) return "";
  return createHash("sha256").update(`${ip}|${agent}`).digest("hex").slice(0, 32);
}

async function supabase(path, options = {}) {
  const response = await fetch(buildSupabaseUrl(path), {
    ...options,
    headers: buildAdminHeaders(options.headers || {}),
  });
  const text = await response.text().catch(() => "");
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  return { ok: response.ok, status: response.status, data };
}

function tableMissing(result) {
  const code = String(result?.data?.code || "");
  const message = String(result?.data?.message || "");
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    /ownership_reports/.test(message) && /not find|does not exist|schema cache/i.test(message)
  );
}

async function countReports(filter) {
  const result = await supabase(
    `/rest/v1/ownership_reports?select=id&${filter}&limit=100`
  );
  if (!result.ok) return { error: result };
  return { count: Array.isArray(result.data) ? result.data.length : 0 };
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, 405, { ok: false, message: "Method not allowed" });
  }
  try {
    const body = await readJsonBody(req);
    const listingId = String(body.listing_id ?? "").trim();
    const reportType = String(body.report_type ?? "").trim();
    const description = String(body.description ?? "").trim().slice(0, 1000);
    const contactRaw = String(body.contact_phone ?? "").trim();
    const areaNameInput = String(body.area_name ?? "").trim().slice(0, 200);
    const contactPhone = contactRaw ? normalizePhone(contactRaw) : "";

    if (!/^\d+$/.test(listingId) || !REPORT_TYPES.has(reportType)) {
      return sendJson(res, 400, { ok: false, message: "اختر نوع الإشكال من القائمة." });
    }
    if (contactRaw && !contactPhone) {
      return sendJson(res, 400, {
        ok: false,
        message: "رقم التواصل غير صحيح؛ أدخله بصيغة 09xxxxxxxx أو اتركه فارغاً.",
      });
    }

    const listingResult = await supabase(
      `/rest/v1/listings?select=id,city,district,village,location_detail,lat,lng,map_lat,map_lng,admin_status&id=eq.${encodeURIComponent(listingId)}&limit=1`
    );
    const listing = Array.isArray(listingResult.data) ? listingResult.data[0] : null;
    if (!listingResult.ok || !listing) {
      return sendJson(res, 404, { ok: false, message: "الإعلان غير موجود." });
    }

    const hash = reporterHash(req);
    const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();

    if (hash) {
      const sameListing = await countReports(
        `listing_id=eq.${listingId}&reporter_ip_hash=eq.${hash}` +
          `&created_at=gte.${encodeURIComponent(dayAgo)}`
      );
      if (sameListing.error) {
        if (tableMissing(sameListing.error)) {
          return sendJson(res, 503, { ok: false, message: NOT_READY_MESSAGE });
        }
        throw new Error("count failed");
      }
      if (sameListing.count >= 1) {
        return sendJson(res, 409, {
          ok: false,
          message: "لقد أرسلت بلاغ ملكية على هذا الإعلان مسبقاً، وهو قيد المراجعة.",
        });
      }
      const lastHour = await countReports(
        `reporter_ip_hash=eq.${hash}&created_at=gte.${encodeURIComponent(hourAgo)}`
      );
      if (!lastHour.error && lastHour.count >= 5) {
        return sendJson(res, 429, {
          ok: false,
          message: "أرسلت بلاغات كثيرة في وقت قصير؛ حاول بعد ساعة.",
        });
      }
    }

    const todayOnListing = await countReports(
      `listing_id=eq.${listingId}&created_at=gte.${encodeURIComponent(dayAgo)}`
    );
    if (todayOnListing.error) {
      if (tableMissing(todayOnListing.error)) {
        return sendJson(res, 503, { ok: false, message: NOT_READY_MESSAGE });
      }
      throw new Error("count failed");
    }
    if (todayOnListing.count >= 20) {
      return sendJson(res, 429, {
        ok: false,
        message: "وصلت بلاغات كثيرة على هذا الإعلان اليوم؛ شكراً لك.",
      });
    }

    // دمج البلاغ مع خريطة الظلم: المنطقة تُحسم خادمياً من موقع الإعلان
    // وإحداثياته، أو من اسم منطقة كتبه المبلّغ وطابق منطقة معروفة.
    let matchedArea = findInjusticeAreaStatus(listing, INJUSTICE_AREAS);
    if ((!matchedArea || matchedArea.status === "clean") && areaNameInput) {
      const byName = INJUSTICE_AREAS.find((a) =>
        a.name.includes(areaNameInput) || areaNameInput.includes(a.name.split("/")[0].trim()));
      if (byName) matchedArea = { status: byName.level, area: byName.name, slug: byName.id };
    }
    const areaSlug = matchedArea && matchedArea.status !== "clean" ? (matchedArea.slug || "") : "";
    const areaName = areaSlug ? matchedArea.area : (areaNameInput || "");
    const insertBody = {
        listing_id: Number(listingId),
        city: listing.city || null,
        district: listing.district || null,
        report_type: reportType,
        description: description || null,
        contact_phone: contactPhone || null,
        status: "new",
        reporter_ip_hash: hash || null,
        injustice_area_slug: areaSlug || null,
        injustice_area_name: areaName || null,
        village: listing.village || null,
        lat: listing.lat ?? listing.map_lat ?? null,
        lng: listing.lng ?? listing.map_lng ?? null,
      };
    let insert = await supabase("/rest/v1/ownership_reports", {
      method: "POST",
      headers: { "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify(insertBody),
    });
    if (!insert.ok && /injustice_area|village|lat|lng|schema cache|column/i.test(JSON.stringify(insert.data || ""))) {
      const { injustice_area_slug, injustice_area_name, village, lat, lng, ...legacy } = insertBody;
      insert = await supabase("/rest/v1/ownership_reports", {
        method: "POST",
        headers: { "Content-Type": "application/json", Prefer: "return=representation" },
        body: JSON.stringify(legacy),
      });
    }
    if (!insert.ok) {
      if (tableMissing(insert)) {
        return sendJson(res, 503, { ok: false, message: NOT_READY_MESSAGE });
      }
      throw new Error("insert failed");
    }

    // إخفاء تلقائي عند 3 بلاغات مفتوحة، إن كان الإعلان معتمداً.
    let hidden = false;
    const open = await countReports(
      `listing_id=eq.${listingId}&status=in.(${OPEN_STATUSES})`
    );
    if (!open.error && open.count >= HIDE_THRESHOLD && listing.admin_status === "approved") {
      const patch = await supabase(`/rest/v1/listings?id=eq.${listingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ admin_status: "hidden_by_reports" }),
      });
      hidden = patch.ok;
    }

    return sendJson(res, 201, {
      ok: true,
      message: "تم إرسال بلاغ إشكال الملكية، وسيُراجع من الإدارة. شكراً لك.",
      hidden,
      injustice_area_slug: areaSlug || null,
      injustice_area_name: areaName || null,
    });
  } catch {
    return sendJson(res, 500, {
      ok: false,
      message: "تعذر إرسال البلاغ الآن؛ حاول مرة أخرى.",
    });
  }
}
