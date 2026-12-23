/**
 * searchService.js
 * طبقة البيانات للبحث الذكي عن الإعلانات
 */

import { getSupabase } from "../../shared/services/supabaseClient.js";
import { formatListingTimeAgo } from "../../shared/utils/time.js";
import { getAllDistrictNames as getAllCachedDistrictNames } from "./geoCache.js";

// أعمدة عامة صريحة فقط: ما تحتاجه البطاقة والفلترة النصية في الصفحة.
// لا extra_fields (فيها قيم إدارية لا يمكن تجريدها على مستوى العميل)،
// ولا هاتف الإعلان أو البروفايل، ولا messenger_id/external_url.
const SEARCH_COLUMNS = [
  "id", "user_id", "title", "description", "price", "currency", "type",
  "category", "city", "district", "village", "total_area", "net_area",
  "land_area", "rooms", "salle", "baths", "floor", "total_floors",
  "ownership", "furnished", "heating", "condition", "finishing", "kitchen",
  "facing_dir", "zone_class", "water_source", "location_detail",
  "warehouse_type", "shop_location", "elevator", "parking", "pool", "solar",
  "compound", "video_url", "created_at"
].join(",");

// قيم النوع كما قد تكون مخزنة، لكل نوع موحّد.
const TYPE_VALUES = {
  sell: ["sell", "للبيع"],
  rent: ["rent", "lease", "للإيجار", "تأجير"],
  want_buy: ["want_buy", "مطلوب شراء"],
  want_rent: ["want_rent", "مطلوب للإيجار", "مطلوب إيجار"]
};

function mapSearchRow(row) {
  const { profiles, listing_images, ...listing } = row || {};
  const images = [...(listing_images || [])]
    .sort((a, b) => (b.is_main ? 1 : 0) - (a.is_main ? 1 : 0))
    .map(image => image.url)
    .filter(Boolean);
  return {
    ...listing,
    seller: profiles?.name || "مستخدم",
    sellerName: profiles?.name || "",
    sellerInit: (profiles?.name || "م")[0],
    verified: profiles?.verified || false,
    accountType: profiles?.account_type || "individual",
    sellerAccountType: profiles?.account_type || "individual",
    sellerId: listing.user_id,
    photo: images[0] || null,
    images,
    daysOld: listing.created_at
      ? Math.floor((Date.now() - new Date(listing.created_at)) / 86400000)
      : 0,
    timeAgo: formatListingTimeAgo(listing.created_at)
  };
}

/**
 * بناء استعلام Supabase بالفلاتر التي يمكن تطبيقها على مستوى الخادم
 * (الفلاتر النصية المعقدة تُطبَّق لاحقاً على مستوى العميل في الصفحة)
 */
function applyServerFilters(qb, pq) {
  let q = qb;
  // OR للفئات — Supabase يدعم in()
  if (pq.categories?.length === 1) q = q.eq("category", pq.categories[0]);
  else if (pq.categories?.length > 1) q = q.in("category", pq.categories);
  // النوع: المطلوب صراحةً فقط، وإلا عروض بيع/إيجار حصراً.
  const types = (pq.listingTypes?.length ? pq.listingTypes : ["sell", "rent"])
    .flatMap(type => TYPE_VALUES[type] || [type]);
  q = q.in("type", types);
  // المدينة مطابقة تامة حتى لا تختلط دمشق بريف دمشق.
  if (pq.city)     q = q.eq("city", pq.city);
  if (pq.district) q = q.ilike("district", `%${pq.district}%`);
  if (pq.area.min != null)  q = q.gte("total_area", pq.area.min);
  if (pq.area.max != null)  q = q.lte("total_area", pq.area.max);
  if (pq.rooms.min != null) q = q.gte("rooms", pq.rooms.min);
  if (pq.rooms.max != null) q = q.lte("rooms", pq.rooms.max);
  // حد السعر لا يُطبق إلا على عملته إن ذُكرت في الاستعلام.
  if (pq.currency) q = q.eq("currency", pq.currency);
  if (pq.price.min != null) q = q.gte("price", pq.price.min);
  if (pq.price.max != null) q = q.lte("price", pq.price.max);
  for (const f of ["elevator", "parking", "pool", "solar"]) {
    if (pq.features?.[f]) q = q.eq(f, true);
    if (pq.excludedFeatures?.[f]) q = q.eq(f, false);
  }
  // بحث الهاتف يتم على الخادم دون إرجاع الرقم في الحمولة.
  if (pq.phoneQuery) q = q.ilike("phone", `%${pq.phoneQuery}%`);
  return q;
}

/**
 * بحث الإعلانات النشطة مع تطبيق الفلاتر القابلة للتنفيذ على الخادم
 * يُرجع نتائج خام على دفعات صغيرة؛ التصنيف والتصفية النصية تتم في الواجهة
 */
export async function searchListings(parsedQuery, options = {}) {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase not ready");

  const limit = Math.min(Number(options.limit) || 60, 100);
  const offset = Math.max(Number(options.offset) || 0, 0);

  let query = sb
    .from("listings")
    .select(`${SEARCH_COLUMNS}, profiles(id,name,verified,account_type), listing_images(url,is_main)`)
    .eq("status", "active")
    .eq("admin_status", "approved")
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  query = applyServerFilters(query, parsedQuery);

  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map(mapSearchRow);
}

/**
 * جلب أسماء كل الأحياء (موحَّدة بدون تكرار) لاستخدامها في كشف الحي من نص البحث
 */
export async function getAllDistrictNames() {
  try {
    return await getAllCachedDistrictNames();
  } catch {
    return [];
  }
}
