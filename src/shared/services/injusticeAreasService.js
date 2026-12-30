import { getSupabase } from "./supabaseClient.js";
import { INJUSTICE_AREAS } from "../data/injusticeAreas.js";
import { injusticeAreaAliases, injusticeConfidence } from "../utils/restrictedAreas.js";

// المصدر الموحد لمناطق الظلم العقاري: جدول injustice_areas في قاعدة
// البيانات هو المرجع بعد لصق SQL تعبئته ونشره (is_published). قبل ذلك —
// أو إن تعذرت القراءة — يعمل ملف injusticeAreas.js احتياطاً حتى لا ينكسر
// شيء ولا تختفي منطقة محظورة. أجزاء SQL تدخل غير منشورة، والجزء الأخير
// وحده ينشرها بعد عدّادات التحقق، فلا تُقرأ تعبئة ناقصة أبداً.

const CACHE_TTL_MS = 5 * 60 * 1000;

let cached = null;
let cachedAt = 0;
let loadingPromise = null;

export function normalizeInjusticeAreaRow(row = {}) {
  const area = {
    id: row.slug || row.id || "",
    slug: row.slug || row.id || "",
    name: String(row.name || "").trim(),
    governorate: String(row.governorate || "").trim(),
    category: String(row.category || "").trim(),
    level: row.level === "banned" ? "banned" : "review",
    lat: row.lat === null || row.lat === undefined ? null : Number(row.lat),
    lng: row.lng === null || row.lng === undefined ? null : Number(row.lng),
    radius: Number(row.radius_m ?? row.radius ?? 0) || 0,
    reason: String(row.reason || "").trim(),
    source: String(row.source || "").trim(),
    sourceUrl: String(row.source_url || row.sourceUrl || "").trim(),
    aliases: Array.isArray(row.aliases) ? row.aliases : [],
    // رابط صريح بسجل الموقع: واحد منهما فقط، والعناقيد الواسعة بلا رابط.
    district_id: row.district_id ?? null,
    village_id: row.village_id ?? null,
    location_link_note: String(row.location_link_note || "").trim(),
    linkedName: String(row.district?.name || row.village?.name || "").trim(),
    linkedType: row.district_id != null ? "district" : row.village_id != null ? "village" : null,
    confidence: injusticeConfidence(row),
    polygon_geojson: row.polygon_geojson || row.polygon || null,
    boundary_source: String(row.boundary_source || (row.polygon_geojson ? "OpenStreetMap" : "")).trim(),
    restitution_status: String(row.restitution_status || "unknown").trim(),
    status_after_fall: String(row.status_after_fall || "").trim(),
    status_source: String(row.status_source || "").trim(),
    status_source_url: String(row.status_source_url || "").trim(),
    status_date: String(row.status_date || "").trim(),
  };
  if (!area.aliases.length) area.aliases = injusticeAreaAliases(area);
  return area;
}

export function fallbackInjusticeAreas() {
  return INJUSTICE_AREAS.map((area) => normalizeInjusticeAreaRow(area));
}

async function fetchPublishedAreas() {
  const supabase = getSupabase();
  if (!supabase) return null;
  const query = (columns) =>
    supabase
      .from("injustice_areas")
      .select(columns)
      .eq("is_published", true)
      .order("governorate", { ascending: true })
      .order("name", { ascending: true })
      .limit(5000);
  const base =
    "slug,name,governorate,level,lat,lng,radius_m,category,reason,source,source_url,aliases";
  // أعمدة الرابط الصريح بعد لصق SQL الربط؛ قبلها تُقرأ الأعمدة القديمة.
  let { data, error } = await query(
    `${base},district_id,village_id,location_link_note,confidence,polygon_geojson,boundary_source,restitution_status,status_after_fall,status_source,status_source_url,status_date,district:districts(name),village:villages(name)`
  );
  if (error) ({ data, error } = await query(
    `${base},district_id,village_id,location_link_note,district:districts(name),village:villages(name)`
  ));
  if (error) ({ data, error } = await query(base));
  if (error) return null;
  const fallbackBySlug = new Map(INJUSTICE_AREAS.map((a) => [a.id, a]));
  const rows = (data || []).map((row) => {
    const fb = fallbackBySlug.get(row.slug) || {};
    return normalizeInjusticeAreaRow({
      ...fb, ...row,
      polygon_geojson: row.polygon_geojson || fb.polygon_geojson || fb.polygon || null,
      boundary_source: row.boundary_source || fb.boundary_source || "",
      confidence: row.confidence || fb.confidence,
      restitution_status: row.restitution_status || fb.restitution_status,
      status_after_fall: row.status_after_fall || fb.status_after_fall,
      status_source: row.status_source || fb.status_source,
      status_source_url: row.status_source_url || fb.status_source_url,
      status_date: row.status_date || fb.status_date,
    });
  }).filter((area) => area.name);
  return rows.length ? rows : null;
}

// يرجع { areas, source } حيث source: "database" من الجدول المنشور،
// أو "fallback" من الملف الاحتياطي قبل لصق SQL.
export async function loadInjusticeAreas({ force = false } = {}) {
  const fresh = cached && Date.now() - cachedAt < CACHE_TTL_MS;
  if (!force && fresh) return cached;
  if (!force && loadingPromise) return loadingPromise;

  loadingPromise = fetchPublishedAreas()
    .catch(() => null)
    .then((rows) => {
      cached = rows
        ? { areas: rows, source: "database" }
        : { areas: fallbackInjusticeAreas(), source: "fallback" };
      cachedAt = Date.now();
      return cached;
    })
    .finally(() => {
      loadingPromise = null;
    });

  return loadingPromise;
}

export function clearInjusticeAreasCache() {
  cached = null;
  cachedAt = 0;
  loadingPromise = null;
}
