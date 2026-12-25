import { adminGet } from "./adminApi.js";

const PAGE_SIZE = 1000;
const ID_CHUNK_SIZE = 250;
const CHUNK_CONCURRENCY = 6;
// سوريا على UTC+3 طوال العام، وهو المعتمد نفسه في تقويم الإعلانات.
const DAMASCUS_OFFSET_MS = 3 * 60 * 60 * 1000;

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function safeCount(value) {
  const number = Number(value || 0);
  return Number.isFinite(number) ? Math.max(0, Math.floor(number)) : 0;
}

function countByListingId(rows) {
  return asArray(rows).reduce((map, row) => {
    const key = String(row?.listing_id ?? "").trim();
    if (!key) return map;
    map[key] = (map[key] || 0) + 1;
    return map;
  }, {});
}

function uniqueSorted(values) {
  return [...new Set(values.map(value => String(value || "").trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "ar"));
}

// بداية اليوم بتوقيت دمشق قبل عدد من الأيام، بصيغة UTC للاستعلام.
// اليوم = منذ منتصف ليل دمشق، و7 أيام = اليوم و6 قبله، و30 = اليوم و29 قبله.
export function getPeriodStart(period, now = new Date()) {
  const daysBack = period === "today" ? 0 : period === "week" ? 6 : period === "month" ? 29 : null;
  if (daysBack === null) return "";

  const damascusNow = new Date(now.getTime() + DAMASCUS_OFFSET_MS);
  const startUtc =
    Date.UTC(
      damascusNow.getUTCFullYear(),
      damascusNow.getUTCMonth(),
      damascusNow.getUTCDate() - daysBack
    ) - DAMASCUS_OFFSET_MS;

  return new Date(startUtc).toISOString();
}

async function getAll(basePath, { strict = true } = {}) {
  const allRows = [];

  for (let offset = 0; ; offset += PAGE_SIZE) {
    const separator = basePath.includes("?") ? "&" : "?";
    let page;
    try {
      page = asArray(
        await adminGet(`${basePath}${separator}limit=${PAGE_SIZE}&offset=${offset}`, [])
      );
    } catch (error) {
      // في إحصائيات التفاعل لا نبتلع الخطأ: صفر صامت رقم كاذب.
      if (strict) throw error;
      console.warn("[engagementStats] fetch skipped", basePath, error);
      return allRows;
    }

    allRows.push(...page);
    if (page.length < PAGE_SIZE) break;
  }

  return allRows;
}

async function fetchRowsForListingIds(table, ids, { strict = true } = {}) {
  const chunks = [];
  for (let index = 0; index < ids.length; index += ID_CHUNK_SIZE) {
    chunks.push(ids.slice(index, index + ID_CHUNK_SIZE));
  }

  const rows = [];
  for (let index = 0; index < chunks.length; index += CHUNK_CONCURRENCY) {
    const batch = chunks.slice(index, index + CHUNK_CONCURRENCY);
    const pages = await Promise.all(
      batch.map(chunk =>
        getAll(
          `/rest/v1/${table}?listing_id=in.(${chunk.map(encodeURIComponent).join(",")})&select=listing_id&order=listing_id.asc`,
          { strict }
        )
      )
    );
    for (const page of pages) rows.push(...page);
  }

  return rows;
}

// معيار الظهور العام نفسه في الموقع والتقويم: نشط معتمد غير منتهٍ،
// ولا إعلانات مستقبلية التاريخ. بهذا لا تدخل المعلّقة والمرفوضة والمنتهية.
function applyVisibility(params, now = new Date()) {
  params.set("status", "eq.active");
  params.set("admin_status", "eq.approved");
  params.set("or", `(expires_at.is.null,expires_at.gte.${now.toISOString().slice(0, 10)})`);
  params.set("created_at", `lte.${now.toISOString()}`);
  return params;
}

function buildListingsStatsPath(filters = {}, now = new Date()) {
  const params = new URLSearchParams();
  params.set("select", "id,views,phone_clicks,whatsapp_clicks,created_at,city,type,category");
  params.set("order", "id.asc");
  applyVisibility(params, now);

  const periodStart = getPeriodStart(filters.period, now);
  // created_at له حد أعلى من applyVisibility، فالفترة حد أدنى إضافي بصيغة and.
  if (periodStart) params.set("and", `(created_at.gte.${periodStart})`);
  if (filters.city) params.set("city", `eq.${filters.city}`);
  if (filters.type) params.set("type", `eq.${filters.type}`);
  if (filters.category) params.set("category", `eq.${filters.category}`);

  return `/rest/v1/listings?${params.toString()}`;
}

export async function getAdminEngagementFilterOptions() {
  const params = new URLSearchParams();
  params.set("select", "city,type,category");
  params.set("order", "id.asc");
  applyVisibility(params);

  const rows = await getAll(`/rest/v1/listings?${params.toString()}`);

  return {
    cities: uniqueSorted(rows.map(row => row?.city)),
    types: uniqueSorted(rows.map(row => row?.type)),
    categories: uniqueSorted(rows.map(row => row?.category)),
  };
}

// أحداث الأجهزة المجهولة للإعلانات المفلترة. قبل تشغيل SQL التفعيل
// الجدول غير موجود، فنعيد null وتعمل الأرقام التراكمية كما كانت.
async function fetchDeviceStats(ids) {
  if (!ids.length) return null;
  const chunks = [];
  for (let index = 0; index < ids.length; index += ID_CHUNK_SIZE) {
    chunks.push(ids.slice(index, index + ID_CHUNK_SIZE));
  }
  const rows = [];
  try {
    for (let index = 0; index < chunks.length; index += CHUNK_CONCURRENCY) {
      const batch = chunks.slice(index, index + CHUNK_CONCURRENCY);
      const pages = await Promise.all(
        batch.map(chunk =>
          getAll(
            `/rest/v1/listing_engagement_events?listing_id=in.(${chunk.map(encodeURIComponent).join(",")})&select=event_type,device_id&order=id.asc`
          )
        )
      );
      for (const page of pages) rows.push(...page);
    }
  } catch {
    return null;
  }

  const byType = {
    view: { total: 0, devices: new Set() },
    phone: { total: 0, devices: new Set() },
    whatsapp: { total: 0, devices: new Set() },
  };
  for (const row of rows) {
    const bucket = byType[row?.event_type];
    if (!bucket || !row?.device_id) continue;
    bucket.total += 1;
    bucket.devices.add(String(row.device_id));
  }
  const summarize = bucket => ({
    events: bucket.total,
    uniqueDevices: bucket.devices.size,
    averageRepeat: bucket.devices.size
      ? Math.round((bucket.total / bucket.devices.size) * 10) / 10
      : 0,
  });
  return {
    views: summarize(byType.view),
    phoneClicks: summarize(byType.phone),
    whatsappClicks: summarize(byType.whatsapp),
  };
}

export async function getAdminEngagementStats(filters = {}) {
  const listingRows = await getAll(buildListingsStatsPath(filters));
  const ids = [
    ...new Set(listingRows.map(listing => String(listing?.id ?? "").trim()).filter(Boolean)),
  ];

  const [favoriteRows, conversationRows, deviceStats] = ids.length
    ? await Promise.all([
        fetchRowsForListingIds("favorites", ids),
        fetchRowsForListingIds("conversations", ids),
        fetchDeviceStats(ids),
      ])
    : [[], [], null];

  const totals = listingRows.reduce(
    (result, listing) => {
      result.views += safeCount(listing?.views);
      result.phoneClicks += safeCount(listing?.phone_clicks);
      result.whatsappClicks += safeCount(listing?.whatsapp_clicks);
      return result;
    },
    { views: 0, phoneClicks: 0, whatsappClicks: 0 }
  );

  return {
    ...totals,
    favorites: favoriteRows.length,
    conversations: conversationRows.length,
    deviceStats,
    listings: ids.length,
  };
}

export async function enrichAdminListingsEngagement(listings = []) {
  const rows = asArray(listings);
  const ids = [
    ...new Set(rows.map(item => String(item?.id ?? "").trim()).filter(Boolean)),
  ];

  if (!ids.length) return rows;

  // هنا لا نُفشل صفحة الإعلانات إن تعذر عدّ المفضلة/المحادثات.
  const [favoriteRows, conversationRows] = await Promise.all([
    fetchRowsForListingIds("favorites", ids, { strict: false }),
    fetchRowsForListingIds("conversations", ids, { strict: false }),
  ]);

  const favoritesMap = countByListingId(favoriteRows);
  const conversationsMap = countByListingId(conversationRows);

  return rows.map(listing => {
    const key = String(listing?.id ?? "");

    return {
      ...listing,
      favorites_count: favoritesMap[key] || 0,
      conversations_count: conversationsMap[key] || 0,
    };
  });
}
