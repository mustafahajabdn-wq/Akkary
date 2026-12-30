// مطابقة مناطق الظلم خادمياً بالمصدر الموحد نفسه الذي يستعمله التطبيق:
// جدول injustice_areas المنشور، وقبل لصق SQL ملف injusticeAreas.js
// احتياطاً. منطق المرادفات والإحداثيات واحد في restrictedAreas.js.
import { INJUSTICE_AREAS } from "../../src/shared/data/injusticeAreas.js";
import {
  buildRestrictedAreaIndex,
  findListingAreaStatus,
  injusticeConfidence,
} from "../../src/shared/utils/restrictedAreas.js";

export function fallbackInjusticeAreas() {
  return INJUSTICE_AREAS;
}

export function normalizeInjusticeAreaRow(row = {}) {
  return {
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
    district_id: row.district_id ?? null,
    village_id: row.village_id ?? null,
    location_link_note: String(row.location_link_note || "").trim(),
    linkedName: String(row.district?.name || row.village?.name || row.linkedName || "").trim(),
    confidence: injusticeConfidence(row),
    polygon_geojson: row.polygon_geojson || row.polygon || null,
    boundary_source: String(row.boundary_source || "").trim(),
  };
}

// { status: "banned" | "review" | "clean", area, reason, ... }
export function findInjusticeAreaStatus(listing = {}, areas = INJUSTICE_AREAS) {
  const index = buildRestrictedAreaIndex({ injusticeAreas: areas });
  return findListingAreaStatus(listing, index);
}
