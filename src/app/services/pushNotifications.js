/**
 * pushNotifications.js
 * إذن واشتراك Push على هذا الجهاز، مع ربط endpoint بالحساب الحالي فقط.
 */
import {
  claimPushSubscription,
  detachPushEndpoint,
  fetchPushSubscriptionStatus,
} from "./pushService.js";
import { isPushSubscriptionExpired } from "../../shared/utils/notificationUtils.js";

const VAPID_PUBLIC_KEY = "BAu5s2RIYvScGUt4wLq1ju1Ka-zoF05GFBh10escCfxck6i6uv2VUkVVyUZvzYeKjSdxhVJh08sRVfWmkPS-Z68";

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map(c => c.charCodeAt(0)));
}

export function pushSupported() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

async function registration() {
  return navigator.serviceWorker.ready;
}

async function freshSubscription({ requestPermission = false } = {}) {
  if (!pushSupported()) throw new Error("المتصفح لا يدعم الإشعارات");
  let permission = Notification.permission;
  if (permission === "default" && requestPermission) {
    permission = await Notification.requestPermission();
  }
  if (permission !== "granted") {
    throw new Error(permission === "denied" ? "الإشعارات محظورة من إعدادات المتصفح" : "لم تسمح بالإشعارات");
  }
  const sw = await registration();
  let subscription = await sw.pushManager.getSubscription();
  if (subscription && isPushSubscriptionExpired(subscription)) {
    await subscription.unsubscribe().catch(() => false);
    subscription = null;
  }
  if (!subscription) {
    subscription = await sw.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    });
  }
  return subscription;
}

export async function subscribeToPush(userId) {
  try {
    if (!userId) return { error: "سجّل دخولك أولاً لتفعيل الإشعارات" };
    const subscription = await freshSubscription({ requestPermission: true });
    await claimPushSubscription(userId, subscription);
    return { success: true, endpoint: subscription.endpoint };
  } catch (e) {
    return { error: e?.message || "تعذر تفعيل الإشعارات" };
  }
}

/**
 * عند فتح التطبيق أو تبديل الحساب: إن كان الإذن ممنوحاً أصلاً نعيد
 * ربط endpoint الجهاز بالحساب الحالي. لا نطلب إذناً تلقائياً أبداً.
 */
export async function syncPushSubscriptionForUser(userId) {
  if (!userId || !pushSupported() || Notification.permission !== "granted") {
    return { success: false, skipped: true };
  }
  const subscription = await freshSubscription({ requestPermission: false });
  await claimPushSubscription(userId, subscription);
  return { success: true, endpoint: subscription.endpoint };
}

export async function detachPushForCurrentDevice(userId = null) {
  if (!pushSupported()) return { success: true, skipped: true };
  const sw = await registration();
  const subscription = await sw.pushManager.getSubscription();
  if (!subscription?.endpoint) return { success: true, skipped: true };
  try {
    await detachPushEndpoint(userId, subscription.endpoint);
    return { success: true, endpoint: subscription.endpoint };
  } catch (error) {
    // إن تعذر فصل الصف خادمياً، إلغاء اشتراك المتصفح يمنع وصول
    // إشعارات الحساب السابق إلى هذا الجهاز بعد الخروج/التبديل.
    await subscription.unsubscribe().catch(() => false);
    throw error;
  }
}

export async function unsubscribeFromPush(userId) {
  try {
    if (!pushSupported()) return { success: true, skipped: true };
    const sw = await registration();
    const subscription = await sw.pushManager.getSubscription();
    if (subscription?.endpoint) {
      // افصل قاعدة البيانات أولاً؛ إن فشل لا ندّعي أن الإيقاف نجح
      // ولا نترك صفاً يرسل لاشتراك متصفح أُلغي.
      await detachPushEndpoint(userId, subscription.endpoint);
      const removed = await subscription.unsubscribe();
      if (!removed) {
        // الصف مفصول فعلاً، لكن المتصفح أبقى الاشتراك؛ إعادة فتح
        // التطبيق قد تعيد ربطه ما دام الإذن ممنوحاً، فنعلم المستخدم.
        return { error: "فُصل حسابك عن إشعارات الجهاز، لكن المتصفح لم يلغِ الاشتراك. أغلق الإذن من إعدادات المتصفح إن استمر." };
      }
    }
    return { success: true };
  } catch (e) {
    return { error: e?.message || "تعذر إيقاف الإشعارات" };
  }
}

export async function getPushStatus(userId = null) {
  if (!pushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  if (Notification.permission !== "granted") return "unsubscribed";
  const sw = await registration();
  const subscription = await sw.pushManager.getSubscription();
  if (!subscription || isPushSubscriptionExpired(subscription)) return "unsubscribed";
  if (!userId) return "subscribed";
  try {
    return (await fetchPushSubscriptionStatus(userId, subscription.endpoint))
      ? "subscribed"
      : "unsubscribed";
  } catch {
    return "error";
  }
}
