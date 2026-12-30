import fs from "node:fs";
import path from "node:path";
import { getAllCategoryTypeDefinitions, getCategoryTypeDefinition, getCategoryTypeSlug } from "../shared/categoryTypeSlugs.js";
import { buildNameIndex, canonicalGeoName } from "../shared/geoNames.js";

const SITE_URL = "https://www.blabladar.com";
const MIN_AREA_LISTINGS = 1;

const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL;

const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY;

function escapeHtml(value = "") {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function cleanText(value = "", max = 170) {
  return String(value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function safeJsonLd(value) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

function normalizeArabic(value = "") {
  return String(value || "")
    .trim()
    .replace(/[ًٌٍَُِّْ]/g, "")
    .replace(/[إأآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function slugToName(value = "") {
  try {
    return decodeURIComponent(String(value || ""))
      .replace(/-/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  } catch {
    return String(value || "")
      .replace(/-/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
}

function nameToSlug(value = "") {
  return encodeURIComponent(
    String(value || "")
      .trim()
      .replace(/\s+/g, "-")
  );
}

function areaUrl(city, district = "", categoryType = "") {
  const citySlug = nameToSlug(city);
  const districtSlug = nameToSlug(district);
  const categorySlug = String(categoryType || "").trim();

  if (districtSlug && categorySlug) {
    return `${SITE_URL}/real-estate/${citySlug}/${districtSlug}/${categorySlug}`;
  }

  return districtSlug
    ? `${SITE_URL}/real-estate/${citySlug}/${districtSlug}`
    : `${SITE_URL}/real-estate/${citySlug}`;
}

function getAreaFromRequest(req) {
  const rawCity = req.query?.city || "";
  const rawDistrict = req.query?.district || "";
  const rawCategoryType = req.query?.categoryType || "";

  const city = cleanText(slugToName(rawCity), 60);
  const district = cleanText(slugToName(rawDistrict), 80);
  const categoryType = cleanText(String(rawCategoryType || "").trim().toLowerCase(), 80);
  const categoryDefinition = categoryType ? getCategoryTypeDefinition(categoryType) : null;

  return { city, district, categoryType, categoryDefinition };
}

function categoryAliases(category = "", categoryDefinition = null) {
  if (Array.isArray(categoryDefinition?.dbCategories) && categoryDefinition.dbCategories.length) {
    return categoryDefinition.dbCategories;
  }

  const key = String(category || "").trim();
  const aliases = {
    "شقة": ["شقة"],
    "بيت عربي": ["بيت عربي", "بيت", "منزل"],
    "محل تجاري": ["محل تجاري", "محل"],
    "فيلا": ["فيلا", "فيلا-مزرعة"],
    "مزرعة": ["مزرعة", "فيلا-مزرعة"],
    "أرض سكنية": ["أرض سكنية", "أرض"],
    "أرض زراعية": ["أرض زراعية"],
    "مكتب": ["مكتب", "عيادة"],
  };

  return aliases[key] || [key].filter(Boolean);
}

async function fetchJson(url) {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    throw new Error("Missing Supabase env vars");
  }

  const response = await fetch(url, {
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      Accept: "application/json",
      Prefer: "count=exact",
    },
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`Supabase fetch failed: ${response.status} ${text}`);
  }

  return response.json();
}

async function fetchAreaListings(city, district, categoryDefinition = null) {
  const today = new Date().toISOString().slice(0, 10);
  const params = new URLSearchParams();

  params.set("select", "*");
  params.set("status", "eq.active");
  params.set("admin_status", "eq.approved");
  params.set("or", `(expires_at.is.null,expires_at.gte.${today})`);
  params.set("order", "created_at.desc");
  params.set("limit", "24");

  if (city) params.set("city", `ilike.${city}`);
  if (district) params.set("district", `ilike.${district}`);

  if (categoryDefinition?.type) {
    params.set("type", `eq.${categoryDefinition.type}`);
  }

  if (categoryDefinition?.category) {
    const values = categoryAliases(categoryDefinition.category, categoryDefinition);
    if (values.length === 1) {
      params.set("category", `eq.${values[0]}`);
    } else if (values.length > 1) {
      params.set("category", `in.(${values.join(",")})`);
    }
  }

  const rows = await fetchJson(`${SUPABASE_URL}/rest/v1/listings?${params.toString()}`);
  return Array.isArray(rows) ? rows : [];
}

// صفوف خفيفة لحساب الإحصاء الحقيقي وروابط الفئات/الأحياء الموجودة فعلاً،
// حتى لا نشير أبداً إلى صفحة فئة فارغة ترد 404.
async function fetchAreaStats(city, district) {
  const today = new Date().toISOString().slice(0, 10);
  const params = new URLSearchParams();

  params.set("select", "category,type,district,price,currency,net_area,total_area");
  params.set("status", "eq.active");
  params.set("admin_status", "eq.approved");
  params.set("or", `(expires_at.is.null,expires_at.gte.${today})`);
  params.set("type", "in.(sell,rent)");
  params.set("limit", "1000");

  if (city) params.set("city", `ilike.${city}`);
  if (district) params.set("district", `ilike.${district}`);

  const rows = await fetchJson(`${SUPABASE_URL}/rest/v1/listings?${params.toString()}`);
  return Array.isArray(rows) ? rows : [];
}

async function loadIndexHtml() {
  const localPath = path.join(process.cwd(), "dist", "index.html");

  if (fs.existsSync(localPath)) {
    return fs.readFileSync(localPath, "utf8");
  }

  const response = await fetch(`${SITE_URL}/index.html?seo-template=1`);
  if (response.ok) return response.text();

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body>
  <div id="root"></div>
</body>
</html>`;
}

function removeOldSeo(html) {
  return String(html || "")
    .replace(/<title>[\s\S]*?<\/title>/i, "")
    .replace(/<meta\s+name=["']description["'][^>]*>/gi, "")
    .replace(/<meta\s+name=["']robots["'][^>]*>/gi, "")
    .replace(/<meta\s+property=["']og:[^"']+["'][^>]*>/gi, "")
    .replace(/<meta\s+name=["']twitter:[^"']+["'][^>]*>/gi, "")
    .replace(/<link\s+rel=["']canonical["'][^>]*>/gi, "")
    .replace(/<script\s+type=["']application\/ld\+json["'][\s\S]*?<\/script>/gi, "");
}

function getListingArea(listing) {
  const value =
    listing?.net_area ??
    listing?.area ??
    listing?.total_area ??
    listing?.land_area ??
    listing?.build_area;

  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function getPriceNumber(listing) {
  const n = Number(String(listing?.price || 0).replace(/,/g, ""));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function getPriceCurrency(listing) {
  const cur = String(listing?.currency || "").trim().toUpperCase();
  if (["USD", "SYP", "EUR", "TRY"].includes(cur)) return cur;
  return "SYP";
}

function formatPrice(listing) {
  const price = getPriceNumber(listing);
  if (!price) return "";
  return `${price.toLocaleString("en-US")} ${getPriceCurrency(listing)}`;
}

function buildListingLine(listing) {
  const title = cleanText(listing?.title || "عقار", 90);
  const parts = [
    listing?.category ? cleanText(listing.category, 30) : "",
    getListingArea(listing) ? `${getListingArea(listing)} م²` : "",
    listing?.rooms ? `${listing.rooms} غرف` : "",
    listing?.floor !== null && listing?.floor !== undefined && listing?.floor !== "" ? `الطابق ${listing.floor}` : "",
    listing?.ownership ? cleanText(listing.ownership, 40) : "",
    formatPrice(listing) ? `السعر ${formatPrice(listing)}` : "",
  ].filter(Boolean);

  return `${title}${parts.length ? ` — ${parts.join("، ")}` : ""}`;
}

function buildPageTitle({ city, district, categoryDefinition }) {
  if (categoryDefinition) {
    const location = district ? `${district} ${city}` : city;
    return `${categoryDefinition.titlePlural} ${categoryDefinition.action} في ${location} | أسعار ومواصفات | طابو أخضر`;
  }

  return district
    ? `عقارات للبيع والإيجار في ${district} ${city} | طابو أخضر`
    : `عقارات للبيع والإيجار في ${city} | طابو أخضر`;
}

function getLocationText(city, district) {
  return district ? `${district} ${city}` : city;
}

function buildDescription({ city, district, categoryDefinition, listings, sampleCategories }) {
  const locationText = getLocationText(city, district);
  const listingCountText = listings.length ? `، مع ${listings.length} إعلان فعال` : "";

  if (categoryDefinition) {
    const specs = (categoryDefinition.specTerms || ["السعر", "المساحة", "الموقع", "التفاصيل"])
      .slice(0, 7)
      .join("، ");

    return cleanText(
      `تصفح ${categoryDefinition.titlePlural} ${categoryDefinition.action} في ${locationText} على طابو أخضر: أسعار ومواصفات محدثة تشمل ${specs}${listingCountText}.`,
      165
    );
  }

  return cleanText(
    district
      ? `تصفح أحدث عقارات ${district} في ${city} على طابو أخضر: ${sampleCategories.join("، ") || "شقق ومنازل ومحلات"} للبيع والإيجار مع الأسعار والمساحات والتفاصيل.`
      : `تصفح أحدث عقارات ${city} على طابو أخضر: ${sampleCategories.join("، ") || "شقق ومنازل ومحلات"} للبيع والإيجار مع الأسعار والمساحات والتفاصيل.`,
    165
  );
}

function buildIntroParagraph({ city, district, categoryDefinition, listings }) {
  const locationText = getLocationText(city, district);

  if (!categoryDefinition) {
    return `هذه صفحة عقارات ${locationText} في طابو أخضر، وتعرض الإعلانات الفعالة مع السعر، المساحة، نوع العقار، ووسائل التواصل.`;
  }

  const specs = (categoryDefinition.specTerms || [])
    .slice(0, 10)
    .join("، ");

  return [
    `هذه صفحة ${categoryDefinition.titlePlural} ${categoryDefinition.action} في ${locationText}.`,
    `تساعدك على مقارنة الأسعار والمواصفات مثل ${specs || "المساحة، السعر، الغرف، الطابق والملكية"}.`,
    listings.length ? `يتم عرض أحدث الإعلانات الفعالة فقط، مع رابط مباشر لكل إعلان.` : "",
  ].filter(Boolean).join(" ");
}

// روابط قريبة للفئات الموجودة فعلاً في الحي فقط (من بيانات الإحصاء)،
// وعلى صفحة المحافظة روابط لأحيائها الأكثر إعلانات.
function buildRelatedLinks({ city, district, categoryType, stats }) {
  const cityName = cleanText(city, 60);
  const districtName = cleanText(district, 80);
  if (!cityName || !Array.isArray(stats) || stats.length === 0) return "";

  if (!districtName) {
    const counts = new Map();
    for (const row of stats) {
      const name = cleanText(row?.district, 80);
      if (!name) continue;
      counts.set(name, (counts.get(name) || 0) + 1);
    }
    const links = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([name, count]) => {
        const href = areaUrl(cityName, name);
        return `<li><a href="${escapeHtml(href)}">${escapeHtml(`عقارات ${name} ${cityName}`)}</a> (${count} إعلان)</li>`;
      })
      .join("\n");
    return links ? `<h2>أحياء ${escapeHtml(cityName)}</h2><ul>${links}</ul>` : "";
  }

  const present = new Set();
  for (const row of stats) {
    const slug = getCategoryTypeSlug(
      String(row?.category || "").trim(),
      String(row?.type || "").trim()
    );
    if (slug) present.add(slug);
  }

  const current = String(categoryType || "").trim();
  const links = getAllCategoryTypeDefinitions()
    .filter((def) => def.slug !== current && present.has(def.slug))
    .slice(0, 10)
    .map((def) => {
      const href = areaUrl(cityName, districtName, def.slug);
      return `<li><a href="${escapeHtml(href)}">${escapeHtml(`${def.titlePlural} ${def.action} في ${districtName} ${cityName}`)}</a></li>`;
    })
    .join("\n");

  return links ? `<h2>روابط بحث قريبة</h2><ul>${links}</ul>` : "";
}

// إحصاء حقيقي من بيانات المنطقة بدل عبارات مفتاحية محشوة.
function buildStatsBlock({ city, district, stats }) {
  if (!Array.isArray(stats) || stats.length === 0) return "";

  const locationText = getLocationText(city, district);
  const sellCount = stats.filter((row) => row?.type === "sell").length;
  const rentCount = stats.filter((row) => row?.type === "rent").length;
  const capped = stats.length >= 1000;
  const totalText = capped ? `أكثر من ${stats.length}` : `${stats.length}`;

  const perMeter = stats
    .filter((row) => row?.type === "sell" && getPriceCurrency(row) === "USD")
    .map((row) => {
      const price = getPriceNumber(row);
      const area = getListingArea(row);
      return price > 0 && area ? price / area : null;
    })
    .filter((value) => value !== null && value >= 20 && value <= 20000)
    .sort((a, b) => a - b);

  let medianText = "";
  if (perMeter.length >= 3) {
    const mid = Math.floor(perMeter.length / 2);
    const median =
      perMeter.length % 2
        ? perMeter[mid]
        : (perMeter[mid - 1] + perMeter[mid]) / 2;
    medianText = `<li>وسيط سعر المتر للبيع: نحو ${Math.round(median).toLocaleString("en-US")} دولار/م² (من ${perMeter.length} إعلاناً بسعر ومساحة معلنين)</li>`;
  }

  return `
  <h2>أرقام ${escapeHtml(locationText)}</h2>
  <ul>
    <li>إعلانات فعالة: ${totalText} (${sellCount} للبيع، ${rentCount} للإيجار)</li>
    ${medianText}
  </ul>`;
}

function buildAreaSeo({ city, district, categoryType, categoryDefinition, listings, stats = [] }) {
  const areaName = district || city;
  const locationText = district ? `${district} - ${city}` : city;
  const url = areaUrl(city, district, categoryType);
  const pageTitle = buildPageTitle({ city, district, categoryDefinition });

  const sampleCategories = [...new Set(listings.map((item) => cleanText(item.category, 30)).filter(Boolean))]
    .slice(0, 4);

  const description = buildDescription({
    city,
    district,
    categoryDefinition,
    listings,
    sampleCategories,
  });

  const itemList = listings.slice(0, 12).map((listing, index) => ({
    "@type": "ListItem",
    position: index + 1,
    url: `${SITE_URL}/listing/${listing.id}`,
    name: cleanText(listing.title || "إعلان عقاري", 90),
  }));

  const breadcrumbItems = [
    { name: "الرئيسية", url: SITE_URL },
    city ? { name: city, url: areaUrl(city) } : null,
    district ? { name: district, url: areaUrl(city, district) } : null,
    categoryDefinition ? { name: `${categoryDefinition.titlePlural} ${categoryDefinition.action}`, url } : null,
  ].filter(Boolean);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        name: pageTitle,
        description,
        url,
        inLanguage: "ar",
        isPartOf: {
          "@type": "WebSite",
          name: "طابو أخضر",
          url: SITE_URL,
        },
        about: {
          "@type": "Place",
          name: categoryDefinition
            ? `${categoryDefinition.titlePlural} ${categoryDefinition.action} في ${locationText}`
            : locationText,
        },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumbs`,
        itemListElement: breadcrumbItems.map((item, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: item.name,
          item: item.url,
        })),
      },
      ...(itemList.length
        ? [
            {
              "@type": "ItemList",
              "@id": `${url}#listings`,
              name: categoryDefinition
                ? `${categoryDefinition.titlePlural} ${categoryDefinition.action} في ${areaName}`
                : `أحدث العقارات في ${areaName}`,
              numberOfItems: itemList.length,
              itemListElement: itemList,
            },
          ]
        : []),
    ],
  };

  const listingLinks = listings
    .slice(0, 10)
    .map((listing) => {
      const href = `${SITE_URL}/listing/${listing.id}`;
      return `<li><a href="${escapeHtml(href)}">${escapeHtml(buildListingLine(listing))}</a></li>`;
    })
    .join("\n");

  const h1 = pageTitle.replace(" | أسعار ومواصفات | طابو أخضر", "").replace(" | طابو أخضر", "").replace(" - طابو أخضر", "");
  const intro = buildIntroParagraph({ city, district, categoryDefinition, listings });
  const statsBlock = buildStatsBlock({ city, district, stats });
  const relatedLinks = buildRelatedLinks({ city, district, categoryType, stats });

  const fallbackContent = `
<section id="seo-area-content" style="max-width:980px;margin:24px auto;padding:16px;font-family:Tajawal,Arial,sans-serif;line-height:1.9;direction:rtl">
  <h1>${escapeHtml(h1)}</h1>
  <p>${escapeHtml(intro)}</p>
  <p>${escapeHtml(description)}</p>
  ${listingLinks ? `<h2>أحدث الإعلانات في ${escapeHtml(areaName)}</h2><ul>${listingLinks}</ul>` : ""}
  ${statsBlock}
  ${relatedLinks}
</section>`;

  const seo = `
<title>${escapeHtml(pageTitle)}</title>
<meta name="description" content="${escapeHtml(description)}">
<meta name="robots" content="index, follow">
<link rel="canonical" href="${escapeHtml(url)}">

<meta property="og:title" content="${escapeHtml(pageTitle)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${escapeHtml(url)}">

<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${escapeHtml(pageTitle)}">
<meta name="twitter:description" content="${escapeHtml(description)}">

<script type="application/ld+json">${safeJsonLd(jsonLd)}</script>
 `;

  return { seo, fallbackContent };
}

function buildNoIndexSeo(city, district, categoryType = "") {
  const url = city ? areaUrl(city, district, categoryType) : `${SITE_URL}/search`;
  return `
<title>المنطقة غير متاحة - طابو أخضر</title>
<meta name="robots" content="noindex, follow">
<link rel="canonical" href="${escapeHtml(url)}">
 `;
}

// توحيد اسم المدينة والحي من الرابط مقابل جداول cities/districts،
// فصيغة «ادلب» في الرابط تصل لإعلانات «إدلب» ولا ترد 404.
// فشل الجلب لا يُسقط الصفحة: نكمل بالاسم كما في الرابط.
async function canonicalizeAreaNames(city, district) {
  try {
    const [cityRows, districtRows, villageRows] = await Promise.all([
      fetchJson(`${SUPABASE_URL}/rest/v1/cities?select=name&limit=2000`),
      fetchJson(`${SUPABASE_URL}/rest/v1/districts?select=name&limit=2000`),
      fetchJson(`${SUPABASE_URL}/rest/v1/villages?select=name&limit=2000`),
    ]);
    const names = (rows) =>
      Array.isArray(rows) ? rows.map((row) => row?.name).filter(Boolean) : [];
    return {
      city: canonicalGeoName(city, buildNameIndex(names(cityRows))),
      district: canonicalGeoName(
        district,
        buildNameIndex([...names(districtRows), ...names(villageRows)])
      ),
    };
  } catch {
    return { city, district };
  }
}

// خدمات الخريطة من جدول poi_places (مصادر مفتوحة: OSM + HOTOSM/HDX،
// جمع شهري بسكربت scripts/collect-poi-syria.mjs). مدمجة هنا حتى لا
// نضيف دالة Vercel جديدة عند حد 12. الواجهة ترجع لـOverpass عند الفراغ.
const POI_CATEGORIES = new Set([
  "school", "kindergarten", "hospital", "pharmacy",
  "market", "mosque", "restaurant", "park",
]);

function poiDistanceMeters(lat1, lng1, lat2, lng2) {
  const toRad = (v) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * 6371000 * Math.asin(Math.sqrt(a)));
}

async function handlePoiRequest(req, res) {
  const category = String(req.query?.poi || "");
  const lat = Number(req.query?.lat);
  const lng = Number(req.query?.lng);
  const radius = Math.min(5000, Math.max(300, Number(req.query?.radius) || 1500));
  const limit = Math.min(30, Math.max(1, Number(req.query?.limit) || 10));
  const send = (status, payload, cache = "no-store") => {
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", cache);
    res.end(JSON.stringify(payload));
  };
  if (!POI_CATEGORIES.has(category) || !Number.isFinite(lat) || !Number.isFinite(lng) ||
      lat < 32 || lat > 37.4 || lng < 35.5 || lng > 42.5) {
    return send(400, { ok: false, error: "Invalid poi request", items: [] });
  }
  try {
    const dLat = radius / 110540;
    const dLng = radius / (111320 * Math.cos((lat * Math.PI) / 180));
    const params = new URLSearchParams({
      select: "name,subtype,lat,lng,source,source_dataset_date",
      category: `eq.${category}`,
      lat: `gte.${(lat - dLat).toFixed(6)}`,
      lng: `gte.${(lng - dLng).toFixed(6)}`,
      limit: "500",
    });
    params.append("lat", `lte.${(lat + dLat).toFixed(6)}`);
    params.append("lng", `lte.${(lng + dLng).toFixed(6)}`);
    const rows = await fetchJson(`${SUPABASE_URL}/rest/v1/poi_places?${params.toString()}`);
    const items = (Array.isArray(rows) ? rows : [])
      .map((row) => ({
        name: row.name || "",
        subtype: row.subtype || "",
        lat: Number(row.lat),
        lng: Number(row.lng),
        source: row.source || "",
        source_dataset_date: row.source_dataset_date || "",
        dist: poiDistanceMeters(lat, lng, Number(row.lat), Number(row.lng)),
      }))
      .filter((it) => it.dist <= radius)
      .sort((a, b) => a.dist - b.dist)
      .slice(0, limit);
    return send(200, { ok: true, source: "poi_places", category, radius, items },
      "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800");
  } catch (error) {
    // الجدول غير منشأ/فارغ بعد: الواجهة تستعمل Overpass احتياطاً
    console.error("poi_places read error:", error?.message || error);
    return send(200, { ok: true, source: "unavailable", category, radius, items: [] });
  }
}

export default async function handler(req, res) {
  if (req.query?.poi) return handlePoiRequest(req, res);
  const area = getAreaFromRequest(req);
  const { categoryType, categoryDefinition } = area;
  const { city, district } = await canonicalizeAreaNames(area.city, area.district);

  if (!city || (categoryType && !categoryDefinition)) {
    res.statusCode = 400;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.end("Invalid area");
    return;
  }

  try {
    const htmlTemplate = await loadIndexHtml();
    const cleanedHtml = removeOldSeo(htmlTemplate);
    const [listings, stats] = await Promise.all([
      fetchAreaListings(city, district, categoryDefinition),
      // الإحصاء تحسيني: فشله لا يُسقط الصفحة.
      fetchAreaStats(city, district).catch(() => []),
    ]);

    // إذا كان الرابط لمنطقة لا يوجد فيها إعلانات فعالة، لا نطلب من Google فهرسته.
    if (listings.length < MIN_AREA_LISTINGS) {
      const noIndexSeo = buildNoIndexSeo(city, district, categoryType);
      const html = cleanedHtml.replace("</head>", `${noIndexSeo}\n</head>`);

      res.statusCode = 404;
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
      res.end(html);
      return;
    }

    const { seo, fallbackContent } = buildAreaSeo({ city, district, categoryType, categoryDefinition, listings, stats });
    let html = cleanedHtml.replace("</head>", `${seo}\n</head>`);
    html = html.replace("</body>", `${fallbackContent}\n</body>`);

    res.statusCode = 200;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=60, s-maxage=900, stale-while-revalidate=3600");
    res.end(html);
  } catch (error) {
    console.error("area-page SEO error:", error);

    const htmlTemplate = await loadIndexHtml().catch(() => "");
    const noIndexSeo = buildNoIndexSeo(city, district, categoryType);
    const html = removeOldSeo(htmlTemplate || "").replace("</head>", `${noIndexSeo}\n</head>`);

    res.statusCode = 503;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.end(html || "Service unavailable");
  }
}

export { nameToSlug, normalizeArabic };
