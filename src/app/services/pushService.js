/**
 * pushService.js
 * ربط اشتراك Push بالحساب الحالي عبر الخادم.
 * المتصفح لا يحذف صف حساب آخر بسبب RLS؛ لذلك claim/detach/status
 * تمر بخادم يتحقق من جلسة Supabase ثم يستعمل service_role.
 */
import { getSupabase } from "../../shared/services/supabaseClient.js";

async function currentAccessToken() {
  const sb = getSupabase();
  const { data, error } = await sb.auth.getSession();
  if (error) throw error;
  const token = data?.session?.access_token;
  if (!token) throw new Error("سجّل دخولك أولاً لتفعيل إشعارات هذا الجهاز.");
  return { token, userId: data.session.user?.id || null };
}

async function pushServerRequest(action, payload = {}) {
  const { token, userId } = await currentAccessToken();
  const response = await fetch("/api/advertiser-access", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      "x-advertiser-access": "1",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ action, ...payload }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || data?.ok === false) {
    const error = new Error(data?.message || "تعذر تحديث إشعارات هذا الجهاز.");
    error.status = response.status;
    throw error;
  }
  return { ...data, userId };
}

function subscriptionJson(subscription) {
  if (!subscription) return null;
  if (typeof subscription.toJSON === "function") return subscription.toJSON();
  return subscription;
}

export async function claimPushSubscription(userId, subscription) {
  const json = subscriptionJson(subscription);
  if (!userId || !json?.endpoint) throw new Error("اشتراك إشعارات الجهاز غير صالح.");
  const result = await pushServerRequest("push_claim", {
    subscription: json,
    device: navigator.userAgent.slice(0, 200),
  });
  if (result.userId && result.userId !== userId) {
    throw new Error("تبدّل الحساب أثناء تفعيل الإشعارات؛ حاول مرة أخرى.");
  }
  return result;
}

export async function detachPushEndpoint(userId, endpoint) {
  if (!endpoint) return { ok: true };
  const result = await pushServerRequest("push_detach", { endpoint });
  if (userId && result.userId && result.userId !== userId) {
    throw new Error("تبدّل الحساب أثناء فصل الإشعارات؛ حاول مرة أخرى.");
  }
  return result;
}

export async function fetchPushSubscriptionStatus(userId, endpoint) {
  if (!userId || !endpoint) return false;
  const result = await pushServerRequest("push_status", { endpoint });
  if (result.userId && result.userId !== userId) return false;
  return !!result.subscribed;
}

// أسماء قديمة محفوظة للمستدعين، لكنها الآن تتحقق من الخطأ وترميه.
export async function removeOldEndpointSubscription() {
  // الاستبدال الحقيقي يتم داخل claimPushSubscription خادمياً.
  return { ok: true };
}

export async function upsertPushSubscription(userId, subscription) {
  return claimPushSubscription(userId, subscription);
}

export async function deletePushSubscriptionByEndpoint(userId, endpoint) {
  return detachPushEndpoint(userId, endpoint);
}

export async function deleteAllUserSubscriptions(userId) {
  if (!userId) return { ok: true };
  const sb = getSupabase();
  const { error } = await sb.from("push_subscriptions").delete().eq("user_id", userId);
  if (error) throw error;
  return { ok: true };
}
