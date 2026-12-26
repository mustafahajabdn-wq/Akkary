import { getAnonymousDeviceId } from "../../shared/utils/deviceId.js";
import { getSupabase } from "../../shared/services/supabaseClient.js";

// خدمة معلن واتساب دون نموذج تسجيل.
// الخادم يتحقق من رابط واتساب ثم يصدر جلسة Supabase حقيقية لهوية
// داخلية مرتبطة بالرقم، مع cookie HttpOnly لعمليات الرقم الحساسة.
// العلامة/اللقطة المحلية هنا عرض فقط، ليست سراً ولا صلاحية.

const MARKER_KEY = "tabu_advertiser_access_phones";
const SESSION_SNAPSHOT_KEY = "tabu_advertiser_session_snapshot";
export const ADVERTISER_SESSION_EVENT = "tabu-advertiser-session-changed";

export function normalizeAdvertiserPhone(value) {
  const text = String(value || "")
    .replace(/[٠-٩]/g, digit => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[۰-۹]/g, digit => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .trim();
  let digits = text.replace(/\D/g, "");
  if (!digits) return "";
  const explicitInternational = /^\s*\+/.test(text) || digits.startsWith("00");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (!digits || (digits.startsWith("0") && !/^09\d{8}$/.test(digits))) return "";
  if (digits.startsWith("30") && /^9\d{8}$/.test(digits.slice(2))) {
    digits = "963" + digits.slice(2);
  }
  if (digits.startsWith("9630")) digits = "963" + digits.slice(4);
  if (/^09\d{8}$/.test(digits)) digits = "963" + digits.slice(1);
  else if (/^9\d{8}$/.test(digits)) digits = "963" + digits;
  if (digits === "963999999999" || /^(\d)\1+$/.test(digits)) return "";
  if (/^9639\d{8}$/.test(digits)) return digits;
  if (explicitInternational) return /^[1-9]\d{6,14}$/.test(digits) ? digits : "";
  return /^[1-9]\d{10,14}$/.test(digits) ? digits : "";
}

export function listingAdvertiserPhone(listing) {
  return normalizeAdvertiserPhone(listing?.phone) || normalizeAdvertiserPhone(listing?.phone2);
}

function readMarkers() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(MARKER_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.map(normalizeAdvertiserPhone).filter(Boolean) : [];
  } catch {
    return [];
  }
}

export function hasAdvertiserAccessMarker(phone) {
  const normalized = normalizeAdvertiserPhone(phone);
  return !!normalized && readMarkers().includes(normalized);
}

export function rememberAdvertiserAccessPhone(phone) {
  const normalized = normalizeAdvertiserPhone(phone);
  if (!normalized) return;
  try {
    const next = [...new Set([...readMarkers(), normalized])].slice(-5);
    window.localStorage.setItem(MARKER_KEY, JSON.stringify(next));
  } catch {}
}

export function forgetAdvertiserAccessPhone(phone) {
  const normalized = normalizeAdvertiserPhone(phone);
  try {
    if (!normalized) {
      window.localStorage.removeItem(MARKER_KEY);
      return;
    }
    const next = readMarkers().filter(item => item !== normalized);
    if (next.length) window.localStorage.setItem(MARKER_KEY, JSON.stringify(next));
    else window.localStorage.removeItem(MARKER_KEY);
  } catch {}
}

export function advertiserAccessTimeoutMs(action, options = {}) {
  const requested = Number(options.timeoutMs);
  if (Number.isFinite(requested) && requested > 0) return requested;
  return action === "upload_image" ? 60000 : 12000;
}

export async function advertiserAccessRequest(action, payload = {}, options = {}) {
  const controller =
    typeof AbortController !== "undefined" ? new AbortController() : null;
  const timeoutMs = advertiserAccessTimeoutMs(action, options);
  const timer = controller
    ? setTimeout(() => controller.abort(), timeoutMs)
    : null;

  try {
    const response = await fetch("/api/advertiser-access", {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        "x-advertiser-access": "1",
        ...(options.accessToken
          ? { Authorization: `Bearer ${options.accessToken}` }
          : {}),
      },
      body: JSON.stringify({ action, ...payload }),
      ...(controller ? { signal: controller.signal } : {}),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || data?.ok === false) {
      const error = new Error(data?.message || "تعذر تنفيذ الطلب الآن؛ حاول مرة أخرى.");
      error.status = response.status;
      error.setupRequired = !!data?.setup_required;
      error.payload = data;
      throw error;
    }
    return data;
  } catch (cause) {
    if (cause?.status !== undefined) throw cause;
    const timedOut =
      cause?.name === "AbortError" || controller?.signal?.aborted;
    const error = new Error(
      timedOut
        ? "انتهت مهلة الاتصال بالخادم؛ تحقق من الإنترنت واضغط الزر مجدداً."
        : "تعذر الاتصال بالخادم؛ تحقق من الإنترنت وحاول مجدداً."
    );
    error.status = 0;
    error.timeout = !!timedOut;
    throw error;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function requestAdvertiserAccess(listingId) {
  return advertiserAccessRequest("request", {
    listing_id: listingId,
    device_id: getAnonymousDeviceId(),
  });
}

export function exchangeAdvertiserAccessToken(token) {
  return advertiserAccessRequest("exchange", {
    token,
    device_id: getAnonymousDeviceId(),
  });
}

export function displayAdvertiserPhone(value) {
  const phone = normalizeAdvertiserPhone(value);
  if (!phone) return "";
  return phone.startsWith("9639") && phone.length === 12
    ? "0" + phone.slice(3)
    : "+" + phone;
}

function emitAdvertiserSessionChanged(session) {
  try {
    window.dispatchEvent(
      new CustomEvent(ADVERTISER_SESSION_EVENT, { detail: session || null })
    );
  } catch {}
}

// لقطة عرض غير سرية فقط حتى لا يومض «زائر» قبل رد الخادم.
// لا تحمل رمز الجلسة، والخادم وحده يقرر الصلاحية.
export function getCachedAdvertiserSession() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(SESSION_SNAPSHOT_KEY) || "null");
    const phone = normalizeAdvertiserPhone(parsed?.phone);
    if (!phone) return null;
    return {
      authenticated: true,
      phone,
      phone_local: parsed.phone_local || displayAdvertiserPhone(phone),
      listings_count:
        Number.isFinite(Number(parsed.listings_count)) && parsed.listings_count !== null
          ? Number(parsed.listings_count)
          : null,
      expires_at: parsed.expires_at || "",
      user_id: parsed.user_id || "",
      other_account_open: !!parsed.other_account_open,
    };
  } catch {
    return null;
  }
}

export function cacheAdvertiserSession(data) {
  const phone = normalizeAdvertiserPhone(data?.phone);
  if (!phone) return null;
  const previous = getCachedAdvertiserSession();
  const session = {
    authenticated: true,
    phone,
    phone_local: data.phone_local || displayAdvertiserPhone(phone),
    listings_count:
      data.listings_count !== undefined && data.listings_count !== null
        ? Number(data.listings_count)
        : Array.isArray(data.listings)
          ? data.listings.length
          : previous?.phone === phone
            ? previous.listings_count
            : null,
    expires_at: data.expires_at || previous?.expires_at || "",
    user_id: data.user_id || data.supabase_session?.user_id || previous?.user_id || "",
    other_account_open: !!data.other_account_open,
  };
  try {
    window.localStorage.setItem(SESSION_SNAPSHOT_KEY, JSON.stringify(session));
  } catch {}
  rememberAdvertiserAccessPhone(phone);
  emitAdvertiserSessionChanged(session);
  return session;
}

export function clearAdvertiserSessionCache() {
  try {
    window.localStorage.removeItem(SESSION_SNAPSHOT_KEY);
  } catch {}
  forgetAdvertiserAccessPhone();
  emitAdvertiserSessionChanged(null);
}

export async function applyAdvertiserSupabaseSession(data) {
  const session = data?.supabase_session;
  if (!session?.access_token || !session?.refresh_token) return false;
  const sb = getSupabase();
  const { error } = await sb.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  });
  if (error) throw error;
  return true;
}

async function currentSupabaseSession() {
  try {
    const { data } = await getSupabase().auth.getSession();
    return data?.session || null;
  } catch {
    return null;
  }
}

export async function fetchAdvertiserSessionStatus() {
  const current = await currentSupabaseSession();
  const data = await advertiserAccessRequest(
    "session_status",
    {},
    { accessToken: current?.access_token || "" }
  );
  if (data?.authenticated && data.phone) {
    await applyAdvertiserSupabaseSession(data);
    return cacheAdvertiserSession(data);
  }
  clearAdvertiserSessionCache();
  return null;
}

export async function exchangeAndOpenAdvertiserSession(token) {
  const data = await exchangeAdvertiserAccessToken(token);
  await applyAdvertiserSupabaseSession(data);
  cacheAdvertiserSession(data);
  return data;
}

export async function switchToAdvertiserIdentity() {
  const data = await advertiserAccessRequest("switch_identity");
  await applyAdvertiserSupabaseSession(data);
  cacheAdvertiserSession(data);
  return data;
}

export async function logoutAdvertiserSession({ signOutSupabase = true } = {}) {
  try {
    await advertiserAccessRequest("logout");
  } finally {
    clearAdvertiserSessionCache();
    if (signOutSupabase) {
      try {
        const { signOut } = await import("./authService.js");
        await signOut();
      } catch {}
    }
  }
}
