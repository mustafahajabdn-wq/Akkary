import React, { Suspense, lazy } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import AdminGuard from "./AdminGuard.jsx";
import { adminPageRoutes } from "./adminRoutes.js";
import PageLoader from "../shared/components/ui/PageLoader.jsx";


const AdminDashboard = lazy(() => import("./pages/AdminDashboard.jsx"));
const AdminUsers = lazy(() => import("./pages/AdminUsers.jsx"));
const AdminAdvertiserPhonesPage = lazy(() => import("./pages/AdminAdvertiserPhonesPage.jsx"));
const AdminAdvertiserAccessPage = lazy(() => import("./pages/AdminAdvertiserAccessPage.jsx"));
const AdminListings = lazy(() => import("./pages/AdminListings.jsx"));
const AdminReports = lazy(() => import("./pages/AdminReports.jsx"));
const AdminBroadcast = lazy(() => import("./pages/AdminBroadcast.jsx"));
const AdminSettings = lazy(() => import("./pages/AdminSettings.jsx"));
const AdminLinksPage = lazy(() => import("./pages/AdminLinksPage.jsx"));
const AdminAds = lazy(() => import("./pages/AdminAds.jsx"));
const AdminUserDetail = lazy(() => import("./pages/AdminUserDetail.jsx"));
const AdminPushPage = lazy(() => import("./pages/AdminPushPage.jsx"));
const AdminRolesPage = lazy(() => import("./pages/AdminRolesPage.jsx"));
const AdminPropertyFields = lazy(() => import("./pages/AdminPropertyFields.jsx"));
const AdminUserDetailDynamic = lazy(() => import("./components/AdminUserDetailDynamic.jsx"));
const AdminEngagementOverview = lazy(() => import("./components/AdminEngagementOverview.jsx"));
const AdminSQLPage = lazy(() => import("./pages/AdminSQLPage.jsx"));
const ImporterPage = lazy(() => import("./pages/ImporterPage.jsx"));
const PendingPage = lazy(() => import("./pages/PendingPage.jsx"));
const DeleteTodayListingsPage = lazy(() => import("./pages/DeleteTodayListingsPage.jsx"));
const InvestmentOpportunitiesPage = lazy(() => import("./pages/InvestmentOpportunitiesPage.jsx"));
const AdminMatchOptoutsPage = lazy(() => import("./pages/AdminMatchOptoutsPage.jsx"));
const AdminOwnershipReportsPage = lazy(() => import("./pages/AdminOwnershipReportsPage.jsx"));
const AdminSupportPage = lazy(() => import("./pages/AdminSupportPage.jsx"));
const AdminStoriesPage = lazy(() => import("./pages/AdminStoriesPage.jsx"));
const AdminVisitorsPage = lazy(() => import("./pages/AdminVisitorsPage.jsx"));
const UnifiedLocationsPage = lazy(() => import("./pages/UnifiedLocationsPage.jsx"));
const AdminNeighborhoodsPage = lazy(() => import("./pages/AdminNeighborhoodsPage.jsx"));
const AdminHotelsPage = lazy(() => import("./pages/AdminHotelsPage.jsx"));
const AdminProfessionalsPage = lazy(() => import("./pages/AdminProfessionalsPage.jsx"));
const AdminAlertsPage = lazy(() => import("./pages/AdminAlertsPage.jsx"));

const ADMIN_COMPONENTS = {
  AdminDashboard,
  AdminUsers,
  AdminAdvertiserPhonesPage,
  AdminAdvertiserAccessPage,
  AdminListings,
  AdminReports,
  AdminBroadcast,
  AdminSettings,
  AdminLinksPage,
  AdminAds,
  AdminUserDetail,
  AdminPushPage,
  AdminRolesPage,
  AdminPropertyFields,
  AdminUserDetailDynamic,
  AdminSQLPage,
  ImporterPage,
  PendingPage,
  DeleteTodayListingsPage,
  InvestmentOpportunitiesPage,
  AdminMatchOptoutsPage,
  AdminOwnershipReportsPage,
  AdminSupportPage,
  AdminStoriesPage,
  AdminVisitorsPage,
  UnifiedLocationsPage,
  AdminNeighborhoodsPage,
  AdminHotelsPage,
  AdminProfessionalsPage,
  AdminAlertsPage,
};

function buildAdminElement(route, props) {
  const Component = ADMIN_COMPONENTS[route.component];
  if (!Component) return <Navigate to="dashboard" replace />;

  const {
    common,
    targetUser,
    setDetail,
    setDetailPrevPage,
    openDetail,
    reloadListingsRef,
  } = props;

  const pageProps = { ...common };
  if (route.initialTab) pageProps.initialTab = route.initialTab;

  if (route.component === "AdminListings") {
    Object.assign(pageProps, { setDetail, setDetailPrevPage, openDetail });
  }

  if (route.component === "AdminUserDetail") {
    Object.assign(pageProps, { targetUser });
  }

  if (route.component === "ImporterPage") {
    Object.assign(pageProps, { reloadListings: () => reloadListingsRef.current() });
  }

  if (route.component === "PendingPage") {
    Object.assign(pageProps, {
      setDetail,
      setDetailPrevPage,
      onApprove: () => reloadListingsRef.current(),
    });
  }

  if (route.component === "AdminDashboard") {
    return (
      <>
        <Component {...pageProps} />
        <AdminEngagementOverview DC={pageProps.DC} />
      </>
    );
  }

  return <Component {...pageProps} />;
}

export default function AdminApp(props) {
  const { common } = props;

  return (
    <Suspense fallback={<PageLoader />}>
    <Routes>
      <Route index element={<Navigate to="dashboard" replace />} />
      {adminPageRoutes.map((route) => (
        <Route
          key={route.path}
          path={route.path}
          element={
            <AdminGuard
              user={common.user}
              refreshUserRoleAccess={common.refreshUserRoleAccess}
              accessSyncing={common.accessSyncing}
              authReady={common.authReady}
              pageName={route.pageName}
              element={buildAdminElement(route, props)}
            />
          }
        />
      ))}
      <Route path="*" element={<Navigate to="dashboard" replace />} />
    </Routes>
    </Suspense>
  );
}
