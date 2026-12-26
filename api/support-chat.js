import { createHash } from "node:crypto";
import {
  buildAdminHeaders,
  buildSupabaseUrl,
  ensureAdminEnv,
  getBearerToken,
  getHeader,
  readJsonBody,
  sendJson,
} from "./_lib/adminUtils.js";

// دردشة الدعم الفني من الزر الدائري في زاوية الموقع.
// منفصلة تماماً عن محادثات الزبون وصاحب الإعلان:
// - الزائر يرسل رمزاً سرياً من متصفحه، ولا يُحفظ هنا إلا بصمته.
// - المسجل يُتحقق من رمزه عند Supabase Auth ويُربط حسابه بالمحادثة.
// - الرد من لوحة التحكم للمدير الكامل فقط، ويصل المستخدم المسجل
//   إشعار داخل الموقع، ويظهر الرد للزائر في النافذة نفسها.
// - الجدولان support_conversations وsupport_messages بلا وصول
//   مباشر للزوار؛ كل شيء هنا بمفتاح service_role.
// إن لم يُشغَّل supabase/support_chat.sql بعد ترد الواجهة 503
// برسالة واضحة ولا ينكسر الموقع.

const NOT_READY_MESSAGE =
  "خدمة الدعم الفني غير مفعّلة بعد. حاول لاحقاً، أو تواصل معنا عبر واتساب الصفحة.";
const CONVERSATION_COLUMNS =
  "id,user_id,visitor_name,contact_phone,status,last_message,last_message_at,last_sender_type,unread_for_admin,unread_for_visitor,page_url,created_at,updated_at";
const MESSAGE_COLUMNS =
  "id,conversation_id,sender_type,sender_user_id,body,client_id,is_read_by_admin,is_read_by_visitor,created_at";

function fail(status, message, extra = {}) {
  const error = new Error(message);
  error.status = status;
  Object.assign(error, extra);
  throw error;
}

function assertConversationIdentity(conversation, authUser) {
  if (!conversation?.user_id) return;
  if (conversation.user_id !== (authUser?.id || null)) {
    fail(409, "محادثة الدعم هذه مرتبطة بحساب آخر على هذا الجهاز.", {
      code: "support_identity_mismatch",
    });
  }
}

function cleanText(value, max) {
  return String(value ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, max);
}

// رقم التواصل اختياري ويقبل أي دولة: السوري يوحَّد إلى 9639xxxxxxxx،
// والدولي بصيغة +رمز الدولة أو 00، وغير السوري المحلي كما كُتب.
function normalizePhone(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  let digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  const international = raw.startsWith("+") || digits.startsWith("00");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("963")) {
    return /^9639\d{8}$/.test(digits) && digits !== "963999999999" ? digits : "";
  }
  if (!international && digits.startsWith("09")) {
    const syrian = "963" + digits.slice(1);
    return /^9639\d{8}$/.test(syrian) && syrian !== "963999999999" ? syrian : "";
  }
  if (!international && /^9\d{8}$/.test(digits)) return "963" + digits;
  if (international) return /^[1-9]\d{6,14}$/.test(digits) ? "+" + digits : "";
  return /^\d{7,15}$/.test(digits) ? digits : "";
}

function sha256(value) {
  return createHash("sha256").update(String(value)).digest("hex");
}

function visitorTokenHash(body) {
  const token = String(body?.visitor_token ?? "").trim();
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(token)) {
    fail(400, "تعذر التعرف على محادثة الدعم في هذا المتصفح؛ حدّث الصفحة وحاول مجدداً.");
  }
  return sha256(token);
}

function visitorIpHash(req) {
  const forwarded = String(getHeader(req, "x-forwarded-for") || "");
  const ip = forwarded.split(",")[0].trim() || String(getHeader(req, "x-real-ip") || "");
  const agent = String(getHeader(req, "user-agent") || "");
  return ip ? sha256(`${ip}|${agent}`).slice(0, 32) : "";
}

function safePageUrl(value) {
  const pageUrl = cleanText(value, 500);
  return pageUrl.startsWith("/") && !pageUrl.startsWith("//") ? pageUrl : null;
}

function validClientId(value) {
  const clientId = cleanText(value, 100);
  return /^[A-Za-z0-9_-]{8,100}$/.test(clientId) ? clientId : null;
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
    (/support_(conversations|messages)/.test(message) &&
      /not find|does not exist|schema cache/i.test(message))
  );
}

function ensureOk(result, fallback = "تعذر تنفيذ طلب الدعم الآن؛ حاول مرة أخرى.") {
  if (result.ok) return result.data;
  if (tableMissing(result)) fail(503, NOT_READY_MESSAGE);
  const detail = [result?.data?.code, result?.data?.message].filter(Boolean).join(": ");
  fail(500, detail ? `${fallback} (${detail})` : fallback);
}

async function verifyBearerUser(req, { required = false } = {}) {
  const token = getBearerToken(req);
  if (!token) {
    if (required) fail(401, "سجّل دخولك بحساب الإدارة أولاً.");
    return null;
  }

  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = ensureAdminEnv();
  // مفتاح service_role مضمون الصحة لأنه نفسه المستعمل في استعلامات
  // القاعدة؛ مفتاح anon في بيئة النشر قد يغيب أو لا يطابق فيفشل
  // التحقق من جلسة المدير وتظهر محادثات الدعم صفراً في الإدارة.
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

async function fetchProfile(userId) {
  if (!userId) return null;
  const result = await supabase(
    `/rest/v1/profiles?select=id,name,phone,role,is_suspended,suspended_until&id=eq.${encodeURIComponent(userId)}&limit=1`
  );
  if (!result.ok) return null;
  return Array.isArray(result.data) ? result.data[0] || null : null;
}

async function requireFullAdmin(req) {
  const user = await verifyBearerUser(req, { required: true });
  const profile = await fetchProfile(user.id);
  const suspended =
    !!profile?.is_suspended &&
    !(profile?.suspended_until && new Date(profile.suspended_until) < new Date());
  if (!profile || profile.role !== "admin" || suspended) {
    fail(403, "صفحة الدعم الفني للمدير الكامل فقط.");
  }
  return { user, profile };
}

function publicConversation(row) {
  if (!row) return null;
  return {
    id: row.id,
    user_id: row.user_id || null,
    visitor_name: row.visitor_name || "",
    contact_phone: row.contact_phone || "",
    status: row.status || "open",
    last_message: row.last_message || "",
    last_message_at: row.last_message_at || null,
    last_sender_type: row.last_sender_type || null,
    unread_for_admin: Number(row.unread_for_admin || 0),
    unread_for_visitor: Number(row.unread_for_visitor || 0),
    page_url: row.page_url || null,
    created_at: row.created_at || null,
    updated_at: row.updated_at || null,
  };
}

function publicMessage(row) {
  return {
    id: row.id,
    conversation_id: row.conversation_id,
    sender_type: row.sender_type,
    body: row.body || "",
    client_id: row.client_id || null,
    is_read_by_admin: !!row.is_read_by_admin,
    is_read_by_visitor: !!row.is_read_by_visitor,
    created_at: row.created_at || null,
  };
}

async function findConversationByToken(tokenHash) {
  const result = await supabase(
    `/rest/v1/support_conversations?select=${CONVERSATION_COLUMNS},visitor_token_hash,visitor_ip_hash` +
      `&visitor_token_hash=eq.${encodeURIComponent(tokenHash)}&limit=1`
  );
  const rows = ensureOk(result);
  return Array.isArray(rows) ? rows[0] || null : null;
}

async function findConversationById(id) {
  const result = await supabase(
    `/rest/v1/support_conversations?select=${CONVERSATION_COLUMNS}` +
      `&id=eq.${encodeURIComponent(id)}&limit=1`
  );
  const rows = ensureOk(result);
  return Array.isArray(rows) ? rows[0] || null : null;
}

async function fetchMessages(conversationId) {
  const result = await supabase(
    `/rest/v1/support_messages?select=${MESSAGE_COLUMNS}` +
      `&conversation_id=eq.${encodeURIComponent(conversationId)}` +
      "&order=created_at.desc&limit=200"
  );
  const rows = ensureOk(result);
  return (Array.isArray(rows) ? rows : []).reverse().map(publicMessage);
}

async function patchConversation(id, patch) {
  const send = body =>
    supabase(`/rest/v1/support_conversations?id=eq.${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify(body),
    });
  let result = await send(patch);
  // قيد قاعدة البيانات القديم يقبل السوري فقط؛ قبل تشغيل SQL التوسيع
  // لا نمنع الرسالة بسبب رقم غير سوري، نعيد بلا الرقم فقط.
  if (!result.ok && patch.contact_phone && String(result.data?.code || "") === "23514") {
    const { contact_phone, ...rest } = patch;
    if (Object.keys(rest).length) result = await send(rest);
    else return findConversationById(id);
  }
  const rows = ensureOk(result);
  return Array.isArray(rows) ? rows[0] || null : null;
}

async function bindRegisteredUser(conversation, authUser, body) {
  if (!conversation || !authUser?.id) return conversation;
  const profile = await fetchProfile(authUser.id);
  const patch = {};
  if (!conversation.user_id) patch.user_id = authUser.id;
  const name = cleanText(body?.name || profile?.name || authUser.user_metadata?.full_name || "", 80);
  const phone = normalizePhone(body?.phone || profile?.phone || "");
  if (name && !conversation.visitor_name) patch.visitor_name = name;
  if (phone && !conversation.contact_phone) patch.contact_phone = phone;
  if (!Object.keys(patch).length) return conversation;
  return (await patchConversation(conversation.id, patch)) || conversation;
}

async function countRows(path) {
  const result = await supabase(path);
  const rows = ensureOk(result);
  return Array.isArray(rows) ? rows.length : 0;
}

async function findMessageByClientId(conversationId, clientId) {
  if (!clientId) return null;
  const result = await supabase(
    `/rest/v1/support_messages?select=${MESSAGE_COLUMNS}` +
      `&conversation_id=eq.${encodeURIComponent(conversationId)}` +
      `&client_id=eq.${encodeURIComponent(clientId)}&limit=1`
  );
  const rows = ensureOk(result);
  return Array.isArray(rows) ? rows[0] || null : null;
}

async function insertMessage({ conversationId, senderType, senderUserId, body, clientId }) {
  const result = await supabase("/rest/v1/support_messages", {
    method: "POST",
    headers: { "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify({
      conversation_id: conversationId,
      sender_type: senderType,
      sender_user_id: senderUserId || null,
      body,
      client_id: clientId || null,
      is_read_by_admin: senderType === "admin",
      is_read_by_visitor: senderType === "visitor",
    }),
  });
  if (!result.ok && clientId && String(result.data?.code || "") === "23505") {
    const existing = await findMessageByClientId(conversationId, clientId);
    if (existing) return { row: existing, duplicate: true };
  }
  const rows = ensureOk(result);
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row) fail(500, "تعذر حفظ الرسالة؛ حاول مرة أخرى.");
  return { row, duplicate: false };
}

async function loadPublic(req, body) {
  const authUser = await verifyBearerUser(req);
  let conversation = await findConversationByToken(visitorTokenHash(body));
  if (!conversation) {
    return { ok: true, ready: true, conversation: null, messages: [], unread: 0 };
  }
  assertConversationIdentity(conversation, authUser);
  conversation = await bindRegisteredUser(conversation, authUser, body);
  const messages = await fetchMessages(conversation.id);
  return {
    ok: true,
    ready: true,
    conversation: publicConversation(conversation),
    messages,
    unread: Number(conversation.unread_for_visitor || 0),
  };
}

async function markVisitorRead(req, body) {
  const authUser = await verifyBearerUser(req);
  const conversation = await findConversationByToken(visitorTokenHash(body));
  if (!conversation) return { ok: true, ready: true, unread: 0 };
  assertConversationIdentity(conversation, authUser);
  const update = await supabase(
    `/rest/v1/support_messages?conversation_id=eq.${encodeURIComponent(conversation.id)}` +
      "&sender_type=eq.admin&is_read_by_visitor=eq.false",
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ is_read_by_visitor: true }),
    }
  );
  ensureOk(update);
  const updated = await patchConversation(conversation.id, { unread_for_visitor: 0 });
  return {
    ok: true,
    ready: true,
    conversation: publicConversation(updated || conversation),
    unread: 0,
  };
}

async function sendPublic(req, body) {
  const authUser = await verifyBearerUser(req);
  const messageBody = cleanText(body?.message, 2000);
  if (!messageBody) fail(400, "اكتب رسالتك أولاً.");
  const phoneRaw = cleanText(body?.phone, 30);
  const phone = phoneRaw ? normalizePhone(phoneRaw) : "";
  if (phoneRaw && !phone) {
    fail(400, "رقم التواصل غير صحيح؛ أدخله مع رمز الدولة مثل ‎+49‎ أو اتركه فارغاً.");
  }

  const tokenHash = visitorTokenHash(body);
  let conversation = await findConversationByToken(tokenHash);
  if (conversation) assertConversationIdentity(conversation, authUser);
  const clientId = validClientId(body?.client_id);

  if (conversation && clientId) {
    const existing = await findMessageByClientId(conversation.id, clientId);
    if (existing) {
      return {
        ok: true,
        ready: true,
        duplicate: true,
        conversation: publicConversation(conversation),
        message: publicMessage(existing),
        unread: Number(conversation.unread_for_visitor || 0),
      };
    }
  }

  const ipHash = visitorIpHash(req);
  if (!conversation) {
    if (ipHash) {
      const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      const recent = await countRows(
        "/rest/v1/support_conversations?select=id" +
          `&visitor_ip_hash=eq.${encodeURIComponent(ipHash)}` +
          `&created_at=gte.${encodeURIComponent(hourAgo)}&limit=6`
      );
      if (recent >= 5) {
        fail(429, "بدأت محادثات دعم كثيرة من هذا الجهاز؛ حاول بعد ساعة.");
      }
    }
    const profile = authUser?.id ? await fetchProfile(authUser.id) : null;
    const insertRow = {
      visitor_token_hash: tokenHash,
      user_id: authUser?.id || null,
      visitor_name:
        cleanText(body?.name || profile?.name || authUser?.user_metadata?.full_name || "", 80) || null,
      contact_phone: phone || normalizePhone(profile?.phone || "") || null,
      status: "open",
      page_url: safePageUrl(body?.page_url),
      visitor_ip_hash: ipHash || null,
    };
    const insertConversation = row =>
      supabase("/rest/v1/support_conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json", Prefer: "return=representation" },
        body: JSON.stringify(row),
      });
    let insert = await insertConversation(insertRow);
    // قبل SQL توسيع قيد الرقم: رقم غير سوري لا يمنع بدء المحادثة.
    if (!insert.ok && insertRow.contact_phone && String(insert.data?.code || "") === "23514") {
      insert = await insertConversation({ ...insertRow, contact_phone: null });
    }
    if (!insert.ok && String(insert.data?.code || "") === "23505") {
      conversation = await findConversationByToken(tokenHash);
      if (conversation) assertConversationIdentity(conversation, authUser);
    } else {
      const rows = ensureOk(insert);
      conversation = Array.isArray(rows) ? rows[0] : null;
    }
    if (!conversation) fail(500, "تعذر بدء محادثة الدعم؛ حاول مرة أخرى.");
  } else {
    conversation = await bindRegisteredUser(conversation, authUser, body);
    const minuteAgo = new Date(Date.now() - 60 * 1000).toISOString();
    const recent = await countRows(
      "/rest/v1/support_messages?select=id" +
        `&conversation_id=eq.${encodeURIComponent(conversation.id)}` +
        "&sender_type=eq.visitor" +
        `&created_at=gte.${encodeURIComponent(minuteAgo)}&limit=11`
    );
    if (recent >= 10) {
      fail(429, "أرسلت رسائل كثيرة في وقت قصير؛ انتظر دقيقة ثم حاول.");
    }
  }

  const { row, duplicate } = await insertMessage({
    conversationId: conversation.id,
    senderType: "visitor",
    senderUserId: authUser?.id || null,
    body: messageBody,
    clientId,
  });
  if (duplicate) {
    return {
      ok: true,
      ready: true,
      duplicate: true,
      conversation: publicConversation(conversation),
      message: publicMessage(row),
      unread: Number(conversation.unread_for_visitor || 0),
    };
  }

  const updated = await patchConversation(conversation.id, {
    status: "open",
    last_message: messageBody.slice(0, 240),
    last_message_at: row.created_at || new Date().toISOString(),
    last_sender_type: "visitor",
    unread_for_admin: Number(conversation.unread_for_admin || 0) + 1,
    page_url: safePageUrl(body?.page_url) || conversation.page_url || null,
    ...(cleanText(body?.name, 80) ? { visitor_name: cleanText(body?.name, 80) } : {}),
    ...(phone ? { contact_phone: phone } : {}),
  });

  return {
    ok: true,
    ready: true,
    conversation: publicConversation(updated || conversation),
    message: publicMessage(row),
    unread: Number((updated || conversation).unread_for_visitor || 0),
  };
}

async function adminList(req) {
  await requireFullAdmin(req);
  const result = await supabase(
    `/rest/v1/support_conversations?select=${CONVERSATION_COLUMNS}` +
      "&order=last_message_at.desc.nullslast,created_at.desc&limit=200"
  );
  const rows = ensureOk(result);
  const conversations = Array.isArray(rows) ? rows : [];
  const userIds = [...new Set(conversations.map(row => row.user_id).filter(Boolean))];
  let profiles = {};
  if (userIds.length) {
    const profileResult = await supabase(
      `/rest/v1/profiles?select=id,name,phone&id=in.(${userIds.map(encodeURIComponent).join(",")})&limit=200`
    );
    if (profileResult.ok && Array.isArray(profileResult.data)) {
      profiles = Object.fromEntries(profileResult.data.map(profile => [profile.id, profile]));
    }
  }
  return {
    ok: true,
    ready: true,
    conversations: conversations.map(row => ({
      ...publicConversation(row),
      profile_name: profiles[row.user_id]?.name || "",
      profile_phone: profiles[row.user_id]?.phone || "",
    })),
    unread: conversations.reduce((sum, row) => sum + Number(row.unread_for_admin || 0), 0),
  };
}

async function adminLoad(req, body) {
  await requireFullAdmin(req);
  const id = cleanText(body?.conversation_id, 80);
  if (!id) fail(400, "اختر محادثة أولاً.");
  let conversation = await findConversationById(id);
  if (!conversation) fail(404, "محادثة الدعم غير موجودة.");
  const messages = await fetchMessages(id);
  const update = await supabase(
    `/rest/v1/support_messages?conversation_id=eq.${encodeURIComponent(id)}` +
      "&sender_type=eq.visitor&is_read_by_admin=eq.false",
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ is_read_by_admin: true }),
    }
  );
  ensureOk(update);
  conversation = (await patchConversation(id, { unread_for_admin: 0 })) || conversation;
  return {
    ok: true,
    ready: true,
    conversation: publicConversation(conversation),
    messages: messages.map(message =>
      message.sender_type === "visitor" ? { ...message, is_read_by_admin: true } : message
    ),
  };
}

async function notifyRegisteredUser(conversation, messageBody) {
  if (!conversation?.user_id) return { ok: true, skipped: true };
  const baseRow = {
    user_id: conversation.user_id,
    type: "support",
    text: `رد الدعم الفني: ${messageBody.slice(0, 140)}`,
    is_read: false,
  };
  const withData = await supabase("/rest/v1/notifications", {
    method: "POST",
    headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify({
      ...baseRow,
      data: {
        support_conversation_id: conversation.id,
        url: "/notifications",
      },
    }),
  });
  if (withData.ok) return { ok: true };
  const code = String(withData.data?.code || "");
  const message = String(withData.data?.message || withData.data?.details || "").toLowerCase();
  const missingData =
    code === "PGRST204" || code === "42703" ||
    ((message.includes("'data'") || message.includes('"data"') || message.includes("notifications.data")) &&
      (message.includes("column") || message.includes("schema cache") || message.includes("does not exist")));
  if (!missingData) {
    console.error("support notification insert failed", withData.status, code, message);
    return { ok: false, error: withData.data || null };
  }
  const retry = await supabase("/rest/v1/notifications", {
    method: "POST",
    headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify(baseRow),
  });
  if (!retry.ok) {
    console.error("support notification retry failed", retry.status, retry.data?.code || "", retry.data?.message || "");
    return { ok: false, error: retry.data || null };
  }
  return { ok: true };
}

async function adminReply(req, body) {
  const { user } = await requireFullAdmin(req);
  const id = cleanText(body?.conversation_id, 80);
  const messageBody = cleanText(body?.message, 2000);
  if (!id) fail(400, "اختر محادثة أولاً.");
  if (!messageBody) fail(400, "اكتب الرد أولاً.");
  const conversation = await findConversationById(id);
  if (!conversation) fail(404, "محادثة الدعم غير موجودة.");
  const clientId = validClientId(body?.client_id);
  if (clientId) {
    const existing = await findMessageByClientId(id, clientId);
    if (existing) {
      return {
        ok: true,
        ready: true,
        duplicate: true,
        conversation: publicConversation(conversation),
        message: publicMessage(existing),
      };
    }
  }
  const { row, duplicate } = await insertMessage({
    conversationId: id,
    senderType: "admin",
    senderUserId: user.id,
    body: messageBody,
    clientId,
  });
  if (duplicate) {
    return {
      ok: true,
      ready: true,
      duplicate: true,
      conversation: publicConversation(conversation),
      message: publicMessage(row),
    };
  }
  const updated = await patchConversation(id, {
    status: "open",
    last_message: messageBody.slice(0, 240),
    last_message_at: row.created_at || new Date().toISOString(),
    last_sender_type: "admin",
    unread_for_admin: 0,
    unread_for_visitor: Number(conversation.unread_for_visitor || 0) + 1,
  });
  await notifyRegisteredUser(updated || conversation, messageBody);
  return {
    ok: true,
    ready: true,
    conversation: publicConversation(updated || conversation),
    message: publicMessage(row),
  };
}

async function adminStatus(req, body) {
  await requireFullAdmin(req);
  const id = cleanText(body?.conversation_id, 80);
  const status = cleanText(body?.status, 20);
  if (!id || !["open", "closed"].includes(status)) {
    fail(400, "حالة المحادثة غير صحيحة.");
  }
  const conversation = await findConversationById(id);
  if (!conversation) fail(404, "محادثة الدعم غير موجودة.");
  const updated = await patchConversation(id, { status });
  return { ok: true, ready: true, conversation: publicConversation(updated || conversation) };
}

async function adminUnreadCount(req) {
  await requireFullAdmin(req);
  const result = await supabase(
    "/rest/v1/support_conversations?select=unread_for_admin&unread_for_admin=gt.0&limit=1000"
  );
  const rows = ensureOk(result);
  return {
    ok: true,
    ready: true,
    unread: (Array.isArray(rows) ? rows : []).reduce(
      (sum, row) => sum + Number(row.unread_for_admin || 0),
      0
    ),
  };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    return sendJson(res, 405, { ok: false, message: "Method not allowed" });
  }
  try {
    const body = await readJsonBody(req);
    const action = cleanText(body?.action, 40);
    let result;
    if (action === "load") result = await loadPublic(req, body);
    else if (action === "send") result = await sendPublic(req, body);
    else if (action === "mark_read") result = await markVisitorRead(req, body);
    else if (action === "admin_list") result = await adminList(req);
    else if (action === "admin_load") result = await adminLoad(req, body);
    else if (action === "admin_reply") result = await adminReply(req, body);
    else if (action === "admin_status") result = await adminStatus(req, body);
    else if (action === "admin_unread_count") result = await adminUnreadCount(req);
    else fail(400, "طلب دعم غير معروف.");
    return sendJson(res, 200, result);
  } catch (error) {
    const status = Number(error?.status || 500);
    return sendJson(res, status, {
      ok: false,
      ready: status !== 503,
      code: error?.code || null,
      message: error?.message || "تعذر تنفيذ طلب الدعم الآن؛ حاول مرة أخرى.",
    });
  }
}
