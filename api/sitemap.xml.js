import { createClient } from "@supabase/supabase-js";
import { getCategoryTypeSlug } from "../shared/categoryTypeSlugs.js";

const SITE_URL = "https://www.blabladar.com";
const PAGE_SIZE = 1000;
const MAX_SITEMAP_URLS = 50000;
const MIN_CITY_COUNT = 3;
const MIN_AREA_COUNT = 3;
// صفحة حي+فئة بإعلان واحد صفحة رقيقة مكررة؛ لا تدخل السايت ماب قبل 3 إعلانات.
const MIN_CATEGORY_AREA_COUNT = 3;

const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL;

// مثل بقية دوال api: service_role أولاً (يتجاوز RLS وأسرع)، ثم anon احتياطاً.
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY;

function escapeXml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function encodeLoc(loc) {
  return encodeURI(loc);
}

function normalizeLastmod(value) {
  if (!value) return null;

  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;

  return date.toISOString();
}

function sitemapUrl(loc, lastmod = null, priority = "0.8") {
  const normalizedLastmod = normalizeLastmod(lastmod);

  return `
  <url>
    <loc>${escapeXml(encodeLoc(loc))}</loc>
    ${normalizedLastmod ? `<lastmod>${escapeXml(normalizedLastmod)}</lastmod>` : ""}
    <priority>${priority}</priority>
  </url>`;
}

function slugifyArabic(value) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[\/\\?#&]+/g, "-")
    .replace(/-+/g, "-");
}

function getSupabase() {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    throw new Error("Missing Supabase env vars for sitemap");
  }

  return createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

function activeListingsQuery(supabase, today, columns, options) {
  return supabase
    .from("listings")
    .select(columns, options)
    .eq("status", "active")
    .eq("admin_status", "approved")
    .or(`expires_at.is.null,expires_at.gte.${today}`);
}

async function fetchActiveListings() {
  const supabase = getSupabase();
  const today = new Date().toISOString().slice(0, 10);
  const columns = "id,created_at,updated_at,city,district,category,type";

  // العدد أولاً حتى تُجلب الصفحات بالتوازي لا بالتتابع؛ التتابع مع نمو
  // الإعلانات تجاوز مهلة الدالة فصار Google يرد «Couldn't fetch».
  const { count, error: countError } = await activeListingsQuery(
    supabase,
    today,
    "id",
    { count: "exact", head: true }
  );

  if (countError) {
    throw new Error(`Sitemap listings count failed: ${countError.message}`);
  }

  const total = Math.min(count || 0, MAX_SITEMAP_URLS);
  const pageCount = Math.ceil(total / PAGE_SIZE);
  const listings = new Array(total);
  const CONCURRENCY = 6;
  let nextPage = 0;

  async function fetchPage(pageIndex) {
    const from = pageIndex * PAGE_SIZE;
    const to = Math.min(from + PAGE_SIZE, total) - 1;
    const { data, error } = await activeListingsQuery(supabase, today, columns)
      .order("id", { ascending: true })
      .range(from, to);

    if (error) {
      throw new Error(`Sitemap listings fetch failed: ${error.message}`);
    }

    const page = Array.isArray(data) ? data : [];
    page.forEach((item, index) => {
      listings[from + index] = item;
    });
  }

  async function worker() {
    while (nextPage < pageCount) {
      const pageIndex = nextPage;
      nextPage += 1;
      await fetchPage(pageIndex);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, pageCount) }, () => worker())
  );

  return listings.filter(Boolean);
}

function getItemLastmod(item) {
  return item?.updated_at || item?.created_at || null;
}

function applyLastmod(current, itemLastmod) {
  if (itemLastmod && (!current.lastmod || itemLastmod > current.lastmod)) {
    current.lastmod = itemLastmod;
  }
}

function buildAreaUrls(listings) {
  const cities = new Map();
  const areas = new Map();
  const categoryAreas = new Map();

  for (const item of listings) {
    const city = String(item?.city || "").trim();
    const district = String(item?.district || "").trim();
    const category = String(item?.category || "").trim();
    const type = String(item?.type || "").trim();
    const categoryTypeSlug = getCategoryTypeSlug(category, type);

    // إعلانات «مطلوب» ليست عروضاً، فلا تُحتسب في عدّادات صفحات المناطق.
    if (!city || (type !== "sell" && type !== "rent")) continue;

    const itemLastmod = getItemLastmod(item);

    const cityEntry = cities.get(city) || { city, count: 0, lastmod: itemLastmod };
    cityEntry.count += 1;
    applyLastmod(cityEntry, itemLastmod);
    cities.set(city, cityEntry);

    if (!district) continue;

    const areaKey = `${city}||${district}`;
    const area = areas.get(areaKey) || {
      city,
      district,
      count: 0,
      lastmod: itemLastmod,
    };

    area.count += 1;
    applyLastmod(area, itemLastmod);
    areas.set(areaKey, area);

    if (!categoryTypeSlug) continue;

    const categoryAreaKey = `${city}||${district}||${categoryTypeSlug}`;
    const categoryArea = categoryAreas.get(categoryAreaKey) || {
      city,
      district,
      categoryTypeSlug,
      count: 0,
      lastmod: itemLastmod,
    };

    categoryArea.count += 1;
    applyLastmod(categoryArea, itemLastmod);
    categoryAreas.set(categoryAreaKey, categoryArea);
  }

  const cityUrls = [...cities.values()]
    .filter((entry) => entry.count >= MIN_CITY_COUNT)
    .map((entry) =>
      sitemapUrl(
        `${SITE_URL}/real-estate/${slugifyArabic(entry.city)}`,
        entry.lastmod,
        "0.95"
      )
    );

  const generalAreaUrls = [...areas.values()]
    .filter((area) => area.count >= MIN_AREA_COUNT)
    .map((area) => {
      const citySlug = slugifyArabic(area.city);
      const districtSlug = slugifyArabic(area.district);

      return sitemapUrl(
        `${SITE_URL}/real-estate/${citySlug}/${districtSlug}`,
        area.lastmod,
        "0.9"
      );
    });

  const categoryAreaUrls = [...categoryAreas.values()]
    .filter((area) => area.count >= MIN_CATEGORY_AREA_COUNT)
    .map((area) => {
      const citySlug = slugifyArabic(area.city);
      const districtSlug = slugifyArabic(area.district);

      return sitemapUrl(
        `${SITE_URL}/real-estate/${citySlug}/${districtSlug}/${area.categoryTypeSlug}`,
        area.lastmod,
        "0.9"
      );
    });

  return [...cityUrls, ...generalAreaUrls, ...categoryAreaUrls];
}

function staticSitemapUrls() {
  return [
    sitemapUrl(`${SITE_URL}/`, null, "1.0"),
    sitemapUrl(`${SITE_URL}/search`, null, "0.9"),
    sitemapUrl(`${SITE_URL}/about`, null, "0.8"),
  ];
}

function sendSitemap(res, urls, cacheControl) {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>`;

  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", cacheControl);
  res.status(200).send(xml);
}

export default async function handler(req, res) {
  try {
    const listings = await fetchActiveListings();

    const staticUrls = staticSitemapUrls();

    const listingUrls = listings
      .filter((item) => item?.id)
      .map((item) =>
        sitemapUrl(
          `${SITE_URL}/listing/${item.id}`,
          getItemLastmod(item),
          "0.8"
        )
      );

    const areaUrls = buildAreaUrls(listings);
    const allUrls = [...staticUrls, ...areaUrls, ...listingUrls].slice(
      0,
      MAX_SITEMAP_URLS
    );

    // كاش CDN ساعة، وبعدها تُقدَّم النسخة القديمة أثناء التجديد حتى يوم،
    // فلا يصطدم زاحف Google بتجديد بطيء أو فاشل.
    sendSitemap(
      res,
      allUrls,
      "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400"
    );
  } catch (error) {
    console.error("sitemap error:", error);

    // سايت ماب متدهور بالصفحات الثابتة خير من 503 يقرأه Google فشل جلب،
    // وكاشه قصير حتى تُعاد المحاولة الكاملة قريباً.
    sendSitemap(res, staticSitemapUrls(), "public, max-age=60, s-maxage=60");
  }
}
