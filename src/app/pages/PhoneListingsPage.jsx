import React, { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { C } from "../../shared/constants/colors.js";
import { IslamicPattern, Wave } from "../../shared/components/icons.jsx";
import { ListingCard } from "../../shared/components/common/ListingCard.jsx";
import { LoadMoreButton } from "../../shared/components/common/LoadMoreButton.jsx";
import { BackButton } from "../../shared/components/common/BackButton.jsx";
import { S } from "../../shared/styles/primitives.js";
import { fetchActiveListingsByPhone } from "../services/listingService.js";

const PAGE_SIZE = 50;

// إعلانات كل رقم محفوظة خارج المكوّن حتى لا تضيع عند فتح إعلان والرجوع:
// الصفحة تُعاد تهيئتها عند كل تنقل، وبدون الحفظ تعود القائمة قصيرة من
// الأعلى بدل موضع الإعلان الذي فُتح.
const phoneListingsCache = new Map();

// كل الإعلانات النشطة المعتمدة لرقم هاتف واحد، تُفتح من شارة «N إعلان»
// على زري الهاتف والواتساب في صفحة تفاصيل الإعلان.
function PhoneListingsPage({ openDetail, favs, toggleFav, DC }) {
  if (!DC) DC = C;

  const { phone: phoneParam } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const phone = decodeURIComponent(phoneParam || "");

  const cached = phoneListingsCache.get(phone);
  const [items, setItems] = useState(cached?.items || []);
  const [total, setTotal] = useState(cached?.total ?? null);
  const [loading, setLoading] = useState(!cached);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);

  const load = useCallback(
    async (offset) => {
      if (offset === 0) setLoading(true);
      else setLoadingMore(true);
      setError(false);

      try {
        const { items: page, total: count } = await fetchActiveListingsByPhone(phone, {
          limit: PAGE_SIZE,
          offset
        });
        setTotal(count);
        setItems((prev) => {
          if (offset === 0) return page;
          const seen = new Set(prev.map((item) => item.id));
          return [...prev, ...page.filter((item) => !seen.has(item.id))];
        });
      } catch {
        setError(true);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [phone]
  );

  useEffect(() => {
    // عند الرجوع من إعلان تكون القائمة محفوظة كما تركها المستخدم،
    // فلا نمسحها ولا نعيد جلبها من الصفر.
    if (phoneListingsCache.get(phone)?.items?.length) return;
    setItems([]);
    setTotal(null);
    load(0);
  }, [load, phone]);

  useEffect(() => {
    if (items.length) phoneListingsCache.set(phone, { items, total });
  }, [items, total, phone]);

  const goBack = () => {
    const fromListingId = location.state?.fromListingId;
    // جئنا من إعلان داخل التطبيق: رجوع فعلي في السجل بدل دفع نسخة جديدة منه.
    if (fromListingId) navigate(-1);
    else navigate("/");
  };

  const sx = {
    page: { background: DC.bg, minHeight: "100vh", paddingBottom: 80 },
    header: {
      background: C.primary,
      padding: "48px 16px 50px",
      position: "relative",
      overflow: "hidden"
    },
    back: { position: "absolute", top: 16, right: 16, zIndex: 2 },
    title: {
      position: "relative",
      zIndex: 1,
      fontSize: 20,
      fontWeight: 900,
      color: C.white,
      marginBottom: 4
    },
    subtitle: {
      position: "relative",
      zIndex: 1,
      fontSize: 12,
      color: "rgba(255,255,255,0.72)",
      fontWeight: 700
    },
    phone: { direction: "ltr", unicodeBidi: "embed" },
    center: { textAlign: "center", padding: "60px 0", color: DC.text3 },
    centerTitle: { fontSize: 16, fontWeight: 700, color: DC.text, marginTop: 14 },
    centerText: { fontSize: 13, marginTop: 6 },
    retry: {
      marginTop: 18,
      padding: "11px 26px",
      background: C.primary,
      color: "white",
      border: "none",
      borderRadius: 10,
      fontSize: 13,
      fontWeight: 700,
      fontFamily: "Tajawal, sans-serif",
      cursor: "pointer"
    }
  };

  return (
    <div style={sx.page}>
      <div style={sx.header}>
        <IslamicPattern opacity={0.1} color="#FFFFFF" />
        <div style={sx.back}>
          <BackButton onPress={goBack} />
        </div>
        <div style={sx.title}>إعلانات هذا الرقم</div>
        <div style={sx.subtitle}>
          <span style={sx.phone}>{phone}</span>
          {total !== null ? ` · ${total} إعلان` : ""}
        </div>
        <Wave />
      </div>

      <div style={S.pad14}>
        {loading ? (
          <div style={sx.center}>
            <div style={S.font56}>⏳</div>
            <div style={sx.centerTitle}>جاري تحميل الإعلانات…</div>
          </div>
        ) : error && items.length === 0 ? (
          <div style={sx.center}>
            <div style={S.font56}>⚠️</div>
            <div style={sx.centerTitle}>تعذّر تحميل الإعلانات</div>
            <div style={sx.centerText}>تحقق من الاتصال ثم حاول مرة أخرى</div>
            <button onClick={() => load(0)} style={sx.retry}>
              إعادة المحاولة
            </button>
          </div>
        ) : items.length === 0 ? (
          <div style={sx.center}>
            <div style={S.font56}>📭</div>
            <div style={sx.centerTitle}>لا توجد إعلانات نشطة لهذا الرقم</div>
          </div>
        ) : (
          <>
            {items.map((item) => (
              <ListingCard
                key={item.id}
                item={item}
                onPress={(i) => openDetail(i, "phoneListings")}
                favs={favs}
                toggleFav={toggleFav}
                DC={DC}
                highlightLastOpened
              />
            ))}
            <LoadMoreButton
              hasMore={total !== null && items.length < total}
              loading={loadingMore}
              onPress={() => load(items.length)}
            />
          </>
        )}
      </div>
    </div>
  );
}

export default PhoneListingsPage;
