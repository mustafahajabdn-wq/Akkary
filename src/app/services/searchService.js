/**
 * searchService.js
 * طبقة البيانات للبحث الذكي عن الإعلانات
 */

import { getSupabase } from "../../shared/services/supabaseClient.js";
import { formatListingTimeAgo } from "../../shared/utils/time.js";
import { getAllDistrictNames as getAllCachedDistrictNames } from "./geoCache.js";
import { expandCategoryFilterValues } from "../../shared/utils/categoryGroups.js";
import { resolveSellerDisplay } from "../../shared/utils/sellerDisplay.js";
import { applyAdvertiserTypeQuery } from "../../shared/utils/listingFilters.js";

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
  "compound", "video_url", "created_at", "expires_at"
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
  const sellerDisplay = resolveSellerDisplay(listing, profiles);
  return {
    ...listing,
    seller: sellerDisplay.name,
    sellerName: sellerDisplay.name,
    sellerAvatar: sellerDisplay.avatarUrl,
    sellerInit: sellerDisplay.initial,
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
function applyServerFilters(qb, pq, strict = true) {
  let q = qb;
  // المنتهي لا يظهر؛ الفارغ غير منتهٍ.
  const today = new Date().toISOString().slice(0, 10);
  q = q.or(`expires_at.is.null,expires_at.gte.${today}`);
  // OR للفئات؛ «محل»/«محل تجاري» صيغتان، و«شقة»/«بيت»/«منزل» فئة واحدة.
  const categories = [...new Set((pq.categories || []).flatMap(cat =>
    expandCategoryFilterValues(cat)))];
  if (categories.length === 1) q = q.eq("category", categories[0]);
  else if (categories.length > 1) q = q.in("category", categories);
  const types = (pq.listingTypes?.length ? pq.listingTypes : ["sell", "rent"])
    .flatMap(type => TYPE_VALUES[type] || [type]);
  q = q.in("type", types);
  if (pq.city)     q = q.eq("city", pq.city);
  // البحث المرن (strict=false): الحي والمساحة والغرف والسعر والميزات
  // شروط ترتيب لا إقصاء، حتى لا يخرج صفر نتائج لغياب مصعد مثلاً.
  // تبقى صارمة: الفئة، نوع العملية، المدينة، العملة، الهاتف، المنتهي.
  if (strict && pq.district) q = q.ilike("district", `%${pq.district}%`);
  // المساحة في أي عمود مساحة فعلي، لا total_area فقط حتى لا تضيع الأراضي.
  const areaCols = ["total_area", "land_area", "net_area", "build_area"];
  if (strict && pq.area.exact != null) {
    q = q.or(areaCols.map(c => `${c}.eq.${pq.area.exact}`).join(","));
  } else if (strict && (pq.area.min != null || pq.area.max != null)) {
    q = q.or(areaCols.map(c => {
      const parts = [];
      if (pq.area.min != null) parts.push(`${c}.${pq.area.minExclusive ? "gt" : "gte"}.${pq.area.min}`);
      if (pq.area.max != null) parts.push(`${c}.${pq.area.maxExclusive ? "lt" : "lte"}.${pq.area.max}`);
      return parts.length === 1 ? parts[0] : `and(${parts.join(",")})`;
    }).join(","));
  }
  if (strict && pq.rooms.exact != null) q = q.eq("rooms", pq.rooms.exact);
  if (strict && pq.rooms.min != null) q = pq.rooms.minExclusive ? q.gt("rooms", pq.rooms.min) : q.gte("rooms", pq.rooms.min);
  if (strict && pq.rooms.max != null) q = pq.rooms.maxExclusive ? q.lt("rooms", pq.rooms.max) : q.lte("rooms", pq.rooms.max);
  if (pq.currency) q = q.eq("currency", pq.currency);
  // «السعر عند التواصل» (0) لا يمر من أي حد أو سعر دقيق في الدفعة الصارمة.
  if (strict && (pq.price.min != null || pq.price.max != null || pq.price.exact != null)) q = q.gt("price", 0);
  if (strict && pq.price.exact != null) q = q.eq("price", pq.price.exact);
  if (strict && pq.price.min != null) q = pq.price.minExclusive ? q.gt("price", pq.price.min) : q.gte("price", pq.price.min);
  if (strict && pq.price.max != null) q = pq.price.maxExclusive ? q.lt("price", pq.price.max) : q.lte("price", pq.price.max);
  for (const f of ["elevator", "parking", "pool", "solar"]) {
    if (strict && pq.features?.[f]) q = q.eq(f, true);
    // الاستبعاد يُفحص على العميل حتى لا يُسقط الخادم من قيمته null مجهولة.
  }
  // بحث الهاتف في الرقمين، على الخادم دون إرجاع الرقم في الحمولة.
  if (pq.phoneQuery) q = q.or(`phone.ilike.%${pq.phoneQuery}%,phone2.ilike.%${pq.phoneQuery}%`);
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
    .select(`${SEARCH_COLUMNS}, advertiser_type:extra_fields->>advertiser_type, owner_direct:extra_fields->>owner_direct, profiles(id,name,avatar_url,verified,account_type), listing_images(url,is_main)`)
    .eq("status", "active")
    .eq("admin_status", "approved")
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  query = applyServerFilters(query, parsedQuery, options.strict !== false);
  query = applyAdvertiserTypeQuery(query, options.advertiserType);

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
