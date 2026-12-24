import { buildAdminHeaders, buildSupabaseUrl } from "./adminUtils.js";

// تخزين إيقاف/حذف أرقام رسائل التطابقات.
// الأساس: جدول match_optouts (صف لكل إجراء، انظر supabase/match_optouts.sql).
// حتى يلصق مصطفى ملف SQL مرة واحدة في Supabase، يعمل الكود بالمفتاح
// القديم investment_match_optouts_v1 في app_settings كما كان، ويقرأه
// احتياطاً بعد إنشاء الجدول ويرحّل حالاته إليه عند أول كتابة ثم يفرّغه.
// صف revoked في الجدول يتغلب على أي حالة قديمة متبقية في المفتاح.

export const MATCH_OPTOUTS_TABLE = "match_optouts";
export const LEGACY_OPTOUTS_KEY = "investment_match_optouts_v1";

export function normalizePhone(value) {
  let digits = String(value ?? "").replace(/\D/g, "");
  if (!digits || digits === "0999999999") return "";
  if (digits.startsWith("00963")) digits = digits.slice(2);
  else if (digits.startsWith("09")) digits = "963" + digits.slice(1);
  else if (/^9\d{8}$/.test(digits)) digits = "963" + digits;
  return /^9639\d{8}$/.test(digits) && digits !== "963999999999" ? digits : "";
}

function parseJsonValue(value) {
  if (value && typeof value === "object") return value;
  if (typeof value !== "string" || !value.trim()) return null;
  try { return JSON.parse(value); } catch { return null; }
}

export function emptyOptouts() {
  return { stopped_searches: {}, blocked_phones: {}, more_requests: {} };
}

function normalizeLegacy(parsed) {
  const source = parsed && typeof parsed === "object" ? parsed : {};
  return {
    stopped_searches: source.stopped_searches && typeof source.stopped_searches === "object" ? source.stopped_searches : {},
    blocked_phones: source.blocked_phones && typeof source.blocked_phones === "object" ? source.blocked_phones : {},
    more_requests: source.more_requests && typeof source.more_requests === "object" ? source.more_requests : {}
  };
}

export function legacyEntries(legacy) {
  const entries = [];
  for (const [id, value] of Object.entries(legacy.stopped_searches)) {
    if (/^\d+$/.test(id)) {
      entries.push({
        action: "stop_search", demand_listing_id: Number(id), phone: null,
        source: "migration", created_by: value?.stopped_by || null,
        created_at: value?.stopped_at || null, request_count: 1
      });
    }
  }
  for (const [phone, value] of Object.entries(legacy.blocked_phones)) {
    const normalized = normalizePhone(phone);
    if (normalized) {
      entries.push({
        action: "block_phone", demand_listing_id: null, phone: normalized,
        source: "migration", created_by: value?.blocked_by || null,
        created_at: value?.blocked_at || null, request_count: 1
      });
    }
  }
  for (const [id, value] of Object.entries(legacy.more_requests)) {
    if (/^\d+$/.test(id)) {
      entries.push({
        action: "more_request", demand_listing_id: Number(id), phone: null,
        source: "migration", created_by: null,
        created_at: value?.requested_at || null,
        request_count: Math.max(Number(value?.count) || 1, 1)
      });
    }
  }
  return entries;
}

// دمج حالات الجدول فوق المفتاح القديم؛ revoked في الجدول يلغي القديم.
export function mergeOptouts(rows, legacy) {
  const state = normalizeLegacy(JSON.parse(JSON.stringify(legacy || {})));
  const sorted = [...(rows || [])].sort(
    (a, b) => String(a.created_at || "").localeCompare(String(b.created_at || ""))
  );
  for (const row of sorted) {
    const demandId = row.demand_listing_id == null ? "" : String(row.demand_listing_id);
    const phone = normalizePhone(row.phone);
    if (row.action === "stop_search" && demandId) {
      if (row.status === "active") {
        state.stopped_searches[demandId] = {
          stopped_at: row.created_at, stopped_by: row.created_by || row.source
        };
      } else delete state.stopped_searches[demandId];
    } else if (row.action === "block_phone" && phone) {
      if (row.status === "active") {
        state.blocked_phones[phone] = {
          blocked_at: row.created_at, blocked_by: row.created_by || row.source
        };
      } else delete state.blocked_phones[phone];
    } else if (row.action === "more_request" && demandId) {
      if (row.status === "active") {
        state.more_requests[demandId] = {
          requested_at: row.updated_at || row.created_at,
          count: Math.max(Number(row.request_count) || 1, 1)
        };
      } else delete state.more_requests[demandId];
    }
  }
  return state;
}

async function supabase(path, { method = "GET", body, prefer } = {}) {
  const response = await fetch(buildSupabaseUrl(path), {
    method,
    headers: buildAdminHeaders({
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(prefer ? { Prefer: prefer } : {})
    }),
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
  const data = await response.json().catch(() => null);
  return { ok: response.ok, status: response.status, data };
}

function isMissingTable({ status, data }) {
  const text = `${data?.code || ""} ${data?.message || ""} ${data?.hint || ""}`;
  return status === 404 || /PGRST205|42P01/.test(text)
    || (/match_optouts/.test(text) && /does not exist|schema cache|not find/i.test(text));
}

export async function readLegacyOptouts() {
  const result = await supabase(
    `/rest/v1/app_settings?select=value&key=eq.${LEGACY_OPTOUTS_KEY}&limit=1`
  );
  if (!result.ok) throw new Error("Unable to read match opt-outs");
  const rows = Array.isArray(result.data) ? result.data : [];
  return normalizeLegacy(parseJsonValue(rows[0]?.value));
}

async function writeLegacyOptouts(state) {
  const result = await supabase("/rest/v1/app_settings?on_conflict=key", {
    method: "POST",
    prefer: "resolution=merge-duplicates,return=minimal",
    body: { key: LEGACY_OPTOUTS_KEY, value: JSON.stringify(state) }
  });
  if (!result.ok) throw new Error("Unable to save match opt-outs");
}

// يعيد null إن لم يُنشأ الجدول بعد (قبل لصق ملف SQL).
export async function readOptoutRows() {
  const result = await supabase(
    `/rest/v1/${MATCH_OPTOUTS_TABLE}?select=id,phone,action,demand_listing_id,source,status,request_count,created_by,created_at,updated_at,revoked_at&order=created_at.asc&limit=10000`
  );
  if (isMissingTable(result)) return null;
  if (!result.ok) throw new Error("Unable to read match opt-outs table");
  return Array.isArray(result.data) ? result.data : [];
}

export async function readMatchOptouts() {
  const [legacy, rows] = await Promise.all([readLegacyOptouts(), readOptoutRows()]);
  return {
    state: mergeOptouts(rows || [], legacy),
    legacy,
    rows,
    tableReady: rows !== null
  };
}

function entryFilter(entry) {
  return entry.action === "block_phone"
    ? `action=eq.block_phone&phone=eq.${encodeURIComponent(entry.phone)}`
    : `action=eq.${entry.action}&demand_listing_id=eq.${entry.demand_listing_id}`;
}

async function findRow(entry) {
  const result = await supabase(
    `/rest/v1/${MATCH_OPTOUTS_TABLE}?select=id,status,request_count&${entryFilter(entry)}&order=created_at.desc&limit=1`
  );
  if (!result.ok) throw new Error("Unable to read match opt-outs table");
  return Array.isArray(result.data) ? result.data[0] || null : null;
}

async function patchRow(id, patch) {
  const result = await supabase(
    `/rest/v1/${MATCH_OPTOUTS_TABLE}?id=eq.${encodeURIComponent(id)}`,
    { method: "PATCH", prefer: "return=minimal", body: patch }
  );
  if (!result.ok) throw new Error("Unable to save match opt-out");
}

async function insertRow(entry) {
  const result = await supabase(`/rest/v1/${MATCH_OPTOUTS_TABLE}`, {
    method: "POST",
    prefer: "return=minimal",
    body: {
      phone: entry.phone || null,
      action: entry.action,
      demand_listing_id: entry.demand_listing_id ?? null,
      source: entry.source || "admin",
      status: entry.status || "active",
      request_count: Math.max(Number(entry.request_count) || 1, 1),
      created_by: entry.created_by ? String(entry.created_by) : null,
      ...(entry.created_at ? { created_at: entry.created_at } : {}),
      ...(entry.status === "revoked"
        ? { revoked_at: new Date().toISOString(), revoked_by: entry.revoked_by ? String(entry.revoked_by) : null }
        : {})
    }
  });
  if (!result.ok) throw new Error("Unable to save match opt-out");
}

// تفعيل إجراء: يعيد استخدام صف موجود (حتى لو كان revoked) بدل تكراره.
async function activateRow(entry) {
  const existing = await findRow(entry);
  if (existing) {
    await patchRow(existing.id, {
      status: "active",
      source: entry.source || "admin",
      phone: entry.phone || undefined,
      request_count: Math.max(Number(entry.request_count) || 1, 1),
      created_by: entry.created_by ? String(entry.created_by) : null,
      revoked_at: null,
      revoked_by: null
    });
    return existing;
  }
  await insertRow(entry);
  return null;
}

// تراجع: يعلّم الصف revoked ويبقيه سجلاً، ولا يحذفه.
async function revokeRow(entry) {
  const existing = await findRow(entry);
  const now = new Date().toISOString();
  if (existing) {
    if (existing.status !== "revoked") {
      await patchRow(existing.id, {
        status: "revoked",
        revoked_at: now,
        revoked_by: entry.revoked_by ? String(entry.revoked_by) : null
      });
    }
    return;
  }
  // لا صف بعد لكن الحالة قد تكون في المفتاح القديم: صف revoked يتغلب عليها.
  await insertRow({ ...entry, status: "revoked" });
}

async function migrateLegacy(legacy) {
  const entries = legacyEntries(legacy);
  if (!entries.length) return 0;
  for (const entry of entries) {
    const existing = await findRow(entry);
    if (!existing) await insertRow(entry);
  }
  // بعد نجاح الترحيل كاملاً فقط يُفرَّغ المفتاح القديم.
  await writeLegacyOptouts(emptyOptouts());
  return entries.length;
}

// تنفيذ إجراء واحد خادمياً. action: stop_search/block_phone/more_request
// أو revoke_stop_search/revoke_block_phone/revoke_more_request للتراجع.
// إن لم يوجد الجدول بعد، يكتب في المفتاح القديم كما كان.
export async function applyMatchOptout({
  action, phone = "", demandId = null, source = "admin", actor = null
}) {
  const revoke = action.startsWith("revoke_");
  const baseAction = revoke ? action.slice("revoke_".length) : action;
  const entry = {
    action: baseAction,
    phone: normalizePhone(phone) || null,
    demand_listing_id: demandId == null ? null : Number(demandId),
    source,
    created_by: actor,
    revoked_by: actor,
    request_count: 1
  };

  const rows = await readOptoutRows();
  if (rows === null) {
    const legacy = await readLegacyOptouts();
    const id = entry.demand_listing_id == null ? "" : String(entry.demand_listing_id);
    const now = new Date().toISOString();
    if (baseAction === "stop_search" && id) {
      if (revoke) delete legacy.stopped_searches[id];
      else {
        legacy.stopped_searches[id] = { stopped_at: now, stopped_by: actor || source };
        delete legacy.more_requests[id];
      }
    } else if (baseAction === "block_phone" && entry.phone) {
      if (revoke) delete legacy.blocked_phones[entry.phone];
      else {
        legacy.blocked_phones[entry.phone] = { blocked_at: now, blocked_by: actor || source };
        if (id) delete legacy.more_requests[id];
      }
    } else if (baseAction === "more_request" && id) {
      if (revoke) delete legacy.more_requests[id];
      else {
        legacy.more_requests[id] = {
          requested_at: now,
          count: (Number(legacy.more_requests[id]?.count) || 0) + 1
        };
      }
    }
    await writeLegacyOptouts(legacy);
    return { storage: "legacy", migrated: 0 };
  }

  const legacy = await readLegacyOptouts();
  const migrated = await migrateLegacy(legacy);

  if (revoke) {
    await revokeRow(entry);
  } else if (baseAction === "more_request") {
    const existing = await findRow(entry);
    entry.request_count = existing?.status === "active"
      ? (Number(existing.request_count) || 1) + 1
      : 1;
    await activateRow(entry);
  } else {
    await activateRow(entry);
    // إيقاف البحث أو حذف الرقم يلغي أي «طلب المزيد» معلّق لهذا الطلب.
    if (entry.demand_listing_id != null) {
      const more = await findRow({ action: "more_request", demand_listing_id: entry.demand_listing_id }).catch(() => null);
      if (more?.status === "active") {
        await revokeRow({
          action: "more_request",
          demand_listing_id: entry.demand_listing_id,
          phone: null,
          revoked_by: actor
        }).catch(() => {});
      }
    }
  }
  return { storage: "table", migrated };
}
