import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { C } from "../../shared/constants/colors.js";
import { ImageGallery } from "../../shared/components/common/ImageGallery.jsx";
import { formatListingPrice, buildWhatsAppShareUrl } from "../../shared/utils/listingFormatters.js";
import { RatingModal, ReportModal, ShareModal } from "../components/modals.jsx";
import { QASection } from "../components/engagement.jsx";
import { getDetailCache, setDetailCache, warmListingImages } from "../../shared/utils/cache.js";
import { ensureLeafletLoaded } from "../../shared/utils/leafletLoader.js";
import { reportStorageKey } from "../../shared/utils/detailMap.js";
import { resolveListingMapMeta } from "../../shared/utils/mapLocation.js";
import { getAllGeoCoords } from "../services/geoCache.js";
import { createPriceMarkerIcon, createApproxLabelIcon, createPulseIcon } from "../../shared/utils/mapMarkers.js";
import { fetchListingDetail, incrementListingViews, incrementPhoneClicks, incrementWhatsappClicks, countActiveListingsByPhone } from "../services/listingService.js";
import { findOrCreateConversationForListing } from "../services/messaging.js";
import { S } from "../../shared/styles/primitives.js";
import { trackPropertyView, trackContactClick } from "../../shared/services/metaPixel.js";
import { getAppSettings } from "../../shared/services/appConfigService.js";
import { markListingViewed } from "../../shared/utils/viewedListings.js";

import { DS, getDetailStyles } from "./DetailPage.styles.js";
import DetailInfoTab from "./DetailInfoTab.jsx";
import WantMatchSection from "../components/WantMatchSection.jsx";
import SmartAlertButton from "../components/SmartAlertButton.jsx";
import PriceAnalysisSection from "../components/PriceAnalysisSection.jsx";
import { CraftsmenSection } from "../components/ProfessionalsDiwan.jsx";
import { formatPricePerMeterBadge } from "../../shared/utils/priceAnalysis.js";
import { resolveSellerDisplay } from "../../shared/utils/sellerDisplay.js";


function isExpiredListing(item) {
  if (!item?.expires_at) return false;
  return String(item.expires_at).slice(0, 10) < new Date().toISOString().slice(0, 10);
}

function resolveFacebookContact(item, isAdminViewer = false) {
  let extra = item?.extra_fields || {};
  if (typeof extra === "string") {
    try { extra = JSON.parse(extra); } catch { extra = {}; }
  }

  const candidates = [
    { type: "messenger", url: extra?.messenger_url || extra?.facebook_messenger_url },
    // روابط المجموعة والمنشور والتعليق والبروفايل للأدمن فقط.
    ...(isAdminViewer ? [
      { type: "comment", url: extra?.comment_url },
      { type: "post", url: extra?.post_url },
      { type: "profile", url: extra?.profile_url || extra?.facebook_profile_url }
    ] : [])
  ];

  for (const candidate of candidates) {
    const url = String(candidate.url || "").trim();
    if (url) return { ...candidate, url };
  }

  const id = String(item?.messenger_id || "").trim();
  if (!id) return null;

  if (/^https?:\/\//i.test(id)) {
    let type = "profile";
    try {
      const parsed = new URL(id);
      if (parsed.hostname.includes("m.me") || parsed.hostname.includes("messenger.com") ||
          /\/messages\//i.test(parsed.pathname)) type = "messenger";
      else if (/\/posts\/|\/permalink\.php|\/videos\//i.test(parsed.pathname)) type = "post";
    } catch {}
    return { type, url: id };
  }

  // Numeric Facebook IDs identify profiles; a username in messenger_id is treated as a Messenger recipient.
  return /^\d+$/.test(id)
    ? { type: "profile", url: `https://www.facebook.com/${id}` }
    : { type: "messenger", url: `https://m.me/${encodeURIComponent(id)}` };
}

function facebookContactLabel(type) {
  return ({
    messenger: "مراسلة عبر Messenger",
    profile: "عرض بروفايل Facebook",
    comment: "عرض التعليق على Facebook",
    post: "عرض المنشور على Facebook"
  })[type] || "فتح على Facebook";
}

function toWhatsAppNumber(value) {
  let n = String(value || "").trim();

  n = n.replace(/[^\d+]/g, "");
  if (n.startsWith("+")) n = n.slice(1);
  n = n.replace(/\D/g, "");

  if (n.startsWith("00")) n = n.slice(2);
  // Some Syrian numbers were saved with an accidental +30 prefix.
  // If the remainder is exactly a valid Syrian mobile national number, restore +963.
  if (n.startsWith("30") && /^9\d{8}$/.test(n.slice(2))) return "963" + n.slice(2);
  if (n.startsWith("963")) {
    const national = n.slice(3).replace(/^0/, "");
    if (/^9\d{8}$/.test(national)) return "963" + national;
    return n;
  }
  if (n.startsWith("09")) return "963" + n.slice(1);
  if (n.startsWith("9") && n.length === 9) return "963" + n;

  return n;
}

function DetailPage({
  item: itemProp,
  setPage,
  prevPage = "home",
  setChat,
  favs,
  toggleFav,
  setSeller,
  follows = [],
  toggleFollow,
  isFollowing = () => false,
  DC: DCProp,
  user,
  cacheDetail
}) {
  const DC = DCProp || C;
  const sx = getDetailStyles(DC);
  const { id: urlId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [item, setItem] = React.useState(itemProp);
  const [fetchError, setFetchError] = React.useState(false);
  const [fromCache, setFromCache] = React.useState(false);
  const [isOffline, setIsOffline] = React.useState(!navigator.onLine);
  const [showCacheBanner, setShowCacheBanner] = React.useState(false);

  React.useEffect(() => {
    if (isOffline || fromCache) {
      const t = setTimeout(() => setShowCacheBanner(true), 1000);
      return () => clearTimeout(t);
    } else {
      setShowCacheBanner(false);
    }
  }, [isOffline, fromCache]);

  React.useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    if (itemProp?.id) {
      sessionStorage.setItem("lastDetailId", String(itemProp.id));
    }
    // أي إعلان يُفتح فعلاً (من قائمة أو رابط مباشر أو عرض مطابق)
    // يصبح «تمت مشاهدته» فتتميّز بطاقته عند الرجوع إلى القوائم.
    const openedId = urlId || itemProp?.id;
    if (openedId) markListingViewed(openedId);
  }, [itemProp?.id, urlId]);

  useEffect(() => {
    const isOwnerOrAdminPreviewEarly =
      prevPage === "myListings" || prevPage === "my-listings" || prevPage === "owner" ||
      prevPage === "admin" || prevPage === "pending" ||
      user?.role === "admin" || user?.isAdmin === true ||
      (itemProp?.user_id && user?.id && itemProp.user_id === user.id) ||
      (itemProp?.sellerId && user?.id && itemProp.sellerId === user.id);
    // المنتهي لا يظهر للعامة حتى من نسخة محفوظة أو تمرير مباشر.
    if (!isOwnerOrAdminPreviewEarly && isExpiredListing(itemProp)) {
      setItem(null);
      setFetchError(true);
      return;
    }
    if (itemProp?._skipFetch) {
      setItem(itemProp);
      setFetchError(false);
      setFromCache(false);
      warmListingImages(itemProp);
      // العرض فوري من القائمة، لكن البائع قد تغيّر بعد مطالبة المعلن
      // بإعلانه أو تعديل اسمه/صورته. حدّث التفاصيل في الخلفية حتى لا
      // تبقى كبسولة البائع باسم المستورد أو بصورة قديمة.
      let cancelled = false;
      if (navigator.onLine && itemProp.id) {
        fetchListingDetail(itemProp.id, { publicOnly: !isOwnerOrAdminPreviewEarly })
          .then(mapped => {
            if (cancelled || !mapped || String(mapped.id) !== String(itemProp.id)) return;
            if (!isOwnerOrAdminPreviewEarly && isExpiredListing(mapped)) return;
            setItem(mapped);
            setDetailCache(mapped);
            warmListingImages(mapped);
            if (cacheDetail) cacheDetail(mapped);
          })
          .catch(() => {});
      } else {
        setDetailCache(itemProp);
      }
      return () => { cancelled = true; };
    }

    const id = urlId || (itemProp ? sessionStorage.getItem("lastDetailId") : null);

    if (!id || !Number.isFinite(Number(id))) {
      setFetchError(true);
      return;
    }

    const cached = getDetailCache(id, {
      allowStale: true
    });

    if (cached && (isOwnerOrAdminPreviewEarly || !isExpiredListing(cached))) {
      setItem(cached);
      setFromCache(true);
    }

    if (!navigator.onLine) {
      if (!cached) setFetchError(true);
      return;
    }

    const timer = setTimeout(() => {
      const c = getDetailCache(id, {
        allowStale: true
      });

      if (c && (isOwnerOrAdminPreviewEarly || !isExpiredListing(c))) {
        setItem(c);
        setFromCache(true);
      } else {
        setFetchError(true);
      }
    }, 16000);

    const isOwnerOrAdminPreview =
      prevPage === "myListings" ||
      prevPage === "my-listings" ||
      prevPage === "owner" ||
      prevPage === "admin" ||
      prevPage === "pending" ||
      user?.role === "admin" ||
      user?.isAdmin === true ||
      (itemProp?.user_id && user?.id && itemProp.user_id === user.id) ||
      (itemProp?.sellerId && user?.id && itemProp.sellerId === user.id);

    const tryFetch = () => {
      fetchListingDetail(id, { publicOnly: !isOwnerOrAdminPreview })
        .then((mapped) => {
          clearTimeout(timer);

          if (!mapped) {
            const c = getDetailCache(id, {
              allowStale: true
            });

            if (c && (isOwnerOrAdminPreviewEarly || !isExpiredListing(c))) {
              setItem(c);
              setFromCache(true);
            } else {
              setFetchError(true);
            }

            return;
          }

          setItem(mapped);
          setFromCache(false);
          setDetailCache(mapped);
          warmListingImages(mapped);

          if (cacheDetail) cacheDetail(mapped);
        })
        .catch(() => {
          clearTimeout(timer);

          const c = getDetailCache(id, {
            allowStale: true
          });

          if (c) {
            setItem(c);
            setFromCache(true);
          } else {
            setFetchError(true);
          }
        });
    };

    tryFetch();

    return () => clearTimeout(timer);
  }, [itemProp, urlId, prevPage, user?.id, user?.role, user?.isAdmin]);

  const [tab, setTab] = useState("details");
  const [showReport, setShowReport] = useState(false);
  const [hasReported, setHasReported] = useState(false);
  const [showRating, setShowRating] = useState(false);
  const [activePhone, setActivePhone] = useState(0);
  const [contactNumbersEnabled, setContactNumbersEnabled] = useState(true);
  const [wantMatchEnabled, setWantMatchEnabled] = useState(true);
  const [supplyMatchEnabled, setSupplyMatchEnabled] = useState(true);
  const [contactSettingsLoaded, setContactSettingsLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getAppSettings().then(settings => {
      if (cancelled) return;
      setContactNumbersEnabled(String(settings?.contact_numbers_login_required ?? "true") === "true");
      setWantMatchEnabled(String(settings?.want_match_section_enabled ?? "true") !== "false");
      setSupplyMatchEnabled(String(settings?.supply_match_section_enabled ?? "true") !== "false");
      setContactSettingsLoaded(true);
    }).catch(() => {
      if (!cancelled) { setContactNumbersEnabled(true); setContactSettingsLoaded(true); }
    });
    return () => { cancelled = true; };
  }, []);

  const canSeeContactNumbers = contactNumbersEnabled && !!user?.id;
  const [phoneAdCount, setPhoneAdCount] = useState(null);
  useEffect(() => {
    const selectedPhone = activePhone === 1 && item?.phone2 ? item.phone2 : activePhone === 0 ? item?.phone : null;
    if (!selectedPhone) {
      setPhoneAdCount(null);
      return;
    }

    let cancelled = false;
    setPhoneAdCount(null);
    countActiveListingsByPhone(selectedPhone)
      .then(count => {
        if (!cancelled) setPhoneAdCount(count);
      })
      .catch(() => {
        if (!cancelled) setPhoneAdCount(null);
      });

    return () => {
      cancelled = true;
    };
  }, [item?.phone, item?.phone2, activePhone]);

  const [viewCount, setViewCount] = useState(0);
  const [refreshingViews, setRefreshingViews] = useState(false);
  const trackedMetaViewRef = useRef(null);

  const [geoCoords, setGeoCoords] = useState({
    districts: {},
    villages: {}
  });

  const isFaved = favs?.includes(item?.id);

  useEffect(() => {
    if (item?.views != null)
      setViewCount(prev => Math.max(prev, item.views));
  }, [item?.views]);

  useEffect(() => {
    if (!item?.id || trackedMetaViewRef.current === item.id) return;

    trackedMetaViewRef.current = item.id;
    trackPropertyView(item);
  }, [item?.id]);

  useEffect(() => {
    if (!user?.id || !item?.id) {
      setHasReported(false);
      return;
    }

    try {
      setHasReported(localStorage.getItem(reportStorageKey(user.id, "listing", item.id)) === "1");
    } catch {
      setHasReported(false);
    }
  }, [user?.id, item?.id]);

  const miniMapRef = useRef(null);
  const miniMapInst = useRef(null);
  const scrollRef = useRef(null);
  const tabsRef = useRef(null);
  const qaRef = useRef(null);
  const [showShare, setShowShare] = useState(false);
  const shareClickTimerRef = useRef(null);

  // نقرة واحدة: مشاركة واتساب مباشرة. نقرتان: نافذة المشاركة.
  // مهلة 280ms لكشف النقرة الثانية قبل تنفيذ الأولى.
  function handleShareClick() {
    if (shareClickTimerRef.current) {
      clearTimeout(shareClickTimerRef.current);
      shareClickTimerRef.current = null;
      setShowShare(true);
      return;
    }
    shareClickTimerRef.current = setTimeout(() => {
      shareClickTimerRef.current = null;
      const url = buildWhatsAppShareUrl(item);
      // الفتح بعد مهلة قد يحجبه مانع النوافذ في بعض المتصفحات؛
      // بلا noopener نستطيع كشف الحجب (null) والرجوع للتنقّل في نفس التبويب.
      const win = window.open(url, "_blank");
      if (win) {
        try { win.opener = null; } catch { /* تجاهل */ }
      } else {
        window.location.href = url;
      }
    }, 280);
  }

  // إلغاء نقرة معلّقة عند تغيّر الإعلان أو مغادرة الصفحة
  useEffect(() => () => {
    if (shareClickTimerRef.current) {
      clearTimeout(shareClickTimerRef.current);
      shareClickTimerRef.current = null;
    }
  }, [item?.id]);

  useEffect(() => {
    if (item?._scrollToQA) {
      setTab("qa");

      setTimeout(() => {
        qaRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
      }, 500);
    }
  }, [item?._scrollToQA]);

  function scrollTabsToTop() {
    const tabs = tabsRef.current;
    if (!tabs) return;

    tabs.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  function handleTabPress(nextTab) {
    setTab(nextTab);
    window.setTimeout(scrollTabsToTop, 60);
  }

  useEffect(() => {
    let cancelled = false;

    getAllGeoCoords()
      .then((data) => {
        if (!cancelled) {
          setGeoCoords(
            data || {
              districts: {},
              villages: {}
            }
          );
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!item?.id) return;

    // الكاش مخصص للعرض السريع فقط.
    // لا نزيد المشاهدات اعتمادًا على نسخة الكاش حتى لا يُرسل رقم views قديم.
    if (fromCache) return;

    const viewKey = "viewed_" + item.id;
    const lastView = Number(localStorage.getItem(viewKey) || 0);
    const now = Date.now();

    if (lastView && now - lastView < 60 * 1000) return;

    const baseViews = Number(item?.views || 0);

    incrementListingViews(item.id, baseViews)
      .then((nextViews) => {
        if (nextViews === null) return;
        setViewCount(nextViews);
        localStorage.setItem(viewKey, String(now));
        // حدّث الكاش بالقيمة الجديدة بعد الاعتماد على نسخة حديثة لا على الكاش القديم.
        if (item) setDetailCache({ ...item, views: nextViews });
      })
      .catch(() => {});
  }, [item?.id, fromCache]);

  async function refreshViewsFromServer() {
    if (!item?.id || refreshingViews) return;

    try {
      setRefreshingViews(true);

      const fresh = await fetchListingDetail(item.id, {
        publicOnly: false
      });

      if (!fresh) return;

      const nextViews = Number(fresh.views || 0);
      const nextItem = { ...item, ...fresh, views: nextViews };

      setViewCount(nextViews);
      setItem(nextItem);
      setFromCache(false);
      setDetailCache(nextItem);
      if (cacheDetail) cacheDetail(nextItem);
    } catch (error) {
      console.warn("[DetailPage] refreshViewsFromServer", error);
    } finally {
      setRefreshingViews(false);
    }
  }

  const [poiLayers, setPoiLayers] = useState({});
  const [poiOpen, setPoiOpen] = useState(false);
  const [loadingPoi, setLoadingPoi] = useState({});
  const [activePoi, setActivePoi] = useState({});
  const [poiStatus, setPoiStatus] = useState("");
  const poiMarkersRef = useRef({});
  const poiCacheRef = useRef({});
  const poiInFlightRef = useRef({});

  useEffect(() => {
    return () => {
      Object.values(poiMarkersRef.current || {})
        .flat()
        .forEach((marker) => {
          try {
            miniMapInst.current?.removeLayer(marker);
          } catch {}
        });

      poiMarkersRef.current = {};

      if (miniMapInst.current) {
        try {
          if (miniMapInst.current.__detailInvalidateTimer) {
            clearTimeout(miniMapInst.current.__detailInvalidateTimer);
          }

          miniMapInst.current.remove();
        } catch {}

        miniMapInst.current = null;
      }
    };
  }, []);

  const POI_TYPES = [
    {
      key: "school",
      label: "مدارس",
      icon: "🏫",
      color: "#2563EB",
      query: 'nwr["amenity"="school"]'
    },
    {
      key: "kindergarten",
      label: "رياض أطفال",
      icon: "🧒",
      color: "#EC4899",
      query: 'nwr["amenity"="kindergarten"]'
    },
    {
      key: "hospital",
      label: "مشافٍ",
      icon: "🏥",
      color: "#DC2626",
      query: 'nwr["amenity"~"^(hospital|clinic)$"]'
    },
    {
      key: "pharmacy",
      label: "صيدليات",
      icon: "💊",
      color: "#059669",
      query: 'nwr["amenity"="pharmacy"]'
    },
    {
      key: "market",
      label: "متاجر",
      icon: "🛒",
      color: "#D97706",
      query: 'nwr["shop"~"^(supermarket|convenience|grocery)$"]'
    },
    {
      key: "mosque",
      label: "مساجد",
      icon: "🕌",
      color: "#7C3AED",
      query: 'nwr["amenity"="place_of_worship"]["religion"="muslim"]'
    },
    {
      key: "restaurant",
      label: "مطاعم ومقاهٍ",
      icon: "🍽️",
      color: "#EA580C",
      query: 'nwr["amenity"~"^(restaurant|cafe|fast_food)$"]'
    },
    {
      key: "park",
      label: "حدائق",
      icon: "🌳",
      color: "#65A30D",
      query: 'nwr["leisure"~"^(park|garden)$"]'
    }
  ];

  const haversineMeters = (lat1, lon1, lat2, lon2) => {
    const R = 6371000;
    const toRad = (v) => (v * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);

    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) ** 2;

    return Math.round(2 * R * Math.asin(Math.sqrt(a)));
  };

  const escapePoiHtml = (v) =>
    String(v || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const formatPoiDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} كم` : `${m} م`);

  const showPoiMarkers = (type, lat, lng, items) => {
    (poiMarkersRef.current[type.key] || []).forEach((m) => miniMapInst.current.removeLayer(m));
    const markers = items.map((it) => {
      const icon = window.L.divIcon({
        className: "",
        html: `<div style="width:26px;height:26px;border-radius:50%;background:${type.color};border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;font-size:13px;line-height:1">${type.icon}</div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13]
      });
      const marker = window.L.marker([it.lat, it.lng], { icon }).addTo(miniMapInst.current);
      marker.bindPopup(
        `<div style="font-family:Tajawal,sans-serif;direction:rtl;text-align:right"><b>${type.icon} ${escapePoiHtml(it.name || type.label)}</b><br/>يبعد ${formatPoiDist(it.dist)} عن الإعلان</div>`
      );
      return marker;
    });
    poiMarkersRef.current[type.key] = markers;
    setPoiLayers((p) => ({ ...p, [type.key]: markers.length }));
    setActivePoi((p) => ({ ...p, [type.key]: markers.length > 0 }));
    setPoiStatus(
      markers.length
        ? `${type.icon} أقرب ${markers.length} ${type.label} — الأقرب على بعد ${formatPoiDist(items[0].dist)}`
        : `لا توجد ${type.label} مسجلة على الخريطة ضمن 1.5 كم`
    );
    if (markers.length) {
      const bounds = window.L.latLngBounds([[lat, lng], ...items.map((it) => [it.lat, it.lng])]);
      miniMapInst.current.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 });
    }
  };

  const fetchPoi = async (type, lat, lng) => {
    if (!window.L || !miniMapInst.current || poiInFlightRef.current[type.key]) return;

    if (activePoi[type.key]) {
      (poiMarkersRef.current[type.key] || []).forEach((m) => miniMapInst.current.removeLayer(m));
      poiMarkersRef.current[type.key] = [];
      setActivePoi((p) => ({ ...p, [type.key]: false }));
      setPoiStatus("");
      return;
    }

    const cacheKey = `${type.key}:${lat.toFixed(3)},${lng.toFixed(3)}`;
    if (poiCacheRef.current[cacheKey]) {
      showPoiMarkers(type, lat, lng, poiCacheRef.current[cacheKey]);
      return;
    }

    let ownItems = [];
    poiInFlightRef.current[type.key] = true;
    setLoadingPoi((p) => ({ ...p, [type.key]: true }));
    setPoiStatus("");

    try {
      // جدولنا أولاً (poi_places، مصادر مفتوحة مجمعة شهرياً بدقة)،
      // وOverpass الحي احتياط/تكملة فقط عند الفراغ أو قلة النتائج.
      try {
        const ownRes = await fetch(
          `/api/area-page?poi=${type.key}&lat=${lat}&lng=${lng}&radius=1500&limit=10`
        );
        const ownJson = ownRes.ok ? await ownRes.json() : null;
        ownItems = Array.isArray(ownJson?.items) ? ownJson.items : [];
      } catch {}
      if (ownItems.length >= 3) {
        poiCacheRef.current[cacheKey] = ownItems;
        showPoiMarkers(type, lat, lng, ownItems);
        return;
      }

      const query = `[out:json][timeout:15];(${type.query}(around:1500,${lat},${lng}););out center 80;`;
      const mirrors = [
        "https://overpass.openstreetmap.fr/api/interpreter",
        "https://overpass-api.de/api/interpreter",
        "https://overpass.kumi.systems/api/interpreter"
      ];
      let json = null;
      let lastError = null;
      for (const url of mirrors) {
        const ctrl = new AbortController();
        const timeoutId = setTimeout(() => ctrl.abort(), 12000);
        try {
          const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=UTF-8" },
            body: query,
            signal: ctrl.signal
          });
          clearTimeout(timeoutId);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          json = await res.json();
          break;
        } catch (err) {
          clearTimeout(timeoutId);
          lastError = err;
        }
      }
      if (!json) throw lastError || new Error("All Overpass mirrors failed");

      // الأقرب أولاً، بلا تكرار (نفس المكان عقدة ومبنى معاً في OSM)
      const seen = new Set();
      const items = (json?.elements || [])
        .map((el) => {
          const mLat = el.lat || el.center?.lat;
          const mLng = el.lon || el.center?.lon;
          if (!mLat || !mLng) return null;
          return {
            lat: mLat,
            lng: mLng,
            name: el.tags?.["name:ar"] || el.tags?.name || "",
            dist: haversineMeters(lat, lng, mLat, mLng)
          };
        })
        .filter(Boolean)
        .sort((a, b) => a.dist - b.dist)
        .filter((it) => {
          const k = `${it.name}|${it.lat.toFixed(3)},${it.lng.toFixed(3)}`;
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        })
        .slice(0, 10);

      // دمج جدولنا مع الحي بلا تكرار (نفس المكان من مصدرين)
      const mergedSeen = new Set();
      const mergedItems = [...ownItems, ...items]
        .sort((a, b) => a.dist - b.dist)
        .filter((it) => {
          const k = `${it.name}|${it.lat.toFixed(3)},${it.lng.toFixed(3)}`;
          if (mergedSeen.has(k)) return false;
          mergedSeen.add(k);
          return true;
        })
        .slice(0, 10);

      poiCacheRef.current[cacheKey] = mergedItems;
      showPoiMarkers(type, lat, lng, mergedItems);
    } catch (e) {
      if (ownItems.length) {
        poiCacheRef.current[cacheKey] = ownItems;
        showPoiMarkers(type, lat, lng, ownItems);
        return;
      }
      setActivePoi((p) => ({ ...p, [type.key]: false }));
      setPoiStatus(`تعذر تحميل ${type.label} الآن، حاول مجدداً`);
    } finally {
      poiInFlightRef.current[type.key] = false;
      setLoadingPoi((p) => ({ ...p, [type.key]: false }));
    }
  };

  const clearAllPoi = () => {
    Object.values(poiMarkersRef.current)
      .flat()
      .forEach((m) => {
        try {
          miniMapInst.current?.removeLayer(m);
        } catch (e) {}
      });

    poiMarkersRef.current = {};
    setPoiLayers({});
    setActivePoi({});
    setPoiStatus("");
  };

  useEffect(() => {
    if (tab !== "map") return;

    if (miniMapInst.current) {
      const t1 = setTimeout(() => {
        miniMapInst.current?.invalidateSize();
      }, 50);

      const t2 = setTimeout(() => {
        miniMapInst.current?.invalidateSize();
      }, 200);

      const t3 = setTimeout(() => {
        miniMapInst.current?.invalidateSize();
      }, 500);

      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
        clearTimeout(t3);
      };
    }

    if (!miniMapRef.current || !item) return;

    const init = () => {
      const L = window.L;

      if (!L || miniMapInst.current) return;

      const meta = resolveListingMapMeta(item, geoCoords);
      const { lat, lng, isApprox, label } = meta;

      const map = L.map(miniMapRef.current, {
        zoomControl: true
      }).setView([lat, lng], isApprox ? 14 : 16);

      miniMapInst.current = map;

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OSM"
      }).addTo(map);

      setTimeout(() => {
        const zoomBox = miniMapRef.current?.querySelector(".leaflet-top.leaflet-left");
        if (zoomBox) zoomBox.style.marginTop = "56px";
      }, 0);

      const bigRadius = isApprox ? 900 : 200;

      L.circle([lat, lng], {
        radius: bigRadius,
        color: "#1A4A2E",
        fillColor: "#2D6B45",
        fillOpacity: 0.1,
        weight: 2.5,
        opacity: 0.6,
        dashArray: isApprox ? "8, 6" : null
      }).addTo(map);

      L.circle([lat, lng], {
        radius: bigRadius * 0.4,
        color: "#1A4A2E",
        fillColor: "#1A4A2E",
        fillOpacity: 0.18,
        weight: 0
      }).addTo(map);

      if (isApprox) {
        if (!document.getElementById("detail-map-pulse-style")) {
          const s = document.createElement("style");
          s.id = "detail-map-pulse-style";
          s.textContent =
            "@keyframes detailMapPulse{0%{transform:translate(-50%,-50%) scale(.6);opacity:.7}70%,100%{transform:translate(-50%,-50%) scale(2.2);opacity:0}}@keyframes detailMapPulse2{0%{transform:translate(-50%,-50%) scale(.6);opacity:.5}70%,100%{transform:translate(-50%,-50%) scale(1.6);opacity:0}}";
          document.head.appendChild(s);
        }

        const pulseIcon = createPulseIcon(L);
        const approxLabelIcon = createApproxLabelIcon(L, label);

        L.marker([lat, lng], {
          icon: pulseIcon,
          interactive: false,
          keyboard: false,
          zIndexOffset: 1
        }).addTo(map);

        L.marker([lat, lng], {
          icon: approxLabelIcon,
          zIndexOffset: 100
        }).addTo(map);
      } else {
        const icon = createPriceMarkerIcon(L, item, {
          approx: false,
          short: false,
          anchorX: 50,
          anchorY: 46
        });

        L.marker([lat, lng], {
          icon
        }).addTo(map);
      }

      const invalidateTimer = setTimeout(() => map.invalidateSize(), 200);
      map.__detailInvalidateTimer = invalidateTimer;
    };

    let cancelled = false;

    ensureLeafletLoaded()
      .then(() => {
        if (!cancelled) init();
      })
      .catch((err) => console.error("Failed to load local Leaflet bundle:", err));

    return () => {
      cancelled = true;
    };
  }, [
    tab,
    item?.id,
    item?.lat,
    item?.lng,
    item?.city,
    item?.district,
    item?.village,
    item?.price,
    item?.currency,
    item?.type,
    geoCoords
  ]);

  // Hooks must run before the loading early-return below: on a direct
  // listing URL item starts null and arrives after fetch, so hooks placed
  // after that return change count between renders (React error #310).
  const sellerIdForName = item?.user_id || item?.seller_id || item?.profiles?.id || item?.seller?.id || null;
  const [sellerNameOverride, setSellerNameOverride] = useState("");
  useEffect(() => {
    setSellerNameOverride("");
    if (!sellerIdForName || typeof window === "undefined") return undefined;
    const onNameUpdated = event => {
      if (event?.detail?.userId === sellerIdForName && event.detail.name) {
        setSellerNameOverride(event.detail.name);
      }
    };
    window.addEventListener("tabu:profile-name-updated", onNameUpdated);
    return () => window.removeEventListener("tabu:profile-name-updated", onNameUpdated);
  }, [sellerIdForName, item?.id]);

  if (!item) {
    return (
      <div style={DS.loadingShell(DC)}>
        <div style={DS.loadingInner(DC)}>
          {fetchError ? (
            <>
              <div style={DS.icon48Mb12}>🔍</div>
              <div style={DS.errorTitle(DC)}>تعذّر تحميل الإعلان</div>
              <div style={DS.errorText}>ربما حُذف، أو الاتصال ضعيف. جرّب مرة أخرى.</div>
              <button
                onClick={() => window.location.reload()}
                style={DS.homeButton}
              >
                إعادة المحاولة
              </button>
              <button
                onClick={() =>
                  navigate("/", {
                    replace: true
                  })
                }
                style={DS.homeButton}
              >
                العودة للرئيسية
              </button>
            </>
          ) : (
            <>
              <div style={DS.loadingIcon}>⏳</div>
              <div style={DS.loadingText}>جارٍ تحميل الإعلان...</div>
            </>
          )}
        </div>
      </div>
    );
  }

  const mapMeta = resolveListingMapMeta(item, geoCoords);
  const sellerDisplay = resolveSellerDisplay(item);
  const sellerName = sellerNameOverride || sellerDisplay.name;

  return (
    <div style={DS.pageShell(DC)}>
      <div ref={scrollRef} style={DS.scrollContent}>
        <div style={DS.heroShell}>
          {item.images?.length > 0 || item.photo || item?.video_url ? (
            <>
              <ImageGallery
                images={item.images?.length > 0 ? item.images : item.photo ? [item.photo] : []}
                videoUrl={item?.video_url || null}
                autoPlayVideo={localStorage.getItem("autoPlayVideo") === "on"}
              />
            </>
          ) : (
            <div style={DS.heroFallback}>{"🏠"}</div>
          )}

          <div style={DS.heroTopBar}>
            <button onClick={() => {
              const returnPath = location.state?.from;
              if (returnPath && returnPath.startsWith("/admin/")) navigate(returnPath);
              // جئنا من قائمة داخل التطبيق: رجوع فعلي في السجل حتى تعود
              // القائمة إلى موضع الإعلان نفسه لا إلى الأعلى.
              else if (location.state?.fromApp) navigate(-1);
              else setPage(prevPage || "home");
            }} style={DS.heroBackButton}>
              →
            </button>

            <div style={DS.heroMeta}>
              {item?.city} · {item?.district} · {item?.category}
            </div>

            <button
              onClick={() => {
                const sid = item.user_id || item.sellerId;

                if (sid) {
                  setSeller({
                    ...item,
                    sellerId: sid
                  });

                  navigate(`/seller/${sid}`);
                } else {
                  setSeller({
                    ...item
                  });

                  setPage("sellerProfile");
                }
              }}
              style={DS.sellerButton}
            >
              <div style={{ ...DS.sellerAvatar, overflow: "hidden" }}>
                {sellerDisplay.avatarUrl ? (
                  <img
                    src={sellerDisplay.avatarUrl}
                    alt=""
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                ) : sellerDisplay.initial}
              </div>

              <div style={S.textRight}>
                <div style={DS.sellerName}>{sellerName}</div>
                <div style={DS.sellerLink}>عرض الملف</div>
              </div>
            </button>
          </div>

          <div style={DS.heroLeftActions}>
            <button onClick={() => toggleFav(item?.id)} style={DS.heroCircleAction}>
              {isFaved ? "❤️" : "🤍"}
            </button>

            <button
              onClick={handleShareClick}
              style={DS.shareButton}
              aria-label="مشاركة الإعلان: نقرة لواتساب ونقرتان لخيارات المشاركة"
              title="نقرة: مشاركة واتساب — نقرتان: خيارات المشاركة"
            >
              مشاركة
            </button>
          </div>

          <div style={DS.heroPricePill}>
            <span style={DS.heroPriceValue}>{formatListingPrice(item)}</span>
            {formatPricePerMeterBadge(item) && (
              <span style={{ ...DS.heroPriceCurrency, marginInlineStart: 8 }}>
                · {formatPricePerMeterBadge(item)}
              </span>
            )}
          </div>
        </div>

        {item?.external_url?.trim() &&
          (() => {
            const url = item.external_url.trim();

            let label = "مشاهدة الرابط الخارجي";
            let icon = "🔗";
            let color = DC.text2;
            let bg = DC.neutralSoft;

            const linkSx = {
              s1: (bg, color) => ({
                width: "100%",
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "11px 16px",
                background: bg,
                border: "none",
                borderBottom: `2px solid ${color}22`,
                cursor: "pointer",
                fontFamily: "Tajawal,sans-serif",
                direction: "rtl",
                textAlign: "right"
              }),
              s2: (color) => ({
                width: 32,
                height: 32,
                borderRadius: "50%",
                background: color,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 16,
                color: "white",
                fontWeight: 900,
                flexShrink: 0
              }),
              s3: (color) => ({
                flex: 1,
                fontSize: 13,
                fontWeight: 800,
                color
              }),
              s4: (color) => ({
                fontSize: 16,
                color,
                opacity: 0.7
              })
            };

            try {
              const host = new URL(url).hostname.replace("www.", "");

              if (host.includes("youtube.com") || host.includes("youtu.be")) {
                label = "مشاهدة الفيديو على YouTube";
                icon = "▶";
                color = DC.danger;
                bg = DC.dangerSoft;
              } else if (host.includes("tiktok.com")) {
                label = "مشاهدة الفيديو على TikTok";
                icon = "♪";
                color = DC.text;
                bg = DC.neutralSoft;
              } else if (
                host.includes("facebook.com") ||
                host.includes("fb.watch") ||
                host.includes("fb.com")
              ) {
                label = "فتح الرابط على Facebook";
                icon = "f";
                color = DC.info;
                bg = DC.infoSoft;
              } else if (host.includes("t.me") || host.includes("telegram.me")) {
                label = "فتح الرابط على Telegram";
                icon = "✈";
                color = DC.info;
                bg = DC.infoSoft;
              } else if (host.includes("instagram.com")) {
                label = "فتح الرابط على Instagram";
                icon = "◉";
                color = DC.isDark ? "#F08AB4" : "#E1306C";
                bg = DC.isDark ? "rgba(240,138,180,0.13)" : "#FDF2F8";
              }
            } catch {}

            return (
              <button
                onClick={() => window.open(url, "_blank", "noopener,noreferrer")}
                style={linkSx.s1(bg, color)}
              >
                <span style={linkSx.s2(color)}>{icon}</span>
                <span style={linkSx.s3(color)}>{label}</span>
                <span style={linkSx.s4(color)}>↗</span>
              </button>
            );
          })()}

        <div ref={tabsRef} style={sx.s2(DC)}>
          {[
            ["details", "التفاصيل"],
            ["desc", "الوصف"],
            ["qa", "الأسئلة"],
            ["map", "الخريطة"]
          ].map(([k, l]) => {
            const tabSx = {
              s1: (tab, k, DC) => ({
                flex: 1,
                padding: "11px 0",
                border: "none",
                borderBottom:
                  tab === k ? "3px solid " + DC.primary : "3px solid transparent",
                fontSize: 13,
                fontWeight: 800,
                cursor: "pointer",
                fontFamily: "inherit",
                background: DC.white,
                color: tab === k ? DC.primary : DC.text3,
                transition: "all 0.2s"
              })
            };

            return (
              <button
                key={k}
                onClick={() => handleTabPress(k)}
                style={tabSx.s1(tab, k, DC)}
              >
                {l}
              </button>
            );
          })}
        </div>

        {showCacheBanner && (
          <div style={sx.s3(isOffline)}>
            <span style={sx.s4}>{isOffline ? "📵" : ""}</span>
            <span style={sx.s5(isOffline)}>
              {isOffline
                ? "أنت غير متصل — تعرض نسخة محفوظة من هذا الإعلان"
                : "يعرض نسخة محفوظة — سيتحدث تلقائياً عند الاتصال"}
            </span>
          </div>
        )}

        {tab === "details" && (
          <DetailInfoTab
            item={item}
            user={user}
            DC={DC}
            hasReported={hasReported}
            onReport={() => !hasReported && setShowReport(true)}
            onRateSeller={() => setShowRating(true)}
          />
        )}

        {tab === "desc" && (
          <div style={DS.descWrap}>
            <div style={DS.descCard(DC)}>
              <div style={DS.descHeader}>
                <h1 style={{ ...DS.descTitle(DC), margin: 0 }}>{item?.title}</h1>

                <button
                  type="button"
                  onClick={refreshViewsFromServer}
                  disabled={refreshingViews}
                  title="تحديث عدد المشاهدات"
                  style={{
                    ...DS.viewPill(DC),
                    border: "none",
                    cursor: refreshingViews ? "wait" : "pointer",
                    opacity: refreshingViews ? 0.75 : 1
                  }}
                >
                  <span>{refreshingViews ? "⟳" : "👁"}</span>
                  <span style={DS.viewCount}>{viewCount || 0}</span>
                  <span>مشاهدة</span>
                </button>
              </div>

              <div style={DS.descText(DC)}>
                {(() => {
                  const desc = item?.desc;

                  const hasDesc =
                    desc !== null &&
                    desc !== undefined &&
                    String(desc).trim() !== "" &&
                    String(desc).trim().toLowerCase() !== "null" &&
                    String(desc).trim().toLowerCase() !== "undefined";

                  return hasDesc ? String(desc).trim() : "عقار";
                })()}
              </div>
            </div>
          </div>
        )}

        {tab === "qa" && (
          <div ref={qaRef} style={DS.descWrap}>
            <QASection
              listingId={item?.id}
              sellerId={item?.user_id || item?.sellerId}
              DC={DC}
              user={user}
            />
          </div>
        )}

        {/* تحليل السعر والمطابقات ظاهران دائماً تحت التبويبات، لا داخل تبويب الأسئلة فقط */}
        <div style={DS.descWrap}>
          {["sell", "rent"].includes(item.type) && (
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}>
              <SmartAlertButton DC={DC}
                onNeedLogin={() => setPage && setPage("login")}
                criteria={{
                  city: item.city, district: item.district, village: item.village,
                  operation_type: item.type, category: item.category,
                  max_price: Number(item.price) > 0 ? Number(item.price) : null,
                  currency: item.currency,
                  rooms: item.rooms ? Number(item.rooms) : null,
                }} />
            </div>
          )}
          <PriceAnalysisSection item={item} DC={DC} />
          <CraftsmenSection item={item} DC={DC} />
          <WantMatchSection item={item} DC={DC} enabled={wantMatchEnabled} supplyEnabled={supplyMatchEnabled} />
        </div>

        <div style={DS.mapShell(tab)}>
          <div style={DS.poiBarWrap}>
            <div style={DS.poiBar}>
              {POI_TYPES.map((type) => {
                const isActive = activePoi[type.key];
                const isLoading = loadingPoi[type.key];
                const count = poiLayers[type.key];

                return (
                  <button
                    key={type.key}
                    onClick={() => fetchPoi(type, mapMeta?.lat || 33.51, mapMeta?.lng || 36.29)}
                    style={DS.poiButton(type, isActive, isLoading)}
                  >
                    <span>{type.icon}</span>
                    <span>{isLoading ? "⏳" : type.label}</span>
                    {count !== undefined && <span style={DS.poiCount(isActive)}>{count}</span>}
                  </button>
                );
              })}

              {Object.keys(activePoi).some((k) => activePoi[k]) && (
                <button
                  onClick={() => {
                    clearAllPoi();
                  }}
                  style={DS.poiClear}
                >
                  × مسح
                </button>
              )}
            </div>
            {poiStatus && (
              <div style={{ marginTop: 6, display: "inline-block", background: "var(--aq-surface)", color: "var(--aq-text-2)", border: "1px solid var(--aq-border)", borderRadius: 999, padding: "4px 10px", fontSize: 11, fontWeight: 700, boxShadow: "0 2px 10px rgba(0,0,0,0.10)" }}>
                {poiStatus}
              </div>
            )}
          </div>

          <div ref={miniMapRef} style={DS.mapCanvas} />
        </div>
      </div>

      <div style={DS.footerBar(DC)}>
        {(() => {
          const hasMid = item?.messenger_id && item.messenger_id.trim() !== "";
          const tabs = [true, !!item.phone2, hasMid].filter(Boolean).length;

          const sx = {
            s1: (activePhone, DC) => ({
              width: 28,
              height: 4,
              borderRadius: 2,
              background: activePhone === 1 ? DC.primary : DC.border,
              cursor: "pointer",
              transition: "background 0.2s"
            }),
            s2: (activePhone, item) => ({
              width: 28,
              height: 4,
              borderRadius: 2,
              background: "#1877F2",
              cursor: "pointer",
              transition: "background 0.2s",
              opacity: activePhone === (item.phone2 ? 2 : 1) ? 1 : 0.3
            })
          };

          if (tabs <= 1) return null;

          return (
            <div style={DS.footerDots}>
              <div
                onClick={() => setActivePhone(0)}
                style={DS.footerDot(activePhone === 0 ? DC.primary : DC.border)}
              />

              {item.phone2 && (
                <div onClick={() => setActivePhone(1)} style={sx.s1(activePhone, DC)} />
              )}

              {hasMid && (
                <div
                  onClick={() => setActivePhone(item.phone2 ? 2 : 1)}
                  style={sx.s2(activePhone, item)}
                />
              )}
            </div>
          );
        })()}

        <div style={DS.actionsRow}>
          <button
            onClick={async () => {
              if (!user) {
                setPage("login");
                return;
              }

              const sellerId = item.user_id || item.sellerId;

              if (!sellerId) {
                alert("لا يمكن المراسلة");
                return;
              }

              if (sellerId === user.id) {
                alert("هذا إعلانك — لا يمكنك مراسلة نفسك");
                return;
              }

              try {
                const res = await findOrCreateConversationForListing(user.id, sellerId, item.id);
                const conv = res?.conv;

                if (conv) {
                  setChat({
                    ...conv,
                    name: sellerDisplay.name,
                    property: item.title || ""
                  });

                  setTimeout(() => setPage("chat"), 50);
                }
              } catch (convErr) {
                alert("خطأ:" + (convErr?.message || "تعذر إنشاء المحادثة"));
              }
            }}
            style={{ ...DS.chatButton, minWidth: 0 }}
          >
            {"💬 مراسلة"}
          </button>

          {(() => {
            const hasMid = item?.messenger_id && item.messenger_id.trim() !== "";
            const messengerTab = item.phone2 ? 2 : 1;

            if (hasMid && activePhone === messengerTab) {
              const facebookContact = resolveFacebookContact(item, user?.role === "admin" || user?.isAdmin === true);
              if (!facebookContact?.url) return null;

              const isAdminViewer = user?.role === "admin" || user?.isAdmin === true;
              const isFacebookGroupPost =
                /(?:https?:\/\/)?(?:www\.)?facebook\.com\/groups\/[^/]+\/(?:permalink|posts)\//i.test(facebookContact.url);
              if (!isAdminViewer && isFacebookGroupPost) return null;

              return (
                <button
                  onClick={() => window.open(facebookContact.url, "_blank", "noopener,noreferrer")}
                  style={DS.messengerButton}
                  title={facebookContact.url}
                >
                  <span>📘</span>
                  <span style={DS.phoneLabel}>{facebookContactLabel(facebookContact.type)}</span>
                </button>
              );
            }

            const ph = activePhone === 1 && item.phone2 ? item.phone2 : item.phone;

            if (!contactSettingsLoaded || (!canSeeContactNumbers && !contactNumbersEnabled)) return null;
            if (canSeeContactNumbers && !ph) return null;
            const contactLabel = canSeeContactNumbers ? ph : "سجل دخول لعرض الرقم";
            // تثبيت حجم الزرين في الحالتين: بلا حد أدنى لمحتوى النص،
            // فلا ينكمش الزر عند عدم تسجيل الدخول ولا يتغير ارتفاعه.
            const contactLabelStyle = {
              ...DS.phoneLabel,
              maxWidth: "100%",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              textAlign: "center",
              direction: canSeeContactNumbers ? "ltr" : "rtl"
            };
            const contactWrapStyle = {
              position: "relative",
              flex: "1 1 0",
              minWidth: 0,
              display: "flex"
            };

            // شارة «N إعلان» زر مستقل فوق زر الاتصال/الواتساب: نقرها يفتح
            // كل إعلانات هذا الرقم، ولا يفتح الاتصال ولا محادثة واتساب.
            const phoneAdBadge = (badgeStyle) =>
              canSeeContactNumbers && phoneAdCount !== null ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    navigate(`/phone-listings/${encodeURIComponent(ph)}`, {
                      state: { fromListingId: item?.id }
                    });
                  }}
                  aria-label={`عرض كل إعلانات هذا الرقم (${phoneAdCount} إعلان)`}
                  title="عرض كل إعلانات هذا الرقم"
                  style={{
                    position: "absolute",
                    top: 5,
                    left: 5,
                    zIndex: 2,
                    padding: "3px 7px",
                    border: "none",
                    borderRadius: 8,
                    fontSize: 9,
                    lineHeight: 1,
                    fontWeight: 800,
                    fontFamily: "inherit",
                    whiteSpace: "nowrap",
                    cursor: "pointer",
                    ...badgeStyle
                  }}
                >
                  {`${phoneAdCount} إعلان`}
                </button>
              ) : null;

            return (
              <>
                <div style={contactWrapStyle}>
                  <button
                    onClick={() => {
                      if (!canSeeContactNumbers) { setPage("login"); return; }
                      trackContactClick(item, "phone");
                      window.open("tel:" + ph);
                      if (item?.id) incrementPhoneClicks(item.id);
                    }}
                    style={{ ...DS.phoneButton(DC), width: "100%", minWidth: 0, minHeight: 58 }}
                  >
                    <span>{"📞"}</span>
                    <span style={contactLabelStyle}>{contactLabel}</span>
                  </button>
                  {phoneAdBadge({ background: DC.primarySoft, color: DC.primary })}
                </div>

                <div style={contactWrapStyle}>
                  <button
                    onClick={() => {
                      if (!canSeeContactNumbers) { setPage("login"); return; }
                      trackContactClick(item, "whatsapp");
                      const waNumber = toWhatsAppNumber(ph);
                      if (!waNumber) { alert("رقم الواتساب غير صحيح"); return; }
                      window.open("https://wa.me/" + waNumber, "_blank", "noopener,noreferrer");
                      if (item?.id) incrementWhatsappClicks(item.id);
                    }}
                    style={{ ...DS.whatsappButton, width: "100%", minWidth: 0, minHeight: 58 }}
                  >
                    <span>{"💬"}</span>
                    <span style={contactLabelStyle}>{contactLabel}</span>
                  </button>
                  {phoneAdBadge({ background: "rgba(255,255,255,0.24)", color: "white" })}
                </div>
              </>
            );
          })()}

          {(item.phone2 || (item?.messenger_id && item.messenger_id.trim() !== "")) && (
            <button
              onClick={() => {
                const hasMid = item?.messenger_id && item.messenger_id.trim() !== "";
                const max = (item.phone2 ? 1 : 0) + (hasMid ? 1 : 0);

                setActivePhone((p) => (p >= max ? 0 : p + 1));
              }}
              style={DS.switchButton(DC)}
            >
              {"❯"}
            </button>
          )}
        </div>
      </div>

      {showShare && <ShareModal item={item} onClose={() => setShowShare(false)} DC={DC} />}

      {showReport && (
        <ReportModal
          itemTitle={item.title}
          itemId={item.id}
          onClose={() => setShowReport(false)}
          onReported={() => setHasReported(true)}
          DC={DC}
        />
      )}

      {showRating && (
        <RatingModal
          sellerName={sellerName}
          sellerId={item.sellerId}
          onClose={() => setShowRating(false)}
          DC={DC}
        />
      )}
    </div>
  );
}

export default DetailPage;