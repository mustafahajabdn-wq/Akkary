import fs from "node:fs";
import path from "node:path";
import { getAllCategoryTypeDefinitions, getCategoryTypeDefinition, getCategoryTypeSlug } from "../shared/categoryTypeSlugs.js";
import { buildNameIndex, canonicalGeoName } from "../shared/geoNames.js";
import { HOTELS_SEED } from "./_lib/hotelsSeed.js";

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

  if (categorySlug) return `${SITE_URL}/real-estate/${citySlug}/${categorySlug}`;
  return districtSlug
    ? `${SITE_URL}/real-estate/${citySlug}/${districtSlug}`
    : `${SITE_URL}/real-estate/${citySlug}`;
}

function getAreaFromRequest(req) {
  const rawCity = req.query?.city || "";
  const rawDistrict = req.query?.district || "";
  const rawCategoryType = req.query?.categoryType || "";

  const city = cleanText(slugToName(rawCity), 60);
  let district = cleanText(slugToName(rawDistrict), 80);
  let categoryType = cleanText(String(rawCategoryType || "").trim().toLowerCase(), 80);
  // صفحة مدينة+نوع: /real-estate/دمشق/apartments-sale تصل هنا district=slug النوع
  if (!categoryType && getCategoryTypeDefinition(String(rawDistrict || "").trim().toLowerCase())) {
    categoryType = String(rawDistrict).trim().toLowerCase();
    district = "";
  }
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

function categoryPhrase(def){ return def?.seoTerms?.[0] || `${def.titlePlural} ${def.action}`; }
function buildPageTitle({ city, district, categoryDefinition }) {
  if (categoryDefinition) {
    const location = district ? `${district} ${city}` : city;
    return `${categoryPhrase(categoryDefinition)} في ${location} | أسعار ومواصفات | طابو أخضر`;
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
      `تصفح ${categoryPhrase(categoryDefinition)} في ${locationText} على طابو أخضر: أسعار ومواصفات محدثة تشمل ${specs}${listingCountText}.`,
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
    `هذه صفحة ${categoryPhrase(categoryDefinition)} في ${locationText}.`,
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
      if (categoryType && getCategoryTypeSlug(String(row?.category||"").trim(),String(row?.type||"").trim()) !== categoryType) continue;
      const name = cleanText(row?.district, 80);
      if (!name) continue;
      counts.set(name, (counts.get(name) || 0) + 1);
    }
    const districtLinks = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([name, count]) => {
        const href = categoryType ? areaUrl(cityName, name, categoryType) : areaUrl(cityName, name);
        const label = categoryType ? `${categoryPhrase(getCategoryTypeDefinition(categoryType))} في ${name} ${cityName}` : `عقارات ${name} ${cityName}`;
        return `<li><a href="${escapeHtml(href)}">${escapeHtml(label)}</a> (${count} إعلان)</li>`;
      }).join("\n");
    const catCounts = new Map();
    for (const row of stats) { const slug=getCategoryTypeSlug(String(row?.category||"").trim(),String(row?.type||"").trim()); if(slug) catCounts.set(slug,(catCounts.get(slug)||0)+1); }
    const catLinks = getAllCategoryTypeDefinitions().filter(d=>d.slug!==categoryType && (catCounts.get(d.slug)||0)>=3)
      .map(d=>`<li><a href="${escapeHtml(areaUrl(cityName,"",d.slug))}">${escapeHtml(`${categoryPhrase(d)} في ${cityName}`)}</a> (${catCounts.get(d.slug)} إعلان)</li>`).join("\n");
    return `${catLinks?`<h2>ابحث في ${escapeHtml(cityName)}</h2><ul>${catLinks}</ul>`:""}${districtLinks?`<h2>أحياء ${escapeHtml(cityName)}</h2><ul>${districtLinks}</ul>`:""}`;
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
      return `<li><a href="${escapeHtml(href)}">${escapeHtml(`${categoryPhrase(def)} في ${districtName} ${cityName}`)}</a></li>`;
    })
    .join("\n");

  const up = current ? `<li><a href="${escapeHtml(areaUrl(cityName,"",current))}">${escapeHtml(`${categoryPhrase(getCategoryTypeDefinition(current))} في ${cityName} كلها`)}</a></li>` : "";
  return links || up ? `<h2>روابط بحث قريبة</h2><ul>${up}${links}</ul>` : "";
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
    categoryDefinition ? { name: categoryPhrase(categoryDefinition), url } : null,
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
            ? `${categoryPhrase(categoryDefinition)} في ${locationText}`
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
                ? `${categoryPhrase(categoryDefinition)} في ${areaName}`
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


// ── خريطة أفضلية الأحياء ──────────────────────────────────────────────
// مؤشر موضوعي محسوب من بيانات موجودة فقط: عدّ الخدمات (poi_places،
// مصادر مفتوحة) ضمن 1.5 كم، وسيط سعر المتر من إعلانات البيع المعتمدة،
// وحالة أصل الملكية من injustice_areas. لا ادعاءات ذاتية. تعديلات
// الإدارة (محاسن/مساوئ/درجة/إخفاء) في app_settings بمفتاح
// neighborhood_overrides، ومفتاح الإظهار neighborhood_map_enabled
// (افتراضياً مفعّل عند غياب الصف). مدمجة هنا بلا دالة Vercel جديدة.
async function fetchAllRows(table, select, extra = "") {
  const rows = [];
  for (let offset = 0; offset < 40000; offset += 1000) {
    const page = await fetchJson(
      `${SUPABASE_URL}/rest/v1/${table}?select=${select}${extra}&limit=1000&offset=${offset}`
    );
    if (!Array.isArray(page) || !page.length) break;
    rows.push(...page);
    if (page.length < 1000) break;
  }
  return rows;
}

function medianOf(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

async function handleNeighborhoodsRequest(req, res) {
  const send = (status, payload, cache = "no-store") => {
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", cache);
    res.end(JSON.stringify(payload));
  };
  try {
    const [settings, cities, districts, villages, pois, listings, injustice] =
      await Promise.all([
        fetchJson(`${SUPABASE_URL}/rest/v1/app_settings?select=key,value&key=in.(neighborhood_map_enabled,neighborhood_overrides)`).catch(() => []),
        fetchAllRows("cities", "id,name"),
        fetchAllRows("districts", "id,name,city_id,lat,lng,is_suspicious"),
        fetchAllRows("villages", "id,name,district_id,lat,lng,is_restricted,is_suspicious"),
        fetchAllRows("poi_places", "category,lat,lng").catch(() => []),
        fetchAllRows("listings", "city,district,price,currency,total_area,net_area",
          "&type=eq.sell&status=eq.active&admin_status=eq.approved&currency=eq.USD&price=gt.0").catch(() => []),
        fetchAllRows("injustice_areas", "name,level,lat,lng,radius_m,district_id,village_id",
          "&is_published=eq.true").catch(() => []),
      ]);
    const settingMap = {};
    (Array.isArray(settings) ? settings : []).forEach((r) => { settingMap[r.key] = r.value; });
    const enabled = String(settingMap.neighborhood_map_enabled ?? "true") !== "false";
    let overrides = {};
    try { overrides = JSON.parse(settingMap.neighborhood_overrides || "{}") || {}; } catch { overrides = {}; }
    // عند الإخفاء تُرجع البيانات مع enabled=false حتى تستطيع الإدارة التحرير، والصفحة العامة تخفيها.

    const cityName = new Map(cities.map((c) => [c.id, c.name]));
    const districtById = new Map(districts.map((d) => [d.id, d]));

    // شبكة مكانية للخدمات: خلية ~1.5 كم
    const cell = 0.014;
    const grid = new Map();
    for (const p of pois) {
      const lat = Number(p.lat), lng = Number(p.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      const key = `${Math.floor(lat / cell)}:${Math.floor(lng / cell)}`;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push({ category: p.category, lat, lng });
    }
    const poiCounts = (lat, lng) => {
      const counts = {};
      const ci = Math.floor(lat / cell), cj = Math.floor(lng / cell);
      for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
        for (const p of grid.get(`${i}:${j}`) || []) {
          if (poiDistanceMeters(lat, lng, p.lat, p.lng) <= 1500) {
            counts[p.category] = (counts[p.category] || 0) + 1;
          }
        }
      }
      return counts;
    };

    // وسيط سعر المتر لكل مدينة+حي من إعلاناتنا
    const priceGroups = new Map();
    for (const l of listings) {
      const area = Number(l.total_area) || Number(l.net_area) || 0;
      const price = Number(l.price) || 0;
      if (!area || area < 15 || area > 5000 || price < 1000) continue;
      const perM2 = price / area;
      if (perM2 < 20 || perM2 > 10000) continue;
      const key = `${normalizeArabic(l.city)}|${normalizeArabic(l.district)}`;
      if (!priceGroups.has(key)) priceGroups.set(key, []);
      priceGroups.get(key).push(perM2);
    }

    const injusticeFor = (kind, id, lat, lng) => {
      let worst = "";
      for (const a of injustice) {
        const linked = kind === "district" ? a.district_id === id : a.village_id === id;
        const near = Number.isFinite(Number(a.lat)) && Number(a.radius_m) > 0 &&
          Number(a.radius_m) <= 3000 &&
          poiDistanceMeters(lat, lng, Number(a.lat), Number(a.lng)) <= Number(a.radius_m);
        if (linked || near) {
          if (a.level === "banned") return "banned";
          worst = "review";
        }
      }
      return worst;
    };

    const build = (kind, row, city) => {
      const lat = Number(row.lat), lng = Number(row.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || !lat || !lng) return null;
      const key = `${kind}:${row.id}`;
      const ov = overrides[key] || {};
      if (ov.visible === false) return null;
      const counts = poiCounts(lat, lng);
      const prices = priceGroups.get(`${normalizeArabic(city)}|${normalizeArabic(row.name)}`) || [];
      const priceMedian = prices.length >= 3 ? Math.round(medianOf(prices)) : 0;
      const ownership = row.is_restricted ? "banned"
        : injusticeFor(kind, row.id, lat, lng) || (row.is_suspicious ? "review" : "");

      // الدرجة: خدمات 6 + ملكية 4 (بلا مؤشر=4، ★=2، ×=0)
      const cap = (n, max) => Math.min(n || 0, max) / max;
      const services = 6 * (
        0.30 * cap(counts.school, 6) + 0.10 * cap(counts.kindergarten, 2) +
        0.20 * cap(counts.hospital, 2) + 0.15 * cap(counts.pharmacy, 4) +
        0.15 * cap(counts.market, 6) + 0.10 * cap(counts.park, 3));
      const ownershipScore = ownership === "banned" ? 0 : ownership === "review" ? 2 : 4;
      const autoScore = Math.round((services + ownershipScore) * 10) / 10;
      const score = Number.isFinite(Number(ov.score)) && ov.score !== "" && ov.score != null
        ? Math.max(0, Math.min(10, Number(ov.score))) : autoScore;

      const pros = [], cons = [];
      if (counts.school >= 3) pros.push(`${counts.school} مدارس مسجلة ضمن 1.5 كم`);
      if (counts.hospital >= 1) pros.push(`${counts.hospital} مشفى/عيادة مسجلة ضمن 1.5 كم`);
      if (counts.pharmacy >= 3) pros.push(`${counts.pharmacy} صيدليات مسجلة ضمن 1.5 كم`);
      if (counts.market >= 4) pros.push(`${counts.market} متاجر مسجلة ضمن 1.5 كم`);
      if (counts.park >= 2) pros.push(`${counts.park} حدائق مسجلة ضمن 1.5 كم`);
      if (counts.mosque >= 2) pros.push(`${counts.mosque} مساجد مسجلة ضمن 1.5 كم`);
      if (!ownership) pros.push("لا مؤشر على إشكال بأصل الملكية في بياناتنا");
      if (!counts.school) cons.push("لا مدارس مسجلة على الخريطة ضمن 1.5 كم");
      if (!counts.hospital) cons.push("لا مشفى/عيادة مسجلة على الخريطة ضمن 1.5 كم");
      if (!counts.pharmacy) cons.push("لا صيدليات مسجلة على الخريطة ضمن 1.5 كم");
      if (!counts.market) cons.push("لا متاجر مسجلة على الخريطة ضمن 1.5 كم");
      if (ownership === "review") cons.push("★ يلزم التحقق من أصل ملكية العقار قبل الشراء");
      if (ownership === "banned") cons.push("× إشكال موثق بأصل الملكية عندنا — تحقق قبل أي شراء");
      if (priceMedian) pros.push(`وسيط سعر المتر بإعلاناتنا نحو ${priceMedian}$ (${prices.length} إعلاناً)`);

      return {
        key, kind, id: row.id, name: row.name, city, lat, lng,
        score, autoScore, counts, priceMedian, priceCount: prices.length,
        ownership,
        pros: Array.isArray(ov.pros) && ov.pros.length ? ov.pros : pros,
        cons: Array.isArray(ov.cons) && ov.cons.length ? ov.cons : cons,
        edited: Boolean(ov.pros || ov.cons || ov.score != null),
      };
    };

    const items = [
      ...districts.map((d) => build("district", d, cityName.get(d.city_id) || "")),
      ...villages.map((v) => {
        const d = districtById.get(v.district_id);
        return build("village", v, d ? cityName.get(d.city_id) || "" : "");
      }),
    ].filter(Boolean).sort((a, b) => b.score - a.score);

    return send(200, {
      ok: true, enabled, items,
      note: "مؤشر من بيانات مفتوحة وإعلانات الموقع، لا حكم نهائي على الحي",
      generatedAt: new Date().toISOString(),
    }, "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800");
  } catch (error) {
    console.error("neighborhoods error:", error?.message || error);
    return send(200, { ok: false, enabled: true, items: [], error: "unavailable" });
  }
}

// ── خريطة الفنادق ────────────────────────────────────────────────────
// بذرة OpenStreetMap + روابط (api/_lib/hotelsSeed.js)، السعر التقريبي
// والهاتف فقط إن وُجد مصدر وموسوم بتاريخه. تعديلات الإدارة في
// app_settings بمفتاح hotel_overrides، والإظهار hotel_map_enabled
// (افتراضياً مفعّل). مدمجة هنا بلا دالة Vercel جديدة.
async function handleHotelsRequest(req, res) {
  const send = (status, payload, cache = "no-store") => {
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", cache);
    res.end(JSON.stringify(payload));
  };
  let settings = [];
  try {
    settings = await fetchJson(`${SUPABASE_URL}/rest/v1/app_settings?select=key,value&key=in.(hotel_map_enabled,hotel_overrides)`);
  } catch { settings = []; }
  const settingMap = {};
  (Array.isArray(settings) ? settings : []).forEach((r) => { settingMap[r.key] = r.value; });
  const enabled = String(settingMap.hotel_map_enabled ?? "true") !== "false";
  let overrides = {};
  try { overrides = JSON.parse(settingMap.hotel_overrides || "{}") || {}; } catch { overrides = {}; }
  const items = HOTELS_SEED.map((h) => {
    const ov = overrides[h.key] || {};
    if (ov.visible === false) return null;
    return { ...h,
      address: ov.address ?? h.address, priceApprox: ov.priceApprox ?? h.priceApprox,
      phone: ov.phone ?? h.phone,
      priceDate: ov.priceDate ?? h.priceDate, priceSource: ov.priceSource ?? h.priceSource,
      features: ov.features ?? h.features ?? [],
      summary: ov.summary ?? h.summary ?? "", addressApprox: ov.addressApprox ?? h.addressApprox ?? "",
      recommendations: ov.recommendations ?? h.recommendations ?? 0,
      edited: Boolean(overrides[h.key]) };
  }).filter(Boolean);
  return send(200, { ok: true, enabled, items, generatedAt: new Date().toISOString() },
    "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800");
}

export default async function handler(req, res) {
  if (req.query?.poi) return handlePoiRequest(req, res);
  if (req.query?.neighborhoods) return handleNeighborhoodsRequest(req, res);
  if (req.query?.hotels) return handleHotelsRequest(req, res);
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
