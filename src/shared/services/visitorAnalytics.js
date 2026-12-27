import { getSupabase } from "./supabaseClient.js";
import { fetchAppSetting } from "./appConfigService.js";
import { getCachedCurrentUserId } from "./sessionCacheService.js";
import { getAnonymousDeviceId } from "../utils/deviceId.js";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "../utils/env.js";
import {
  classifyVisitorSource,
  isBotUserAgent,
  isIndexingBotClient,
  parseVisitorUserAgent,
  sanitizeVisitorPath,
  searchTextFromSearch,
} from "../utils/visitorClassify.js";

export {
  classifyVisitorSource,
  isBotUserAgent,
  isIndexingBotClient,
  parseVisitorUserAgent,
  sanitizeVisitorPath,
  searchTextFromSearch,
};

// تتبع جلسات الزوار لصفحة «الزوار» في الإدارة: المصدر وصفحة الدخول
// والجهاز والصفحات والمدة. خفيف عمداً (~40 زائراً/يوم): كتابة عند
// بدء الجلسة وعند تغيّر الصفحة وعند إخفاء التبويب فقط، بلا نبضات.
// بلا IP وبلا اسم أو هاتف للزائر المجهول. قبل لصق SQL التفعيل
// (supabase/visitor_analytics.sql) تفشل الكتابة بهدوء مرة واحدة
// ثم يتوقف التتبع في هذا التبويب دون أي أثر على الموقع.

const SESSION_KEY = "visitor_analytics_session";
const DISABLED_KEY = "visitor_analytics_disabled_until";
const SESSION_GAP_MS = 30 * 60 * 1000;
const DISABLED_MS = 6 * 60 * 60 * 1000;

let started = false;
let sessionId = "";
let sessionStartedAt = 0;
let sessionVisibleMs = 0;
let visibleSince = 0;
let currentPageId = null;
let currentPath = "";
let pageVisibleMs = 0;
let pageVisibleSince = 0;
let lastSearchText = "";
let lastSearchAt = 0;

function createSessionId() {
  try {
    if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  } catch {}
  const bytes = new Uint8Array(16);
  try {
    window.crypto?.getRandomValues?.(bytes);
  } catch {}
  if (!bytes.some(Boolean)) {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map(value => value.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function readSessionMeta() {
  try {
    return JSON.parse(window.sessionStorage.getItem(SESSION_KEY) || "null");
  } catch {
    return null;
  }
}

function writeSessionMeta(meta) {
  try {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(meta));
  } catch {}
}

function isDisabled() {
  try {
    return Number(window.sessionStorage.getItem(DISABLED_KEY) || 0) > Date.now();
  } catch {
    return false;
  }
}

function disableForNow() {
  try {
    window.sessionStorage.setItem(DISABLED_KEY, String(Date.now() + DISABLED_MS));
  } catch {}
}

async function rpc(name, args) {
  const sb = getSupabase();
  if (!sb) return { data: null, error: new Error("no supabase") };
  return sb.rpc(name, args);
}

function sessionSeconds() {
  const live = visibleSince ? Date.now() - visibleSince : 0;
  return Math.round((sessionVisibleMs + live) / 1000);
}

function pageSeconds() {
  const live = pageVisibleSince ? Date.now() - pageVisibleSince : 0;
  return Math.round((pageVisibleMs + live) / 1000);
}

// إرسال أخير عند إغلاق التبويب: fetch بـkeepalive لأن طلب Supabase
// العادي قد يُلغى مع إغلاق الصفحة. المفتاح العام وحده يكفي للدالة.
function finishPageBeacon() {
  if (!sessionId || !SUPABASE_URL || !SUPABASE_ANON_KEY) return;
  try {
    fetch(`${SUPABASE_URL}/rest/v1/rpc/finish_visitor_page`, {
      method: "POST",
      keepalive: true,
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify({
        p_page_id: currentPageId,
        p_session_id: sessionId,
        p_page_seconds: pageSeconds(),
        p_session_seconds: sessionSeconds(),
      }),
    }).catch(() => {});
  } catch {}
}

async function finishCurrentPage() {
  if (!sessionId || !currentPath) return;
  const pageId = currentPageId;
  const seconds = pageSeconds();
  const total = sessionSeconds();
  try {
    await rpc("finish_visitor_page", {
      p_page_id: pageId,
      p_session_id: sessionId,
      p_page_seconds: seconds,
      p_session_seconds: total,
    });
  } catch {}
}

async function recordPage(pathname, search) {
  const path = sanitizeVisitorPath(pathname, search);
  if (path === currentPath) return;

  await finishCurrentPage();
  currentPath = path;
  currentPageId = null;
  pageVisibleMs = 0;
  pageVisibleSince = document.hidden ? 0 : Date.now();

  let userId = null;
  try {
    userId = await getCachedCurrentUserId();
  } catch {}

  try {
    const { data, error } = await rpc("record_visitor_page", {
      p_session_id: sessionId,
      p_path: path,
      p_search_text: searchTextFromSearch(search),
      p_user_id: userId || null,
    });
    if (error) throw error;
    currentPageId = data == null ? null : Number(data);
  } catch {
    // الجداول غير مفعّلة بعد أو الشبكة مقطوعة: توقف بهدوء.
    disableForNow();
    started = false;
  }
}

function handleRouteChange() {
  if (!started || !sessionId) return;
  const pathname = window.location.pathname || "/";
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    // صفحات الإدارة لا تدخل إحصاء الزوار.
    void finishCurrentPage();
    currentPath = "";
    currentPageId = null;
    return;
  }
  void recordPage(pathname, window.location.search || "");
}

function handleVisibility() {
  if (document.hidden) {
    if (visibleSince) sessionVisibleMs += Date.now() - visibleSince;
    if (pageVisibleSince) pageVisibleMs += Date.now() - pageVisibleSince;
    visibleSince = 0;
    pageVisibleSince = 0;
    void finishCurrentPage();
    const meta = readSessionMeta();
    if (meta) writeSessionMeta({ ...meta, lastActiveAt: Date.now() });
  } else {
    visibleSince = Date.now();
    if (currentPath) pageVisibleSince = Date.now();
  }
}

export function getCurrentVisitorSessionId() {
  return sessionId || "";
}

// نقرة هاتف/واتساب تُربط بالجلسة دون لمس عدّادات الإعلانات الحالية.
export function trackVisitorContact(kind) {
  if (!started || !sessionId) return;
  if (kind !== "phone" && kind !== "whatsapp") return;
  rpc("record_visitor_contact", { p_session_id: sessionId, p_kind: kind }).catch(() => {});
}

// نص بحث كتبه الزائر داخل الموقع مع عدد نتائجه، حتى تعرف الإدارة
// أهم البحث والبحث بلا نتائج. قبل لصق SQL الجديد تفشل الدالة
// الثلاثية بهدوء فنرجع للثنائية القديمة التي تحفظ النص وحده.
export function trackVisitorSearch(text, resultsCount = -1) {
  const value = String(text || "").trim().slice(0, 200);
  if (!started || !sessionId || !value) return;
  const count = Number.isFinite(Number(resultsCount))
    ? Math.max(-1, Math.round(Number(resultsCount)))
    : -1;
  const now = Date.now();
  if (value === lastSearchText && now - lastSearchAt < 10000) return;
  lastSearchText = value;
  lastSearchAt = now;
  rpc("record_visitor_search", {
    p_session_id: sessionId,
    p_search_text: value,
    p_results_count: count,
  })
    .then(({ error }) => {
      if (error) {
        return rpc("record_visitor_search", {
          p_session_id: sessionId,
          p_search_text: value,
        });
      }
      return null;
    })
    .catch(() => {});
}

// بلد الزائر ومدينته التقريبية من ترويسات Vercel عبر دالة موجودة،
// بلا IP وبلا خدمة خارجية. عند غيابها يبقيان فارغين بهدوء.
async function fetchVisitorGeo() {
  try {
    const controller =
      typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller
      ? window.setTimeout(() => controller.abort(), 1500)
      : null;
    const response = await fetch("/api/visitor-geo", {
      headers: { Accept: "application/json" },
      signal: controller?.signal,
    });
    if (timer) window.clearTimeout(timer);
    if (!response.ok) return { country: "", city: "" };
    const data = await response.json().catch(() => ({}));
    return {
      country: String(data?.country || "").trim().slice(0, 60),
      city: String(data?.city || "").trim().slice(0, 80),
    };
  } catch {
    return { country: "", city: "" };
  }
}

export async function startVisitorAnalytics() {
  if (started || typeof window === "undefined") return;
  const pathname = window.location.pathname || "/";
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return;
  // بوت فهرسة آلي (webdriver/headless) يُسجل موسوماً «علامة فهرسة»
  // بدل أن يختفي أو يبدو زائراً؛ بقية البوتات المعروفة لا تُسجل.
  const indexingBot = isIndexingBotClient(
    navigator.userAgent || "",
    navigator.webdriver === true
  );
  if (!indexingBot && isBotUserAgent(navigator.userAgent || "")) return;
  if (isDisabled()) return;

  // مفتاح إيقاف تتبع الزوار نفسه في الإعدادات يوقف هذا التتبع أيضاً.
  try {
    const value = await fetchAppSetting("visitor_presence_enabled");
    if (value === "false") return;
  } catch {}

  const now = Date.now();
  let meta = readSessionMeta();
  const isNewSession =
    !meta?.id || !meta?.payload || now - Number(meta.lastActiveAt || 0) > SESSION_GAP_MS;

  if (isNewSession) {
    const params = new URLSearchParams(window.location.search || "");
    const utmSource = params.get("utm_source") || "";
    const { source, referrerHost } = classifyVisitorSource(
      document.referrer || "",
      utmSource,
      window.location.hostname
    );
    const ua = parseVisitorUserAgent(navigator.userAgent || "");
    const standalone =
      window.matchMedia?.("(display-mode: standalone)")?.matches ||
      window.navigator.standalone === true;
    const geo = await fetchVisitorGeo();

    meta = {
      id: createSessionId(),
      startedAt: now,
      lastActiveAt: now,
      payload: {
        device_id: getAnonymousDeviceId(),
        source,
        referrer_host: referrerHost,
        utm_source: utmSource.slice(0, 80),
        utm_medium: (params.get("utm_medium") || "").slice(0, 80),
        utm_campaign: (params.get("utm_campaign") || "").slice(0, 120),
        landing_path: sanitizeVisitorPath(pathname, window.location.search || ""),
        device_type: ua.deviceType,
        browser: ua.browser,
        os: ua.os,
        in_app_browser: ua.inAppBrowser,
        display_mode: indexingBot
          ? "indexing_bot"
          : standalone
            ? "standalone"
            : "browser",
        language: String(navigator.language || "").slice(0, 20),
        country: geo.country,
        city: geo.city,
        screen_width: Math.round(window.screen?.width || 0),
        screen_height: Math.round(window.screen?.height || 0),
      },
    };
    writeSessionMeta(meta);
  } else if (!meta.payload.country && !meta.payload.city) {
    // جلسة بدأت قبل تفعيل البلد/المدينة: عبّئهما مرة واحدة.
    const geo = await fetchVisitorGeo();
    if (geo.country || geo.city) {
      meta = { ...meta, payload: { ...meta.payload, ...geo } };
      writeSessionMeta(meta);
    }
  }

  sessionId = meta.id;
  sessionStartedAt = Number(meta.startedAt || now);
  sessionVisibleMs = Math.max(0, now - sessionStartedAt);
  visibleSince = document.hidden ? 0 : now;

  let userId = null;
  try {
    userId = await getCachedCurrentUserId();
  } catch {}

  try {
    const { error } = await rpc("start_visitor_session", {
      p_payload: { id: sessionId, user_id: userId || null, ...(meta.payload || {}) },
    });
    if (error) throw error;
  } catch {
    // SQL التفعيل لم يُلصق بعد غالباً: لا أخطاء للزائر ولا محاولات متكررة.
    disableForNow();
    sessionId = "";
    return;
  }

  started = true;
  writeSessionMeta({ ...meta, lastActiveAt: now });

  const originalPushState = window.history.pushState;
  const originalReplaceState = window.history.replaceState;
  window.history.pushState = function patchedPushState(...args) {
    const result = originalPushState.apply(this, args);
    window.setTimeout(handleRouteChange, 0);
    return result;
  };
  window.history.replaceState = function patchedReplaceState(...args) {
    const result = originalReplaceState.apply(this, args);
    window.setTimeout(handleRouteChange, 0);
    return result;
  };
  window.addEventListener("popstate", handleRouteChange);
  document.addEventListener("visibilitychange", handleVisibility);
  window.addEventListener("pagehide", finishPageBeacon);

  await recordPage(pathname, window.location.search || "");
}
