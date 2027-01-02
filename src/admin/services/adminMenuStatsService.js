import { adminCount, adminFetchJson } from "./adminApi.js";

export async function fetchAdminDashboardCounts() {
  const twoMinsAgo = new Date(Date.now() - 120000).toISOString();

  const [
    pendingListings,
    reports,
    activeListings,
    onlineProfiles,
    pendingAds,
    pendingUpgradeRequests,
    supportUnread,
    advertiserAccessPending,
    professionalsPending,
    alertsActive
  ] = await Promise.all([
    adminCount("/rest/v1/listings?admin_status=eq.pending&select=id"),
    adminCount("/rest/v1/reports?status=eq.pending&select=id"),
    adminCount("/rest/v1/listings?status=eq.active&admin_status=eq.approved&select=id"),
    adminCount(`/rest/v1/profiles?last_seen_at=gte.${twoMinsAgo}&select=id`),
    adminCount("/rest/v1/ads?status=eq.pending&select=id"),
    adminCount("/rest/v1/account_upgrade_requests?status=eq.pending&select=id"),
    // عدّاد الدعم للمدير الكامل؛ قبل تشغيل SQL أو لغيره يعود صفراً
    // ولا يكسر بقية عدّادات قائمة الإدارة.
    adminFetchJson("/api/support-chat", { action: "admin_unread_count" })
      .then(data => Number(data?.unread || 0))
      .catch(() => 0),
    // عدّاد طلبات تعديل المعلنين للمدير الكامل؛ قبل SQL يعود صفراً
    // ولا يكسر بقية عدّادات قائمة الإدارة.
    adminFetchJson("/api/advertiser-access", { action: "admin_pending_count" })
      .then(data => Number(data?.pending || 0) + Number(data?.link_ready || 0))
      .catch(() => 0),
    // دويرة طلبات انضمام المهنيين بانتظار الاعتماد بجانب «المهنيون»؛
    // إن تعذّر العدّ يعود صفراً ولا يكسر بقية عدّادات قائمة الإدارة.
    adminCount("/rest/v1/professionals?status=eq.pending&select=id")
      .catch(() => 0),
    // عدّاد التنبيهات المفعّلة بجانب «التنبيهات»؛ إن تعذّر العدّ يعود
    // صفراً ولا يكسر بقية عدّادات قائمة الإدارة.
    adminCount("/rest/v1/alerts?status=eq.active&select=id")
      .catch(() => 0)
  ]);

  return {
    pendingCount: pendingListings || 0,
    reportsCount: reports || 0,
    activeListingsCount: activeListings || 0,
    onlineCount: onlineProfiles || 0,
    pendingAdsCount: pendingAds || 0,
    pendingUpgradeRequestsCount: pendingUpgradeRequests || 0,
    supportUnreadCount: supportUnread || 0,
    advertiserAccessPendingCount: advertiserAccessPending || 0,
    professionalsPendingCount: professionalsPending || 0,
    alertsActiveCount: alertsActive || 0
  };
}
