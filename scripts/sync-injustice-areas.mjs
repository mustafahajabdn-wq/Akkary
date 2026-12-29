// مزامنة مناطق الظلم من المصدر الموحد إلى قواعد السحب.
// يقرأ جدول injustice_areas المنشور (is_published) من Supabase، وقبل
// لصق SQL أو عند تعذر القراءة يرجع إلى ملف injusticeAreas.js احتياطاً.
// الاستعمال:
//   node scripts/sync-injustice-areas.mjs [--json <path>] [--update-schema <path>]
// بلا خيارات يطبع العدّادات والمصدر فقط. --json يكتب المناطق كاملة،
// و--update-schema يعيد توليد قائمتي المحظورة/المشبوهة في سكيمة السحب
// من البيانات المقروءة نفسها، فلا تنفصل القوائم عن الجدول.
import { readFileSync, writeFileSync } from "node:fs";
import { INJUSTICE_AREAS } from "../src/shared/data/injusticeAreas.js";
import { injusticeAreaAliases } from "../src/shared/utils/restrictedAreas.js";

const args = process.argv.slice(2);
function optionValue(name) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : "";
}

async function discoverPublicConfig() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
  const key =
    process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || "";
  if (url && key) return { url, key };
  // المفتاح العام منشور في حزمة الموقع نفسه؛ يُكتشف منها عند غياب البيئة.
  const html = await (await fetch("https://www.blabladar.com/")).text();
  const asset = html.match(/\/assets\/[^"']+\.js/)?.[0];
  if (!asset) return null;
  const bundle = await (await fetch(`https://www.blabladar.com${asset}`)).text();
  const foundUrl = bundle.match(/https:\/\/[a-z0-9]+\.supabase\.co/)?.[0];
  const foundKey = bundle.match(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/)?.[0];
  return foundUrl && foundKey ? { url: foundUrl, key: foundKey } : null;
}

function normalize(row) {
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
    district_id: row.district_id ?? null,
    village_id: row.village_id ?? null,
    location_link_note: String(row.location_link_note || "").trim(),
  };
  if (!area.aliases.length) area.aliases = injusticeAreaAliases(area);
  return area;
}

async function loadAreas() {
  try {
    const config = await discoverPublicConfig();
    if (config) {
      const baseSelect =
        "slug,name,governorate,level,lat,lng,radius_m,category,reason,source,source_url,aliases";
      const headers = { apikey: config.key, Authorization: `Bearer ${config.key}` };
      let response = await fetch(
        `${config.url}/rest/v1/injustice_areas?select=${baseSelect},district_id,village_id,location_link_note&is_published=eq.true&limit=5000`,
        { headers }
      );
      if (!response.ok) {
        response = await fetch(
          `${config.url}/rest/v1/injustice_areas?select=${baseSelect}&is_published=eq.true&limit=5000`,
          { headers }
        );
      }
      if (response.ok) {
        const rows = (await response.json()).map(normalize).filter((a) => a.name);
        if (rows.length) return { areas: rows, source: "database" };
      }
    }
  } catch {}
  return { areas: INJUSTICE_AREAS.map(normalize), source: "fallback" };
}

function groupedList(areas, level) {
  const byGovernorate = new Map();
  for (const area of areas.filter((a) => a.level === level)) {
    if (!byGovernorate.has(area.governorate)) byGovernorate.set(area.governorate, []);
    byGovernorate.get(area.governorate).push(area.name);
  }
  return [...byGovernorate.entries()]
    .map(([gov, names]) => `- **${gov} (${names.length}):** ${names.join("؛ ")}.`)
    .join("\n");
}

const { areas, source } = await loadAreas();
const banned = areas.filter((a) => a.level === "banned").length;
const review = areas.filter((a) => a.level === "review").length;
console.log(
  `injustice areas source=${source} total=${areas.length} banned=${banned} review=${review}`
);

const jsonPath = optionValue("--json");
if (jsonPath) {
  writeFileSync(jsonPath, `${JSON.stringify({ source, areas }, null, 2)}\n`);
  console.log(`wrote ${jsonPath}`);
}

const schemaPath = optionValue("--update-schema");
if (schemaPath) {
  let schema = readFileSync(schemaPath, "utf8");
  const bannedHeading = `### المحظورة الموثقة الـ${banned} — استبعاد نهائي`;
  const reviewHeading = `### المشبوهة الـ${review} — \`area_review\` ولا نشر تلقائياً`;
  const bannedStart = schema.search(/^### المحظورة الموثقة الـ\d+ — استبعاد نهائي$/m);
  const reviewStart = schema.search(/^### المشبوهة الـ\d+ — `area_review` ولا نشر تلقائياً$/m);
  if (bannedStart < 0 || reviewStart < 0 || reviewStart < bannedStart) {
    throw new Error("schema injustice list headings not found");
  }
  schema =
    schema.slice(0, bannedStart) +
    `${bannedHeading}\n${groupedList(areas, "banned")}\n\n` +
    `${reviewHeading}\n${groupedList(areas, "review")}\n`;
  writeFileSync(schemaPath, schema);
  console.log(`updated ${schemaPath} from ${source}`);
}
