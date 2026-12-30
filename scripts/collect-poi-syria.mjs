// جمع شهري لخدمات الخريطة في سوريا من مصادر مفتوحة فقط:
//  - OpenStreetMap حياً عبر Overpass (الأحدث، مرجع الإحداثيات والاسم)
//  - HOTOSM عبر HDX: تعليم/صحة/نقاط اهتمام (تثري المحافظة/المنطقة وتلتقط
//    مباني المدارس ووسوم healthcare التي لا تلتقطها استعلامات amenity)
//  - حدود سوريا COD-AB عبر HDX: كل نقطة تُفحص داخل المضلع فعلياً.
// لا غوغل ولا كشط ولا تخزين لبيانات مقيدة. الترخيص ODbL/CC BY-IGO مع نسبة.
//
// الاستعمال:
//   node scripts/collect-poi-syria.mjs            # يكتب public/poi-syria.json.gz + meta
//   node scripts/collect-poi-syria.mjs --push     # + رفع مباشر لجدول poi_places
// الرفع المباشر يحتاج SUPABASE_URL وSUPABASE_SERVICE_ROLE_KEY في البيئة؛
// بدونهما زر «تحديث خدمات الخريطة» في صفحة الإدارة يستورد الملف نفسه.

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const COLLECTED_AT = new Date().toISOString();
const UA = "Blabladar POI monthly collection (https://www.blabladar.com)";

// تصنيف صارم: لا يُقبل مكان إلا بوسم صريح من هذه القوائم.
const CATEGORIES = {
  school: {
    osm: ['nwr["amenity"="school"]', 'nwr["building"="school"]["amenity"!~"^(university|college|kindergarten|childcare)$"]'],
  },
  kindergarten: {
    osm: ['nwr["amenity"~"^(kindergarten|childcare)$"]', 'nwr["building"="kindergarten"]'],
  },
  hospital: {
    osm: [
      'nwr["amenity"~"^(hospital|clinic|doctors)$"]',
      'nwr["healthcare"~"^(hospital|clinic|doctor)$"]',
    ],
  },
  pharmacy: {
    osm: ['nwr["amenity"="pharmacy"]', 'nwr["healthcare"="pharmacy"]'],
  },
  market: {
    osm: ['nwr["shop"~"^(supermarket|convenience|grocery|general)$"]'],
  },
  mosque: {
    // الدين شرط صريح: لا تُحسب كنيسة/معبد مسجداً أبداً.
    osm: ['nwr["amenity"="place_of_worship"]["religion"="muslim"]'],
  },
  restaurant: {
    osm: ['nwr["amenity"~"^(restaurant|cafe|fast_food)$"]'],
  },
  park: {
    osm: ['nwr["leisure"~"^(park|garden)$"]'],
  },
};
// عند تعارض فئتين لعنصر واحد تفوز الأكثر تحديداً.
const CATEGORY_PRIORITY = ["kindergarten", "pharmacy", "hospital", "school", "mosque", "market", "restaurant", "park"];

const OVERPASS_MIRRORS = [
  "https://overpass.openstreetmap.fr/api/interpreter",
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

async function fetchJson(url, options = {}) {
  const res = await fetch(url, { ...options, headers: { "User-Agent": UA, ...(options.headers || {}) } });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return res.json();
}

async function fetchBuffer(url) {
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

async function unzipGeoJson(buffer, wantedSuffix) {
  const zip = await JSZip.loadAsync(buffer);
  const names = Object.keys(zip.files).filter((n) => n.endsWith(".geojson"));
  const name = names.find((n) => n.endsWith(wantedSuffix)) || names[0];
  if (!name) throw new Error("لا GeoJSON داخل الملف المضغوط");
  return JSON.parse(await zip.files[name].async("string"));
}

// ---------- حدود سوريا: نقطة داخل مضلع فعلياً ----------
function ringContains(ring, lng, lat) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function makeBoundaryChecker(geojson) {
  const polygons = [];
  for (const feature of geojson.features || []) {
    const geom = feature.geometry;
    if (!geom) continue;
    const polys = geom.type === "Polygon" ? [geom.coordinates] : geom.type === "MultiPolygon" ? geom.coordinates : [];
    for (const rings of polys) {
      const outer = rings[0] || [];
      let minLng = 180, maxLng = -180, minLat = 90, maxLat = -90;
      for (const [lng, lat] of outer) {
        if (lng < minLng) minLng = lng;
        if (lng > maxLng) maxLng = lng;
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
      }
      polygons.push({ rings, minLng, maxLng, minLat, maxLat });
    }
  }
  if (!polygons.length) throw new Error("حدود سوريا فارغة");
  // حدود COD مبسطة عند الساحل وتقطع شبه جزيرة اللاذقية، والمصادر أصلاً
  // مفلترة بسوريا (Overpass area + HOT adm0)، فسماحية 2كم من خط الحدود
  // تصحح التبسيط ولا تُدخل بلدات الجوار البعيدة.
  const segmentsByLat = new Map();
  for (const p of polygons) {
    const ring = p.rings[0];
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const seg = [ring[j], ring[i]];
      const cell = Math.floor(((seg[0][1] + seg[1][1]) / 2) / 0.02);
      if (!segmentsByLat.has(cell)) segmentsByLat.set(cell, []);
      segmentsByLat.get(cell).push(seg);
    }
  }
  const nearBoundary = (lat, lng) => {
    const kx = 111320 * Math.cos((lat * Math.PI) / 180);
    const ky = 110540;
    const cell = Math.floor(lat / 0.02);
    for (let c = cell - 1; c <= cell + 1; c += 1) {
      for (const [[x1, y1], [x2, y2]] of segmentsByLat.get(c) || []) {
        const dx = (x2 - x1) * kx;
        const dy = (y2 - y1) * ky;
        const len2 = dx * dx + dy * dy;
        const t = len2 ? Math.max(0, Math.min(1, (((lng - x1) * kx) * dx + ((lat - y1) * ky) * dy) / len2)) : 0;
        const px = (x1 + t * (x2 - x1) - lng) * kx;
        const py = (y1 + t * (y2 - y1) - lat) * ky;
        if (px * px + py * py <= 2000 * 2000) return true;
      }
    }
    return false;
  };
  return (lat, lng) =>
    polygons.some(
      (p) =>
        lng >= p.minLng && lng <= p.maxLng && lat >= p.minLat && lat <= p.maxLat &&
        ringContains(p.rings[0], lng, lat) &&
        !p.rings.slice(1).some((hole) => ringContains(hole, lng, lat))
    ) || nearBoundary(lat, lng);
}

async function loadSyriaBoundary() {
  const pkg = await fetchJson("https://data.humdata.org/api/3/action/package_show?id=cod-ab-syr");
  const resource = (pkg.result.resources || []).find((r) => /geojson/i.test(r.format || "") || /geojson/i.test(r.name || ""));
  if (!resource) throw new Error("لا مورد GeoJSON لحدود سوريا في HDX");
  const buffer = await fetchBuffer(resource.url);
  const geojson = await unzipGeoJson(buffer, "syr_admin0.geojson");
  const adm1 = await unzipGeoJson(buffer, "syr_admin1.geojson");
  const governorates = (adm1.features || []).map((f) => ({
    name: clean(f.properties?.adm1_name || ""),
    inside: makeBoundaryChecker({ features: [f] }),
  }));
  return {
    inside: makeBoundaryChecker(geojson),
    governorateOf: (lat, lng) => governorates.find((g) => g.inside(lat, lng))?.name || "",
    date: String(resource.last_modified || pkg.result.metadata_modified || "").slice(0, 10),
  };
}

// ---------- أدوات مشتركة ----------
const clean = (v) => String(v ?? "").replace(/\s+/g, " ").trim();

export function normalizeName(value = "") {
  return clean(value)
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[إأآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .split(" ")
    .map((w) => (w.startsWith("ال") && w.length > 3 ? w.slice(2) : w))
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (v) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// مركز ثقل الحلقة الخارجية الأكبر للمضلعات؛ متوسط النقاط للخطوط.
function geometryCenter(geom) {
  if (!geom) return null;
  if (geom.type === "Point") return { lng: geom.coordinates[0], lat: geom.coordinates[1] };
  const rings = [];
  if (geom.type === "Polygon") rings.push(geom.coordinates[0]);
  else if (geom.type === "MultiPolygon") for (const p of geom.coordinates) rings.push(p[0]);
  else if (geom.type === "LineString") rings.push(geom.coordinates);
  else if (geom.type === "MultiLineString") for (const l of geom.coordinates) rings.push(l);
  if (!rings.length) return null;
  const ring = rings.sort((a, b) => b.length - a.length)[0];
  let area2 = 0, cx = 0, cy = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const cross = xj * yi - xi * yj;
    area2 += cross;
    cx += (xj + xi) * cross;
    cy += (yj + yi) * cross;
  }
  if (Math.abs(area2) < 1e-12) {
    const n = ring.length;
    return { lng: ring.reduce((s, p) => s + p[0], 0) / n, lat: ring.reduce((s, p) => s + p[1], 0) / n };
  }
  return { lng: cx / (3 * area2), lat: cy / (3 * area2) };
}

function isClosed(tags = {}) {
  if (tags.closed === "yes" || tags.operational_status === "closed") return true;
  return Object.keys(tags).some((k) => /^(disused|abandoned|demolished|razed|destroyed):/.test(k));
}

function subtypeOf(tags = {}) {
  return clean(tags.amenity || tags.shop || tags.leisure || tags.healthcare || tags.building || "");
}

// ---------- OSM حياً ----------
async function collectOsm() {
  const records = [];
  let datasetDate = "";
  for (const [category, def] of Object.entries(CATEGORIES)) {
    const query = `[out:json][timeout:180];area["ISO3166-1"="SY"][admin_level=2]->.a;(${def.osm.map((q) => `${q}(area.a);`).join("")});out center tags;`;
    let json = null;
    let lastError = null;
    for (const mirror of OVERPASS_MIRRORS) {
      try {
        json = await fetchJson(mirror, { method: "POST", body: query });
        break;
      } catch (e) {
        lastError = e;
      }
    }
    if (!json) throw lastError || new Error(`Overpass فشل لفئة ${category}`);
    datasetDate = String(json.osm3s?.timestamp_osm_base || "").slice(0, 10) || datasetDate;
    for (const el of json.elements || []) {
      const lat = el.lat ?? el.center?.lat;
      const lng = el.lon ?? el.center?.lon;
      const tags = el.tags || {};
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || isClosed(tags)) continue;
      records.push({
        category,
        subtype: subtypeOf(tags),
        name: clean(tags["name:ar"] || tags.name || tags["name:en"] || ""),
        name_ar: clean(tags["name:ar"] || ""),
        name_en: clean(tags["name:en"] || ""),
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
        source: "osm",
        source_id: `${el.type}/${el.id}`,
        source_url: `https://www.openstreetmap.org/${el.type}/${el.id}`,
        source_dataset_date: datasetDate,
        governorate: "",
        district_adm2: "",
        subdistrict_adm3: "",
      });
    }
    console.log(`osm ${category}: ${records.filter((r) => r.category === category).length}`);
  }
  return { records, datasetDate };
}

// ---------- HOTOSM عبر HDX ----------
function hotCategory(dataset, p) {
  const amenity = clean(p.amenity);
  const building = clean(p.building);
  const healthcare = clean(p.healthcare);
  const shop = clean(p.shop);
  if (dataset === "education") {
    if (amenity === "school") return "school";
    if (amenity === "kindergarten") return "kindergarten";
    if (!amenity && building === "school") return "school";
    if (!amenity && building === "kindergarten") return "kindergarten";
    return null; // جامعات/كليات ليست مدارس
  }
  if (dataset === "health") {
    if (["hospital", "clinic", "doctors"].includes(amenity)) return "hospital";
    if (amenity === "pharmacy") return "pharmacy";
    if (["hospital", "clinic", "doctor"].includes(healthcare)) return "hospital";
    if (healthcare === "pharmacy") return "pharmacy";
    return null; // أسنان/مختبرات/centre الغامض لا تُحسب مشفى
  }
  // points_of_interest: بلا حقل دين فلا مساجد منها، وبلا leisure فلا حدائق
  if (amenity === "school") return "school";
  if (amenity === "kindergarten") return "kindergarten";
  if (["hospital", "clinic", "doctors"].includes(amenity)) return "hospital";
  if (amenity === "pharmacy") return "pharmacy";
  if (["restaurant", "cafe", "fast_food"].includes(amenity)) return "restaurant";
  if (["supermarket", "convenience", "grocery", "general"].includes(shop)) return "market";
  return null;
}

async function collectHot() {
  const datasets = [
    ["education", "hotosm_syr_education_facilities"],
    ["health", "hotosm_syr_health_facilities"],
    ["poi", "hotosm_syr_points_of_interest"],
  ];
  const records = [];
  const dates = {};
  for (const [key, id] of datasets) {
    const pkg = await fetchJson(`https://data.humdata.org/api/3/action/package_show?id=${id}`);
    const resource = (pkg.result.resources || []).find((r) => /geojson/i.test(r.format || ""));
    if (!resource) throw new Error(`لا GeoJSON لمجموعة ${id}`);
    const date = String(resource.last_modified || "").slice(0, 10);
    dates[key] = date;
    const geojson = await unzipGeoJson(await fetchBuffer(resource.url), ".geojson");
    let kept = 0;
    for (const feature of geojson.features || []) {
      const p = feature.properties || {};
      const category = hotCategory(key, p);
      if (!category) continue;
      const center = geometryCenter(feature.geometry);
      if (!center) continue;
      const osmId = clean(p.id); // node/123 أو way/123
      records.push({
        category,
        subtype: subtypeOf(p),
        name: clean(p.name_ar || p.name || p.name_en || ""),
        name_ar: clean(p.name_ar || ""),
        name_en: clean(p.name_en || ""),
        lat: Number(center.lat.toFixed(6)),
        lng: Number(center.lng.toFixed(6)),
        source: "hotosm",
        source_id: osmId,
        source_url: osmId ? `https://www.openstreetmap.org/${osmId}` : "https://data.humdata.org/dataset/" + id,
        source_dataset_date: date,
        governorate: clean(p.adm1_name || ""),
        district_adm2: clean(p.adm2_name || ""),
        subdistrict_adm3: clean(p.adm3_name || ""),
      });
      kept += 1;
    }
    console.log(`hotosm ${key} (${date}): ${kept}`);
  }
  return { records, dates };
}

// ---------- دمج وإزالة تكرار ----------
function quality(r) {
  return (r.name ? 4 : 0) + (r.name_ar ? 2 : 0) + (r.governorate ? 1 : 0) + (r.source === "osm" ? 2 : 0);
}

function mergeInto(keep, other) {
  // الأحدث (OSM) يفوز بالإحداثيات والاسم، وHOT يثري التقسيم الإداري.
  const winner = quality(other) > quality(keep) ? other : keep;
  const loser = winner === keep ? other : keep;
  for (const field of ["name", "name_ar", "name_en", "governorate", "district_adm2", "subdistrict_adm3", "subtype"]) {
    if (!winner[field] && loser[field]) winner[field] = loser[field];
  }
  winner.sources = [...new Set([...(keep.sources || [keep.source]), ...(other.sources || [other.source])])];
  if (winner.source_dataset_date < loser.source_dataset_date) {
    // تاريخ المجموعة الأحدث يبقى ظاهراً مع بقاء مصدر السجل الأساسي
    winner.latest_source_date = loser.source_dataset_date;
  }
  return winner;
}

export function dedupe(records) {
  // 1) نفس عنصر OSM من مصدرين/فئتين
  const byElement = new Map();
  let merged = 0;
  for (const r of records) {
    const key = r.source_id && /^(node|way|relation)\/\d+$/.test(r.source_id) ? r.source_id : null;
    if (!key) {
      byElement.set(Symbol(), r);
      continue;
    }
    const existing = byElement.get(key);
    if (!existing) {
      byElement.set(key, r);
      continue;
    }
    merged += 1;
    const winner = mergeInto(existing, r);
    // فئة واحدة للعنصر: الأكثر تحديداً
    winner.category =
      CATEGORY_PRIORITY.indexOf(existing.category) <= CATEGORY_PRIORITY.indexOf(r.category)
        ? existing.category
        : r.category;
    byElement.set(key, winner);
  }

  // 2) تكرار مكاني/اسمي: عقدة ومبنى لنفس المكان، أو نسختا مصدرين
  const list = [...byElement.values()];
  const cell = 0.004; // ~400م
  const grid = new Map();
  const kept = [];
  for (const r of list) {
    const norm = normalizeName(r.name);
    const wide = ["school", "hospital", "park", "mosque"].includes(r.category);
    let duplicateOf = null;
    const gx = Math.floor(r.lng / cell);
    const gy = Math.floor(r.lat / cell);
    outer: for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        for (const other of grid.get(`${gx + dx}:${gy + dy}`) || []) {
          if (other.category !== r.category) continue;
          const dist = haversineMeters(r.lat, r.lng, other.lat, other.lng);
          const otherNorm = normalizeName(other.name);
          const sameName = norm && otherNorm && norm === otherNorm;
          if (
            (sameName && dist <= (wide ? 200 : 150)) ||
            (!norm && !otherNorm && other.subtype === r.subtype && dist <= 50) ||
            ((!norm || !otherNorm) && dist <= (wide ? 100 : 30))
          ) {
            duplicateOf = other;
            break outer;
          }
        }
      }
    }
    if (duplicateOf) {
      merged += 1;
      const winner = mergeInto(duplicateOf, r);
      if (winner !== duplicateOf) Object.assign(duplicateOf, winner);
      continue;
    }
    kept.push(r);
    const key = `${gx}:${gy}`;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(r);
  }
  return { kept, merged };
}

function finalize(records) {
  const expanded = [];
  for (const r of records) {
    // وسم childcare خاطئ أحياناً (مستوصف/مشفى/مشتل): الاسم الصريح يحسم
    if (
      r.category === "kindergarten" && r.subtype === "childcare" && r.name &&
      !/(روضة|حضانة|أطفال|اطفال|kindergarten|nursery|orphanage)/i.test(r.name)
    ) continue;
    if (
      r.category === "kindergarten" &&
      /(ثانوية|إعدادية|اعدادية|ابتدائية|مدرسة)/.test(r.name || "") &&
      !/(روضة|حضانة)/.test(r.name || "")
    ) {
      expanded.push({ ...r, category: "school", subtype: "school" });
      continue;
    }
    const isKindergartenName = /(^|\s)(روضة|حضانة)(\s|$)/.test(r.name || "");
    const isSchoolName = /(مدرسة|ثانوية|إعدادية|ابتدائية)/.test(r.name || "");
    if (r.category === "school" && isKindergartenName && !isSchoolName) {
      expanded.push({ ...r, category: "kindergarten", subtype: "kindergarten" });
    } else if (r.category === "school" && isKindergartenName && isSchoolName) {
      expanded.push(r, { ...r, category: "kindergarten", subtype: "kindergarten" });
    } else expanded.push(r);
  }
  return expanded
    .map((r) => {
      const norm = normalizeName(r.name);
      return {
        category: r.category,
        subtype: r.subtype || "",
        name: r.name || "",
        name_ar: r.name_ar || "",
        name_en: r.name_en || "",
        lat: r.lat,
        lng: r.lng,
        source: (r.sources || [r.source]).join("+"),
        source_id: r.source_id || "",
        source_url: r.source_url || "",
        source_dataset_date: r.latest_source_date || r.source_dataset_date || "",
        collected_at: COLLECTED_AT,
        governorate: r.governorate || "",
        district_adm2: r.district_adm2 || "",
        subdistrict_adm3: r.subdistrict_adm3 || "",
        // مفتاح ثابت للرفع المتكرر بلا تكرار
        dedupe_key: `${r.category}|${norm || r.subtype}|${r.lat.toFixed(4)},${r.lng.toFixed(4)}`,
      };
    })
    .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name, "ar"));
}

async function pushToSupabase(rows) {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("--push يحتاج SUPABASE_URL وSUPABASE_SERVICE_ROLE_KEY");
  const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
  for (let i = 0; i < rows.length; i += 500) {
    const res = await fetch(`${url}/rest/v1/poi_places?on_conflict=dedupe_key`, {
      method: "POST",
      headers: { ...headers, Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(rows.slice(i, i + 500)),
    });
    if (!res.ok) throw new Error(`رفع poi_places فشل: HTTP ${res.status} ${await res.text()}`);
    console.log(`pushed ${Math.min(i + 500, rows.length)}/${rows.length}`);
  }
  // حذف ما لم يعد في الجمع الجديد
  const res = await fetch(`${url}/rest/v1/poi_places?collected_at=lt.${encodeURIComponent(COLLECTED_AT)}`, {
    method: "DELETE",
    headers: { ...headers, Prefer: "return=minimal" },
  });
  if (!res.ok) throw new Error(`حذف القديم فشل: HTTP ${res.status} ${await res.text()}`);
}

async function main() {
  const boundary = await loadSyriaBoundary();
  console.log(`boundary COD-AB ${boundary.date}`);
  const osm = await collectOsm();
  const hot = await collectHot();
  const all = [...osm.records, ...hot.records];
  const inside = all.filter((r) => boundary.inside(r.lat, r.lng));
  for (const r of inside) if (!r.governorate) r.governorate = boundary.governorateOf(r.lat, r.lng);
  const outside = all.length - inside.length;
  const { kept, merged } = dedupe(inside);
  const rows = finalize(kept);

  // فحص أخير صارم قبل الكتابة
  const seenKeys = new Set();
  for (const r of rows) {
    if (!CATEGORIES[r.category]) throw new Error(`فئة غير معروفة ${r.category}`);
    if (!boundary.inside(r.lat, r.lng)) throw new Error(`خارج سوريا: ${r.name} ${r.lat},${r.lng}`);
    if (!r.source || !r.source_dataset_date) throw new Error(`بلا مصدر/تاريخ: ${r.name}`);
    if (seenKeys.has(r.dedupe_key)) throw new Error(`مفتاح مكرر ${r.dedupe_key}`);
    seenKeys.add(r.dedupe_key);
  }

  const byCategory = {};
  const bySource = {};
  for (const r of rows) {
    byCategory[r.category] = (byCategory[r.category] || 0) + 1;
    bySource[r.source] = (bySource[r.source] || 0) + 1;
  }
  const meta = {
    collected_at: COLLECTED_AT,
    total: rows.length,
    by_category: byCategory,
    by_source: bySource,
    named: rows.filter((r) => r.name).length,
    duplicates_merged: merged,
    rejected_outside_syria: outside,
    sources: {
      osm: { dataset_date: osm.datasetDate, license: "ODbL", url: "https://www.openstreetmap.org/copyright" },
      hotosm: { dataset_dates: hot.dates, license: "ODbL", url: "https://data.humdata.org/organization/hot" },
      boundary: { dataset_date: boundary.date, license: "CC BY-IGO", url: "https://data.humdata.org/dataset/cod-ab-syr" },
    },
  };

  const payload = JSON.stringify({ meta, rows });
  const gz = zlib.gzipSync(payload, { level: 9 });
  fs.writeFileSync(path.join(ROOT, "public", "poi-syria.json.gz"), gz);
  fs.writeFileSync(path.join(ROOT, "public", "poi-syria-meta.json"), JSON.stringify(meta, null, 2));
  console.log(JSON.stringify(meta, null, 2));
  console.log(`public/poi-syria.json.gz ${(gz.length / 1024).toFixed(0)}KB (raw ${(payload.length / 1024 / 1024).toFixed(1)}MB)`);

  if (process.argv.includes("--push")) await pushToSupabase(rows);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
