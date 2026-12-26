import { getAnonymousDeviceId } from "../../shared/utils/deviceId.js";

// خدمة تعديل المعلن إعلاناته دون حساب.
// الجلسة الحقيقية cookie HttpOnly يديرها الخادم؛ العلامة المحلية هنا
// أرقام فقط لعرض زر «إعلاناتي» بدل طلب جديد، وليست سراً ولا صلاحية.

const MARKER_KEY = "tabu_advertiser_access_phones";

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

export async function advertiserAccessRequest(action, payload = {}) {
  let response;
  try {
    response = await fetch("/api/advertiser-access", {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        "x-advertiser-access": "1",
      },
      body: JSON.stringify({ action, ...payload }),
    });
  } catch {
    const error = new Error("تعذر الاتصال بالخادم؛ تحقق من الإنترنت وحاول مجدداً.");
    error.status = 0;
    throw error;
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || data?.ok === false) {
    const error = new Error(data?.message || "تعذر تنفيذ الطلب الآن؛ حاول مرة أخرى.");
    error.status = response.status;
    error.setupRequired = !!data?.setup_required;
    error.payload = data;
    throw error;
  }
  return data;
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
