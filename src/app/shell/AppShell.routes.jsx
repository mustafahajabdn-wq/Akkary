// تعريف جميع مسارات التطبيق — أُخرجت من AppShell للحفاظ على وضوح الكود
import React, { Suspense, lazy } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import HomePage from "../pages/HomePage.jsx";
import PageLoader from "../../shared/components/ui/PageLoader.jsx";
import { ProfileAdminMenuBoundary } from "./adminBoundary.jsx";
import { legacyAdminRedirects } from "../../shared/constants/adminRoutes.js";
import { fetchMyListings } from "../services/userService.js";

const LoginPage = lazy(() => import("../pages/LoginPage.jsx"));
const TermsPage = lazy(() => import("../pages/TermsPage.jsx"));
const DetailPage = lazy(() => import("../pages/DetailPage.jsx"));
const SearchPage = lazy(() => import("../pages/SearchPage.jsx"));
const AddChoicePage = lazy(() => import("../pages/AddChoicePage.jsx"));
const WantPage = lazy(() => import("../pages/WantPage.jsx"));
const AddPage = lazy(() => import("../pages/AddPage.jsx"));
const FavsPage = lazy(() => import("../pages/FavsPage.jsx"));
const MessagesPage = lazy(() => import("../pages/MessagesPage.jsx"));
const ChatPage = lazy(() => import("../pages/ChatPage.jsx"));
const SellerProfilePage = lazy(() => import("../pages/SellerProfilePage.jsx"));
const PhoneListingsPage = lazy(() => import("../pages/PhoneListingsPage.jsx"));
const AdvertiserAccessPage = lazy(() => import("../pages/AdvertiserAccessPage.jsx"));
const ProfilePage = lazy(() => import("../pages/ProfilePage.jsx"));
const FollowingPage = lazy(() => import("../pages/FollowingPage.jsx"));
const MyListingsPage = lazy(() => import("../pages/MyListingsPage.jsx"));
const LoginHistoryPage = lazy(() => import("../pages/LoginHistoryPage.jsx"));
const SavedSearchesPage = lazy(() => import("../pages/SavedSearchesPage.jsx"));
const MapViewPage = lazy(() => import("../pages/MapViewPage.jsx"));
const NeighborhoodsPage = lazy(() => import("../pages/NeighborhoodsPage.jsx"));
const HotelsPage = lazy(() => import("../pages/HotelsPage.jsx"));
const ProfessionalsPage = lazy(() => import("../pages/ProfessionalsPage.jsx"));
const ProfessionalDetailPage = lazy(() => import("../pages/ProfessionalDetailPage.jsx"));
const NotificationsPage = lazy(() => import("../pages/NotificationsPage.jsx"));
const SettingsPage = lazy(() => import("../pages/SettingsPage.jsx"));
const HelpPage = lazy(() => import("../pages/HelpPage.jsx"));
const AboutPage = lazy(() => import("../pages/AboutPage.jsx"));
const PrivacyPolicyPage = lazy(() => import("../pages/PrivacyPolicyPage.jsx"));
const AdDetailPage = lazy(() => import("../pages/AdDetailPage.jsx"));
const FeaturedAdPage = lazy(() => import("../pages/FeaturedAdPage.jsx"));
const BlockedPage = lazy(() => import("../pages/BlockedPage.jsx"));
const SellerProfileDynamic = lazy(() => import("../components/SellerProfileDynamic.jsx"));

function SearchRoute(props) {
  return <SearchPage {...props} />;
}

export default function AppRoutes({
  common,
  user,
  setUser,
  setPage,
  showInstall,
  install,
  dismissInstall,
  detail,
  setDetail,
  detailPrevPage,
  setDetailPrevPage,
  openDetail,
  cacheDetail,
  chat,
  setChat,
  seller,
  setSeller,
  selectedAd,
  setSelectedAd,
  targetUser,
  favs,
  toggleFav,
  follows,
  toggleFollow,
  isFollowing,
  dark,
  setDark,
  setLang,
  sbListings,
  hasMoreListings,
  loadMoreListings,
  loadingMore,
  loadListings,
  reloadListingsRef,
  myListings,
  setMyListings,
  unreadNotifs,
  setUnreadNotifs,
  isOffline,
  shamcash,
  updateShamcash,
  setShowDeniedNotif,
  AdminApp,
  Protected,
}) {
  const searchProps = {
    ...common,
    setDetail,
    setDetailPrevPage,
    openDetail,
    favs,
    toggleFav,
  };

  return (
    <Suspense fallback={<PageLoader />}>
    <Routes>
      <Route path="/home" element={<Navigate to="/" replace />} />

      <Route path="/login" element={<LoginPage {...common} setUser={setUser} />} />

      <Route path="/terms" element={<TermsPage {...common} />} />

      <Route path="/privacy" element={<PrivacyPolicyPage {...common} />} />

      <Route
        path="/"
        element={
          <HomePage
            {...common}
            showInstall={showInstall}
            onInstall={install}
            onDismissInstall={dismissInstall}
            setSelectedAd={setSelectedAd}
            setDetail={setDetail}
            setDetailPrevPage={setDetailPrevPage}
            openDetail={openDetail}
            setSeller={setSeller}
            favs={favs}
            toggleFav={toggleFav}
            follows={follows}
            toggleFollow={toggleFollow}
            isFollowing={isFollowing}
            dark={dark}
            setDark={setDark}
            sbListings={sbListings}
            hasMoreListings={hasMoreListings}
            loadMoreListings={loadMoreListings}
            loadListings={loadListings}
            loadingMore={loadingMore}
            unreadNotifs={unreadNotifs}
            setUnreadNotifs={setUnreadNotifs}
            isOffline={isOffline}
          />
        }
      />

      <Route
        path="/listing/:id"
        element={
          <DetailPage
            {...common}
            cacheDetail={cacheDetail}
            item={detail}
            prevPage={detailPrevPage}
            setChat={setChat}
            favs={favs}
            toggleFav={toggleFav}
            setSeller={setSeller}
            follows={follows}
            toggleFollow={toggleFollow}
            isFollowing={isFollowing}
          />
        }
      />

      <Route
        path="/listing"
        element={
          <DetailPage
            {...common}
            cacheDetail={cacheDetail}
            item={detail}
            prevPage={detailPrevPage}
            setChat={setChat}
            favs={favs}
            toggleFav={toggleFav}
            setSeller={setSeller}
            follows={follows}
            toggleFollow={toggleFollow}
            isFollowing={isFollowing}
          />
        }
      />

      <Route path="/search" element={<SearchRoute {...searchProps} />} />
      <Route path="/real-estate/:city" element={<SearchRoute {...searchProps} />} />
      <Route path="/real-estate/:city/:district" element={<SearchRoute {...searchProps} />} />
      <Route path="/real-estate/:city/:district/:categoryType" element={<SearchRoute {...searchProps} />} />

      <Route path="/add-choice" element={<Protected element={<AddChoicePage setPage={setPage} user={user} />} />} />

      <Route path="/wanted" element={<Protected element={<WantPage {...common} />} />} />

      <Route
        path="/add-listing"
        element={
          <Protected
            element={
              <AddPage
                {...common}
                onPublished={() => {
                  reloadListingsRef.current();

                  if (user?.id) {
                    fetchMyListings(user.id).then((listings) => {
                      if (listings.length) setMyListings(listings);
                    });
                  }
                }}
              />
            }
          />
        }
      />

      <Route
        path="/favorites"
        element={
          <Protected
            element={
              <FavsPage
                {...common}
                favs={favs}
                setDetail={setDetail}
                setDetailPrevPage={setDetailPrevPage}
                openDetail={openDetail}
                toggleFav={toggleFav}
                allListings={sbListings}
              />
            }
          />
        }
      />

      <Route
        path="/messages"
        element={<Protected element={<MessagesPage {...common} setChat={setChat} setSeller={setSeller} />} />}
      />

      <Route
        path="/chat"
        element={<Protected element={<ChatPage {...common} conv={chat} setSeller={setSeller} />} />}
      />

      <Route
        path="/chat/:id"
        element={<Protected element={<ChatPage {...common} conv={chat} setSeller={setSeller} />} />}
      />

      <Route
        path="/phone-listings/:phone"
        element={
          <Protected
            element={
              <PhoneListingsPage
                {...common}
                openDetail={openDetail}
                favs={favs}
                toggleFav={toggleFav}
              />
            }
          />
        }
      />

      <Route
        path="/advertiser-access"
        element={<AdvertiserAccessPage {...common} mode="landing" />}
      />

      <Route
        path="/my-advertiser-listings"
        element={<AdvertiserAccessPage {...common} mode="dashboard" />}
      />

      <Route
        path="/seller/:userId"
        element={
          <SellerProfileDynamic
            common={common}
            sbListings={sbListings}
            setChat={setChat}
            favs={favs}
            toggleFav={toggleFav}
            follows={follows}
            toggleFollow={toggleFollow}
            isFollowing={isFollowing}
          />
        }
      />

      <Route
        path="/seller"
        element={
          <SellerProfilePage
            {...common}
            seller={seller}
            setChat={setChat}
            setDetailPrevPage={setDetailPrevPage}
            prevPage={seller?.prevPage}
            setDetail={setDetail}
            favs={favs}
            toggleFav={toggleFav}
            follows={follows}
            toggleFollow={toggleFollow}
            isFollowing={isFollowing}
            sbListings={sbListings}
          />
        }
      />

      <Route
        path="/profile"
        element={
          <Protected
            element={
              <ProfilePage
                {...common}
                setPage={(page) => setPage(page === "splash" ? "help" : page)}
                onShowDeniedNotif={() => setShowDeniedNotif(true)}
                dark={dark}
                setDark={setDark}
                follows={follows}
                toggleFollow={toggleFollow}
                isFollowing={isFollowing}
                shamcash={shamcash}
                setUser={setUser}
                myListings={myListings}
                favs={favs}
                onSignOut={loadListings}
                renderAdminMenu={(props) => <ProfileAdminMenuBoundary {...props} />}
              />
            }
          />
        }
      />

      <Route
        path="/following"
        element={<Protected element={<FollowingPage {...common} follows={follows} toggleFollow={toggleFollow} />} />}
      />

      <Route
        path="/my-listings"
        element={
          <Protected
            element={
              <MyListingsPage
                {...common}
                myListings={myListings}
                setMyListings={setMyListings}
                setDetail={setDetail}
                setDetailPrevPage={setDetailPrevPage}
                openDetail={openDetail}
              />
            }
          />
        }
      />

      <Route path="/login-history" element={<Protected element={<LoginHistoryPage {...common} />} />} />

      <Route path="/saved-searches" element={<Protected element={<SavedSearchesPage {...common} />} />} />

      <Route
        path="/map"
        element={
          <MapViewPage
            {...common}
            setDetail={setDetail}
            setDetailPrevPage={setDetailPrevPage}
            openDetail={openDetail}
            sbListings={sbListings}
          />
        }
      />

      <Route path="/neighborhoods" element={<NeighborhoodsPage {...common} />} />
      <Route path="/hotels" element={<HotelsPage {...common} />} />
      <Route path="/professionals" element={<ProfessionalsPage {...common} />} />
      <Route path="/professionals/:id" element={<ProfessionalDetailPage {...common} />} />

      <Route
        path="/notifications"
        element={
          <Protected
            element={
              <NotificationsPage
                {...common}
                setChat={setChat}
                setUnreadNotifs={setUnreadNotifs}
                setDetail={setDetail}
                setDetailPrevPage={setDetailPrevPage}
                openDetail={openDetail}
              />
            }
          />
        }
      />

      <Route path="/ad" element={<AdDetailPage {...common} ad={selectedAd} prevPage="home" setSeller={setSeller} />} />

      <Route path="/ad/:id" element={<AdDetailPage {...common} ad={selectedAd} prevPage="home" setSeller={setSeller} />} />

      <Route
        path="/settings"
        element={
          <Protected
            element={
              <SettingsPage
                {...common}
                dark={dark}
                setDark={setDark}
                setLang={setLang}
                shamcash={shamcash}
                setShamcash={updateShamcash}
                setUser={setUser}
              />
            }
          />
        }
      />

      <Route path="/help" element={<HelpPage {...common} />} />

      <Route path="/about" element={<AboutPage {...common} />} />

      <Route
        path="/admin/*"
        element={
          <Suspense fallback={<PageLoader />}>
            <AdminApp
              common={common}
              targetUser={targetUser}
              setDetail={setDetail}
              setDetailPrevPage={setDetailPrevPage}
              openDetail={openDetail}
              reloadListingsRef={reloadListingsRef}
            />
          </Suspense>
        }
      />

      {legacyAdminRedirects.map(({ from, to }) => (
        <Route key={from} path={from} element={<Navigate to={to} replace />} />
      ))}

      <Route path="/featured-ad" element={<FeaturedAdPage {...common} />} />
      <Route path="/blocked" element={<BlockedPage {...common} />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  );
}
