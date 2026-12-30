import { getCategoryTypeSlug } from "../shared/categoryTypeSlugs.js";
import { buildNameIndex, canonicalGeoName } from "../shared/geoNames.js";

const SITE_URL = "https://www.blabladar.com";
const PAGE_SIZE = 1000;
const MAX_SITEMAP_URLS = 50000;
const MIN_CITY_COUNT = 3;
const MIN_AREA_COUNT = 3;
// صفحة حي+فئة بإعلان واحد صفحة رقيقة مكررة؛ لا تدخل السايت ماب قبل 3 إعلانات.
const MIN_CATEGORY_AREA_COUNT = 3;

const SUPABASE_URL = (
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  ""
).replace(/\/+$/, "");

// مثل بقية دوال api: service_role أولاً (يتجاوز RLS)، ثم anon احتياطاً
// فعلياً عند فشل الجلب، لا مجرد بديل عند غياب المتغير.
const SUPABASE_KEYS = [
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  process.env.SUPABASE_SERVICE_KEY,
  process.env.SUPABASE_SERVICE_KEY_ADMIN,
  process.env.SUPABASE_ANON_KEY,
  process.env.VITE_SUPABASE_ANON_KEY,
].filter((key, index, keys) => key && keys.indexOf(key) === index);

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

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// جلب REST مباشر على نمط api/listing-page.js وapi/area-page.js اللتين
// تعملان من القاعدة نفسها في الإنتاج، بدل supabase-js وعدّ exact اللذين
// كانا يسقطان بالسايت ماب كله إلى ثلاث صفحات ثابتة. التصفح بمؤشر id
// (id > آخر معرّف) لا offset، وأعمدة مثبتة فقط بلا updated_at، وفلترة
// الانتهاء محلياً، فالاستعلام أخف ما يمكن على القاعدة.
async function fetchListingsPage(key, lastId) {
  const params = new URLSearchParams({
    select: "id,created_at,city,district,category,type,expires_at",
    status: "eq.active",
    admin_status: "eq.approved",
    order: "id.asc",
    limit: String(PAGE_SIZE),
  });
  if (lastId > 0) params.set("id", `gt.${lastId}`);

  let lastError = null;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(
        `${SUPABASE_URL}/rest/v1/listings?${params.toString()}`,
        {
          headers: {
            apikey: key,
            Authorization: `Bearer ${key}`,
            Accept: "application/json",
          },
          signal: AbortSignal.timeout(15000),
        }
      );

      if (!response.ok) {
        const message = await response.text().catch(() => "");
        throw new Error(
          `Supabase sitemap fetch failed: ${response.status} ${message.slice(0, 300)}`
        );
      }

      const rows = await response.json();
      if (!Array.isArray(rows)) {
        throw new Error("Supabase sitemap fetch returned a non-array response");
      }
      return rows;
    } catch (error) {
      lastError = error;
      if (attempt < 3) await sleep(attempt * 300);
    }
  }

  throw lastError || new Error("Supabase sitemap fetch failed");
}

async function fetchActiveListings() {
  if (!SUPABASE_URL || SUPABASE_KEYS.length === 0) {
    throw new Error("Missing Supabase env vars for sitemap");
  }

  const today = new Date().toISOString().slice(0, 10);
  const listings = [];
  let lastId = 0;
  let lastError = null;

  // كل مفتاح يكمل من حيث توقف سابقه: إن فشل service_role من أول صفحة
  // جرّبنا anon، وإن فشلت صفحة لاحقة أكملنا بالمفتاح التالي من الصفحة
  // نفسها، وإن تعذّر الكل احتفظنا بما جُلب بدل السقوط لثلاث صفحات.
  for (const key of SUPABASE_KEYS) {
    try {
      while (listings.length < MAX_SITEMAP_URLS) {
        const page = await fetchListingsPage(key, lastId);
        if (page.length === 0) {
          return { listings: listings.slice(0, MAX_SITEMAP_URLS), complete: true };
        }

        lastId = Number(page[page.length - 1]?.id) || lastId;
        for (const item of page) {
          const expires = item?.expires_at ? String(item.expires_at).slice(0, 10) : "";
          if (!expires || expires >= today) listings.push(item);
        }

        if (page.length < PAGE_SIZE) {
          return { listings: listings.slice(0, MAX_SITEMAP_URLS), complete: true };
        }
      }

      return { listings: listings.slice(0, MAX_SITEMAP_URLS), complete: true };
    } catch (error) {
      lastError = error;
      console.error(
        `sitemap listings fetch failed after id ${lastId}, trying next key if any:`,
        error
      );
    }
  }

  if (listings.length > 0) {
    return { listings, complete: false };
  }

  throw lastError || new Error("Sitemap listings fetch failed");
}

function getItemLastmod(item) {
  return item?.updated_at || item?.created_at || null;
}

function applyLastmod(current, itemLastmod) {
  if (itemLastmod && (!current.lastmod || itemLastmod > current.lastmod)) {
    current.lastmod = itemLastmod;
  }
}

// أسماء المدن والأحياء الرسمية من الجداول، لتوحيد صيغ الإعلانات
// (ادلب/إدلب) قبل التجميع فلا تتفرع صفحة المنطقة الواحدة صفحتين.
// فشل الجلب لا يُسقط السايت ماب: نرجع للأسماء كما في الإعلانات.
async function fetchGeoNameIndexes() {
  if (!SUPABASE_URL || SUPABASE_KEYS.length === 0) return null;
  const fetchNames = async (key, table) => {
    const response = await fetch(
      `${SUPABASE_URL}/rest/v1/${table}?select=name&limit=2000`,
      {
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(10000),
      }
    );
    if (!response.ok) throw new Error(`${table} fetch failed: ${response.status}`);
    const rows = await response.json();
    return Array.isArray(rows) ? rows.map((row) => row?.name).filter(Boolean) : [];
  };
  for (const key of SUPABASE_KEYS) {
    try {
      const [cityNames, districtNames, villageNames] = await Promise.all([
        fetchNames(key, "cities"),
        fetchNames(key, "districts"),
        fetchNames(key, "villages"),
      ]);
      return {
        city: buildNameIndex(cityNames),
        district: buildNameIndex([...districtNames, ...villageNames]),
      };
    } catch (error) {
      console.error("sitemap geo names fetch failed, trying next key if any:", error);
    }
  }
  return null;
}

function buildAreaUrls(listings, geoIndexes = null) {
  const cities = new Map();
  const areas = new Map();
  const categoryAreas = new Map();
  const cityCategoryAreas = new Map();

  for (const item of listings) {
    const city = canonicalGeoName(item?.city, geoIndexes?.city);
    const district = canonicalGeoName(item?.district, geoIndexes?.district);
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

    if (categoryTypeSlug) {
      const k = `${city}||${categoryTypeSlug}`;
      const e = cityCategoryAreas.get(k) || { city, categoryTypeSlug, count: 0, lastmod: itemLastmod };
      e.count += 1; applyLastmod(e, itemLastmod); cityCategoryAreas.set(k, e);
    }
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

  const cityCategoryUrls = [...cityCategoryAreas.values()]
    .filter((a) => a.count >= MIN_CATEGORY_AREA_COUNT)
    .map((a) => sitemapUrl(`${SITE_URL}/real-estate/${slugifyArabic(a.city)}/${a.categoryTypeSlug}`, a.lastmod, "0.95"));
  return [...cityUrls, ...cityCategoryUrls, ...generalAreaUrls, ...categoryAreaUrls];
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
    const [{ listings, complete }, geoIndexes] = await Promise.all([
      fetchActiveListings(),
      fetchGeoNameIndexes().catch(() => null),
    ]);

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

    const areaUrls = buildAreaUrls(listings, geoIndexes);
    const allUrls = [...staticUrls, ...areaUrls, ...listingUrls].slice(
      0,
      MAX_SITEMAP_URLS
    );

    // كاش CDN ساعة، وبعدها تُقدَّم النسخة القديمة أثناء التجديد حتى يوم،
    // فلا يصطدم زاحف Google بتجديد بطيء أو فاشل. النسخة الجزئية كاشها
    // قصير حتى تُستكمل قريباً ولا تثبت ناقصة.
    sendSitemap(
      res,
      allUrls,
      complete
        ? "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400"
        : "public, max-age=60, s-maxage=300, stale-while-revalidate=600"
    );
  } catch (error) {
    console.error("sitemap error:", error);

    // سايت ماب متدهور بالصفحات الثابتة خير من 503 يقرأه Google فشل جلب،
    // وكاشه قصير حتى تُعاد المحاولة الكاملة قريباً.
    sendSitemap(res, staticSitemapUrls(), "public, max-age=60, s-maxage=60");
  }
}
