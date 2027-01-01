import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { C } from "../../shared/constants/colors.js";
import { cities } from "../../shared/utils/geo.js";
import { T } from "../../shared/utils/i18n.js";
import { IslamicPattern, Star, Wave } from "../../shared/components/icons.jsx";
import { ListingCard } from "../../shared/components/common/ListingCard.jsx";
import { AdCard } from "../../shared/components/common/AdCard.jsx";
import { StoryViewer, StoriesBar } from "../components/common/Stories.jsx";
import { LoadMoreButton } from "../../shared/components/common/LoadMoreButton.jsx";
import { AdvertiserTypeFilter } from "../../shared/components/common/AdvertiserTypeFilter.jsx";
import { FilterBar } from "../components/common/FilterBar.jsx";
import InstallCard from "../components/InstallCard.jsx";
import { ProfessionalCard, fetchProfessionals } from "../components/ProfessionalsDiwan.jsx";
import { AddStoryModal } from "../components/modals.jsx";
import { getCities, getDistricts as getDistrictsCache, getDistrictByName, getVillages } from "../services/geoCache.js";
import { applyListingFilters } from "../../shared/utils/listingFilters.js";
import { findOrCreateConversation, sendConversationText } from "../services/messaging.js";
import { fetchPropertyTypes, fetchPropertyFieldOptions, fetchAppSettings } from "../services/propertyService.js";
import { fetchActiveAds } from "../services/adService.js";
import { fetchUserSavedSearches, createSavedSearch, deleteSavedSearch } from "../services/savedSearchService.js";
import { getCurrentUserId } from "../services/authService.js";
import { incrementAdImpressions, fetchListingDetail } from "../services/listingService.js";
import { S } from "../../shared/styles/primitives.js";
import { formatListingTimeAgo } from "../../shared/utils/time.js";

function hasActiveFilterValue(value) {
  if (Array.isArray(value)) return value.length > 0;
  return value !== undefined && value !== null && value !== "" && value !== "الكل" && value !== "newest";
}

function filterLabelList(value) {
  if (Array.isArray(value)) return value.filter(Boolean).join(",");
  return value || "";
}

function getDbTypeFromActiveType(activeType) {
  if (activeType === "للبيع" || activeType === "sell") return "sell";
  if (activeType === "للإيجار" || activeType === "rent" || activeType === "lease" || activeType === "تأجير") return "rent";
  if (activeType === "want_buy" || activeType === "مطلوب شراء") return "want_buy";
  if (activeType === "want_rent" || activeType === "مطلوب للإيجار" || activeType === "مطلوب إيجار") return "want_rent";
  return null;
}

const normalizeFollowId = (item) => {
  if (!item) return null;
  if (typeof item === "string") return item;
  return item.seller_id || item.user_id || item.id || null;
};

const VIEWED_STORIES_TTL_MS = 24 * 60 * 60 * 1000;

const getViewedStoriesKey = (userId) => `viewedStories_${userId}`;


const normalizeStoryId = (value) => {
  if (value === null || value === undefined) return null;
  const normalized = String(value).trim();
  return normalized || null;
};

const getStoryCreatedAtMs = (storyLike) => {
  if (!storyLike) return 0;

  if (typeof storyLike.createdAt === "number") return storyLike.createdAt;
  if (typeof storyLike.created_at === "number") return storyLike.created_at;

  const createdAtValue = storyLike.createdAt || storyLike.created_at;
  if (typeof createdAtValue === "string") {
    const parsed = new Date(createdAtValue).getTime();
    if (!Number.isNaN(parsed)) return parsed;
  }

  return 0;
};

const getStoryOwnerId = (storyLike) => {
  if (!storyLike) return null;
  return normalizeStoryId(storyLike.ownerId || storyLike.owner_id || storyLike.userId || storyLike.user_id);
};

const getStoryExpiryMs = (storyLike) => {
  if (!storyLike) return null;

  if (typeof storyLike.expiresAt === "number") return storyLike.expiresAt;
  if (typeof storyLike.expires_at === "number") return storyLike.expires_at;

  const expiresAtValue = storyLike.expiresAt || storyLike.expires_at;
  if (typeof expiresAtValue === "string") {
    const parsed = new Date(expiresAtValue).getTime();
    if (!Number.isNaN(parsed)) return parsed;
  }

  const createdAtValue = getStoryCreatedAtMs(storyLike);
  if (createdAtValue > 0) return createdAtValue + VIEWED_STORIES_TTL_MS;

  return null;
};

const buildViewedUsersMap = (items = []) => {
  return items.reduce((acc, item) => {
    const ownerId = normalizeStoryId(item.ownerId);
    if (!ownerId) return acc;

    const current = acc[ownerId];
    if (!current || (item.storyCreatedAt || 0) >= (current.lastStoryAt || 0)) {
      acc[ownerId] = {
        lastStoryAt: item.storyCreatedAt || 0,
        expiresAt: item.expiresAt || 0,
        seenAt: item.seenAt || 0
      };
    }

    return acc;
  }, {});
};

const normalizeViewedStoriesPayload = (payload) => {
  const now = Date.now();

  if (Array.isArray(payload)) {
    return {
      items: payload
        .map(id => normalizeStoryId(id))
        .filter(Boolean)
        .map(id => ({
          id,
          ownerId: null,
          storyCreatedAt: 0,
          seenAt: now,
          expiresAt: now + VIEWED_STORIES_TTL_MS
        }))
    };
  }

  if (payload && typeof payload === "object") {
    const source = Array.isArray(payload.items) ? payload.items : [];

    return {
      items: source
        .map(item => {
          const id = normalizeStoryId(item?.id);
          if (!id) return null;

          const seenAt = typeof item.seenAt === "number" ? item.seenAt : now;
          const expiresAt = typeof item.expiresAt === "number"
            ? item.expiresAt
            : getStoryExpiryMs(item) || seenAt + VIEWED_STORIES_TTL_MS;

          return {
            id,
            ownerId: getStoryOwnerId(item),
            storyCreatedAt: typeof item.storyCreatedAt === "number"
              ? item.storyCreatedAt
              : getStoryCreatedAtMs(item),
            seenAt,
            expiresAt
          };
        })
        .filter(Boolean)
    };
  }

  return { items: [] };
};

const pruneViewedStoriesPayload = (payload) => {
  const now = Date.now();
  const normalized = normalizeViewedStoriesPayload(payload);

  return {
    items: normalized.items.filter(item => {
      if (typeof item.expiresAt === "number") return item.expiresAt > now;
      return now - item.seenAt < VIEWED_STORIES_TTL_MS;
    })
  };
};

const readViewedStoriesState = (userId) => {
  if (!userId) return { ids: [], users: {}, payload: { items: [] } };

  try {
    const raw = localStorage.getItem(getViewedStoriesKey(userId));
    const parsed = raw ? JSON.parse(raw) : { items: [] };
    const payload = pruneViewedStoriesPayload(parsed);

    return {
      ids: payload.items.map(item => item.id),
      users: buildViewedUsersMap(payload.items),
      payload
    };
  } catch {
    return { ids: [], users: {}, payload: { items: [] } };
  }
};

// حالة قائمة الرئيسية محفوظة خارج المكوّن حتى لا تضيع عند فتح إعلان
// والرجوع: الصفحة تُعاد تهيئتها عند كل تنقل، وبدون الحفظ تعود الفلاتر
// وعدد الإعلانات الظاهرة إلى البداية فلا يصل موضع التمرير المحفوظ إلى مكانه.
const homeListState = {
  visibleCount: 20,
  activeType: "الكل",
  activeCity: "الكل",
  activeDistrict: "الكل",
  activeVillage: "الكل",
  filters: {},
  listingSort: "newest"
};

function HomePage({
  setPage,
  setDetail,
  openDetail,
  setDetailPrevPage,
  setSeller,
  setSelectedAd,
  favs,
  toggleFav,
  follows = [],
  toggleFollow,
  isFollowing = () => false,
  DC,
  lang,
  dark,
  setDark,
  sbListings = [],
  hasMoreListings = true,
  loadMoreListings = () => {},
  loadListings = () => {},
  loadingMore = false,
  user,
  unreadNotifs = 0,
  setUnreadNotifs,
  showInstall = false,
  onInstall = () => {},
  onDismissInstall = () => {},
  isOffline = false
}) {
  const t = T[lang] || T["ar"];

  const [savedSearches, setSavedSearches] = useState([]);
  const [toastMsg, setToastMsg] = useState("");
  const [ads, setAds] = useState([]);
  const [homeProfessionals, setHomeProfessionals] = useState([]);
  const [homeProfessionalsLoaded, setHomeProfessionalsLoaded] = useState(false);
  const [adsInterval, setAdsInterval] = useState(10);
  const [adsSize, setAdsSize] = useState("normal");
  const [homeTypes, setHomeTypes] = useState([]);
  const [filterOpts, setFilterOpts] = useState({
    condition: [],
    finishing: [],
    heating: [],
    furnished: []
  });
  const [filterDistricts, setFilterDistricts] = useState([]);
  const [filterVillages, setFilterVillages] = useState([]);
  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [loadingVillages, setLoadingVillages] = useState(false);
  const [districtsError, setDistrictsError] = useState("");
  const [villagesError, setVillagesError] = useState("");
  const [activeSearchId, setActiveSearchId] = useState(null);
  const [cityOptions, setCityOptions] = useState(() => ["الكل", ...cities]);
  const [visibleCount, setVisibleCount] = useState(homeListState.visibleCount);
  const [listingSort, setListingSort] = useState(homeListState.listingSort);
  const [internalLoadingMore, setInternalLoadingMore] = useState(false);

  // Pull to Refresh
  const [ptrActive, setPtrActive] = useState(false);
  const [ptrY, setPtrY] = useState(0);
  const ptrRef = useRef({ startY: 0, pulling: false });
  const PTR_THRESHOLD = 70;

  // كشف متصفح فيسبوك
  const isFBBrowser = /FBAN|FBAV|FB_IAB/i.test(navigator.userAgent);
  const [cardSettings, setCardSettings] = useState(() => {
    try {
      const savedShowTimeAgo = localStorage.getItem("card_show_time_ago");
      return {
        showSellerName: false,
        showPriceOnContact: true,
        showTimeAgo: savedShowTimeAgo === "true"
      };
    } catch {
      return {
        showSellerName: false,
        showPriceOnContact: true,
        showTimeAgo: false
      };
    }
  });
  const [sbStories, setSbStories] = useState([]);
  const [viewingStories, setViewingStories] = useState(null);
  const [viewedStoryIds, setViewedStoryIds] = useState([]);
  const [viewedUsersMap, setViewedUsersMap] = useState({});
  const [showAddStory, setShowAddStory] = useState(false);
  const [activeType, setActiveType] = useState(homeListState.activeType);
  const [activeCity, setActiveCity] = useState(homeListState.activeCity);
  const [activeDistrict, setActiveDistrict] = useState(homeListState.activeDistrict);
  const [activeVillage, setActiveVillage] = useState(homeListState.activeVillage);
  const [activeSheet, setActiveSheet] = useState(null);
  const [filters, setFilters] = useState(homeListState.filters);

  const followIdsSet = useMemo(() => {
    return new Set((follows || []).map(normalizeFollowId).filter(Boolean));
  }, [follows]);

  const sx = {
    s1: DC => ({
      background: DC.bg,
      minHeight: "100vh",
      paddingBottom: 80
    }),
    s2: DC => ({
      background: DC.isDark ? "linear-gradient(160deg,#16241B,#1E3327)" : DC.primary,
      padding: "48px 20px 50px",
      position: "relative",
      overflow: "hidden"
    }),
    s3: {
      position: "absolute",
      top: 20,
      left: 20,
      opacity: 0.3
    },
    s4: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 18
    },
    s5: {
      fontSize: 11,
      color: "rgba(255,255,255,0.68)",
      letterSpacing: 1,
      marginBottom: 2
    },
    s6: DC => ({
      fontSize: 26,
      fontWeight: 900,
      color: DC.isDark ? DC.text : "#FFFFFF"
    }),
    s7: DC => ({
      color: DC.gold2
    }),
    s8: {
      position: "relative",
      width: 36,
      height: 36,
      borderRadius: "50%",
      background: "rgba(255,255,255,0.12)",
      border: "none",
      fontSize: 16,
      cursor: "pointer"
    },
    s9: {
      position: "absolute",
      top: 2,
      right: 2,
      width: 16,
      height: 16,
      borderRadius: "50%",
      background: "#EF4444",
      border: "1.5px solid white",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: 9,
      color: "white",
      fontWeight: 900
    },
    s10: {
      position: "relative",
      width: 36,
      height: 36,
      borderRadius: "50%",
      background: "rgba(255,255,255,0.12)",
      border: "none",
      fontSize: 16,
      cursor: "pointer"
    },
    s11: DC => ({
      position: "absolute",
      top: 4,
      right: 4,
      width: 8,
      height: 8,
      borderRadius: "50%",
      background: "#EF4444",
      border: "1.5px solid " + (DC.isDark ? "#1E3327" : DC.primary)
    }),
    s12: {
      width: 36,
      height: 36,
      borderRadius: "50%",
      background: "rgba(255,255,255,0.12)",
      border: "none",
      fontSize: 16,
      cursor: "pointer"
    },
    s13: {
      width: 44,
      height: 44,
      borderRadius: 12,
      background: "rgba(255,255,255,0.15)",
      border: "none",
      fontSize: 20,
      cursor: "pointer",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0
    },
    s14: DC => ({
      flex: 1,
      background: DC.white,
      border: DC.isDark ? "1px solid " + DC.border : "none",
      borderRadius: 12,
      padding: "11px 14px",
      display: "flex",
      alignItems: "center",
      gap: 8,
      cursor: "pointer",
      boxShadow: "0 4px 20px rgba(0,0,0,0.2)"
    }),
    s15: DC => ({
      fontSize: 16,
      color: DC.text3
    }),
    s16: DC => ({
      fontSize: 13,
      color: DC.text3,
      flex: 1
    }),
    s17: {
      display: "flex",
      alignItems: "center",
      gap: 6
    },
    s18: (filters, DC) => ({
      fontSize: 11,
      color: filters._newOnly ? "#fff" : DC.primary,
      background: filters._newOnly ? DC.primaryStrong : "none",
      border: "none",
      borderRadius: 20,
      padding: filters._newOnly ? "4px 10px" : "0",
      cursor: "pointer",
      fontFamily: "inherit",
      fontWeight: 700,
      display: "flex",
      alignItems: "center",
      gap: 4,
      transition: "all 0.2s"
    }),
    s19: {
      padding: "14px 14px 0"
    },
    s20: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 12
    },
    s21: {
      display: "flex",
      alignItems: "center",
      gap: 8
    },
    s22: DC => ({
      fontSize: 15,
      fontWeight: 800,
      color: DC.text
    }),
    s23: DC => ({
      fontSize: 12,
      color: DC.text3
    }),
    s24: DC => ({
      textAlign: "center",
      padding: "40px 20px",
      color: DC.text3
    }),
    s25: DC => ({
      fontSize: 15,
      fontWeight: 700,
      marginTop: 10,
      color: DC.text
    }),
    s26: DC => ({
      fontSize: 12,
      color: DC.text3,
      marginTop: 6,
      lineHeight: 1.7
    }),
    s27: DC => ({
      fontSize: 15,
      fontWeight: 700,
      marginTop: 10,
      color: DC.text
    }),
    s28: {
      fontSize: 15,
      fontWeight: 700,
      marginTop: 10
    },
    s29: DC => ({
      marginTop: 12,
      padding: "9px 22px",
      background: DC.primaryStrong,
      color: "white",
      border: "none",
      borderRadius: 9,
      fontSize: 13,
      fontWeight: 700,
      fontFamily: "Tajawal,sans-serif",
      cursor: "pointer"
    })
  };

  useEffect(() => {
    fetchPropertyTypes().then(data => {
      if (data?.length) setHomeTypes(data);
    });

    fetchPropertyFieldOptions(["condition", "finishing", "heating", "furnished"]).then(data => {
      if (!data?.length) return;

      const opts = {
        condition: [],
        finishing: [],
        heating: [],
        furnished: []
      };

      data.forEach(f => {
        const key = f.field_key;
        if (opts[key] !== undefined && Array.isArray(f.options)) {
          f.options.forEach(o => {
            if (!opts[key].includes(o)) opts[key].push(o);
          });
        }
      });

      setFilterOpts(opts);
    });
  }, []);

  useEffect(() => {
    fetchAppSettings([
      "ads_enabled",
      "ads_interval",
      "ads_card_size",
      "card_show_seller_name",
      "card_show_price_on_contact",
      "card_show_time_ago"
    ]).then(map => {
      const nextCardSettings = {
        showSellerName: map.card_show_seller_name !== "false",
        showPriceOnContact: map.card_show_price_on_contact !== "false",
        showTimeAgo: map.card_show_time_ago !== "false"
      };

      setCardSettings(nextCardSettings);

      try {
        localStorage.setItem("card_show_time_ago", nextCardSettings.showTimeAgo ? "true" : "false");
      } catch {}

      if (map.ads_enabled === "false") return;
      if (map.ads_interval) setAdsInterval(Number(map.ads_interval) || 10);
      if (map.ads_card_size) setAdsSize(map.ads_card_size);

      fetchActiveAds().then(adsData => {
        if (adsData?.length) setAds(adsData);
      });
    });
  }, []);

  useEffect(() => {
    getCities().then(data => {
      if (data?.length) setCityOptions(["الكل", ...data.map(c => c.name)]);
    });
  }, []);

  useEffect(() => {
    if (!user?.id) return;

    fetchUserSavedSearches(user.id).then(data => {
      if (data?.length) setSavedSearches((data || []).slice(0, 10));
    });
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) {
      setViewedStoryIds([]);
      setViewedUsersMap({});
      return;
    }

    const current = readViewedStoriesState(user.id);

    setViewedStoryIds(current.ids);
    setViewedUsersMap(current.users);

    try {
      localStorage.setItem(getViewedStoriesKey(user.id), JSON.stringify(current.payload));
    } catch {}

    if (current.ids.length) return;

    try {
      const legacyRaw = localStorage.getItem("viewedStories");
      const legacyParsed = legacyRaw ? JSON.parse(legacyRaw) : [];
      const legacyPayload = pruneViewedStoriesPayload(legacyParsed);
      const legacyIds = legacyPayload.items.map(item => item.id);

      setViewedStoryIds(legacyIds);
      setViewedUsersMap(buildViewedUsersMap(legacyPayload.items));

      if (legacyIds.length) {
        localStorage.setItem(getViewedStoriesKey(user.id), JSON.stringify(legacyPayload));
      }
    } catch {
      setViewedStoryIds([]);
      setViewedUsersMap({});
    }
  }, [user?.id]);

  useEffect(() => {
    if (activeCity === "الكل") {
      setFilterDistricts([]);
      setFilterVillages([]);
      setLoadingDistricts(false);
      setLoadingVillages(false);
      return;
    }

    setFilterDistricts([]);
    setFilterVillages([]);
    // لا نمسح الحي هنا: مسحه عند تغيير المدينة يدوياً يتم في FilterBar،
    // ومسحه في الأثر كان يضيّع حي البحث المحفوظ والحي المستعاد عند الرجوع.
    setLoadingDistricts(true);
    setDistrictsError("");

    getDistrictsCache(activeCity).then(data => {
      setFilterDistricts(data);
      setDistrictsError(data?.length ? "" : "لا توجد أحياء مسجّلة لهذه المدينة");
      setLoadingDistricts(false);
    }).catch(() => {
      setFilterDistricts([]);
      setLoadingDistricts(false);
      setDistrictsError("خطأ في الاتصال");
    });
  }, [activeCity]);

  useEffect(() => {
    if (activeDistrict === "الكل") {
      setFilterVillages([]);
      setLoadingVillages(false);
      setVillagesError("");
      return;
    }

    setFilterVillages([]);
    setLoadingVillages(true);
    setVillagesError("");

    const localDistrict = filterDistricts.find(d => d.name === activeDistrict);

    const loadVillages = districtId => {
      getVillages(districtId).then(data => {
        setFilterVillages(data);
        setLoadingVillages(false);
      }).catch(() => {
        setVillagesError("تعذّر جلب القرى");
        setLoadingVillages(false);
      });
    };

    if (localDistrict?.id) {
      loadVillages(localDistrict.id);
      return;
    }

    getDistrictByName(activeDistrict, activeCity).then(dist => {
      loadVillages(dist?.id || null);
    });
  }, [activeCity, activeDistrict, filterDistricts]);

  const isFirstVisibleReset = useRef(true);

  useEffect(() => {
    // أول تشغيل بعد إعادة تهيئة الصفحة: لا نمسح العدد المستعاد.
    if (isFirstVisibleReset.current) {
      isFirstVisibleReset.current = false;
      return;
    }
    setVisibleCount(20);
  }, [activeType, activeCity, activeDistrict, activeVillage, filters]);

  // مزامنة حالة القائمة إلى الحفظ الخارجي لاستعادتها عند الرجوع من إعلان.
  useEffect(() => {
    Object.assign(homeListState, {
      visibleCount,
      activeType,
      activeCity,
      activeDistrict,
      activeVillage,
      filters,
      listingSort
    });
  }, [visibleCount, activeType, activeCity, activeDistrict, activeVillage, filters, listingSort]);

  const serverFilters = useMemo(() => ({
    activeType,
    activeCity,
    activeDistrict,
    activeVillage,
    filters
  }), [activeType, activeCity, activeDistrict, activeVillage, filters]);

  const loadListingsRef = useRef(loadListings);
  const loadMoreListingsRef = useRef(loadMoreListings);

  useEffect(() => {
    loadListingsRef.current = loadListings;
  }, [loadListings]);

  // Pull to Refresh logic
  useEffect(() => {
    const el = document.documentElement;

    const onTouchStart = (e) => {
      if (window.scrollY === 0) {
        ptrRef.current.startY = e.touches[0].clientY;
        ptrRef.current.pulling = true;
      }
    };

    const onTouchMove = (e) => {
      if (!ptrRef.current.pulling) return;
      const delta = e.touches[0].clientY - ptrRef.current.startY;
      if (delta > 0 && window.scrollY === 0) {
        setPtrY(Math.min(delta * 0.4, PTR_THRESHOLD));
      }
    };

    const onTouchEnd = () => {
      if (!ptrRef.current.pulling) return;
      ptrRef.current.pulling = false;
      if (ptrY >= PTR_THRESHOLD) {
        setPtrActive(true);
        setPtrY(0);
        Promise.resolve(loadListingsRef.current()).finally(() => {
          setPtrActive(false);
        });
      } else {
        setPtrY(0);
      }
    };

    document.addEventListener("touchstart", onTouchStart, { passive: true });
    document.addEventListener("touchmove", onTouchMove, { passive: true });
    document.addEventListener("touchend", onTouchEnd);
    return () => {
      document.removeEventListener("touchstart", onTouchStart);
      document.removeEventListener("touchmove", onTouchMove);
      document.removeEventListener("touchend", onTouchEnd);
    };
  }, [ptrY]);

  useEffect(() => {
    loadMoreListingsRef.current = loadMoreListings;
  }, [loadMoreListings]);

  const isFirstFilterRender = useRef(true);

  useEffect(() => {
    if (isFirstFilterRender.current) {
      isFirstFilterRender.current = false;
      return;
    }

    const fn = loadListingsRef.current;
    if (typeof fn !== "function") return;

    Promise.resolve(fn(true, serverFilters)).catch(err => {
      console.error("loadListings on filter change failed:", err);
    });
  }, [serverFilters]);

  const filtered = useMemo(() => applyListingFilters(sbListings, {
    activeType,
    activeCity,
    activeDistrict,
    activeVillage,
    filters
  }), [sbListings, activeType, activeCity, activeDistrict, activeVillage, filters]);

  const sortedFiltered = useMemo(() => {
    const items = [...filtered];
    const dateValue = item => {
      const value = item?.created_at || item?.createdAt || item?.time;
      const parsed = value ? new Date(value).getTime() : 0;
      return Number.isFinite(parsed) ? parsed : 0;
    };
    const areaValue = item => [item?.total_area, item?.land_area, item?.net_area, item?.build_area]
      .map(Number).find(v => Number.isFinite(v) && v > 0) || 0;
    if (listingSort === "oldest") return items.sort((a, b) => dateValue(a) - dateValue(b));
    if (listingSort === "price_asc") return items.sort((a, b) => Number(a?.price || 0) - Number(b?.price || 0));
    if (listingSort === "price_desc") return items.sort((a, b) => Number(b?.price || 0) - Number(a?.price || 0));
    if (listingSort === "area_desc") return items.sort((a, b) => areaValue(b) - areaValue(a));
    if (listingSort === "area_asc") return items.sort((a, b) => areaValue(a) - areaValue(b));
    return items.sort((a, b) => dateValue(b) - dateValue(a));
  }, [filtered, listingSort]);

  // «حِرفتي» فئة في الرئيسية: بطاقات المهنيين المعتمدين تظهر فقط عند
  // الضغط على مربعها، في القائمة نفسها، ولا تُخلط بالإعلانات أبداً.
  // فلاتر المدينة والحي الموجودة تصفّيها بمدينة/منطقة المهني؛ فلاتر
  // العقار (سعر/غرف/قرية لا اسم لها ببيانات المهني) لا تنطبق فتُتجاهل
  // ولا تفرغ القائمة عبثاً.
  const hirftiMode = !!filters._hirftiOnly;
  useEffect(() => { let on = true;
    if (!hirftiMode || homeProfessionalsLoaded) return;
    fetchProfessionals({ limit: 500 })
      .then(d => { if (on) setHomeProfessionals(d); })
      .catch(() => {})
      .finally(() => { if (on) setHomeProfessionalsLoaded(true); });
    return () => { on = false; };
  }, [hirftiMode, homeProfessionalsLoaded]);
  const homeProfessionalsVisible = useMemo(() => homeProfessionals.filter(p =>
    (activeCity === "الكل" || p.city === activeCity) &&
    (activeDistrict === "الكل" || p.district === activeDistrict)),
  [homeProfessionals, activeCity, activeDistrict]);

  const canLoadMoreHome = filtered.length > visibleCount || hasMoreListings;

  // فرز شريط الفلاتر وقائمة الترتيب الثانية حالة واحدة.
  useEffect(() => {
    if (filters.sortBy && filters.sortBy !== listingSort) setListingSort(filters.sortBy);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.sortBy]);

  const hasFilters =
    activeType !== "الكل" ||
    activeCity !== "الكل" ||
    activeDistrict !== "الكل" ||
    activeVillage !== "الكل" ||
    Object.values(filters).some(hasActiveFilterValue);

  const handleLoadMorePress = useCallback(async () => {
    if (loadingMore || internalLoadingMore) return;

    const nextTarget = visibleCount + 20;
    setVisibleCount(nextTarget);

    if (filtered.length >= nextTarget) return;
    if (!hasMoreListings) return;

    setInternalLoadingMore(true);

    try {
      const fn = loadMoreListingsRef.current;
      if (typeof fn === "function") {
        await Promise.resolve(fn(serverFilters));
      }
    } catch (err) {
      console.error("loadMoreListings with filters failed:", err);
    } finally {
      setInternalLoadingMore(false);
    }
  }, [
    visibleCount,
    loadingMore,
    internalLoadingMore,
    hasMoreListings,
    filtered.length,
    serverFilters
  ]);

  const openSheet = useCallback(name => setActiveSheet(s => s === name ? null : name), []);
  const closeSheet = useCallback(() => setActiveSheet(null), []);

  const markStoriesViewed = useCallback((storyEntries = [], ownerId = null) => {
    if (!user?.id || !Array.isArray(storyEntries) || !storyEntries.length) return;

    const now = Date.now();
    const currentState = readViewedStoriesState(user.id);
    const itemsMap = new Map(currentState.payload.items.map(item => [item.id, item]));

    storyEntries.forEach(entry => {
      const storyId = normalizeStoryId(typeof entry === "string" ? entry : entry?.id);
      if (!storyId) return;

      const resolvedOwnerId = normalizeStoryId(
        ownerId || (typeof entry === "object" ? getStoryOwnerId(entry) : null)
      );

      const storyCreatedAt = typeof entry === "string" ? 0 : getStoryCreatedAtMs(entry);
      const expiresAt = typeof entry === "string"
        ? now + VIEWED_STORIES_TTL_MS
        : getStoryExpiryMs(entry) || now + VIEWED_STORIES_TTL_MS;

      itemsMap.set(storyId, {
        id: storyId,
        ownerId: resolvedOwnerId,
        storyCreatedAt,
        seenAt: now,
        expiresAt
      });
    });

    const prunedPayload = pruneViewedStoriesPayload({
      items: Array.from(itemsMap.values())
    });

    const nextIds = prunedPayload.items.map(item => item.id);
    const nextUsers = buildViewedUsersMap(prunedPayload.items);

    try {
      localStorage.setItem(getViewedStoriesKey(user.id), JSON.stringify(prunedPayload));
    } catch {}

    setViewedStoryIds(prev => {
      if (prev.length === nextIds.length && prev.every(id => nextIds.includes(id))) {
        return prev;
      }

      return nextIds;
    });

    setViewedUsersMap(nextUsers);
  }, [user?.id]);

  const markStoryViewed = useCallback((storyEntry, storyUser = null) => {
    if (!storyEntry) return;

    const resolvedOwnerId = normalizeStoryId(storyUser?.id || getStoryOwnerId(storyEntry));

    markStoriesViewed([
      typeof storyEntry === "object"
        ? {
            ...storyEntry,
            ownerId: resolvedOwnerId
          }
        : storyEntry
    ], resolvedOwnerId);
  }, [markStoriesViewed]);

  const handleViewStory = useCallback(storyUser => {
    const src = Array.isArray(sbStories) ? sbStories.filter(Boolean) : [];
    const withStories = src.filter(u => u.stories?.length > 0);

    const ordered = [
      ...withStories.filter(u => u.isMe),
      ...withStories.filter(u => !u.isMe && followIdsSet.has(u.id)),
      ...withStories.filter(u => !u.isMe && !followIdsSet.has(u.id))
    ];

    if (!ordered.length) return;

    const selectedUser = ordered.find(u => u.id === storyUser.id);

    if (selectedUser && !selectedUser.isMe) {
      markStoriesViewed(
        (selectedUser.stories || []).map(story => ({ ...story, ownerId: selectedUser.id })),
        selectedUser.id
      );
    }

    const startIndex = ordered.findIndex(u => u.id === storyUser.id);

    setViewingStories({
      users: ordered,
      startIndex: Math.max(0, startIndex)
    });
  }, [sbStories, followIdsSet, markStoriesViewed]);

  const pendingStoryAuthorRef = useRef(null);
  useEffect(() => {
    const remember = authorId => {
      if (authorId) pendingStoryAuthorRef.current = String(authorId);
    };
    try {
      remember(new URLSearchParams(window.location.search).get("story_author"));
      remember(sessionStorage.getItem("tabu_open_story_author"));
    } catch {}
    const onOpenStory = event => remember(event?.detail?.authorId);
    window.addEventListener("tabu:open-story", onOpenStory);
    return () => window.removeEventListener("tabu:open-story", onOpenStory);
  }, []);

  useEffect(() => {
    const authorId = pendingStoryAuthorRef.current;
    if (!authorId || !sbStories.length) return;
    const author = sbStories.find(u => String(u.id) === String(authorId) && u.stories?.length);
    pendingStoryAuthorRef.current = null;
    try { sessionStorage.removeItem("tabu_open_story_author"); } catch {}
    if (author) handleViewStory(author);
  }, [sbStories, handleViewStory]);

  const handleAddStory = useCallback(() => {
    setTimeout(() => {
      if (window._reloadStories) window._reloadStories();
    }, 500);
  }, []);

  const showToast = msg => setToastMsg(msg);

  const saveSearch = useCallback(async () => {
    if (!user) {
      setPage("login");
      return;
    }

    const userId = await getCurrentUserId();

    if (!userId) {
      setPage("login");
      return;
    }

    const label = [
      activeCity !== "الكل" ? activeCity : null,
      activeDistrict !== "الكل" ? activeDistrict : null,
      activeType !== "الكل" ? activeType : null,
      filters.category && filters.category !== "الكل" ? filters.category : null,
      filters.minPrice || filters.maxPrice ? (filters.minPrice || "0") + "—" + (filters.maxPrice || "∞") : null,
      filters.minArea || filters.maxArea ? "مساحة " + (filters.minArea || "0") + "—" + (filters.maxArea || "∞") : null,
      hasActiveFilterValue(filters.floor) ? "طابق " + filterLabelList(filters.floor) : null,
      hasActiveFilterValue(filters.facing) ? "جهة " + filterLabelList(filters.facing) : null,
      filters.ownership && filters.ownership !== "الكل" ? filters.ownership : null
    ].filter(Boolean).join(" · ") || "بحث محفوظ";

    const { data: inserted, error } = await createSavedSearch({
      user_id: userId,
      query: label,
      city: activeCity !== "الكل" ? activeCity : null,
      district: activeDistrict !== "الكل" ? activeDistrict : null,
      type: activeType !== "الكل" ? getDbTypeFromActiveType(activeType) : null,
      category: filters.category && filters.category !== "الكل" ? filters.category : null,
      min_price: filters.minPrice || null,
      max_price: filters.maxPrice || null,
      min_area: filters.minArea || null,
      max_area: filters.maxArea || null,
      currency: filters.currency && filters.currency !== "الكل" ? filters.currency : null,
      floor: hasActiveFilterValue(filters.floor) ? filterLabelList(filters.floor) : null,
      facing: hasActiveFilterValue(filters.facing) ? filterLabelList(filters.facing) : null,
      ownership_type: filters.ownership && filters.ownership !== "الكل" ? filters.ownership : null,
      notif: true
    });

    if (!error) {
      setSavedSearches(p => [inserted || {
        id: Date.now(),
        query: label
      }, ...p]);

      showToast("🔔 تم حفظ البحث!");
    } else {
      console.error("saveSearch error:", error);

      const msg =
        error.code === "42501"
          ? "⚠️ خطأ صلاحيات (RLS) — تحقق من سياسات Supabase"
          : error.code === "23505"
            ? "⚠️ هذا البحث محفوظ مسبقاً"
            : "⚠️ خطأ: " + (error.message || error.code || "غير معروف");

      showToast(msg);
    }
  }, [user, activeCity, activeDistrict, activeType, filters, setPage, showToast]);

  const deleteSearch = useCallback(async id => {
    setSavedSearches(p => p.filter(s => s.id !== id));
    await deleteSavedSearch(id);
  }, []);

  const clearFilters = useCallback(() => {
    setActiveType("الكل");
    setActiveCity("الكل");
    setActiveDistrict("الكل");
    setActiveVillage("الكل");
    setFilters({});
    setListingSort("newest");
    closeSheet();
  }, [closeSheet]);

  return (
    <div style={sx.s1(DC)}>
      {/* بانر متصفح فيسبوك */}
      {isFBBrowser && (
        <div style={{
          position: "fixed", top: 0, left: 0, right: 0, zIndex: 99999,
          background: "#1877F2", color: "#fff",
          padding: "10px 14px", display: "flex", alignItems: "center",
          justifyContent: "space-between", gap: 10, direction: "rtl",
          boxShadow: "0 2px 10px rgba(0,0,0,0.2)", fontSize: 13,
        }}>
          <span style={{ flex: 1, lineHeight: 1.5 }}>
            🌐 لتسجيل الدخول افتح الموقع في متصفح Chrome أو Safari
          </span>
          <button
            onClick={() => {
              const url = "https://www.blabladar.com" + window.location.pathname;
              // Android intent fallback
              const isAndroid = /android/i.test(navigator.userAgent);
              if (isAndroid) {
                window.location.href = `intent://${url.replace("https://", "")}#Intent;scheme=https;package=com.android.chrome;end`;
              } else {
                window.open(url, "_blank");
              }
            }}
            style={{
              background: "#fff", color: "#1877F2", border: "none",
              borderRadius: 20, padding: "5px 12px", fontWeight: 800,
              fontSize: 12, cursor: "pointer", whiteSpace: "nowrap",
              fontFamily: "inherit",
            }}
          >
            افتح ↗
          </button>
        </div>
      )}

      {/* Pull to Refresh indicator */}
      {(ptrY > 0 || ptrActive) && (
        <div style={{
          position: "fixed", top: 0, left: 0, right: 0, zIndex: 9999,
          display: "flex", justifyContent: "center", alignItems: "center",
          height: ptrActive ? 48 : Math.max(ptrY * 0.7, 0),
          background: "transparent",
          transition: ptrActive ? "none" : "height 0.15s ease",
          pointerEvents: "none",
        }}>
          <div style={{
            width: 36, height: 36, borderRadius: "50%",
            background: DC.primaryStrong, color: "#fff",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 18, opacity: ptrActive ? 1 : Math.min(ptrY / PTR_THRESHOLD, 1),
            animation: ptrActive ? "ptr-spin 0.7s linear infinite" : "none",
          }}>
            {ptrActive ? "⟳" : "↓"}
          </div>
        </div>
      )}
      <div style={sx.s2(DC)}>
        <IslamicPattern opacity={0.1} color="#FFFFFF" />
        <div style={sx.s3}>
          <Star size={30} color={C.gold2} />
        </div>

        <div style={S.relZ1}>
          <div style={sx.s4}>
            <div>
              <div style={sx.s5}>تطبيق طابو أخضر العقاري</div>
              <div style={sx.s6(DC)}>
                طابو <span style={sx.s7(DC)}>أخضر</span>
              </div>
            </div>

            <div style={S.gap8}>
              <button onClick={() => setPage("notifications")} style={sx.s8}>
                🔔
                {unreadNotifs > 0 && (
                  <div style={sx.s9}>
                    {unreadNotifs > 9 ? "9+" : unreadNotifs}
                  </div>
                )}
              </button>

              <button onClick={() => setPage("favs")} style={sx.s10}>
                🤍
                {favs.length > 0 && <div style={sx.s11(DC)} />}
              </button>

              <button onClick={() => setDark(d => !d)} style={sx.s12}>
                {dark ? "☀️" : "🌙"}
              </button>
            </div>
          </div>

          <div style={S.gap8}>
            <button onClick={() => setPage("mapView")} style={sx.s13}>
              🗺️
            </button>

            <div onClick={() => setPage("search")} style={sx.s14(DC)}>
              <span style={sx.s15(DC)}>🔍</span>
              <span style={sx.s16(DC)}>بحث في الإعلانات...</span>
            </div>
          </div>
        </div>

        <Wave fill={DC.bg} />
      </div>

      <FilterBar
        DC={DC}
        user={user}
        activeType={activeType}
        setActiveType={v => { if (filters._hirftiOnly) setFilters(f => ({ ...f, _hirftiOnly: undefined })); setActiveType(v); }}
        activeCity={activeCity}
        setActiveCity={setActiveCity}
        activeDistrict={activeDistrict}
        setActiveDistrict={setActiveDistrict}
        activeVillage={activeVillage}
        setActiveVillage={setActiveVillage}
        filters={filters}
        setFilters={setFilters}
        activeSheet={activeSheet}
        setActiveSheet={setActiveSheet}
        savedSearches={savedSearches}
        setSavedSearches={setSavedSearches}
        filterOpts={filterOpts}
        homeTypes={homeTypes}
        filterDistricts={filterDistricts}
        filterVillages={filterVillages}
        loadingDistricts={loadingDistricts}
        loadingVillages={loadingVillages}
        districtsError={districtsError}
        villagesError={villagesError}
        cityOptions={cityOptions}
        hasFilters={hasFilters}
        saveSearch={saveSearch}
        clearFilters={clearFilters}
        resultCount={hirftiMode ? homeProfessionalsVisible.length : filtered.length}
        activeSearchId={activeSearchId}
        setActiveSearchId={setActiveSearchId}
        showQuickFilters={true}
        showHirftiSquare={true}
      />

      <div style={sx.s19}>
        <StoriesBar
          follows={follows}
          onView={handleViewStory}
          onAdd={() => setShowAddStory(true)}
          onProfile={u => {
            if (!u || !setSeller) return;

            setSeller({
              sellerId: u.id,
              sellerName: u.name,
              seller: u.name,
              user_id: u.id,
              prevPage: "home"
            });

            setPage("sellerProfile");
          }}
          viewedIds={viewedStoryIds}
          viewedUsers={viewedUsersMap}
          onViewed={markStoryViewed}
          onStoriesLoaded={setSbStories}
          DC={DC}
          user={user}
        />

        {viewingStories && (
          <StoryViewer
            startIndex={viewingStories.startIndex}
            users={viewingStories.users}
            onClose={() => {
              setViewingStories(null);
              if (window._reloadStories) window._reloadStories();
            }}
            onAddStory={() => {
              setViewingStories(null);
              setShowAddStory(true);
            }}
            DC={DC}
            onDelete={() => {
              setViewingStories(null);
              if (window._reloadStories) window._reloadStories();
            }}
            onViewProfile={u => {
              setViewingStories(null);

              setSeller({
                sellerId: u.id,
                sellerName: u.name,
                seller: u.name,
                user_id: u.id,
                prevPage: "home"
              });

              setPage("sellerProfile");
            }}
            onReply={async (storyUser, story, text) => {
              if (!user) return;

              const sellerId = storyUser.id;
              if (!sellerId || sellerId === user.id) return;

              try {
                const result = await findOrCreateConversation(user.id, sellerId);
                const conv = result?.conv;

                if (!conv?.id) return;

                const msg = `↩️ رد على حالتك:"${story.text.slice(0, 40)}${story.text.length > 40 ? "..." : ""}" — ${text}`;

                await sendConversationText({
                  conversationId: conv.id,
                  senderId: user.id,
                  receiverId: sellerId,
                  content: msg,
                  senderName: user.name
                });

                if (window._reloadConvs) window._reloadConvs();
              } catch (replyError) {
                alert(replyError?.message || "تعذر إرسال الرد");
              }
            }}
            onViewed={markStoryViewed}
            currentUserId={user?.id || null}
            onRequireLogin={() => {
              setViewingStories(null);
              setPage("login");
            }}
            onOpenListing={async listingId => {
              try {
                const data = await fetchListingDetail(listingId);
                if (data) {
                  setViewingStories(null);
                  openDetail(data, "home");
                }
              } catch {}
            }}
          />
        )}

        {showAddStory && (
          <AddStoryModal
            onClose={() => setShowAddStory(false)}
            onAdd={handleAddStory}
            DC={DC}
            user={user}
          />
        )}

        <div style={{ padding: "4px 12px 14px" }}>
        </div>

        <div style={sx.s20}>
          <div style={sx.s21}>
            <Star size={16} color={C.gold} />
            <span style={sx.s22(DC)}>{hirftiMode ? "حِرفتي — مهنيون معتمدون" : "أحدث الإعلانات"}</span>
          </div>

          {!hirftiMode && (
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
            <AdvertiserTypeFilter DC={DC} value={filters.advertiserType || "all"} onChange={key => setFilters(f => ({ ...f, advertiserType: key === "all" ? undefined : key }))} />
            <span style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
              <select
                aria-label="ترتيب الإعلانات"
                value={listingSort}
                onChange={event => { setListingSort(event.target.value); setFilters(f => ({ ...f, sortBy: event.target.value })); }}
                style={{
                  appearance: "none",
                  WebkitAppearance: "none",
                  border: "none",
                  borderRadius: 0,
                  background: "transparent",
                  color: DC.text,
                  fontFamily: "inherit",
                  fontSize: 12,
                  fontWeight: 700,
                  padding: "2px 13px 2px 0",
                  outline: "none",
                  maxWidth: 94,
                  cursor: "pointer"
                }}
              >
                <option style={{ fontFamily: "inherit" }} value="newest">الأحدث</option>
                <option style={{ fontFamily: "inherit" }} value="oldest">الأقدم</option>
                <option style={{ fontFamily: "inherit" }} value="price_asc">الأقل سعراً</option>
                <option style={{ fontFamily: "inherit" }} value="price_desc">الأعلى سعراً</option>
              </select>
              <span aria-hidden="true" style={{
                position: "absolute",
                right: 0,
                top: "50%",
                transform: "translateY(-35%)",
                width: 0,
                height: 0,
                borderLeft: "4px solid transparent",
                borderRight: "4px solid transparent",
                borderTop: "5px solid " + DC.text3,
                pointerEvents: "none"
              }} />
            </span>
          </div>)}
        </div>

        <InstallCard
          DC={DC}
          show={showInstall}
          onInstall={onInstall}
          onDismiss={onDismissInstall}
        />

        {hirftiMode ? (
          !homeProfessionalsLoaded ? (
            <div style={sx.s24(DC)}>
              <div style={S.font40}>⏳</div>
              <div style={sx.s27(DC)}>جارٍ تحميل المهنيين...</div>
            </div>
          ) : homeProfessionalsVisible.length === 0 ? (
            <div style={sx.s24(DC)}>
              <div style={S.font40}>🪪</div>
              <div style={sx.s28}>
                {homeProfessionals.length
                  ? "لا مهنيين معتمدين في هذه المنطقة بعد"
                  : "لا مهنيين معتمدين بعد"}
              </div>
            </div>
          ) : homeProfessionalsVisible.map(p => (
            <div key={p.id} style={{ marginBottom: 12 }}>
              <ProfessionalCard DC={DC} p={p} />
            </div>
          ))
        ) : sortedFiltered.slice(0, visibleCount).map((item, index) => (
          <React.Fragment key={item.id}>
            <ListingCard
              item={{
                ...item,
                timeAgo: cardSettings?.showTimeAgo === true
                  ? item.timeAgo || formatListingTimeAgo(item.created_at)
                  : ""
              }}
              onPress={i => {
                openDetail(i, "home");
              }}
              favs={favs}
              toggleFav={toggleFav}
              DC={DC}
              highlightViewed
              cardSettings={cardSettings || {
                showSellerName: false,
                showPriceOnContact: true,
                showTimeAgo: false
              }}
            />

            {ads.length > 0 && (index + 1) % adsInterval === 0 && (() => {
              const currentAd = ads[Math.floor((index + 1) / adsInterval - 1) % ads.length];

              return (
                <AdCard
                  key={"ad-" + index}
                  ad={currentAd}
                  size={currentAd?.card_size || adsSize}
                  onImpression={incrementAdImpressions}
                  onPress={a => {
                    setSelectedAd(a);
                    setPage("adDetail");
                  }}
                  DC={DC}
                />
              );
            })()}
          </React.Fragment>
        ))}

        {!hirftiMode && (
        <LoadMoreButton
          hasMore={canLoadMoreHome}
          loading={loadingMore || internalLoadingMore}
          onPress={handleLoadMorePress}
        />)}

        {!hirftiMode && filtered.length > 0 && !canLoadMoreHome && (
          <div style={{ textAlign: "center", padding: "16px 0", color: DC.text3, fontSize: 13, fontWeight: 700 }}>
            انتهت النتائج
          </div>
        )}

        {!hirftiMode && filtered.length === 0 && (
          <div style={sx.s24(DC)}>
            {sbListings.length === 0 ? (
              isOffline ? (
                <>
                  <div style={S.font48}>📵</div>
                  <div style={sx.s25(DC)}>أنت غير متصل</div>
                  <div style={sx.s26(DC)}>
                    لا توجد إعلانات محفوظة للعرض أوفلاين
                    <br />
                    افتح الإعلانات مرة وأنت متصل لتظهر هنا
                  </div>
                </>
              ) : (
                <>
                  <div style={S.font40}>⏳</div>
                  <div style={sx.s27(DC)}>جاري تحميل الإعلانات...</div>
                </>
              )
            ) : (
              <>
                <div style={S.font40}>🔍</div>
                <div style={sx.s28}>لا توجد نتائج</div>
                <button onClick={clearFilters} style={sx.s29(DC)}>
                  مسح الفلاتر
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// PTR spinner animation
if (typeof document !== "undefined") {
  const styleId = "ptr-spin-style";
  if (!document.getElementById(styleId)) {
    const s = document.createElement("style");
    s.id = styleId;
    s.textContent = "@keyframes ptr-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }";
    document.head.appendChild(s);
  }
}

export default HomePage;
