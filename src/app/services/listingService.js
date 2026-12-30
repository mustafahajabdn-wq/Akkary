import { getSupabase } from "../../shared/services/supabaseClient.js";
import { shouldStartListingRealtime } from "../../shared/utils/realtimePolicy.js";
import { getCachedAuthUser } from "../../shared/services/sessionCacheService.js";
import { removeListingMediaUrls } from "./mediaService.js";
import { formatListingTimeAgo } from "../../shared/utils/time.js";
import { getAnonymousDeviceId } from "../../shared/utils/deviceId.js";
import { trackVisitorContact } from "../../shared/services/visitorAnalytics.js";
import { expandCategoryFilterValues } from "../../shared/utils/categoryGroups.js";
import { resolveSellerDisplay } from "../../shared/utils/sellerDisplay.js";
import { assertListingAreaAllowedAsync } from "../../shared/services/restrictedAreaRulesService.js";
import { withAreaReview } from "../../shared/utils/restrictedAreas.js";
import { applyAdvertiserTypeQuery } from "../../shared/utils/listingFilters.js";

function handleError(error, context) {
  if (error) {
    console.error(`[listingService] ${context}`, error);
    throw new Error(error.message || context);
  }
}



// مفاتيح مصدر/تدقيق إدارية لا تخرج للزائر أبداً من extra_fields.
const ADMIN_EXTRA_KEYS = new Set(["post_url","comment_id","comment_url","profile_url","lead_code","source_group","source_group_id","source_kind","also_seen_in","inherited_from_post","area_review","_publish_key","visibility"]);
export function sanitizePublicExtraFields(extra) {
  if (!extra || typeof extra !== "object" || Array.isArray(extra)) return {};
  const vis = extra.visibility && typeof extra.visibility === "object" ? extra.visibility : {};
  const out = {};
  for (const [k,v] of Object.entries(extra)) {
    if (ADMIN_EXTRA_KEYS.has(k) || vis[k] === "admin") continue;
    out[k] = v;
  }
  return out;
}
const PUBLIC_LISTING_COLUMNS = "id,user_id,title,description,price,currency,type,category,city,district,village,phone,phone2,floor,rooms,salle,baths,total_floors,net_area,total_area,land_area,build_area,ownership,furnished,heating,condition,finishing,kitchen,facing_dir,zone_class,water_source,location_detail,warehouse_type,shop_location,elevator,parking,pool,solar,compound,lat,lng,map_lat,map_lng,location_accuracy,geo_source,status,admin_status,views,video_url,external_url,created_at,expires_at";

function mapListingDetail(l) {
  if (!l) return null;
  const sellerDisplay = resolveSellerDisplay(l);

  return {
    ...l,
    extra_fields: sanitizePublicExtraFields(l.extra_fields),
    seller: sellerDisplay.name,
    verified: l.profiles?.verified || l.verified || false,
    daysOld: l.created_at ? Math.floor((Date.now() - new Date(l.created_at)) / 86400000) : l.daysOld,
    timeAgo: formatListingTimeAgo(l.created_at),
    sellerId: l.user_id,
    sellerName: sellerDisplay.name,
    sellerAvatar: sellerDisplay.avatarUrl,
    sellerAccountType: l.profiles?.account_type || l.sellerAccountType || "individual",
    sellerPhone: l.profiles?.phone || l.sellerPhone || "",
    sellerInit: sellerDisplay.initial,
    accountType: l.profiles?.account_type || l.accountType || "individual",
    photo: l.listing_images?.find(i => i.is_main)?.url || l.listing_images?.[0]?.url || l.photo || null,
    images: (l.listing_images || [])
      .sort((a, b) => (b.is_main ? 1 : 0) - (a.is_main ? 1 : 0))
      .map(i => i.url),
    desc: l.description || l.desc || "",
    priceNum: parseFloat(String(l.price || "0").replace(/,/g, "")) || 0,
    _skipFetch: true
  };
}

export const listingService = {
  async createListing(payload, { status = "draft", adminStatus = "pending" } = {}) {
    const sb = getSupabase();

    const { data, error } = await sb
      .from("listings")
      .insert({
        ...payload,
        status,
        admin_status: adminStatus
      })
      .select("id")
      .single();

    handleError(error, "createListing");
    return data;
  },

  async updateListing(listingId, patch) {
    const sb = getSupabase();

    const { error } = await sb
      .from("listings")
      .update(patch)
      .eq("id", listingId);

    handleError(error, "updateListing");
  },

  async activateListing(listingId) {
    const sb = getSupabase();

    const { error } = await sb
      .from("listings")
      .update({ status: "active" })
      .eq("id", listingId);

    handleError(error, "activateListing");
  },

  async attachVideo(listingId, videoUrl) {
    if (!videoUrl) return;

    const sb = getSupabase();

    const { error } = await sb
      .from("listings")
      .update({ video_url: videoUrl })
      .eq("id", listingId);

    handleError(error, "attachVideo");
  },

  async attachImages(listingId, images) {
    if (!images?.length) return;

    const sb = getSupabase();

    const rows = images.map((img, i) => ({
      listing_id: listingId,
      url: typeof img === "string" ? img : img.url,
      is_main: typeof img === "string" ? i === 0 : !!img.is_main
    }));

    const { error } = await sb
      .from("listing_images")
      .insert(rows);

    handleError(error, "attachImages");
  },

  // العثور على مسودة أُنشئت بمفتاح منع التكرار نفسه.
  // يحمي من إنشاء إعلان ثانٍ إن نجح الإنشاء وضاع الرد بسبب الشبكة.
  async findDraftByPublishKey(userId, publishKey) {
    if (!userId || !publishKey) return null;
    const sb = getSupabase();
    const { data, error } = await sb
      .from("listings")
      .select("id,status")
      .eq("user_id", userId)
      .eq("status", "draft")
      .eq("extra_fields->>_publish_key", publishKey)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) {
      console.warn("[listingService] findDraftByPublishKey", error);
      return null;
    }
    return data || null;
  },

  // مزامنة صور الإعلان مع القائمة المطلوبة دون تكرار:
  // يُدرج الناقص، يحذف الزائد، ويضبط الرئيسية. آمن عند إعادة المحاولة
  // والاستئناف بعد فشل أي خطوة سابقة.
  async syncImages(listingId, images) {
    const sb = getSupabase();
    const desired = (images || [])
      .map((img, i) => ({
        url: typeof img === "string" ? img : img.url,
        is_main: typeof img === "string" ? i === 0 : !!img.is_main,
      }))
      .filter(r => r.url);
    // رئيسية واحدة فقط مهما وصلنا.
    let mainSeen = false;
    for (const r of desired) {
      if (r.is_main && mainSeen) r.is_main = false;
      if (r.is_main) mainSeen = true;
    }
    if (desired.length && !mainSeen) desired[0].is_main = true;

    const { data: existing, error: fetchError } = await sb
      .from("listing_images")
      .select("id,url,is_main")
      .eq("listing_id", listingId);
    handleError(fetchError, "syncImages.fetch");

    const existingByUrl = new Map((existing || []).map(r => [r.url, r]));
    const desiredUrls = new Set(desired.map(r => r.url));

    const toInsert = desired
      .filter(r => !existingByUrl.has(r.url))
      .map(r => ({ listing_id: listingId, url: r.url, is_main: r.is_main }));
    if (toInsert.length) {
      const { error } = await sb.from("listing_images").insert(toInsert);
      handleError(error, "syncImages.insert");
    }

    const toDeleteIds = (existing || [])
      .filter(r => !desiredUrls.has(r.url))
      .map(r => r.id);
    if (toDeleteIds.length) {
      const { error } = await sb
        .from("listing_images")
        .delete()
        .in("id", toDeleteIds);
      handleError(error, "syncImages.delete");
    }

    for (const r of desired) {
      const cur = existingByUrl.get(r.url);
      if (cur && !!cur.is_main !== r.is_main) {
        const { error } = await sb
          .from("listing_images")
          .update({ is_main: r.is_main })
          .eq("id", cur.id);
        handleError(error, "syncImages.main");
      }
    }
  },

  async deleteListing(listingId) {
    return deleteListingCompletely(listingId);
  },

  async bumpListing(listingId) {
    const sb = getSupabase();

    const { error } = await sb
      .from("listings")
      .update({ expires_at: new Date(Date.now() + 90 * 86400000).toISOString() })
      .eq("id", listingId);

    handleError(error, "bumpListing");
  }
};

export async function updateListingBasic(listingId, { title, price }) {
  const sb = getSupabase();

  await sb
    .from("listings")
    .update({ title, price })
    .eq("id", listingId);
}

export async function incrementAdImpressions(adId) {
  const sb = getSupabase();

  const { error } = await sb.rpc("increment_ad_impressions", {
    ad_id: adId
  });

  if (error) {
    const { data } = await sb
      .from("ads")
      .select("impressions")
      .eq("id", adId)
      .maybeSingle();

    await sb
      .from("ads")
      .update({
        impressions: Number(data?.impressions || 0) + 1
      })
      .eq("id", adId);
  }
}

export async function countUserListings(userId) {
  if (!userId) return 0;

  const sb = getSupabase();
  if (!sb) return 0;

  const { count } = await sb
    .from("listings")
    .select("*", {
      count: "exact",
      head: true
    })
    .eq("user_id", userId);

  return count || 0;
}

export async function insertWantListing(payload) {
  const sb = getSupabase();

  if (!sb) {
    return {
      error: new Error("Supabase not ready")
    };
  }

  // طلب الشراء/الإيجار في منطقة محظورة ممنوع كعرض البيع فيها.
  let review = null;
  try {
    review = await assertListingAreaAllowedAsync(payload, "add");
  } catch (error) {
    return { error };
  }

  // طلب في منطقة مشبوهة يدخل معلقاً موسوماً، ولو كان النشر المباشر مفعّلاً.
  return sb
    .from("listings")
    .insert(review ? withAreaReview(payload, review) : payload);
}

export async function fetchListingDetail(listingId, options = {}) {
  if (!listingId) return null;

  const { publicOnly = true } = options;
  const sb = getSupabase();

  // مهلة صريحة + إعادة محاولة واحدة: طلب معلّق (شبكة ضعيفة أو قفل
  // جلسة) كان يترك صفحة الإعلان على «جارٍ تحميل الإعلان...» بلا نهاية.
  for (let attempt = 0; attempt < 2; attempt++) {
    let query = sb
      .from("listings")
      .select(`${PUBLIC_LISTING_COLUMNS},messenger_id,extra_fields, profiles(id,name,avatar_url,verified,account_type,phone), listing_images(url,is_main)`)
      .eq("id", listingId);

    if (publicOnly) {
      query = query
        .eq("status", "active")
        .eq("admin_status", "approved")
        .lte("created_at", new Date().toISOString())
        .or(`expires_at.is.null,expires_at.gte.${new Date().toISOString().slice(0, 10)}`);
    }
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 7000) : null;
    try {
      const q = controller ? query.abortSignal(controller.signal) : query;
      const { data, error } = await q.maybeSingle();
      if (!error) return mapListingDetail(data);
      console.error("[listingService] fetchListingDetail", error);
      if (attempt === 1) return null;
    } catch (err) {
      console.error("[listingService] fetchListingDetail", err);
      if (attempt === 1) return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  return null;
}

export async function fetchListingRow(listingId) {
  if (!listingId) return null;

  const sb = getSupabase();

  const { data } = await sb
    .from("listings")
    .select("*, listing_images(url,is_main)")
    .eq("id", listingId)
    .single();

  return data || null;
}

export async function updateListingStatus(listingId, status) {
  if (!listingId) return;

  const sb = getSupabase();

  await sb
    .from("listings")
    .update({ status })
    .eq("id", listingId);
}

export async function deleteListingCompletely(listingId) {
  if (!listingId) {
    throw new Error("رقم الإعلان غير موجود");
  }

  const sb = getSupabase();
  if (!sb) {
    throw new Error("Supabase client unavailable");
  }

  const user = await getCachedAuthUser();

  if (!user?.id) throw new Error("يجب تسجيل الدخول أولًا");

  const { data: listing, error: listingError } = await sb
    .from("listings")
    .select("id, user_id, video_url")
    .eq("id", listingId)
    .maybeSingle();

  if (listingError) throw listingError;
  if (!listing) throw new Error("الإعلان غير موجود");

  if (listing.user_id !== user.id) {
    throw new Error("لا يمكنك حذف إعلان لا تملكه");
  }

  const { data: imgs, error: imgsError } = await sb
    .from("listing_images")
    .select("url")
    .eq("listing_id", listingId);

  if (imgsError) throw imgsError;

  const mediaUrls = [
    ...(imgs || []).map(img => img.url),
    listing.video_url
  ].filter(Boolean);

  if (mediaUrls.length) {
    await removeListingMediaUrls(mediaUrls);
  }

  await sb
    .from("favorites")
    .delete()
    .eq("listing_id", listingId);

  await sb
    .from("reports")
    .delete()
    .eq("listing_id", listingId);

  await sb
    .from("listing_images")
    .delete()
    .eq("listing_id", listingId);

  const { error: deleteError } = await sb
    .from("listings")
    .delete()
    .eq("id", listingId)
    .eq("user_id", user.id);

  if (deleteError) throw deleteError;

  return {
    ok: true,
    deleted_listing_id: listingId,
    deleted_media_count: mediaUrls.length
  };
}

export async function bumpListingById(listingId) {
  if (!listingId) return;

  const sb = getSupabase();
  const { data: listing, error: readError } = await sb
    .from("listings")
    .select("type,expires_at")
    .eq("id", listingId)
    .maybeSingle();
  if (readError) throw readError;
  if (!listing) throw new Error("الإعلان غير موجود");

  const days = listing.type === "rent" ? 60 : String(listing.type || "").startsWith("want") ? 30 : 90;
  const renewed = new Date(Date.now() + days * 86400000);
  const existing = listing.expires_at ? new Date(listing.expires_at) : null;
  const expiresAt = existing && existing > renewed ? existing : renewed;
  const { error } = await sb
    .from("listings")
    .update({ expires_at: expiresAt.toISOString() })
    .eq("id", listingId);
  if (error) throw error;
}

// تسجيل التفاعل مع معرّف جهاز مجهول. قبل تشغيل SQL التفعيل
// تعيد الدالة null فيعمل العدّاد القديم كما كان دون كسر أي شيء.
async function recordListingEngagement(listingId, eventType) {
  const sb = getSupabase();
  if (!sb || !listingId) return null;
  const { data, error } = await sb.rpc("record_listing_engagement", {
    p_listing_id: listingId,
    p_event_type: eventType,
    p_device_id: getAnonymousDeviceId(),
  });
  if (error) return null;
  const value = Number(data);
  return Number.isFinite(value) ? value : null;
}

export async function incrementListingViews(listingId, currentViews = 0) {
  if (!listingId) return null;

  const recordedViews = await recordListingEngagement(listingId, "view");
  if (recordedViews !== null) return recordedViews;

  const sb = getSupabase();
  if (!sb) return null;

  const { data: fresh, error: fetchError } = await sb
    .from("listings")
    .select("views")
    .eq("id", listingId)
    .maybeSingle();

  if (fetchError) {
    console.warn("[listingService] incrementListingViews fetch", fetchError);
    return null;
  }

  const dbViews = Number(fresh?.views || 0);
  const uiViews = Number(currentViews || 0);
  const nextViews = Math.max(dbViews, uiViews) + 1;

  const { error } = await sb
    .from("listings")
    .update({ views: nextViews })
    .eq("id", listingId);

  if (error) {
    console.warn("[listingService] incrementListingViews update", error);
    return null;
  }

  return nextViews;
}

export async function incrementPhoneClicks(listingId) {
  if (!listingId) return;
  trackVisitorContact("phone");
  if ((await recordListingEngagement(listingId, "phone")) !== null) return;

  const sb = getSupabase();
  if (!sb) return;
  await sb.rpc("increment_phone_clicks", {
    listing_id: listingId
  });
}

export async function incrementWhatsappClicks(listingId) {
  if (!listingId) return;
  trackVisitorContact("whatsapp");
  if ((await recordListingEngagement(listingId, "whatsapp")) !== null) return;

  const sb = getSupabase();
  if (!sb) return;
  await sb.rpc("increment_whatsapp_clicks", {
    listing_id: listingId
  });
}

// صيغ الرقم السوري نفسه كما قد تكون محفوظة: 09… أو 963… أو 00963…
function phoneVariants(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return [];

  const variants = new Set([digits]);
  if (digits.startsWith("0")) {
    variants.add("963" + digits.slice(1));
    variants.add("00963" + digits.slice(1));
  } else if (digits.startsWith("963")) {
    variants.add("0" + digits.slice(3));
    variants.add("00963" + digits.slice(3));
  } else if (digits.length === 9 && digits.startsWith("9")) {
    variants.add("0" + digits);
    variants.add("963" + digits);
  }

  return [...variants].filter(Boolean);
}

export async function countActiveListingsByPhone(phone) {
  const values = phoneVariants(phone).join(",");
  if (!values) return 0;
  const sb = getSupabase();
  if (!sb) return 0;

  const { count, error } = await sb
    .from("listings")
    .select("id", { count: "exact", head: true })
    .eq("status", "active")
    .eq("admin_status", "approved")
    .lte("created_at", new Date().toISOString())
    .or(`expires_at.is.null,expires_at.gte.${new Date().toISOString().slice(0, 10)}`)
    .or(`phone.in.(${values}),phone2.in.(${values})`);

  if (error) {
    console.warn("[listingService] countActiveListingsByPhone", error);
    return 0;
  }

  return count || 0;
}

// كل الإعلانات النشطة المعتمدة لهذا الرقم (phone أو phone2)، بنفس معيار العدّ أعلاه.
// أعمدة عامة فقط: لا هاتف ولا extra_fields في حمولة الزائر.
export async function fetchActiveListingsByPhone(phone, { limit = 50, offset = 0 } = {}) {
  const values = phoneVariants(phone).join(",");
  if (!values) return { items: [], total: 0 };

  const sb = getSupabase();
  if (!sb) return { items: [], total: 0 };

  const { data, count, error } = await sb
    .from("listings")
    .select(
      "id,title,price,currency,type,category,city,district,rooms,salle,net_area,total_area,land_area,ownership,created_at,expires_at,status,admin_status,video_url,profiles(name,avatar_url,verified,account_type),listing_images(url,is_main)",
      { count: "exact" }
    )
    .eq("status", "active")
    .eq("admin_status", "approved")
    .lte("created_at", new Date().toISOString())
    .or(`expires_at.is.null,expires_at.gte.${new Date().toISOString().slice(0, 10)}`)
    .or(`phone.in.(${values}),phone2.in.(${values})`)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    console.warn("[listingService] fetchActiveListingsByPhone", error);
    throw new Error(error.message || "fetchActiveListingsByPhone");
  }

  return { items: (data || []).map(mapListingSummary), total: count || 0 };
}

export async function fetchApprovedActiveListingsCount() {
  const sb = getSupabase();

  const { count } = await sb
    .from("listings")
    .select("id", {
      count: "exact",
      head: true
    })
    .eq("status", "active")
    .eq("admin_status", "approved")
    .lte("created_at", new Date().toISOString())
    .or(`expires_at.is.null,expires_at.gte.${new Date().toISOString().slice(0, 10)}`);

  return count || 0;
}

// تقويم الإعلانات: عدد المنشور كل يوم من شهر، بتوقيت دمشق (UTC+3 ثابت).
// نفس معيار الظهور العام: نشط معتمد غير منتهٍ، حتى يطابق العددُ قائمة اليوم.
const DAMASCUS_OFFSET_MS = 3 * 60 * 60 * 1000;

function damascusDayRangeUtc(year, month, day = 1, days = null) {
  const start = Date.UTC(year, month - 1, day) - DAMASCUS_OFFSET_MS;
  const end = days === null
    ? Date.UTC(year, month, 1) - DAMASCUS_OFFSET_MS
    : start + days * 86400000;
  return { start: new Date(start).toISOString(), end: new Date(end).toISOString() };
}

// أعداد الإعلانات بحسب الموقع لفلتر المدينة/الحي/القرية:
// بلا مدينة -> أعداد المدن، بمدينة -> أعداد أحيائها، بحي -> أعداد قراه.
// نفس معيار الظهور العام، أعمدة موقع فقط.
export async function fetchLocationCounts({ city = "", district = "" } = {}) {
  const sb = getSupabase();
  if (!sb) return {};
  const field = !city ? "city" : !district ? "district" : "village";
  const counts = {};
  const PAGE = 1000;
  for (let offset = 0; offset < 20000; offset += PAGE) {
    let q = sb.from("listings").select(field)
      .eq("status", "active").eq("admin_status", "approved")
      .lte("created_at", new Date().toISOString())
      .or(`expires_at.is.null,expires_at.gte.${new Date().toISOString().slice(0, 10)}`);
    if (city) q = q.eq("city", city);
    if (district) q = q.eq("district", district);
    // ترتيب ثابت قبل التصفح حتى لا يتكرر صف أو يضيع بين الصفحات.
    const { data, error } = await q.order("id", { ascending: true }).range(offset, offset + PAGE - 1);
    if (error) throw new Error(error.message || "fetchLocationCounts");
    for (const row of data || []) {
      const name = String(row[field] || "").trim();
      if (name) counts[name] = (counts[name] || 0) + 1;
    }
    if (!data || data.length < PAGE) break;
  }
  return counts;
}

export async function fetchListingCountsByDay(year, month) {
  const sb = getSupabase();
  if (!sb) return {};
  const { start, end } = damascusDayRangeUtc(year, month);
  const counts = {};
  const PAGE = 1000;
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await sb
      .from("listings")
      .select("created_at")
      .eq("status", "active")
      .eq("admin_status", "approved")
      .gte("created_at", start)
      .lt("created_at", end)
      .lte("created_at", new Date().toISOString())
      .or(`expires_at.is.null,expires_at.gte.${new Date().toISOString().slice(0, 10)}`)
      .order("created_at", { ascending: true })
      .range(offset, offset + PAGE - 1);
    if (error) throw new Error(error.message || "fetchListingCountsByDay");
    for (const row of data || []) {
      const day = new Date(new Date(row.created_at).getTime() + DAMASCUS_OFFSET_MS).getUTCDate();
      counts[day] = (counts[day] || 0) + 1;
    }
    if (!data || data.length < PAGE) break;
  }
  return counts;
}

export async function fetchListingsByDay(year, month, day, { limit = 50, offset = 0 } = {}) {
  const sb = getSupabase();
  if (!sb) return { items: [], total: 0 };
  const { start, end } = damascusDayRangeUtc(year, month, day, 1);
  const { data, count, error } = await sb
    .from("listings")
    .select(
      "id,title,price,currency,type,category,city,district,rooms,salle,net_area,total_area,land_area,ownership,created_at,expires_at,status,admin_status,video_url,profiles(name,avatar_url,verified,account_type),listing_images(url,is_main)",
      { count: "exact" }
    )
    .eq("status", "active")
    .eq("admin_status", "approved")
    .gte("created_at", start)
    .lt("created_at", end)
    .lte("created_at", new Date().toISOString())
    .or(`expires_at.is.null,expires_at.gte.${new Date().toISOString().slice(0, 10)}`)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) throw new Error(error.message || "fetchListingsByDay");
  return { items: (data || []).map(mapListingSummary), total: count || 0 };
}

// عيّنات تحليل السعر: إعلانات نشطة معتمدة غير منتهية من المدينة والفئة
// والنوع نفسه، بسعر موجب. أعمدة عامة فقط: لا هاتف ولا extra_fields.
// التصفية الدقيقة (الحي والعملة والشاذ) في shared/utils/priceAnalysis.js.
export async function fetchPriceAnalysisSamples({ city, category, typeVariants }) {
  const sb = getSupabase();
  if (!sb || !city || !category || !typeVariants?.length) return [];
  const rows = [];
  const PAGE = 1000;
  for (let offset = 0; offset < 3000; offset += PAGE) {
    const { data, error } = await sb
      .from("listings")
      .select(
        "id,title,description,location_detail,shop_location,price,currency,type,category,city,district,total_area,net_area,land_area,created_at,expires_at"
      )
      .eq("status", "active")
      .eq("admin_status", "approved")
      .eq("city", city)
      .in("category", expandCategoryFilterValues(category))
      .in("type", typeVariants)
      .gt("price", 0)
      .lte("created_at", new Date().toISOString())
      .or(`expires_at.is.null,expires_at.gte.${new Date().toISOString().slice(0, 10)}`)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + PAGE - 1);
    if (error) throw new Error(error.message || "fetchPriceAnalysisSamples");
    rows.push(...(data || []));
    if (!data || data.length < PAGE) break;
  }
  return rows;
}

export async function fetchPendingListingsCount() {
  const sb = getSupabase();

  const { count } = await sb
    .from("listings")
    .select("id", {
      count: "exact",
      head: true
    })
    .eq("admin_status", "pending");

  return count || 0;
}

export async function fetchListingViewsFallback(listingId) {
  const row = await fetchListingRow(listingId);
  return Number(row?.views || 0);
}

export function mapListingSummary(l) {
  if (!l) return null;
  const sellerDisplay = resolveSellerDisplay(l);

  return {
    ...l,
    extra_fields: sanitizePublicExtraFields(l.extra_fields),
    seller: sellerDisplay.name,
    verified: l.profiles?.verified || false,
    daysOld: l.created_at ? Math.floor((Date.now() - new Date(l.created_at)) / 86400000) : 0,
    timeAgo: formatListingTimeAgo(l.created_at),
    sellerId: l.user_id,
    sellerName: sellerDisplay.name,
    sellerAvatar: sellerDisplay.avatarUrl,
    sellerAccountType: l.profiles?.account_type || "individual",
    sellerPhone: l.profiles?.phone || "",
    sellerInit: sellerDisplay.initial,
    accountType: l.profiles?.account_type || "individual",
    photo: l.listing_images?.find(i => i.is_main)?.url || l.listing_images?.[0]?.url || null,
    images: (l.listing_images || [])
      .sort((a, b) => (b.is_main ? 1 : 0) - (a.is_main ? 1 : 0))
      .map(i => i.url),
    desc: l.description || "",
    priceNum: parseFloat(String(l.price || "0").replace(/,/g, "")) || 0,
    rooms: l.rooms ?? null,
    video_url: l.video_url || null,
    external_url: l.external_url || null
  };
}

function filterValueToArray(value) {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (value === 0) return ["0"];
  if (value === "" || value === null || value === undefined || value === "الكل") return [];
  return String(value).split(/[،,]/).map(x => x.trim()).filter(Boolean);
}

function isFilledFilterValue(value) {
  if (Array.isArray(value)) return value.length > 0;
  return value !== undefined && value !== null && value !== "" && value !== "الكل" && value !== "newest";
}

function notExpiredOrFilter() {
  return `expires_at.is.null,expires_at.gte.${new Date().toISOString().slice(0, 10)}`;
}
function escapePostgrestLikeValue(value) {
  return String(value).replace(/[%*_]/g, "").replace(/[(),]/g, "").trim();
}

function expandFacingSearchValues(value) {
  const raw = String(value || "").trim();
  const variants = {
    "شمالي": ["شمال", "شمالي"],
    "شمال": ["شمال", "شمالي"],
    "جنوبي": ["جنوب", "جنوبي", "قبلي"],
    "جنوب": ["جنوب", "جنوبي", "قبلي"],
    "قبلي": ["جنوب", "جنوبي", "قبلي"],
    "شرقي": ["شرق", "شرقي"],
    "شرق": ["شرق", "شرقي"],
    "غربي": ["غرب", "غربي"],
    "غرب": ["غرب", "غربي"],
    "شمال شرقي": ["شمال شرق", "شمال شرقي"],
    "شمال شرق": ["شمال شرق", "شمال شرقي"],
    "شمال غربي": ["شمال غرب", "شمال غربي"],
    "شمال غرب": ["شمال غرب", "شمال غربي"],
    "جنوب شرقي": ["جنوب شرق", "جنوب شرقي"],
    "جنوب شرق": ["جنوب شرق", "جنوب شرقي"],
    "جنوب غربي": ["جنوب غرب", "جنوب غربي"],
    "جنوب غرب": ["جنوب غرب", "جنوب غربي"]
  };

  return variants[raw] || [raw];
}

function buildFacingOrFilter(values) {
  const terms = [...new Set(
    filterValueToArray(values)
      .flatMap(expandFacingSearchValues)
      .map(escapePostgrestLikeValue)
      .filter(Boolean)
  )];

  return terms.length ? terms.map(v => `facing_dir.ilike.%${v}%`).join(",") : "";
}

function normalizeListingType(value) {
  if (!isFilledFilterValue(value)) return null;

  const map = {
    "للبيع": "sell",
    "بيع": "sell",
    sell: "sell",
    "للإيجار": "rent",
    "للايجار": "rent",
    "إيجار": "rent",
    "ايجار": "rent",
    rent: "rent",
    lease: "rent",
    "تأجير": "rent",
    "مطلوب شراء": "want_buy",
    want_buy: "want_buy",
    "مطلوب إيجار": "want_rent",
    "مطلوب ايجار": "want_rent",
    want_rent: "want_rent"
  };

  return map[value] || value;
}

function normalizeTextSearchValue(value) {
  if (!isFilledFilterValue(value)) return null;
  return String(value).split("(")[0].trim();
}

function getCategoryFilterValues(value) {
  if (!isFilledFilterValue(value)) return [];
  return expandCategoryFilterValues(value);
}

function filterNumber(value) {
  if (!isFilledFilterValue(value)) return null;
  const western = String(value)
    .replace(/[٠-٩]/g, d => "0123456789"["٠١٢٣٤٥٦٧٨٩".indexOf(d)])
    .replace(/[۰-۹]/g, d => "0123456789"["۰۱۲۳۴۵۶۷۸۹".indexOf(d)])
    .replace(/,/g, "");
  const n = Number(western);
  return Number.isFinite(n) ? n : null;
}
function buildAreaRangeOrFilter(minArea, maxArea) {
  let min = filterNumber(minArea);
  let max = filterNumber(maxArea);
  if (min !== null && max !== null && min > max) [min, max] = [max, min];

  if ((min !== null && !Number.isFinite(min)) || (max !== null && !Number.isFinite(max))) return "";
  if (min === null && max === null) return "";

  const columns = ["net_area", "total_area", "land_area", "build_area"];

  return columns.map(col => {
    const parts = [];
    if (min !== null) parts.push(`${col}.gte.${min}`);
    if (max !== null) parts.push(`${col}.lte.${max}`);
    return parts.length === 1 ? parts[0] : `and(${parts.join(",")})`;
  }).join(",");
}

function applyApprovedListingsQueryFilters(query, filterInput = {}) {
  const advanced = filterInput?.filters || {};
  query = applyAdvertiserTypeQuery(query, filterInput?.advertiserType || advanced.advertiserType);

  const activeType = filterInput?.activeType ?? advanced.activeType ?? "الكل";
  const activeCity = filterInput?.activeCity ?? advanced.activeCity ?? "الكل";
  const activeDistrict = filterInput?.activeDistrict ?? advanced.activeDistrict ?? "الكل";
  const activeVillage = filterInput?.activeVillage ?? advanced.activeVillage ?? "الكل";

  const type = normalizeListingType(activeType);
  if (type) query = query.eq("type", type);

  if (isFilledFilterValue(activeCity)) query = query.eq("city", activeCity);
  if (isFilledFilterValue(activeDistrict)) query = query.eq("district", activeDistrict);
  if (isFilledFilterValue(activeVillage)) query = query.eq("village", activeVillage);

  if (isFilledFilterValue(advanced.category)) {
    const categoryValues = getCategoryFilterValues(advanced.category);
    if (categoryValues.length === 1) query = query.eq("category", categoryValues[0]);
    else if (categoryValues.length > 1) query = query.in("category", categoryValues);
  }

  const pricedOnly = advanced.pricedOnly === true || advanced.pricedOnly === "true" || advanced.priceMode === "priced";
  const hasPriceRange = isFilledFilterValue(advanced.minPrice) || isFilledFilterValue(advanced.maxPrice);
  const hasCurrencyFilter = isFilledFilterValue(advanced.currency);

  if (hasCurrencyFilter) query = query.eq("currency", advanced.currency);

  // اختيار العملة وحده لا يحذف «السعر عند التواصل» (0).
  if (pricedOnly || hasPriceRange) {
    query = query.gt("price", 0);
  }

  let minPrice = filterNumber(advanced.minPrice);
  let maxPrice = filterNumber(advanced.maxPrice);
  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) [minPrice, maxPrice] = [maxPrice, minPrice];
  if (minPrice !== null) query = query.gte("price", minPrice);
  if (maxPrice !== null) query = query.lte("price", maxPrice);

  const areaRangeOr = buildAreaRangeOrFilter(advanced.minArea, advanced.maxArea);
  if (areaRangeOr) query = query.or(areaRangeOr);

  if (isFilledFilterValue(advanced.beds)) {
    if (advanced.beds === "5+") {
      query = query.gte("rooms", 5);
    } else {
      query = query.eq("rooms", Number(advanced.beds));
    }
  }

  const floorList = filterValueToArray(advanced.floor).map(Number).filter(Number.isFinite);
  if (floorList.length === 1) query = query.eq("floor", floorList[0]);
  else if (floorList.length > 1) query = query.in("floor", floorList);

  const ownership = normalizeTextSearchValue(advanced.ownership);
  if (ownership) {
    // «طابو نظامي (أخضر)» يطابق «طابو أخضر» و«طابو نظامي» معاً.
    if (ownership.includes("نظامي") || ownership.includes("أخضر") || ownership.includes("اخضر")) {
      query = query.or("ownership.ilike.%نظامي%,ownership.ilike.%أخضر%,ownership.ilike.%اخضر%");
    } else {
      query = query.ilike("ownership", `%${ownership}%`);
    }
  }

  const facingOr = buildFacingOrFilter(advanced.facing);
  if (facingOr) query = query.or(facingOr);

  if (isFilledFilterValue(advanced.condition)) query = query.eq("condition", advanced.condition);
  if (isFilledFilterValue(advanced.finishing)) query = query.eq("finishing", advanced.finishing);
  if (isFilledFilterValue(advanced.heating)) query = query.eq("heating", advanced.heating);

  if (advanced.elevator === "يوجد") query = query.eq("elevator", true);
  if (advanced.elevator === "لا يوجد") query = query.or("elevator.is.null,elevator.eq.false");

  if (advanced.parking === "يوجد") query = query.eq("parking", true);
  if (advanced.parking === "لا يوجد") query = query.or("parking.is.null,parking.eq.false");

  if (advanced.furnished === "مفروش") query = query.eq("furnished", "مفروش");
  if (advanced.furnished === "غير مفروش") query = query.neq("furnished", "مفروش");

  if (advanced._newOnly) {
    const oneMonthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    query = query.gte("created_at", oneMonthAgo);
  }

  return query;
}

export async function fetchApprovedListingsPage({
  limit = 50,
  beforeCreatedAt = null,
  filters = {}
} = {}) {
  const sb = getSupabase();
  if (!sb) return [];

  let query = sb
    .from("listings")
    .select(`${PUBLIC_LISTING_COLUMNS}, advertiser_type:extra_fields->>advertiser_type, owner_direct:extra_fields->>owner_direct, profiles(id,name,avatar_url,verified,account_type,phone), listing_images(url,is_main)`)
    .eq("status", "active")
    .eq("admin_status", "approved")
    .lte("created_at", new Date().toISOString())
    .or(notExpiredOrFilter());

  query = applyApprovedListingsQueryFilters(query, filters);

  query = query
    .order("created_at", {
      ascending: false
    })
    .limit(limit);

  if (beforeCreatedAt) {
    query = query.lt("created_at", beforeCreatedAt);
  }

  const { data, error } = await query;

  handleError(error, "fetchApprovedListingsPage");

  return (data || []).map(mapListingSummary);
}

export function subscribeToListingsChanges(onChange) {
  if (!shouldStartListingRealtime()) return () => {};

  const sb = getSupabase();
  if (!sb) return () => {};

  const ch = sb
    .channel("listings-changes")
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "listings"
      },
      () => onChange?.()
    )
    .subscribe();

  return () => sb.removeChannel(ch);
}
