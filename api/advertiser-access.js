import { createHash, randomBytes } from "node:crypto";
import {
  buildAdminHeaders,
  buildSupabaseUrl,
  ensureAdminEnv,
  getBearerToken,
  getHeader,
  readJsonBody,
  sendJson,
} from "./_lib/adminUtils.js";
import {
  ADVERTISER_ACCESS_LIMITS,
  addDays,
  adminListingLinkState,
  buildAdvertiserAccessWhatsAppMessage,
  canRenewListing,
  canToggleListing,
  chooseListingPhone,
  classifyAdminListingOwner,
  classifyPhoneListings,
  advertiserIdentityUserFromResult,
  authAdminDiagnostic,
  decideAccessRequest,
  decideLinkConfirmation,
  ensureAdvertiserIdentityUser,
  isAuthUserNotFound,
  mintAdvertiserIdentitySessionFlow,
  findBannedWord,
  isActiveLinkToken,
  isExpiredAt,
  isExpiredLinkToken,
  linkTokenDurationLabel,
  linkTokenExpiresAt,
  listingBelongsToPhone,
  normalizeLinkTokenDays,
  parseAdvertiserIdentityLinkResult,
  planAdminRequestDeletion,
  primaryListingAdvertiserPhone,
  displayAdvertiserPhone,
  normalizeArabicForRisk,
  normalizeAdvertiserPhone,
  renewedExpiry,
  sessionExpiresAt,
  stripJpegMetadata,
  validateListingPatch,
} from "./_lib/advertiserAccessLogic.js";

// تعديل المعلن إعلاناته برقم واتساب دون نموذج تسجيل.
// بعد تأكيد الرابط ينشئ الخادم هوية Supabase داخلية تلقائية مرتبطة
// بالرقم الموثق ويصدر جلسة حقيقية، فتعمل صفحات المستخدم العادي نفسها.
// - «تسجيل الدخول بواتساب» ينشئ طلباً عند الإدارة فقط؛ لا رسالة ترسل تلقائياً.
// - المدير الكامل وحده يولّد الرابط ويؤكد أنه أرسله يدوياً من واتسابه.
// - الرابط قابل لإعادة الاستعمال طوال مدته المختارة، ولا يستهلكه فتح
//   الصفحة أو معاينة واتساب؛ كل تأكيد POST صريح ينشئ جلسة cookie
//   HttpOnly جديدة خاصة بالرقم، فيعمل الرابط نفسه بعد تسجيل الخروج.
//   used_at آخر استعمال فقط؛ يبطل الرابطَ انتهاؤه أو إلغاؤه بالحظر أو
//   التجاهل أو حذف الطلب أو توليد رابط جديد.
// - كل عملية على إعلان تتحقق خادمياً أن phone أو phone2 يطابق جلسة الرقم.
// إن لم يُشغَّل supabase/advertiser_access.sql بعد ترد الواجهة 503
// بحالة setup_required واضحة ولا ينكسر الموقع.

const SITE_ORIGIN = "https://www.blabladar.com";
const SESSION_COOKIE = "tabu_advertiser_session";
const SETUP_MESSAGE =
  "خدمة تعديل المعلن إعلاناته غير مفعّلة بعد. يلزم تشغيل ملف supabase/advertiser_access.sql في Supabase.";
const GENERIC_REQUEST_MESSAGE =
  "تم استلام الطلب. إن كان هذا الرقم موجوداً في إعلان على طابو أخضر، سيصل رابط الدخول إلى واتسابه بعد مراجعة الإدارة. وإن كان لديك رابط سابق ما يزال ضمن مدته فافتحه نفسه، فهو يعمل بعد تسجيل الخروج.";
const REQUEST_COLUMNS =
  "id,phone,source_listing_id,source_listing_title,status,attempt_count,first_requested_at,last_requested_at,link_generated_at,sent_at,cooldown_until,linked_at,ignored_at,blocked_until,frozen_at,frozen_reason,handled_by,created_at,updated_at";
const LISTING_COLUMNS =
  "id,user_id,title,description,price,currency,type,category,city,district,village,location_detail,phone,phone2,ownership,rooms,salle,baths,floor,total_area,net_area,land_area,build_area,status,admin_status,expires_at,created_at,views,whatsapp_clicks,phone_clicks,video_url,lat,lng,map_lat,map_lng,location_accuracy,geo_source,rejection_reason,listing_images(id,url,is_main)";

function fail(status, message, extra = {}) {
  const error = new Error(message);
  error.status = status;
  Object.assign(error, extra);
  throw error;
}

function cleanText(value, max) {
  return String(value ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, max);
}

function sha256(value) {
  return createHash("sha256").update(String(value)).digest("hex");
}

function hashIdentifier(kind, value) {
  return value ? sha256(`advertiser-access:${kind}:${value}`) : null;
}

function randomToken() {
  return randomBytes(32).toString("base64url");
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
  return { ok: response.ok, status: response.status, data, headers: response.headers };
}

function tableMissing(result) {
  const code = String(result?.data?.code || "");
  const message = String(result?.data?.message || "");
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    (/advertiser_access_(requests|tokens|sessions|attempts|events)/.test(message) &&
      /not find|does not exist|schema cache/i.test(message))
  );
}

function ensureOk(result, fallback = "تعذر تنفيذ الطلب الآن؛ حاول مرة أخرى.") {
  if (result.ok) return result.data;
  if (tableMissing(result)) {
    fail(503, SETUP_MESSAGE, { setup_required: true });
  }
  const detail = [result?.data?.code, result?.data?.message].filter(Boolean).join(": ");
  fail(500, detail ? `${fallback} (${detail})` : fallback);
}

async function ensureReady() {
  const result = await supabase("/rest/v1/advertiser_access_requests?select=id&limit=1");
  ensureOk(result, SETUP_MESSAGE);
}

async function fetchRows(path, fallback) {
  const rows = ensureOk(await supabase(path), fallback);
  return Array.isArray(rows) ? rows : [];
}

async function fetchOne(path, fallback) {
  const rows = await fetchRows(path, fallback);
  return rows[0] || null;
}

async function insertRow(table, row, fallback) {
  const result = await supabase(`/rest/v1/${table}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify(row),
  });
  const rows = ensureOk(result, fallback);
  return Array.isArray(rows) ? rows[0] || null : null;
}

async function patchRows(path, patch, fallback) {
  const result = await supabase(path, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify(patch),
  });
  const rows = ensureOk(result, fallback);
  return Array.isArray(rows) ? rows : [];
}

async function deleteRows(path, fallback) {
  const result = await supabase(path, {
    method: "DELETE",
    headers: { Prefer: "return=representation" },
  });
  const rows = ensureOk(result, fallback);
  return Array.isArray(rows) ? rows : [];
}

async function logEvent({ phone, requestId, listingId, actorType, actorUserId, action, metadata }) {
  try {
    await supabase("/rest/v1/advertiser_access_events", {
      method: "POST",
      headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({
        phone: phone || null,
        request_id: requestId || null,
        listing_id: listingId || null,
        actor_type: actorType,
        actor_user_id: actorUserId || null,
        action,
        metadata: metadata || {},
      }),
    });
  } catch {
    // سجل التدقيق لا يوقف العملية الأساسية.
  }
}

async function verifyBearerUser(req) {
  const token = getBearerToken(req);
  if (!token) fail(401, "سجّل دخولك بحساب الإدارة أولاً.");
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = ensureAdminEnv();
  // التحقق الحقيقي عند Supabase Auth، لا فك JWT محلياً.
  const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${token}`,
    },
  }).catch(() => null);
  const user = response?.ok ? await response.json().catch(() => null) : null;
  if (!user?.id) fail(401, "انتهت جلسة تسجيل الدخول؛ سجّل دخولك مجدداً ثم حاول.");
  return user;
}

async function requireFullAdmin(req) {
  const user = await verifyBearerUser(req);
  const profile = await fetchOne(
    `/rest/v1/profiles?select=id,name,role,is_suspended,suspended_until&id=eq.${encodeURIComponent(user.id)}&limit=1`,
    "تعذر التحقق من صلاحية الإدارة."
  );
  const suspended =
    !!profile?.is_suspended &&
    !(profile?.suspended_until && new Date(profile.suspended_until) < new Date());
  if (!profile || profile.role !== "admin" || suspended) {
    fail(403, "طلبات تعديل المعلنين للمدير الكامل فقط.");
  }
  return { user, profile };
}

function assertSameOrigin(req) {
  const marker = String(getHeader(req, "x-advertiser-access") || "");
  const origin = String(getHeader(req, "origin") || "");
  const host = String(getHeader(req, "host") || "");
  if (origin) {
    try {
      const originHost = new URL(origin).host;
      const allowed = new Set([host, "www.blabladar.com", "blabladar.com"]);
      if (!allowed.has(originHost) && !/^localhost(?::\d+)?$/.test(originHost)) {
        fail(403, "طلب غير مسموح من هذا المصدر.");
      }
      return;
    } catch (error) {
      if (error?.status) throw error;
      fail(403, "طلب غير مسموح من هذا المصدر.");
    }
  }
  if (marker !== "1") fail(403, "طلب غير مسموح من هذا المصدر.");
}

function parseCookies(req) {
  const header = String(getHeader(req, "cookie") || "");
  const cookies = {};
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index <= 0) continue;
    const name = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    try {
      cookies[name] = decodeURIComponent(value);
    } catch {
      cookies[name] = value;
    }
  }
  return cookies;
}

function setSessionCookie(res, token, expiresAt) {
  const maxAge = Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`
  );
}

function clearSessionCookie(res) {
  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`
  );
}

function requestHashes(req, body) {
  const forwarded = String(getHeader(req, "x-forwarded-for") || "");
  const ip = forwarded.split(",")[0].trim() || String(getHeader(req, "x-real-ip") || "");
  const agent = String(getHeader(req, "user-agent") || "");
  const deviceId = cleanText(body?.device_id, 80);
  const validDevice = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(deviceId);
  return {
    deviceHash: hashIdentifier("device", validDevice ? deviceId : `${ip}|${agent}`),
    networkHash: hashIdentifier("network", ip ? `${ip}|${agent}` : agent),
  };
}

async function fetchListingById(listingId) {
  const id = Number(listingId);
  if (!Number.isSafeInteger(id) || id <= 0) fail(400, "رقم الإعلان غير صحيح.");
  return fetchOne(
    `/rest/v1/listings?select=${encodeURIComponent(LISTING_COLUMNS)}&id=eq.${id}&limit=1`,
    "تعذر قراءة الإعلان."
  );
}

async function latestRequestForPhone(phone) {
  // الحظر للرقم كله، لا لطلب واحد: أي صف محظور يمنع طلباً جديداً
  // حتى لو وُجد صف أحدث بحالة أخرى.
  const blocked = await fetchOne(
    `/rest/v1/advertiser_access_requests?select=${REQUEST_COLUMNS}` +
      `&phone=eq.${encodeURIComponent(phone)}&status=eq.blocked` +
      "&order=created_at.desc&limit=1",
    "تعذر قراءة طلبات الربط."
  );
  if (blocked) return blocked;
  const open = await fetchOne(
    `/rest/v1/advertiser_access_requests?select=${REQUEST_COLUMNS}` +
      `&phone=eq.${encodeURIComponent(phone)}&status=in.(pending,link_ready,frozen)` +
      "&order=created_at.desc&limit=1",
    "تعذر قراءة طلبات الربط."
  );
  if (open) return open;
  return fetchOne(
    `/rest/v1/advertiser_access_requests?select=${REQUEST_COLUMNS}` +
      `&phone=eq.${encodeURIComponent(phone)}&order=created_at.desc&limit=1`,
    "تعذر قراءة طلبات الربط."
  );
}

async function attemptStats({ phone, deviceHash, networkHash, now }) {
  const since = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const filters = [];
  if (deviceHash) filters.push(`device_hash.eq.${deviceHash}`);
  if (networkHash) filters.push(`network_hash.eq.${networkHash}`);
  if (!filters.length) {
    return {
      deviceDistinctPhones: 0,
      networkDistinctPhones: 0,
      deviceAttempts: 0,
      networkAttempts: 0,
      frozenCreatedByNetwork: 0,
      recentSameDevice: false,
    };
  }
  const params = new URLSearchParams({
    select: "phone,device_hash,network_hash,outcome,created_at",
    or: `(${filters.join(",")})`,
    created_at: `gte.${since}`,
    order: "created_at.desc",
    limit: "1000",
  });
  const rows = await fetchRows(
    `/rest/v1/advertiser_access_attempts?${params.toString()}`,
    "تعذر فحص حد الطلبات."
  );
  const devicePhones = new Set();
  const networkPhones = new Set();
  let deviceAttempts = 0;
  let networkAttempts = 0;
  let frozenCreatedByNetwork = 0;
  let recentSameDevice = false;
  const recentCutoff = now.getTime() - 10 * 60 * 1000;

  for (const row of rows) {
    if (deviceHash && row.device_hash === deviceHash) {
      deviceAttempts += 1;
      if (row.phone !== phone) devicePhones.add(row.phone);
      if (row.phone === phone && new Date(row.created_at).getTime() >= recentCutoff) {
        recentSameDevice = true;
      }
    }
    if (networkHash && row.network_hash === networkHash) {
      networkAttempts += 1;
      if (row.phone !== phone) networkPhones.add(row.phone);
      if (row.outcome === "frozen") frozenCreatedByNetwork += 1;
    }
  }

  return {
    deviceDistinctPhones: devicePhones.size,
    networkDistinctPhones: networkPhones.size,
    deviceAttempts,
    networkAttempts,
    frozenCreatedByNetwork,
    recentSameDevice,
  };
}

async function recordAttempt({ phone, listingId, deviceHash, networkHash, outcome }) {
  await insertRow(
    "advertiser_access_attempts",
    {
      phone,
      listing_id: listingId || null,
      device_hash: deviceHash,
      network_hash: networkHash,
      outcome,
    },
    "تعذر تسجيل محاولة الطلب."
  );
}

async function phoneHasListings(phone) {
  // لا نكشف للزائر إن كان الرقم موجوداً، لكن لا ننشئ طلب إدارة لرقم
  // بلا أي إعلان. أرقام الإعلانات قد تكون بصيغ محلية/دولية مختلفة،
  // فنقارن بعد التطبيع نفسه المستعمل في المطالبة والجلسة.
  const pageSize = 1000;
  for (let offset = 0; offset < 20000; offset += pageSize) {
    const rows = await fetchRows(
      "/rest/v1/listings?select=phone,phone2" +
        `&order=id.desc&limit=${pageSize}&offset=${offset}`,
      "تعذر التحقق من إعلانات الرقم."
    );
    if (rows.some(listing => listingBelongsToPhone(listing, phone))) return true;
    if (rows.length < pageSize) break;
  }
  return false;
}

async function publicRequest(req, body) {
  assertSameOrigin(req);
  await ensureReady();
  let phone = normalizeAdvertiserPhone(body?.phone);
  if (!phone && body?.listing_id) {
    // توافق مؤقت مع نسخة قديمة محفوظة في متصفح مستخدم: نشتق الرقم
    // خادمياً، لكن الطلب الجديد يبقى بلا إعلان مصدر كطلب تسجيل الدخول.
    const listing = await fetchListingById(body.listing_id).catch(() => null);
    phone = chooseListingPhone(listing);
  }
  if (!phone) {
    fail(
      400,
      "أدخل رقم واتساب صحيحاً: السوري بصيغة 09xxxxxxxx، أو أي رقم دولي بمفتاح الدولة مثل +49... . الرقم المحلي الأجنبي الذي يبدأ بصفر يحتاج مفتاح دولته."
    );
  }

  const now = new Date();
  const { deviceHash, networkHash } = requestHashes(req, body);
  const [existing, stats] = await Promise.all([
    latestRequestForPhone(phone),
    attemptStats({ phone, deviceHash, networkHash, now }),
  ]);
  // أحدث رابط للطلب القائم يقرر: فعّال ولو مستعملاً فلا طلب مكرر،
  // ومنتهٍ فعلاً فيعاد فتح الطلب نفسه رغم قفل 30 يوماً.
  const latestToken = existing?.id
    ? await fetchOne(
        "/rest/v1/advertiser_access_tokens?select=id,expires_at,used_at,revoked_at" +
          `&request_id=eq.${encodeURIComponent(existing.id)}` +
          "&order=created_at.desc&limit=1",
        "تعذر التحقق من رابط الدخول السابق."
      )
    : null;
  const decision = decideAccessRequest({
    existing,
    hasActiveLink: isActiveLinkToken(latestToken, now),
    hasExpiredLink: isExpiredLinkToken(latestToken, now),
    ...stats,
    now,
  });

  // outcome مقيد بقيم جدول المحاولات؛ active_link/reopen داخليان فقط.
  let outcome =
    decision.decision === "active_link"
      ? "existing"
      : decision.decision === "reopen"
        ? "created"
        : decision.decision;
  let request = existing;
  const createsOrReopens = ["create", "reopen", "freeze"].includes(decision.decision);
  // عند تجاوز حدود الجهاز/الشبكة أو انتهاء مهلة المحاولات لا نمسح
  // قاعدة الإعلانات أصلاً. وعند إنشاء/إعادة فتح/تجميد فقط نتحقق أن
  // للرقم إعلاناً؛ الرد العام نفسه سواء وُجد الرقم أم لم يوجد.
  const hasListings =
    createsOrReopens && !stats.recentSameDevice
      ? await phoneHasListings(phone)
      : false;

  if (createsOrReopens && hasListings) {
    const frozen = decision.decision === "freeze";
    const reopened = decision.decision === "reopen";
    if (existing?.id) {
      // طلب واحد للرقم: إعادة فتح القائم نفسه بدل صف مكرر، سواء بعد
      // انتهاء الرابط أو بعد انقضاء التجاهل/القفل. التجميد لمكافحة
      // الإزعاج يحوّل القائم نفسه إلى مجمّد مخفي عن الطلبات العادية.
      // طلب تسجيل الدخول بلا إعلان مصدر، فيُمسح مصدر تاريخي قديم.
      const rows = await patchRows(
        `/rest/v1/advertiser_access_requests?id=eq.${encodeURIComponent(existing.id)}` +
          `&status=eq.${encodeURIComponent(existing.status)}`,
        {
          source_listing_id: null,
          source_listing_title: null,
          status: frozen ? "frozen" : "pending",
          attempt_count: Number(existing.attempt_count || 0) + 1,
          last_requested_at: now.toISOString(),
          cooldown_until: null,
          ignored_at: null,
          frozen_at: frozen ? now.toISOString() : null,
          frozen_reason: frozen ? decision.reason : null,
          handled_by: null,
        },
        "تعذر إعادة فتح طلب الدخول بواتساب."
      );
      request = rows[0] || existing;
      outcome = rows.length ? (frozen ? "frozen" : "created") : "existing";
      if (rows.length) {
        await logEvent({
          phone,
          requestId: request?.id,
          listingId: null,
          actorType: "public",
          action: frozen
            ? "request_frozen"
            : reopened
              ? "request_reopened_link_expired"
              : "request_created",
          metadata: { reason: decision.reason, source: "login_whatsapp" },
        });
      }
    } else {
      const result = await supabase("/rest/v1/advertiser_access_requests", {
        method: "POST",
        headers: { "Content-Type": "application/json", Prefer: "return=representation" },
        body: JSON.stringify({
          phone,
          source_listing_id: null,
          source_listing_title: null,
          status: frozen ? "frozen" : "pending",
          attempt_count: 1,
          first_requested_at: now.toISOString(),
          last_requested_at: now.toISOString(),
          frozen_at: frozen ? now.toISOString() : null,
          frozen_reason: frozen ? decision.reason : null,
        }),
      });
      if (!result.ok && String(result.data?.code || "") === "23505") {
        request = await latestRequestForPhone(phone);
        outcome = "existing";
      } else {
        const rows = ensureOk(result, "تعذر إنشاء طلب الدخول بواتساب.");
        request = Array.isArray(rows) ? rows[0] || null : null;
        outcome = frozen ? "frozen" : "created";
        await logEvent({
          phone,
          requestId: request?.id,
          listingId: null,
          actorType: "public",
          action: frozen ? "request_frozen" : "request_created",
          metadata: { reason: decision.reason, source: "login_whatsapp" },
        });
      }
    }
  } else if (createsOrReopens && !hasListings) {
    // رقم بلا إعلانات: لا طلب عند الإدارة، لكن المحاولة تُسجل أدناه
    // حتى تبقى حدود الأرقام المختلفة/المحاولات فعالة ضد التعداد.
    outcome = "existing";
  } else if (decision.decision === "existing" && existing && !stats.recentSameDevice) {
    const rows = await patchRows(
      `/rest/v1/advertiser_access_requests?id=eq.${encodeURIComponent(existing.id)}`,
      {
        source_listing_id: null,
        source_listing_title: null,
        attempt_count: Number(existing.attempt_count || 0) + 1,
        last_requested_at: now.toISOString(),
      },
      "تعذر تحديث طلب الدخول بواتساب."
    );
    request = rows[0] || existing;
  }
  // active_link: لا طلب مكرر ولا تنبيه جديد للإدارة؛ الرابط القائم
  // نفسه يعمل طوال مدته ولو بعد تسجيل الخروج.

  if (!stats.recentSameDevice) {
    await recordAttempt({
      phone,
      listingId: null,
      deviceHash,
      networkHash,
      outcome,
    });
  }

  return {
    ok: true,
    ready: true,
    message: GENERIC_REQUEST_MESSAGE,
  };
}

async function fetchAllListingPhoneCounts() {
  const counts = new Map();
  const pageSize = 1000;
  for (let offset = 0; offset < 20000; offset += pageSize) {
    const rows = await fetchRows(
      "/rest/v1/listings?select=id,phone,phone2,status,admin_status,expires_at" +
        `&order=id.asc&limit=${pageSize}&offset=${offset}`,
      "تعذر عدّ إعلانات الأرقام."
    );
    for (const listing of rows) {
      const phones = new Set(
        [normalizeAdvertiserPhone(listing.phone), normalizeAdvertiserPhone(listing.phone2)].filter(Boolean)
      );
      for (const phone of phones) {
        const current = counts.get(phone) || { total: 0, visible: 0, expired: 0, hidden: 0 };
        current.total += 1;
        const expired = listing.expires_at && String(listing.expires_at).slice(0, 10) < new Date().toISOString().slice(0, 10);
        if (expired) current.expired += 1;
        if (listing.status === "hidden") current.hidden += 1;
        if (listing.status === "active" && listing.admin_status === "approved" && !expired) {
          current.visible += 1;
        }
        counts.set(phone, current);
      }
    }
    if (rows.length < pageSize) break;
  }
  return counts;
}

function publicAdminRequest(row, counts, sessionsByPhone, tokenByRequest) {
  const token = tokenByRequest.get(row.id);
  return {
    ...row,
    phone_local: displayAdvertiserPhone(row.phone),
    listings_count: counts.get(row.phone)?.total || 0,
    visible_listings_count: counts.get(row.phone)?.visible || 0,
    expired_listings_count: counts.get(row.phone)?.expired || 0,
    hidden_listings_count: counts.get(row.phone)?.hidden || 0,
    active_sessions: sessionsByPhone.get(row.phone) || 0,
    active_link_expires_at: token?.expires_at || null,
    active_link_last_used_at: token?.used_at || null,
  };
}

async function adminList(req) {
  await requireFullAdmin(req);
  await ensureReady();
  const [requests, counts, sessions, tokens] = await Promise.all([
    fetchRows(
      `/rest/v1/advertiser_access_requests?select=${REQUEST_COLUMNS}&order=created_at.desc&limit=300`,
      "تعذر تحميل طلبات تعديل المعلنين."
    ),
    fetchAllListingPhoneCounts(),
    fetchRows(
      "/rest/v1/advertiser_access_sessions?select=phone,expires_at" +
        `&revoked_at=is.null&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&limit=5000`,
      "تعذر تحميل جلسات المعلنين."
    ),
    fetchRows(
      "/rest/v1/advertiser_access_tokens?select=request_id,expires_at,used_at,created_at" +
        `&revoked_at=is.null&expires_at=gt.${encodeURIComponent(new Date().toISOString())}` +
        "&order=created_at.desc&limit=1000",
      "تعذر تحميل روابط المعلنين."
    ),
  ]);
  const sessionsByPhone = new Map();
  for (const session of sessions) {
    sessionsByPhone.set(session.phone, (sessionsByPhone.get(session.phone) || 0) + 1);
  }
  // الرابط المستعمل غير المنتهي فعّال أيضاً؛ الأحدث أولاً فلا يطغى أقدم.
  const tokenByRequest = new Map();
  for (const token of tokens) {
    if (!tokenByRequest.has(token.request_id)) tokenByRequest.set(token.request_id, token);
  }
  const enriched = requests.map(row => publicAdminRequest(row, counts, sessionsByPhone, tokenByRequest));
  const countStatus = status => enriched.filter(row => row.status === status).length;
  return {
    ok: true,
    ready: true,
    requests: enriched,
    counts: {
      total: enriched.length,
      pending: countStatus("pending"),
      link_ready: countStatus("link_ready"),
      sent: countStatus("sent"),
      linked: countStatus("linked"),
      frozen: countStatus("frozen"),
      ignored: countStatus("ignored"),
      blocked: countStatus("blocked"),
    },
  };
}

async function adminPendingCount(req) {
  await requireFullAdmin(req);
  await ensureReady();
  const rows = await fetchRows(
    "/rest/v1/advertiser_access_requests?select=id,status&status=in.(pending,link_ready)&limit=1000",
    "تعذر عدّ طلبات تعديل المعلنين."
  );
  return {
    ok: true,
    ready: true,
    pending: rows.filter(row => row.status === "pending").length,
    link_ready: rows.filter(row => row.status === "link_ready").length,
  };
}

async function getRequestById(requestId) {
  const id = cleanText(requestId, 80);
  if (!/^[0-9a-f-]{36}$/i.test(id)) fail(400, "اختر طلباً صحيحاً.");
  const request = await fetchOne(
    `/rest/v1/advertiser_access_requests?select=${REQUEST_COLUMNS}&id=eq.${encodeURIComponent(id)}&limit=1`,
    "تعذر قراءة الطلب."
  );
  if (!request) fail(404, "طلب تعديل المعلن غير موجود.");
  return request;
}

// يلغي كل روابط الطلب غير الملغاة، المستعملة منها أيضاً، حتى لا
// يبقى رابطان صالحان. exceptTokenId يحفظ الرابط الحالي عند تبادله.
async function revokeTokensForRequest(requestId, exceptTokenId = null) {
  await patchRows(
    `/rest/v1/advertiser_access_tokens?request_id=eq.${encodeURIComponent(requestId)}` +
      "&revoked_at=is.null" +
      (exceptTokenId ? `&id=neq.${encodeURIComponent(exceptTokenId)}` : ""),
    { revoked_at: new Date().toISOString() },
    "تعذر إلغاء الرابط السابق."
  );
}

async function revokeSessionsForPhone(phone) {
  const rows = await patchRows(
    `/rest/v1/advertiser_access_sessions?phone=eq.${encodeURIComponent(phone)}&revoked_at=is.null`,
    { revoked_at: new Date().toISOString() },
    "تعذر إلغاء جلسات الرقم."
  );
  return rows.length;
}

async function generateAdminLinkForRequest({ user, request, linkDays, source }) {
  if (request.status === "blocked") {
    fail(409, "هذا الرقم محظور من طلبات التعديل؛ ألغِ الحظر أولاً من صفحة طلبات المعلنين إن أردت إرسال جلسة.");
  }
  const normalizedDays = normalizeLinkTokenDays(linkDays);
  if (!normalizedDays) {
    fail(400, "مدة الرابط غير مسموحة؛ اختر 7 أيام أو شهراً أو 6 أشهر أو سنة.");
  }
  const linkDurationLabel = linkTokenDurationLabel(normalizedDays);

  await revokeTokensForRequest(request.id);
  const token = randomToken();
  const expiresAt = linkTokenExpiresAt(new Date(), normalizedDays);
  await insertRow(
    "advertiser_access_tokens",
    {
      request_id: request.id,
      phone: request.phone,
      token_hash: sha256(token),
      expires_at: expiresAt.toISOString(),
      created_by: user.id,
    },
    "تعذر توليد رابط التعديل."
  );

  const rows = await patchRows(
    `/rest/v1/advertiser_access_requests?id=eq.${encodeURIComponent(request.id)}`,
    {
      // معلن مرتبط أصلاً يبقى «مرتبطاً»؛ وتصفير sent_at/cooldown
      // يجعل زر «أرسلت الرسالة» متاحاً لهذا الإرسال الجديد وحده،
      // فلا يبدأ قفل 30 يوماً من مجرد توليد الرابط أو فتح واتساب.
      status:
        request.status === "linked" || request.linked_at ? "linked" : "link_ready",
      link_generated_at: new Date().toISOString(),
      sent_at: null,
      cooldown_until: null,
      handled_by: user.id,
      frozen_at: null,
      frozen_reason: null,
      ignored_at: null,
    },
    "تعذر تحديث حالة الطلب."
  );

  const accessUrl = `${SITE_ORIGIN}/advertiser-access?token=${encodeURIComponent(token)}`;
  const message = buildAdvertiserAccessWhatsAppMessage({
    accessUrl,
    linkDays: normalizedDays,
  });
  const whatsappUrl = `https://wa.me/${request.phone}?text=${encodeURIComponent(message)}`;

  await logEvent({
    phone: request.phone,
    requestId: request.id,
    listingId: request.source_listing_id,
    actorType: "admin",
    actorUserId: user.id,
    action: "link_generated",
    metadata: {
      expires_at: expiresAt.toISOString(),
      link_days: normalizedDays,
      source: source || "admin_requests",
    },
  });

  return {
    ok: true,
    ready: true,
    request: { ...(rows[0] || request), phone_local: displayAdvertiserPhone(request.phone) },
    access_url: accessUrl,
    whatsapp_url: whatsappUrl,
    message,
    expires_at: expiresAt.toISOString(),
    link_days: normalizedDays,
    link_duration_label: linkDurationLabel,
  };
}

async function adminGenerateLink(req, body) {
  const { user } = await requireFullAdmin(req);
  await ensureReady();
  const request = await getRequestById(body?.request_id);
  return generateAdminLinkForRequest({
    user,
    request,
    linkDays: body?.link_days,
    source: "admin_requests",
  });
}

// ── حالة مالك الإعلان في بطاقة «كل الإعلانات» ───────────────────
// ثلاث حالات فقط، بتصنيف خادمي لا باسم البائع:
// - Google/إيميل: لا رقم أخضر ولا جلسة نشطة ولا زر إرسال أبداً.
// - حساب واتساب مرتبط: الرقم الأخضر و«🟢 جلسة نشطة» فقط.
// - إعلان حساب الإدارة/«طابو أخضر»: الرقم الأخضر و«إرسال جلسة».
// تعذر إثبات النوع يعني لا شيء. الرقم الأساسي فقط، لا phone2.
// كل مسار هنا للمدير الكامل فقط.
async function fetchAuthUserById(userId) {
  if (!userId) return null;
  const result = await authAdmin(`/admin/users/${encodeURIComponent(userId)}`);
  return result.ok ? result.data : null;
}

async function fetchOwnerProfile(userId) {
  if (!userId) return null;
  return fetchOne(
    `/rest/v1/profiles?select=id,role,whatsapp&id=eq.${encodeURIComponent(userId)}&limit=1`,
    "تعذر التحقق من ملف مالك الإعلان."
  );
}

async function classifyListingOwner(listing) {
  if (!listing?.user_id) return null;
  const [profile, authUser] = await Promise.all([
    fetchOwnerProfile(listing.user_id),
    fetchAuthUserById(listing.user_id),
  ]);
  return classifyAdminListingOwner({ listing, profile, authUser });
}

async function adminOwnedListingPhone(listing) {
  const state = await classifyListingOwner(listing);
  return state?.kind === "admin" ? state.phone : "";
}

async function adminListingOwnerStates(req, body) {
  await requireFullAdmin(req);
  await ensureReady();
  const ids = [...new Set(
    (Array.isArray(body?.listing_ids) ? body.listing_ids : [])
      .map(value => Number(value))
      .filter(value => Number.isSafeInteger(value) && value > 0)
  )].slice(0, 100);
  if (!ids.length) return { ok: true, ready: true, states: {} };

  const listings = await fetchRows(
    `/rest/v1/listings?select=id,user_id,phone&id=in.(${ids.join(",")})&limit=100`,
    "تعذر التحقق من مالكي الإعلانات."
  );
  const candidates = listings.filter(listing => listing.user_id);
  if (!candidates.length) return { ok: true, ready: true, states: {} };

  const ownerIds = [...new Set(candidates.map(listing => String(listing.user_id)))];
  const profiles = await fetchRows(
    `/rest/v1/profiles?select=id,role,whatsapp&id=in.(${ownerIds.map(encodeURIComponent).join(",")})&limit=100`,
    "تعذر التحقق من ملفات مالكي الإعلانات."
  );
  const profileById = new Map(profiles.map(profile => [String(profile.id), profile]));

  const authByOwner = new Map();
  for (let index = 0; index < ownerIds.length; index += 8) {
    const batch = ownerIds.slice(index, index + 8);
    const users = await Promise.all(batch.map(ownerId => fetchAuthUserById(ownerId)));
    batch.forEach((ownerId, batchIndex) => authByOwner.set(ownerId, users[batchIndex]));
  }

  const states = {};
  for (const listing of candidates) {
    const state = classifyAdminListingOwner({
      listing,
      profile: profileById.get(String(listing.user_id)) || null,
      authUser: authByOwner.get(String(listing.user_id)) || null,
    });
    // Google/إيميل والمجهول لا يدخلان الخريطة أصلاً، فلا تعرض
    // البطاقة لهما رقماً أو شارة أو زراً.
    if (state?.kind === "whatsapp" || state?.kind === "admin") {
      states[String(listing.id)] = state;
    }
  }
  return { ok: true, ready: true, states };
}

async function listingLinkContext(listing) {
  const phone = await adminOwnedListingPhone(listing);
  if (!phone) return { eligible: false, phone: "" };
  const request = await latestRequestForPhone(phone);
  const [activeToken, sessions] = await Promise.all([
    request?.id
      ? fetchOne(
          "/rest/v1/advertiser_access_tokens?select=id,expires_at,used_at,revoked_at" +
            `&request_id=eq.${encodeURIComponent(request.id)}&revoked_at=is.null` +
            "&order=created_at.desc&limit=1",
          "تعذر التحقق من رابط المعلن السابق."
        )
      : null,
    fetchRows(
      "/rest/v1/advertiser_access_sessions?select=id" +
        `&phone=eq.${encodeURIComponent(phone)}&revoked_at=is.null` +
        `&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&limit=100`,
      "تعذر التحقق من جلسات المعلن."
    ),
  ]);
  const state = adminListingLinkState({
    request,
    activeToken,
    activeSessions: sessions.length,
  });
  return { eligible: true, phone, request, state };
}

async function adminListingLinkPreview(req, body) {
  await requireFullAdmin(req);
  await ensureReady();
  const listing = await fetchListingById(body?.listing_id);
  if (!listing) fail(404, "الإعلان غير موجود.");
  const context = await listingLinkContext(listing);
  if (!context.eligible) {
    return { ok: true, ready: true, eligible: false, phone: "" };
  }
  return {
    ok: true,
    ready: true,
    eligible: true,
    listing_id: listing.id,
    listing_title: listing.title || "",
    phone: context.phone,
    phone_international: `+${context.phone}`,
    request_id: context.request?.id || null,
    request_status: context.request?.status || null,
    blocked: context.state.blocked,
    has_active_link: context.state.hasActiveLink,
    active_link_expires_at: context.state.activeLinkExpiresAt,
    active_link_last_used_at: context.state.activeLinkLastUsedAt,
    active_sessions: context.state.activeSessions,
    linked: context.state.linked,
    warn_before_generate: context.state.warnBeforeGenerate,
  };
}

async function ensureAdminRequestForListing({ listing, phone, user }) {
  const existing = await latestRequestForPhone(phone);
  if (existing?.status === "blocked") {
    fail(409, "هذا الرقم محظور؛ ألغِ الحظر أولاً من صفحة طلبات المعلنين إن أردت إرسال جلسة.");
  }
  const now = new Date().toISOString();
  if (existing?.id) {
    const rows = await patchRows(
      `/rest/v1/advertiser_access_requests?id=eq.${encodeURIComponent(existing.id)}`,
      {
        source_listing_id: listing.id,
        source_listing_title: cleanText(listing.title, 240) || null,
        last_requested_at: now,
        handled_by: user.id,
      },
      "تعذر ربط طلب المعلن بهذا الإعلان."
    );
    return rows[0] || existing;
  }

  const result = await supabase("/rest/v1/advertiser_access_requests", {
    method: "POST",
    headers: { "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify({
      phone,
      source_listing_id: listing.id,
      source_listing_title: cleanText(listing.title, 240) || null,
      status: "pending",
      attempt_count: 0,
      first_requested_at: now,
      last_requested_at: now,
      handled_by: user.id,
    }),
  });
  if (!result.ok && String(result.data?.code || "") === "23505") {
    const raced = await latestRequestForPhone(phone);
    if (raced?.status === "blocked") {
      fail(409, "هذا الرقم محظور؛ ألغِ الحظر أولاً من صفحة طلبات المعلنين إن أردت إرسال جلسة.");
    }
    if (raced?.id) return raced;
  }
  const rows = ensureOk(result, "تعذر إنشاء طلب المعلن من بطاقة الإعلان.");
  const request = Array.isArray(rows) ? rows[0] : null;
  if (!request?.id) fail(500, "تعذر إنشاء طلب المعلن من بطاقة الإعلان.");
  await logEvent({
    phone,
    requestId: request.id,
    listingId: listing.id,
    actorType: "admin",
    actorUserId: user.id,
    action: "request_created",
    metadata: { source: "admin_listing_card" },
  });
  return request;
}

async function adminListingGenerateLink(req, body) {
  const { user } = await requireFullAdmin(req);
  await ensureReady();
  const linkDays = normalizeLinkTokenDays(body?.link_days);
  if (!linkDays) {
    fail(400, "مدة الرابط غير مسموحة؛ اختر 7 أيام أو شهراً أو 6 أشهر أو سنة.");
  }
  const listing = await fetchListingById(body?.listing_id);
  if (!listing) fail(404, "الإعلان غير موجود.");
  // إعادة تصنيف المالك عند التوليد نفسه، لا اعتماداً على ما عرضته
  // البطاقة؛ إرسال الجلسة من البطاقة لإعلان حساب الإدارة فقط، فلا
  // يولّد لحساب واتساب مرتبط ولا Google/إيميل ولا مجهول النوع.
  const phone = await adminOwnedListingPhone(listing);
  if (!phone) {
    fail(409, "هذا الإعلان ليس بحساب الإدارة، فلا تُرسل جلسة من البطاقة.");
  }
  const request = await ensureAdminRequestForListing({ listing, phone, user });
  return generateAdminLinkForRequest({
    user,
    request,
    linkDays,
    source: "admin_listing_card",
  });
}

async function adminConfirmSent(req, body) {
  const { user } = await requireFullAdmin(req);
  await ensureReady();
  const request = await getRequestById(body?.request_id);
  const token = await fetchOne(
    "/rest/v1/advertiser_access_tokens?select=id,expires_at,used_at" +
      `&request_id=eq.${encodeURIComponent(request.id)}&revoked_at=is.null` +
      `&expires_at=gt.${encodeURIComponent(new Date().toISOString())}` +
      "&order=created_at.desc&limit=1",
    "تعذر التحقق من رابط التعديل."
  );
  if (!token) fail(409, "لا يوجد رابط فعّال لهذا الطلب؛ ولّد رابطاً جديداً أولاً.");
  const now = new Date();
  const rows = await patchRows(
    `/rest/v1/advertiser_access_requests?id=eq.${encodeURIComponent(request.id)}`,
    {
      // إن استعمل المعلن الرابط قبل تأكيد الإرسال بقي «مرتبطاً».
      status: request.status === "linked" ? "linked" : "sent",
      sent_at: now.toISOString(),
      cooldown_until: addDays(now, ADVERTISER_ACCESS_LIMITS.cooldownDays).toISOString(),
      handled_by: user.id,
    },
    "تعذر تأكيد إرسال الرسالة."
  );
  await logEvent({
    phone: request.phone,
    requestId: request.id,
    listingId: request.source_listing_id,
    actorType: "admin",
    actorUserId: user.id,
    action: "link_sent_confirmed",
    metadata: { cooldown_days: ADVERTISER_ACCESS_LIMITS.cooldownDays },
  });
  return { ok: true, ready: true, request: rows[0] || request };
}


// ── هوية المعلن الداخلية ─────────────────────────────────────────────
// لا يملأ المعلن إيميلاً ولا كلمة مرور. الخادم وحده، بعد تأكيد رابط
// واتساب أو بجلسة cookie صالحة، يفتح حساب Supabase داخلياً عنوانه
// الاصطناعي مشتق من تجزئة الرقم، ويصدر جلسة حقيقية عبر magiclink
// إداري لا يرسل إيميلاً. إن وُجد الحساب الاصطناعي مسبقاً دون علامة
// الخادم في app_metadata (احتمال إنشاء مسبق من غيره) تُدوَّر كلمة
// مروره العشوائية وتُلغى جلساته قبل أي مطالبة بالإعلانات.
function advertiserIdentityEmail(phone) {
  return `wa-${sha256(`advertiser-identity:${phone}`).slice(0, 40)}@advertisers.blabladar.com`;
}

async function authAdmin(path, options = {}) {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = ensureAdminEnv();
  const response = await fetch(`${SUPABASE_URL}/auth/v1${path}`, {
    ...options,
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  }).catch(() => null);
  const data = response ? await response.json().catch(() => null) : null;
  return { ok: !!response?.ok, status: response?.status || 0, data };
}

function failAdvertiserIdentity(stage, result, message) {
  const diagnostic = authAdminDiagnostic(stage, result);
  // تشخيص خادمي آمن فقط: المرحلة وحالة HTTP ورمز Supabase، بلا مفاتيح
  // أو token أو بريد اصطناعي أو رقم هاتف.
  console.error("advertiser_identity_auth_failure", diagnostic);
  fail(
    500,
    `${message} (${diagnostic.stage}: ${diagnostic.status} ${diagnostic.code})`,
    { diagnostic }
  );
}

async function requestAdvertiserIdentityLink(email) {
  return authAdmin("/admin/generate_link", {
    method: "POST",
    // لا نرسل name/full_name هنا: generate_link يُستدعى عند كل دخول،
    // وإرسال الاسم الافتراضي قد يعيد كتابته فوق اسم عدّله المعلن.
    // الاسم الافتراضي يُكتب عند إنشاء الهوية فقط.
    body: JSON.stringify({
      type: "magiclink",
      email,
    }),
  });
}

async function generateAdvertiserIdentityLink(phone) {
  const result = await requestAdvertiserIdentityLink(advertiserIdentityEmail(phone));
  const link = parseAdvertiserIdentityLinkResult(result);
  if (!link) {
    failAdvertiserIdentity(
      "generate_link",
      result,
      "تعذر فتح حساب المعلن الداخلي الآن؛ حاول مرة أخرى."
    );
  }
  return link;
}

// magiclink لا ينشئ مستخدم Supabase جديداً؛ عند أول ربط يرد Auth
// بـ404 user_not_found. ننشئ الهوية صراحة عبر Auth Admin ثم نولّد
// الرابط، فينجح المسار الحالي بجلسة cookie نفسها دون رابط واتساب جديد.
async function ensureAdvertiserIdentityLink(phone) {
  try {
    return await ensureAdvertiserIdentityUser({
      phone,
      email: advertiserIdentityEmail(phone),
      generateLink: requestAdvertiserIdentityLink,
      createUser: payload =>
        authAdmin("/admin/users", {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      randomPassword: () => randomBytes(48).toString("base64url"),
    });
  } catch (error) {
    const diagnostic = error?.diagnostic || {
      stage: "ensure_identity",
      status: 0,
      code: "unknown",
    };
    console.error("advertiser_identity_auth_failure", diagnostic);
    fail(
      500,
      "تعذر فتح حساب المعلن الداخلي الآن؛ حاول مرة أخرى. " +
        `(${diagnostic.stage}: ${diagnostic.status} ${diagnostic.code})`,
      { diagnostic }
    );
  }
}

async function secureAdvertiserIdentity(phone, user) {
  const marker = user?.app_metadata?.advertiser_whatsapp_phone || "";
  const trusted = marker === phone;
  const patch = {
    email_confirm: true,
    app_metadata: {
      ...(user.app_metadata || {}),
      provider: "whatsapp",
      providers: ["whatsapp"],
      advertiser_whatsapp_phone: phone,
      advertiser_identity_version: 1,
    },
  };
  if (!trusted) {
    // كلمة مرور عشوائية لا تُحفظ ولا تُعرض؛ الدخول بالرابط فقط.
    patch.password = randomBytes(48).toString("base64url");
    patch.user_metadata = {
      ...(user.user_metadata || {}),
      name: "معلن واتساب",
      full_name: "معلن واتساب",
    };
  }
  const updated = await authAdmin(`/admin/users/${encodeURIComponent(user.id)}`, {
    method: "PUT",
    body: JSON.stringify(patch),
  });
  if (!updated.ok) {
    failAdvertiserIdentity(
      "secure_identity",
      updated,
      "تعذر تأمين حساب المعلن الداخلي الآن؛ حاول مرة أخرى."
    );
  }
  if (!trusted) {
    await authAdmin(`/admin/users/${encodeURIComponent(user.id)}/logout`, {
      method: "POST",
      body: JSON.stringify({ scope: "global" }),
    }).catch(() => null);
  }
  return { user: updated.data || user, trusted };
}

async function ensureAdvertiserProfile(phone, userId, trusted) {
  const existing = await fetchOne(
    `/rest/v1/profiles?select=id,name,phone,whatsapp,account_type,role&id=eq.${encodeURIComponent(userId)}&limit=1`,
    "تعذر تحميل ملف المعلن."
  );
  const displayPhone = displayAdvertiserPhone(phone);
  if (!existing) {
    await insertRow(
      "profiles",
      {
        id: userId,
        name: "معلن واتساب",
        phone: displayPhone,
        whatsapp: phone,
        account_type: "individual",
        role: "user",
        terms_accepted_at: new Date().toISOString(),
      },
      "تعذر إنشاء ملف المعلن."
    );
    return;
  }
  const patch = {};
  if (!trusted) {
    patch.name = "معلن واتساب";
    patch.role = "user";
    patch.is_suspended = false;
    patch.suspended_until = null;
  }
  if (!existing.phone) patch.phone = displayPhone;
  if (!existing.whatsapp) patch.whatsapp = phone;
  if (Object.keys(patch).length) {
    await patchRows(
      `/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}`,
      patch,
      "تعذر تحديث ملف المعلن."
    );
  }
}

async function rememberAdvertiserIdentity(phone, userId) {
  // جدول الربط اختياري للتدقيق؛ إن لم يُشغَّل SQL بعد لا يتعطل الدخول،
  // لأن العنوان الاصطناعي المشتق من الرقم هو الربط الاحتياطي.
  try {
    await supabase("/rest/v1/advertiser_identities?on_conflict=phone", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify({
        phone,
        user_id: userId,
        updated_at: new Date().toISOString(),
      }),
    });
  } catch {}
}

async function claimPrimaryPhoneListings(phone, userId) {
  const primary = [];
  let secondaryCount = 0;
  const pageSize = 1000;
  for (let offset = 0; offset < 20000; offset += pageSize) {
    const page = await fetchRows(
      "/rest/v1/listings?select=id,user_id,phone,phone2,extra_fields" +
        `&order=id.asc&limit=${pageSize}&offset=${offset}`,
      "تعذر مطالبة إعلانات الرقم."
    );
    for (const listing of page) {
      if (normalizeAdvertiserPhone(listing.phone) === phone) primary.push(listing);
      else if (normalizeAdvertiserPhone(listing.phone2) === phone) secondaryCount += 1;
    }
    if (page.length < pageSize) break;
  }
  let claimed = 0;
  let alreadyOwned = 0;
  const now = new Date().toISOString();
  for (let i = 0; i < primary.length; i += 10) {
    await Promise.all(
      primary.slice(i, i + 10).map(async listing => {
        if (listing.user_id === userId) {
          alreadyOwned += 1;
          return;
        }
        const extra = listing.extra_fields && typeof listing.extra_fields === "object"
          ? { ...listing.extra_fields }
          : {};
        const visibility = extra.visibility && typeof extra.visibility === "object"
          ? { ...extra.visibility }
          : {};
        if (!extra.claimed_original_user_id && listing.user_id) {
          extra.claimed_original_user_id = listing.user_id;
        }
        extra.claimed_via_whatsapp_at = now;
        visibility.claimed_original_user_id = "admin";
        visibility.claimed_via_whatsapp_at = "admin";
        extra.visibility = visibility;
        const rows = await patchRows(
          `/rest/v1/listings?id=eq.${encodeURIComponent(listing.id)}`,
          { user_id: userId, extra_fields: extra },
          "تعذر مطالبة إعلان من إعلانات الرقم."
        );
        if (rows.length) claimed += 1;
      })
    );
  }
  return {
    primary_count: primary.length,
    claimed_count: claimed,
    already_owned_count: alreadyOwned,
    secondary_count: secondaryCount,
  };
}

async function requestAdvertiserIdentityVerify(link) {
  const { SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY } =
    ensureAdminEnv();
  const verifyKey = SUPABASE_ANON_KEY || SUPABASE_SERVICE_ROLE_KEY;
  const response = await fetch(`${SUPABASE_URL}/auth/v1/verify`, {
    method: "POST",
    headers: {
      apikey: verifyKey,
      Authorization: `Bearer ${verifyKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      type: link.verificationType || "magiclink",
      token_hash: link.hashedToken,
    }),
  }).catch(() => null);
  const data = response ? await response.json().catch(() => null) : null;
  return { ok: !!response?.ok, status: response?.status || 0, data };
}

async function mintAdvertiserSupabaseSession(phone) {
  try {
    const { secured, claim, session } =
      await mintAdvertiserIdentitySessionFlow({
        ensureIdentity: () => ensureAdvertiserIdentityLink(phone),
        secureIdentity: user => secureAdvertiserIdentity(phone, user),
        ensureProfile: secured =>
          ensureAdvertiserProfile(phone, secured.user.id, secured.trusted),
        rememberIdentity: secured =>
          rememberAdvertiserIdentity(phone, secured.user.id),
        claimListings: secured =>
          claimPrimaryPhoneListings(phone, secured.user.id),
        // رابط جديد دائماً بعد التأمين والملف والمطالبة، مباشرة قبل
        // verify. لا نستعمل رابط الجلب الأول حتى لو كان المستخدم موثوقاً؛
        // تحديثه في secureAdvertiserIdentity قد يبطل ذلك الرمز.
        generateFreshLink: () => generateAdvertiserIdentityLink(phone),
        verifyLink: requestAdvertiserIdentityVerify,
      });
    return {
      user_id: secured.user.id,
      claim,
      supabase_session: {
        access_token: session.access_token,
        refresh_token: session.refresh_token,
        expires_at: session.expires_at || null,
        expires_in: session.expires_in || null,
        token_type: session.token_type || "bearer",
        user_id: secured.user.id,
      },
    };
  } catch (error) {
    if (!error?.diagnostic) throw error;
    const diagnostic = error.diagnostic;
    console.error("advertiser_identity_auth_failure", diagnostic);
    fail(
      500,
      "تعذر إصدار جلسة المعلن الآن؛ حاول مرة أخرى. " +
        `(${diagnostic.stage}: ${diagnostic.status} ${diagnostic.code})`,
      { diagnostic }
    );
  }
}

async function optionalBearerUser(req) {
  const token = getBearerToken(req);
  if (!token) return null;
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = ensureAdminEnv();
  const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${token}`,
    },
  }).catch(() => null);
  if (!response?.ok) return null;
  const user = await response.json().catch(() => null);
  return user?.id ? user : null;
}

async function advertiserIdentityForPhone(phone) {
  // بحث فقط عند الحذف/الإلغاء، دون إنشاء هوية فارغة: جدول الربط إن
  // وُجد، وإلا generate_link يعيد المستخدم الاصطناعي القائم أو
  // 404 user_not_found إن لم تُفتح الهوية بعد.
  try {
    const row = await fetchOne(
      `/rest/v1/advertiser_identities?select=user_id&phone=eq.${encodeURIComponent(phone)}&limit=1`,
      "تعذر تحميل هوية المعلن."
    );
    if (row?.user_id) return row.user_id;
  } catch {}
  const result = await requestAdvertiserIdentityLink(advertiserIdentityEmail(phone));
  if (isAuthUserNotFound(result)) return null;
  const user = advertiserIdentityUserFromResult(result);
  if (!result.ok || !user?.id) {
    failAdvertiserIdentity(
      "lookup_identity",
      result,
      "تعذر تحميل هوية المعلن الداخلية الآن؛ حاول مرة أخرى."
    );
  }
  return user.id;
}

async function revokeAdvertiserIdentitySessions(phone) {
  const userId = await advertiserIdentityForPhone(phone);
  if (!userId) return false;
  const result = await authAdmin(`/admin/users/${encodeURIComponent(userId)}/logout`, {
    method: "POST",
    body: JSON.stringify({ scope: "global" }),
  });
  return result.ok;
}

async function adminChangeRequest(req, body, action) {
  const { user } = await requireFullAdmin(req);
  await ensureReady();
  const request = await getRequestById(body?.request_id);
  const now = new Date();
  let patch = { handled_by: user.id };
  let revokedSessions = 0;

  if (action === "ignore") {
    await revokeTokensForRequest(request.id);
    patch = { ...patch, status: "ignored", ignored_at: now.toISOString() };
  } else if (action === "block") {
    await revokeTokensForRequest(request.id);
    revokedSessions = await revokeSessionsForPhone(request.phone);
    await revokeAdvertiserIdentitySessions(request.phone).catch(() => false);
    patch = { ...patch, status: "blocked", blocked_until: null };
  } else if (action === "unblock") {
    patch = { ...patch, status: "expired", blocked_until: null };
  } else if (action === "unfreeze") {
    patch = { ...patch, status: "pending", frozen_at: null, frozen_reason: null };
  } else if (action === "revoke_sessions") {
    // إلغاء الجلسات وحده لا يلغي الرابط؛ يبقى صالحاً حتى انتهائه ما
    // لم يحظر الأدمن الرقم أو يحذف الطلب أو يولّد رابطاً جديداً.
    revokedSessions = await revokeSessionsForPhone(request.phone);
    await revokeAdvertiserIdentitySessions(request.phone).catch(() => false);
  } else {
    fail(400, "إجراء إدارة غير معروف.");
  }

  let updated = request;
  if (action !== "revoke_sessions") {
    const rows = await patchRows(
      `/rest/v1/advertiser_access_requests?id=eq.${encodeURIComponent(request.id)}`,
      patch,
      "تعذر تحديث الطلب."
    );
    updated = rows[0] || request;
  }
  await logEvent({
    phone: request.phone,
    requestId: request.id,
    listingId: request.source_listing_id,
    actorType: "admin",
    actorUserId: user.id,
    action: `request_${action}`,
    metadata: { revoked_sessions: revokedSessions },
  });
  return { ok: true, ready: true, request: updated, revoked_sessions: revokedSessions };
}

// حذف طلب واحد للمدير الكامل فقط. تُحذف روابطه السرية أولاً فيبطل
// أي رابط مرسل، ثم سجل الطلب. لا تُمس الإعلانات أو الحساب أو
// الجلسات القائمة؛ علاقات الجلسات والأحداث في SQL هي on delete set
// null، فيبقى سجل التدقيق والجلسة دون ارتباط بالطلب المحذوف.
async function adminDeleteRequest(req, body) {
  const { user } = await requireFullAdmin(req);
  await ensureReady();
  const request = await getRequestById(body?.request_id);
  const plan = planAdminRequestDeletion(request);

  const deletedTokens = plan.deleteTokens
    ? await deleteRows(
        `/rest/v1/advertiser_access_tokens?request_id=eq.${encodeURIComponent(request.id)}`,
        "تعذر حذف روابط الطلب."
      )
    : [];
  const deleted = plan.deleteRequest
    ? await deleteRows(
        `/rest/v1/advertiser_access_requests?id=eq.${encodeURIComponent(request.id)}`,
        "تعذر حذف الطلب."
      )
    : [];
  if (!deleted.length) fail(404, "طلب تعديل المعلن غير موجود.");

  await logEvent({
    phone: request.phone,
    requestId: null,
    listingId: request.source_listing_id,
    actorType: "admin",
    actorUserId: user.id,
    action: "request_deleted",
    metadata: {
      deleted_request_id: request.id,
      deleted_status: request.status,
      deleted_tokens: deletedTokens.length,
      removed_block: plan.removesBlock,
      preserved_sessions: plan.preserveSessions,
    },
  });
  return {
    ok: true,
    ready: true,
    deleted_request_id: request.id,
    deleted_tokens: deletedTokens.length,
    removed_block: plan.removesBlock,
  };
}

async function optionalAdvertiserSession(req, res) {
  try {
    return await requireAdvertiserSession(req, res);
  } catch (error) {
    if (Number(error?.status) === 401) return null;
    throw error;
  }
}

function existingSessionResult(session, extra = {}) {
  return {
    ok: true,
    ready: true,
    authenticated: true,
    already_linked: true,
    phone: session.phone,
    phone_local: displayAdvertiserPhone(session.phone),
    expires_at: session.expires_at,
    redirect_to: "/profile",
    ...extra,
  };
}

async function identityResultForSession(session) {
  const identity = await mintAdvertiserSupabaseSession(session.phone);
  return existingSessionResult(session, {
    user_id: identity.user_id,
    claim: identity.claim,
    supabase_session: identity.supabase_session,
  });
}

async function openExistingSessionIfAny(req, res) {
  const session = await optionalAdvertiserSession(req, res);
  return decideLinkConfirmation({
    tokenStatus: "invalid",
    hasSession: !!session,
  }) === "open_session"
    ? identityResultForSession(session)
    : null;
}

async function advertiserSessionStatus(req, res, body = {}) {
  assertSameOrigin(req);
  const session = await optionalAdvertiserSession(req, res);
  if (!session) {
    return { ok: true, ready: true, authenticated: false, phone: "", phone_local: "" };
  }
  if (body?.probe_only === true) return existingSessionResult(session);
  const currentUser = await optionalBearerUser(req);
  if (!currentUser) {
    // جلسة cookie قديمة أو متصفح بلا جلسة Supabase: رقّها إلى جلسة
    // مستخدم حقيقية وطالِب بإعلانات الرقم الأساسي.
    return identityResultForSession(session);
  }
  const currentPhone = currentUser.app_metadata?.advertiser_whatsapp_phone || "";
  if (currentPhone === session.phone) {
    return existingSessionResult(session, { user_id: currentUser.id, current_identity: true });
  }
  // حساب غوغل/إيميل آخر مفتوح: لا ندمج ولا نستبدله تلقائياً؛ الواجهة
  // تعرض التبديل الصريح إلى هوية واتساب من صفحة الحساب.
  return existingSessionResult(session, {
    current_identity: false,
    other_account_open: true,
  });
}

async function advertiserSwitchIdentity(req, res) {
  assertSameOrigin(req);
  const session = await requireAdvertiserSession(req, res);
  return identityResultForSession(session);
}


async function linkPreview(req, body) {
  assertSameOrigin(req);
  await ensureReady();
  const token = cleanText(body?.token, 120);
  if (!/^[A-Za-z0-9_-]{32,80}$/.test(token)) {
    return { ok: true, ready: true, valid: false, phone: "", phone_local: "" };
  }
  const tokenRow = await fetchOne(
    "/rest/v1/advertiser_access_tokens?select=id,request_id,phone,expires_at,used_at,revoked_at" +
      `&token_hash=eq.${encodeURIComponent(sha256(token))}&limit=1`,
    "تعذر التحقق من رابط التعديل."
  );
  if (!isActiveLinkToken(tokenRow)) {
    return { ok: true, ready: true, valid: false, phone: "", phone_local: "" };
  }
  const request = await getRequestById(tokenRow.request_id).catch(() => null);
  if (
    !request ||
    ["blocked", "ignored", "frozen", "expired"].includes(request.status) ||
    request.phone !== tokenRow.phone
  ) {
    return { ok: true, ready: true, valid: false, phone: "", phone_local: "" };
  }
  return {
    ok: true,
    ready: true,
    valid: true,
    phone: request.phone,
    phone_local: displayAdvertiserPhone(request.phone),
    expires_at: tokenRow.expires_at,
  };
}

async function exchangeToken(req, res, body) {
  assertSameOrigin(req);
  await ensureReady();
  const token = cleanText(body?.token, 120);
  if (!/^[A-Za-z0-9_-]{32,80}$/.test(token)) {
    const existing = await openExistingSessionIfAny(req, res);
    if (existing) return existing;
    fail(400, "رابط التعديل غير صحيح أو منتهٍ. اطلب رابطاً جديداً من تسجيل الدخول ← تسجيل الدخول بواتساب.");
  }
  const tokenRow = await fetchOne(
    "/rest/v1/advertiser_access_tokens?select=id,request_id,phone,expires_at,used_at,revoked_at" +
      `&token_hash=eq.${encodeURIComponent(sha256(token))}&limit=1`,
    "تعذر التحقق من رابط التعديل."
  );
  // used_at آخر استعمال فقط؛ الرابط المستعمل سابقاً وغير المنتهي
  // وغير الملغى يعمل مجدداً، ومنه رابط مصطفى الحالي بعد تسجيل الخروج.
  if (!isActiveLinkToken(tokenRow)) {
    const existing = await openExistingSessionIfAny(req, res);
    if (existing) return existing;
    fail(410, "رابط التعديل منتهٍ أو ملغى. اطلب رابطاً جديداً من تسجيل الدخول ← تسجيل الدخول بواتساب.");
  }
  const request = await getRequestById(tokenRow.request_id);
  if (
    ["blocked", "ignored", "frozen", "expired"].includes(request.status) ||
    request.phone !== tokenRow.phone
  ) {
    const existing = await openExistingSessionIfAny(req, res);
    if (existing) return existing;
    fail(403, "هذا الرابط لم يعد صالحاً. تواصل مع إدارة طابو أخضر.");
  }

  const now = new Date();
  const usedRows = await patchRows(
    `/rest/v1/advertiser_access_tokens?id=eq.${encodeURIComponent(tokenRow.id)}` +
      `&revoked_at=is.null&expires_at=gt.${encodeURIComponent(now.toISOString())}`,
    { used_at: now.toISOString() },
    "تعذر تفعيل رابط التعديل."
  );
  if (!usedRows.length) {
    const existing = await openExistingSessionIfAny(req, res);
    if (existing) return existing;
    fail(410, "رابط التعديل منتهٍ أو ملغى. اطلب رابطاً جديداً من تسجيل الدخول ← تسجيل الدخول بواتساب.");
  }

  const sessionToken = randomToken();
  const expiresAt = sessionExpiresAt(now);
  const { deviceHash, networkHash } = requestHashes(req, body);
  let session;
  try {
    session = await insertRow(
      "advertiser_access_sessions",
      {
        request_id: request.id,
        phone: request.phone,
        token_hash: sha256(sessionToken),
        device_hash: deviceHash,
        network_hash: networkHash,
        expires_at: expiresAt.toISOString(),
        last_seen_at: now.toISOString(),
      },
      "تعذر إنشاء جلسة تعديل المعلن."
    );
  } catch (error) {
    await patchRows(
      `/rest/v1/advertiser_access_tokens?id=eq.${encodeURIComponent(tokenRow.id)}`,
      { used_at: tokenRow.used_at || null },
      "تعذر إعادة آخر استعمال للرابط."
    ).catch(() => []);
    throw error;
  }

  // لا نلغي الرابط الحالي بعد تبادله؛ نلغي أي رابط آخر قديم فقط.
  await revokeTokensForRequest(request.id, tokenRow.id);
  const existingCooldown = request.cooldown_until
    ? new Date(request.cooldown_until).getTime()
    : 0;
  const cooldownUntil = new Date(
    Math.max(existingCooldown, addDays(now, ADVERTISER_ACCESS_LIMITS.cooldownDays).getTime())
  );
  await patchRows(
    `/rest/v1/advertiser_access_requests?id=eq.${encodeURIComponent(request.id)}`,
    {
      status: "linked",
      linked_at: now.toISOString(),
      cooldown_until: cooldownUntil.toISOString(),
    },
    "تعذر تحديث حالة الربط."
  );
  await logEvent({
    phone: request.phone,
    requestId: request.id,
    listingId: request.source_listing_id,
    actorType: "advertiser",
    action: "session_created",
    metadata: {
      session_id: session?.id || null,
      link_expires_at: tokenRow.expires_at,
      link_reused: !!tokenRow.used_at,
    },
  });

  setSessionCookie(res, sessionToken, expiresAt);
  const identity = await mintAdvertiserSupabaseSession(request.phone);
  return {
    ok: true,
    ready: true,
    authenticated: true,
    phone: request.phone,
    phone_local: displayAdvertiserPhone(request.phone),
    expires_at: expiresAt.toISOString(),
    user_id: identity.user_id,
    claim: identity.claim,
    supabase_session: identity.supabase_session,
    redirect_to: "/profile",
  };
}

async function requireAdvertiserSession(req, res) {
  await ensureReady();
  const token = parseCookies(req)[SESSION_COOKIE] || "";
  if (!/^[A-Za-z0-9_-]{32,80}$/.test(token)) {
    fail(401, "جلسة تعديل المعلن غير موجودة على هذا الهاتف.");
  }
  const session = await fetchOne(
    "/rest/v1/advertiser_access_sessions?select=id,request_id,phone,expires_at,last_seen_at,revoked_at" +
      `&token_hash=eq.${encodeURIComponent(sha256(token))}&limit=1`,
    "تعذر التحقق من جلسة تعديل المعلن."
  );
  if (!session || session.revoked_at || isExpiredAt(session.expires_at)) {
    clearSessionCookie(res);
    fail(401, "انتهت جلسة واتساب على هذا الهاتف؛ اطلب رابطاً جديداً من تسجيل الدخول ← تسجيل الدخول بواتساب.");
  }

  const now = new Date();
  const lastSeen = new Date(session.last_seen_at || 0).getTime();
  const expires = new Date(session.expires_at).getTime();
  if (now.getTime() - lastSeen > 60 * 60 * 1000 || expires - now.getTime() < 45 * 24 * 60 * 60 * 1000) {
    const renewed = sessionExpiresAt(now);
    await patchRows(
      `/rest/v1/advertiser_access_sessions?id=eq.${encodeURIComponent(session.id)}&revoked_at=is.null`,
      { last_seen_at: now.toISOString(), expires_at: renewed.toISOString() },
      "تعذر تجديد جلسة تعديل المعلن."
    );
    session.expires_at = renewed.toISOString();
    session.last_seen_at = now.toISOString();
    setSessionCookie(res, token, renewed);
  }
  return session;
}

function publicAdvertiserListing(listing) {
  const images = [...(listing.listing_images || [])].sort(
    (a, b) => Number(b.is_main) - Number(a.is_main)
  );
  return {
    ...listing,
    listing_images: images,
    photo: images.find(image => image.is_main)?.url || images[0]?.url || null,
    phone_local: displayAdvertiserPhone(listing.phone),
    phone2_local: displayAdvertiserPhone(listing.phone2),
    expired:
      !!listing.expires_at &&
      String(listing.expires_at).slice(0, 10) < new Date().toISOString().slice(0, 10),
  };
}

async function fetchAdvertiserListings(phone) {
  // نمسح الرقمين فقط أولاً حتى تطابق الصيغ المختلفة (+49 و0049 و49
  // وبمسافات) بعد التطبيع، ثم نجلب الإعلانات المطابقة كاملة.
  const ids = [];
  const pageSize = 1000;
  for (let offset = 0; offset < 20000; offset += pageSize) {
    const page = await fetchRows(
      "/rest/v1/listings?select=id,phone,phone2" +
        `&order=id.asc&limit=${pageSize}&offset=${offset}`,
      "تعذر تحميل إعلانات الرقم."
    );
    for (const listing of page) {
      if (listingBelongsToPhone(listing, phone)) ids.push(listing.id);
    }
    if (page.length < pageSize) break;
  }
  const rows = [];
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    const params = new URLSearchParams({
      select: LISTING_COLUMNS,
      id: `in.(${chunk.join(",")})`,
      order: "created_at.desc,id.desc",
    });
    rows.push(...(await fetchRows(`/rest/v1/listings?${params.toString()}`, "تعذر تحميل إعلانات الرقم.")));
  }
  rows.sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")) || b.id - a.id);
  return rows.map(publicAdvertiserListing);
}

async function advertiserDashboard(req, res) {
  const session = await requireAdvertiserSession(req, res);
  const listings = await fetchAdvertiserListings(session.phone);
  return {
    ok: true,
    ready: true,
    phone: session.phone,
    phone_local: displayAdvertiserPhone(session.phone),
    expires_at: session.expires_at,
    listings,
  };
}

async function advertiserOptions(req, res) {
  await requireAdvertiserSession(req, res);
  const [categories, cities, districts, villages] = await Promise.all([
    fetchRows(
      "/rest/v1/property_types?select=id,name,icon,sort_order&active=eq.true&order=sort_order.asc,name.asc&limit=200",
      "تعذر تحميل فئات العقارات."
    ),
    fetchRows(
      "/rest/v1/cities?select=id,name,lat,lng,sort_order&order=sort_order.asc,name.asc&limit=100",
      "تعذر تحميل المدن."
    ),
    fetchRows(
      "/rest/v1/districts?select=id,name,city_id,lat,lng,is_restricted,sort_order&order=sort_order.asc,name.asc&limit=1000",
      "تعذر تحميل الأحياء والمناطق."
    ),
    fetchRows(
      "/rest/v1/villages?select=id,name,district_id,lat,lng,is_restricted,sort_order&order=sort_order.asc,name.asc&limit=2000",
      "تعذر تحميل القرى."
    ),
  ]);
  return { ok: true, ready: true, categories, cities, districts, villages };
}

async function requireOwnedListing(session, listingId) {
  const listing = await fetchListingById(listingId);
  if (!listing || !listingBelongsToPhone(listing, session.phone)) {
    fail(404, "الإعلان غير موجود ضمن إعلانات هذا الرقم.");
  }
  return listing;
}

async function assertAdvertiserActionLimit(phone, action, limit) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const rows = await fetchRows(
    "/rest/v1/advertiser_access_events?select=id" +
      `&phone=eq.${encodeURIComponent(phone)}&actor_type=eq.advertiser&action=eq.${encodeURIComponent(action)}` +
      `&created_at=gte.${encodeURIComponent(since)}&limit=${limit + 1}`,
    "تعذر فحص حد التعديلات."
  );
  if (rows.length >= limit) {
    fail(429, "وصلت إلى حد هذه العملية اليوم؛ حاول غداً أو تواصل مع الإدارة.");
  }
}

async function validateCategoryAndLocation(patch, current) {
  if (patch.category) {
    if (patch.category === "شقة/بيت") patch.category = "شقة";
    const category = await fetchOne(
      `/rest/v1/property_types?select=id,name&name=eq.${encodeURIComponent(patch.category)}&active=eq.true&limit=1`,
      "تعذر التحقق من فئة العقار."
    );
    if (!category) fail(400, "فئة العقار غير موجودة في قائمة الفئات.");
  }

  const locationChanged = ["city", "district", "village", "location_detail"].some(field =>
    Object.prototype.hasOwnProperty.call(patch, field)
  );
  if (!locationChanged) return;

  const final = { ...current, ...patch };
  const [cities, districts, villages] = await Promise.all([
    fetchRows("/rest/v1/cities?select=id,name,lat,lng&limit=100", "تعذر التحقق من المدينة."),
    fetchRows(
      "/rest/v1/districts?select=id,name,city_id,lat,lng,is_restricted&limit=1000",
      "تعذر التحقق من الحي أو المنطقة."
    ),
    fetchRows(
      "/rest/v1/villages?select=id,name,district_id,lat,lng,is_restricted&limit=2000",
      "تعذر التحقق من القرية."
    ),
  ]);

  const city = cities.find(row => row.name === final.city);
  if (!city && patch.city) fail(400, "المدينة غير موجودة في قائمة المدن.");
  const district = final.district
    ? districts.find(row => row.name === final.district && (!city || String(row.city_id) === String(city.id)))
    : null;
  if (final.district && !district && (patch.city || patch.district)) {
    fail(400, "الحي أو المنطقة لا يتبع المدينة المختارة.");
  }
  if (district?.is_restricted) {
    fail(400, "لا يمكن نقل الإعلان إلى منطقة محظورة في طابو أخضر.");
  }
  const village = final.village
    ? villages.find(
        row => row.name === final.village && (!district || String(row.district_id) === String(district.id))
      )
    : null;
  if (final.village && !village && (patch.city || patch.district || patch.village)) {
    fail(400, "القرية لا تتبع الحي أو المنطقة المختارة.");
  }
  if (village?.is_restricted) {
    fail(400, "لا يمكن نقل الإعلان إلى قرية محظورة في طابو أخضر.");
  }

  const detail = normalizeArabicForRisk(final.location_detail || "");
  if (detail) {
    const restrictedNames = [
      ...districts.filter(row => row.is_restricted).map(row => row.name),
      ...villages.filter(row => row.is_restricted).map(row => row.name),
    ];
    const padded = ` ${detail} `;
    for (const name of restrictedNames) {
      const normalizedName = normalizeArabicForRisk(name);
      if (normalizedName && padded.includes(` ${normalizedName} `)) {
        fail(400, "تفاصيل الموقع تشير إلى منطقة محظورة في طابو أخضر.");
      }
    }
  }

  const coords = village || district || city;
  const lat = coords?.lat === null || coords?.lat === undefined ? null : Number(coords.lat);
  const lng = coords?.lng === null || coords?.lng === undefined ? null : Number(coords.lng);
  patch.lat = Number.isFinite(lat) ? lat : null;
  patch.lng = Number.isFinite(lng) ? lng : null;
  patch.map_lat = patch.lat;
  patch.map_lng = patch.lng;
  patch.location_accuracy = "approx";
  patch.geo_source = "estimated";
}

async function advertiserUpdateListing(req, res, body) {
  assertSameOrigin(req);
  const session = await requireAdvertiserSession(req, res);
  const current = await requireOwnedListing(session, body?.listing_id);
  await assertAdvertiserActionLimit(session.phone, "listing_updated", 100);

  const { patch, errors } = validateListingPatch(body?.patch || {}, current);
  if (errors.length) fail(400, errors.join(" "));
  if (!Object.keys(patch).length) {
    return { ok: true, ready: true, listing: publicAdvertiserListing(current), unchanged: true };
  }

  await validateCategoryAndLocation(patch, current);

  const changedText = ["title", "description", "location_detail"]
    .map(field => patch[field])
    .filter(Boolean)
    .join(" ");
  if (changedText) {
    const bannedRows = await fetchRows(
      "/rest/v1/banned_words?select=word&limit=1000",
      "تعذر فحص نص الإعلان."
    ).catch(() => []);
    if (findBannedWord(changedText, bannedRows.map(row => row.word))) {
      fail(400, "النص الجديد يحمل كلمة محظورة في الموقع؛ عدّله ثم حاول مجدداً.");
    }
  }

  const rows = await patchRows(
    `/rest/v1/listings?id=eq.${encodeURIComponent(current.id)}&select=${encodeURIComponent(LISTING_COLUMNS)}`,
    patch,
    "تعذر حفظ تعديل الإعلان."
  );
  const updated = rows[0];
  if (!updated || !listingBelongsToPhone(updated, session.phone)) {
    fail(500, "تعذر التأكد من حفظ تعديل الإعلان.");
  }
  await logEvent({
    phone: session.phone,
    requestId: session.request_id,
    listingId: current.id,
    actorType: "advertiser",
    action: "listing_updated",
    metadata: { fields: Object.keys(patch) },
  });
  return { ok: true, ready: true, listing: publicAdvertiserListing(updated) };
}

async function advertiserToggleListing(req, res, body) {
  assertSameOrigin(req);
  const session = await requireAdvertiserSession(req, res);
  const current = await requireOwnedListing(session, body?.listing_id);
  if (!canToggleListing(current)) {
    fail(409, "لا يمكن إخفاء هذا الإعلان أو إظهاره من هنا بسبب حالته الإدارية.");
  }
  const status = current.status === "active" ? "hidden" : "active";
  const rows = await patchRows(
    `/rest/v1/listings?id=eq.${encodeURIComponent(current.id)}&select=${encodeURIComponent(LISTING_COLUMNS)}`,
    { status },
    "تعذر تغيير ظهور الإعلان."
  );
  await logEvent({
    phone: session.phone,
    requestId: session.request_id,
    listingId: current.id,
    actorType: "advertiser",
    action: status === "hidden" ? "listing_hidden" : "listing_shown",
  });
  return { ok: true, ready: true, listing: publicAdvertiserListing(rows[0] || { ...current, status }) };
}

async function advertiserRenewListing(req, res, body) {
  assertSameOrigin(req);
  const session = await requireAdvertiserSession(req, res);
  const current = await requireOwnedListing(session, body?.listing_id);
  if (!canRenewListing(current)) {
    fail(409, "لا يمكن تجديد هذا الإعلان من هنا بسبب حالته الإدارية.");
  }
  await assertAdvertiserActionLimit(session.phone, "listing_renewed", 50);
  const patch = {
    expires_at: renewedExpiry(current.expires_at, current.type, new Date()),
  };
  const rows = await patchRows(
    `/rest/v1/listings?id=eq.${encodeURIComponent(current.id)}&select=${encodeURIComponent(LISTING_COLUMNS)}`,
    patch,
    "تعذر تجديد الإعلان."
  );
  await logEvent({
    phone: session.phone,
    requestId: session.request_id,
    listingId: current.id,
    actorType: "advertiser",
    action: "listing_renewed",
    metadata: { expires_at: patch.expires_at },
  });
  return { ok: true, ready: true, listing: publicAdvertiserListing(rows[0] || { ...current, ...patch }) };
}

function storagePathFromUrl(value) {
  const raw = String(value || "").trim();
  const marker = "/storage/v1/object/public/listing-images/";
  const index = raw.indexOf(marker);
  if (index < 0) return "";
  const path = decodeURIComponent(raw.slice(index + marker.length).split(/[?#]/)[0]).replace(/^\/+/, "");
  return path && !path.includes("..") && /^[\w./-]+$/.test(path) ? path : "";
}

async function deleteStoragePaths(paths) {
  const clean = [...new Set((paths || []).filter(Boolean))];
  if (!clean.length) return 0;
  const response = await fetch(buildSupabaseUrl("/storage/v1/object/listing-images"), {
    method: "DELETE",
    headers: buildAdminHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ prefixes: clean }),
  }).catch(() => null);
  return response?.ok ? clean.length : 0;
}

async function optionalDeleteRows(path) {
  try {
    return await deleteRows(path, "تعذر تنظيف سجل مرتبط بالإعلان.");
  } catch {
    // جداول/أعمدة اختيارية قديمة لا توقف حذف الإعلان نفسه.
    return [];
  }
}

async function optionalPatchRows(path, patch) {
  try {
    return await patchRows(path, patch, "تعذر تنظيف سجل مرتبط بالإعلان.");
  } catch {
    return [];
  }
}

// حذف إعلان وعلاقاته كما في حذف الإدارة: الصور والملفات، المفضلة
// والبلاغات والأسئلة والإشعارات والمحادثات المرتبطة به.
async function deleteListingCascade(current) {
  const listingId = encodeURIComponent(current.id);
  const paths = [
    ...(current.listing_images || []).map(image => storagePathFromUrl(image.url)),
    storagePathFromUrl(current.video_url),
  ];
  const conversations = await fetchRows(
    `/rest/v1/conversations?select=id&listing_id=eq.${listingId}&limit=5000`,
    "تعذر قراءة محادثات الإعلان."
  ).catch(() => []);
  const conversationIds = conversations.map(row => row.id).filter(Boolean);

  await Promise.all([
    optionalDeleteRows(`/rest/v1/notifications?listing_id=eq.${listingId}`),
    optionalDeleteRows(`/rest/v1/notifications?data->>listing_id=eq.${listingId}`),
    ...(conversationIds.length
      ? [
          optionalDeleteRows(
            `/rest/v1/notifications?data->>conversation_id=in.(${conversationIds.join(",")})`
          ),
        ]
      : []),
  ]);

  await deleteRows(
    `/rest/v1/listing_images?listing_id=eq.${listingId}`,
    "تعذر حذف صور الإعلان."
  );
  await Promise.all([
    optionalDeleteRows(`/rest/v1/favorites?listing_id=eq.${listingId}`),
    optionalDeleteRows(`/rest/v1/reports?listing_id=eq.${listingId}`),
    optionalDeleteRows(`/rest/v1/questions?listing_id=eq.${listingId}`),
    optionalDeleteRows(`/rest/v1/ownership_reports?listing_id=eq.${listingId}`),
    optionalDeleteRows(`/rest/v1/listing_engagement_events?listing_id=eq.${listingId}`),
    optionalPatchRows(`/rest/v1/stories?listing_id=eq.${listingId}`, { listing_id: null }),
  ]);

  if (conversationIds.length) {
    const ids = conversationIds.join(",");
    await optionalDeleteRows(`/rest/v1/messages?conversation_id=in.(${ids})`);
    await optionalDeleteRows(`/rest/v1/conversations?id=in.(${ids})`);
  }

  const deleted = await deleteRows(
    `/rest/v1/listings?id=eq.${listingId}`,
    "تعذر حذف الإعلان."
  );
  if (!deleted.length) fail(404, "الإعلان غير موجود ضمن إعلانات هذا الرقم.");
  await deleteStoragePaths(paths);
  return deleted[0];
}

async function advertiserDeleteListing(req, res, body) {
  assertSameOrigin(req);
  const session = await requireAdvertiserSession(req, res);
  const current = await requireOwnedListing(session, body?.listing_id);
  if (body?.confirm !== true) fail(400, "يلزم تأكيد حذف الإعلان.");

  await deleteListingCascade(current);
  await logEvent({
    phone: session.phone,
    requestId: session.request_id,
    listingId: null,
    actorType: "advertiser",
    action: "listing_deleted",
    metadata: { listing_id: current.id, title: cleanText(current.title, 180) },
  });
  return { ok: true, ready: true, deleted_listing_id: current.id };
}

// يبقى سجل حظر إداري واحد فقط يحمل الرقم، حتى لا يُطلب رابط إدارة
// جديد له بسهولة. إلغاء الحظر بيد الإدارة من صفحة الطلبات.
async function ensurePhoneDeletionBlock(phone) {
  const now = new Date().toISOString();
  const requests = await fetchRows(
    `/rest/v1/advertiser_access_requests?select=${REQUEST_COLUMNS}` +
      `&phone=eq.${encodeURIComponent(phone)}&order=created_at.desc&limit=100`,
    "تعذر قراءة طلبات الرقم."
  );
  const minimal = {
    phone,
    source_listing_id: null,
    source_listing_title: null,
    status: "blocked",
    attempt_count: 0,
    first_requested_at: now,
    last_requested_at: now,
    link_generated_at: null,
    sent_at: null,
    cooldown_until: null,
    linked_at: null,
    ignored_at: null,
    blocked_until: null,
    frozen_at: null,
    frozen_reason: null,
    handled_by: null,
  };
  let tombstone = requests[0] || null;
  if (tombstone) {
    const rows = await patchRows(
      `/rest/v1/advertiser_access_requests?id=eq.${encodeURIComponent(tombstone.id)}`,
      minimal,
      "تعذر حظر طلبات الرقم بعد حذفه."
    );
    tombstone = rows[0] || { ...tombstone, ...minimal };
  } else {
    tombstone = await insertRow(
      "advertiser_access_requests",
      minimal,
      "تعذر حظر طلبات الرقم بعد حذفه."
    );
  }

  const otherIds = requests
    .map(row => row.id)
    .filter(id => id && id !== tombstone.id);
  if (otherIds.length) {
    await deleteRows(
      `/rest/v1/advertiser_access_requests?id=in.(${otherIds.join(",")})`,
      "تعذر تنظيف طلبات الرقم السابقة."
    );
  }
  await deleteRows(
    `/rest/v1/advertiser_access_tokens?phone=eq.${encodeURIComponent(phone)}`,
    "تعذر حذف روابط الرقم."
  );
  return tombstone;
}

async function advertiserDeletePhone(req, res, body) {
  assertSameOrigin(req);
  const session = await requireAdvertiserSession(req, res);
  if (body?.confirm !== true || cleanText(body?.confirm_text, 40) !== "حذف رقمي") {
    fail(400, "يلزم كتابة «حذف رقمي» لتأكيد حذف الرقم نهائياً.");
  }

  const listings = await fetchAdvertiserListings(session.phone);
  const { primary, secondaryOnly } = classifyPhoneListings(listings, session.phone);

  // الحظر أولاً: إن تعثر حذف بعض الإعلانات تبقى الجلسة للمحاولة
  // مجدداً، لكن لا يستطيع أحد طلب رابط جديد لهذا الرقم.
  const tombstone = await ensurePhoneDeletionBlock(session.phone);

  let deletedListings = 0;
  let removedSecondary = 0;
  const failures = [];

  for (const listing of primary) {
    try {
      await deleteListingCascade(listing);
      deletedListings += 1;
    } catch {
      failures.push(listing.id);
    }
  }
  for (const listing of secondaryOnly) {
    try {
      const rows = await patchRows(
        `/rest/v1/listings?id=eq.${encodeURIComponent(listing.id)}&select=id`,
        { phone2: null },
        "تعذر إزالة الرقم الثاني من الإعلان."
      );
      if (!rows.length) throw new Error("listing missing");
      removedSecondary += 1;
    } catch {
      failures.push(listing.id);
    }
  }

  if (failures.length) {
    await logEvent({
      phone: session.phone,
      requestId: tombstone.id,
      actorType: "advertiser",
      action: "phone_delete_failed",
      metadata: {
        deleted_listings: deletedListings,
        removed_secondary: removedSecondary,
        failed_listing_ids: failures,
      },
    });
    fail(
      500,
      `حُذف ${deletedListings} إعلان وأُزيل الرقم من ${removedSecondary} إعلان، ` +
        `وتعذر إكمال ${failures.length}. جلستك ما تزال مفتوحة؛ حاول مجدداً أو تواصل مع الإدارة.`
    );
  }

  await deleteRows(
    `/rest/v1/advertiser_access_attempts?phone=eq.${encodeURIComponent(session.phone)}`,
    "تعذر تنظيف محاولات الرقم."
  );
  await deleteRows(
    `/rest/v1/advertiser_access_events?phone=eq.${encodeURIComponent(session.phone)}`,
    "تعذر تنظيف سجل الرقم."
  );
  await deleteRows(
    `/rest/v1/advertiser_access_sessions?phone=eq.${encodeURIComponent(session.phone)}`,
    "تعذر حذف جلسات الرقم."
  );
  // حذف الهوية الداخلية وملفها وربطها؛ الإعلانات الأساسية حُذفت أعلاه
  // والثانوية أُزيل الرقم منها، فلا يبقى حساب قابل للدخول بهذا الرقم.
  const identityUserId = await advertiserIdentityForPhone(session.phone)
    .catch(() => null);
  if (identityUserId) {
    await optionalDeleteRows(`/rest/v1/profiles?id=eq.${encodeURIComponent(identityUserId)}`);
    await authAdmin(`/admin/users/${encodeURIComponent(identityUserId)}`, {
      method: "DELETE",
      body: JSON.stringify({ should_soft_delete: false }),
    }).catch(() => null);
  }
  await optionalDeleteRows(
    `/rest/v1/advertiser_identities?phone=eq.${encodeURIComponent(session.phone)}`
  );
  clearSessionCookie(res);

  // حدث تدقيق أخير واحد فقط، مع سجل الحظر الإداري.
  await logEvent({
    phone: session.phone,
    requestId: tombstone.id,
    actorType: "advertiser",
    action: "phone_deleted",
    metadata: {
      deleted_listings: deletedListings,
      removed_secondary: removedSecondary,
    },
  });

  return {
    ok: true,
    ready: true,
    phone: session.phone,
    phone_local: displayAdvertiserPhone(session.phone),
    deleted_listings: deletedListings,
    removed_secondary: removedSecondary,
  };
}

async function advertiserUploadImage(req, res, body) {
  assertSameOrigin(req);
  const session = await requireAdvertiserSession(req, res);
  const current = await requireOwnedListing(session, body?.listing_id);
  await assertAdvertiserActionLimit(session.phone, "listing_image_uploaded", 30);
  const images = current.listing_images || [];
  if (images.length >= ADVERTISER_ACCESS_LIMITS.maxImages) {
    fail(409, `الحد الأقصى ${ADVERTISER_ACCESS_LIMITS.maxImages} صور لكل إعلان.`);
  }

  const base64 = String(body?.image_base64 || "").replace(/^data:image\/jpeg;base64,/, "");
  if (!base64 || base64.length > 3600000 || !/^[A-Za-z0-9+/=]+$/.test(base64)) {
    fail(400, "الصورة غير صالحة أو أكبر من الحد المسموح.");
  }
  const uploadedBytes = Buffer.from(base64, "base64");
  if (uploadedBytes.length > 2600000) {
    fail(400, "الصورة يجب أن تكون JPEG مجهزة من الموقع وبحجم مناسب.");
  }
  // المتصفح يجهز الصورة وينزع EXIF/GPS، والخادم ينزع مقاطع البيانات
  // الوصفية مرة أخرى حتى لا تعتمد السلامة على العميل وحده.
  const stripped = stripJpegMetadata(uploadedBytes);
  if (!stripped) {
    fail(400, "الصورة يجب أن تكون JPEG مجهزة من الموقع وبحجم مناسب.");
  }
  const bytes = Buffer.from(stripped);

  const path =
    `advertiser-access/${sha256(session.phone).slice(0, 16)}/` +
    `${current.id}-${randomBytes(12).toString("hex")}.jpg`;
  const upload = await fetch(buildSupabaseUrl(`/storage/v1/object/listing-images/${path}`), {
    method: "POST",
    headers: buildAdminHeaders({
      "Content-Type": "image/jpeg",
      "x-upsert": "false",
      "cache-control": "3600",
    }),
    body: bytes,
  }).catch(() => null);
  if (!upload?.ok) fail(500, "تعذر رفع الصورة الآن؛ حاول مرة أخرى.");

  const { SUPABASE_URL } = ensureAdminEnv();
  const url = `${SUPABASE_URL.replace(/\/+$/, "")}/storage/v1/object/public/listing-images/${path}`;
  try {
    const image = await insertRow(
      "listing_images",
      { listing_id: current.id, url, is_main: images.length === 0 },
      "تعذر ربط الصورة بالإعلان."
    );
    await logEvent({
      phone: session.phone,
      requestId: session.request_id,
      listingId: current.id,
      actorType: "advertiser",
      action: "listing_image_uploaded",
      metadata: { bytes: bytes.length },
    });
    return { ok: true, ready: true, image };
  } catch (error) {
    await deleteStoragePaths([path]);
    throw error;
  }
}

async function advertiserSetMainImage(req, res, body) {
  assertSameOrigin(req);
  const session = await requireAdvertiserSession(req, res);
  const current = await requireOwnedListing(session, body?.listing_id);
  const imageId = Number(body?.image_id);
  const image = (current.listing_images || []).find(row => Number(row.id) === imageId);
  if (!image) fail(404, "الصورة غير موجودة في هذا الإعلان.");
  await patchRows(
    `/rest/v1/listing_images?listing_id=eq.${encodeURIComponent(current.id)}`,
    { is_main: false },
    "تعذر تعيين الصورة الرئيسية."
  );
  const rows = await patchRows(
    `/rest/v1/listing_images?id=eq.${encodeURIComponent(image.id)}&listing_id=eq.${encodeURIComponent(current.id)}`,
    { is_main: true },
    "تعذر تعيين الصورة الرئيسية."
  );
  return { ok: true, ready: true, image: rows[0] || { ...image, is_main: true } };
}

async function advertiserDeleteImage(req, res, body) {
  assertSameOrigin(req);
  const session = await requireAdvertiserSession(req, res);
  const current = await requireOwnedListing(session, body?.listing_id);
  const imageId = Number(body?.image_id);
  const image = (current.listing_images || []).find(row => Number(row.id) === imageId);
  if (!image) fail(404, "الصورة غير موجودة في هذا الإعلان.");
  await deleteRows(
    `/rest/v1/listing_images?id=eq.${encodeURIComponent(image.id)}&listing_id=eq.${encodeURIComponent(current.id)}`,
    "تعذر حذف الصورة."
  );
  await deleteStoragePaths([storagePathFromUrl(image.url)]);
  const remaining = (current.listing_images || []).filter(row => Number(row.id) !== imageId);
  if (image.is_main && remaining.length) {
    await patchRows(
      `/rest/v1/listing_images?id=eq.${encodeURIComponent(remaining[0].id)}`,
      { is_main: true },
      "تعذر تعيين صورة رئيسية بديلة."
    );
  }
  await logEvent({
    phone: session.phone,
    requestId: session.request_id,
    listingId: current.id,
    actorType: "advertiser",
    action: "listing_image_deleted",
  });
  return { ok: true, ready: true, deleted_image_id: image.id };
}

async function advertiserLogout(req, res) {
  assertSameOrigin(req);
  // خروج حقيقي لهذا المتصفح فقط: يلغي جلسة cookie الحالية إن وجدت
  // ويمسحها، دون حذف الرقم أو إلغاء جلسات أجهزة أخرى أو إلغاء رابط
  // واتساب؛ الرابط نفسه يعيد الدخول طوال مدته. الواجهة تسجل خروج
  // جلسة Supabase المحلية أيضاً. يعمل حتى إن انتهت الجلسة أصلاً.
  const session = await optionalAdvertiserSession(req, res).catch(() => null);
  if (session?.id) {
    await patchRows(
      `/rest/v1/advertiser_access_sessions?id=eq.${encodeURIComponent(session.id)}&revoked_at=is.null`,
      { revoked_at: new Date().toISOString() },
      "تعذر إنهاء جلسة المعلن."
    ).catch(() => []);
    await logEvent({
      phone: session.phone,
      requestId: session.request_id,
      actorType: "advertiser",
      action: "session_logout",
      metadata: { session_id: session.id },
    });
  }
  clearSessionCookie(res);
  return { ok: true, ready: true, authenticated: false };
}


function validPushEndpoint(value) {
  const endpoint = cleanText(value, 2048);
  try {
    const url = new URL(endpoint);
    return url.protocol === "https:" && endpoint.length >= 30 ? endpoint : "";
  } catch {
    return "";
  }
}

function validPushSubscription(value) {
  let subscription = value;
  if (typeof subscription === "string") {
    try { subscription = JSON.parse(subscription); } catch { return null; }
  }
  if (!subscription || typeof subscription !== "object" || Array.isArray(subscription)) return null;
  const endpoint = validPushEndpoint(subscription.endpoint);
  const keys = subscription.keys;
  if (!endpoint || !keys || typeof keys !== "object") return null;
  const p256dh = cleanText(keys.p256dh, 512);
  const auth = cleanText(keys.auth, 512);
  if (!/^[A-Za-z0-9_-]{40,}$/.test(p256dh) || !/^[A-Za-z0-9_-]{10,}$/.test(auth)) return null;
  const expirationTime = subscription.expirationTime;
  if (expirationTime !== null && expirationTime !== undefined &&
      (!Number.isFinite(Number(expirationTime)) || Number(expirationTime) <= Date.now())) return null;
  return {
    endpoint,
    expirationTime: expirationTime ?? null,
    keys: { p256dh, auth },
  };
}

async function pushClaim(req, body) {
  assertSameOrigin(req);
  const user = await verifyBearerUser(req);
  const subscription = validPushSubscription(body?.subscription);
  if (!subscription) fail(400, "اشتراك إشعارات الجهاز غير صالح أو منتهٍ.");
  const endpoint = subscription.endpoint;
  // endpoint واحد = حساب واحد على هذا الجهاز. الحذف بمفتاح الخدمة
  // يزيل ربط الحساب السابق حتى لو منعت RLS المتصفح من حذفه.
  await deleteRows(
    `/rest/v1/push_subscriptions?endpoint=eq.${encodeURIComponent(endpoint)}&user_id=neq.${encodeURIComponent(user.id)}`,
    "تعذر نقل إشعارات هذا الجهاز إلى حسابك الحالي."
  );
  const result = await supabase("/rest/v1/push_subscriptions?on_conflict=user_id,endpoint", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=representation",
    },
    body: JSON.stringify({
      user_id: user.id,
      endpoint,
      subscription: JSON.stringify(subscription),
      device: cleanText(body?.device, 200) || null,
      updated_at: new Date().toISOString(),
    }),
  });
  const rows = ensureOk(result, "تعذر حفظ اشتراك إشعارات هذا الجهاز.");
  if (!Array.isArray(rows) || !rows.length) {
    fail(500, "تعذر حفظ اشتراك إشعارات هذا الجهاز.");
  }
  return { ok: true, ready: true, user_id: user.id, endpoint };
}

async function pushDetach(req, body) {
  assertSameOrigin(req);
  const user = await verifyBearerUser(req);
  const endpoint = validPushEndpoint(body?.endpoint);
  if (!endpoint) fail(400, "اشتراك إشعارات الجهاز غير صالح.");
  // عند الخروج/الإيقاف نفصل endpoint الجهاز كله، لا صف الحساب الحالي
  // فقط، حتى لا يبقى صف قديم لحساب آخر يرسل لهذا الجهاز.
  await deleteRows(
    `/rest/v1/push_subscriptions?endpoint=eq.${encodeURIComponent(endpoint)}`,
    "تعذر فصل إشعارات هذا الجهاز عن الحساب."
  );
  return { ok: true, ready: true, user_id: user.id, endpoint };
}

async function pushStatus(req, body) {
  assertSameOrigin(req);
  const user = await verifyBearerUser(req);
  const endpoint = validPushEndpoint(body?.endpoint);
  if (!endpoint) return { ok: true, ready: true, subscribed: false };
  const row = await fetchOne(
    `/rest/v1/push_subscriptions?select=id,user_id,endpoint&endpoint=eq.${encodeURIComponent(endpoint)}&user_id=eq.${encodeURIComponent(user.id)}&limit=1`,
    "تعذر التحقق من اشتراك إشعارات هذا الجهاز."
  );
  return { ok: true, ready: true, subscribed: !!row };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  if (req.method !== "POST") {
    return sendJson(res, 405, { ok: false, message: "Method not allowed" });
  }
  try {
    const body = await readJsonBody(req);
    const action = cleanText(body?.action, 60);
    let result;
    if (action === "request") result = await publicRequest(req, body);
    else if (action === "link_preview") result = await linkPreview(req, body);
    else if (action === "exchange") result = await exchangeToken(req, res, body);
    else if (action === "session_status") result = await advertiserSessionStatus(req, res, body);
    else if (action === "switch_identity") result = await advertiserSwitchIdentity(req, res);
    else if (action === "dashboard") result = await advertiserDashboard(req, res);
    else if (action === "options") result = await advertiserOptions(req, res);
    else if (action === "update_listing") result = await advertiserUpdateListing(req, res, body);
    else if (action === "toggle_listing") result = await advertiserToggleListing(req, res, body);
    else if (action === "renew_listing") result = await advertiserRenewListing(req, res, body);
    else if (action === "delete_listing") result = await advertiserDeleteListing(req, res, body);
    else if (action === "delete_phone") result = await advertiserDeletePhone(req, res, body);
    else if (action === "upload_image") result = await advertiserUploadImage(req, res, body);
    else if (action === "set_main_image") result = await advertiserSetMainImage(req, res, body);
    else if (action === "delete_image") result = await advertiserDeleteImage(req, res, body);
    else if (action === "logout") result = await advertiserLogout(req, res);
    else if (action === "push_claim") result = await pushClaim(req, body);
    else if (action === "push_detach") result = await pushDetach(req, body);
    else if (action === "push_status") result = await pushStatus(req, body);
    else if (action === "admin_list") result = await adminList(req);
    else if (action === "admin_pending_count") result = await adminPendingCount(req);
    else if (action === "admin_generate_link") result = await adminGenerateLink(req, body);
    else if (action === "admin_listing_owner_states") {
      result = await adminListingOwnerStates(req, body);
    } else if (action === "admin_listing_link_preview") {
      result = await adminListingLinkPreview(req, body);
    } else if (action === "admin_listing_generate_link") {
      result = await adminListingGenerateLink(req, body);
    }
    else if (action === "admin_confirm_sent") result = await adminConfirmSent(req, body);
    else if (action === "admin_ignore") result = await adminChangeRequest(req, body, "ignore");
    else if (action === "admin_block") result = await adminChangeRequest(req, body, "block");
    else if (action === "admin_unblock") result = await adminChangeRequest(req, body, "unblock");
    else if (action === "admin_unfreeze") result = await adminChangeRequest(req, body, "unfreeze");
    else if (action === "admin_revoke_sessions") {
      result = await adminChangeRequest(req, body, "revoke_sessions");
    } else if (action === "admin_delete_request") {
      result = await adminDeleteRequest(req, body);
    } else {
      fail(400, "طلب تعديل معلن غير معروف.");
    }
    return sendJson(res, 200, result);
  } catch (error) {
    const status = Number(error?.status || 500);
    return sendJson(res, status, {
      ok: false,
      ready: status !== 503,
      setup_required: !!error?.setup_required,
      message: error?.message || "تعذر تنفيذ طلب تعديل المعلن الآن؛ حاول مرة أخرى.",
    });
  }
}
