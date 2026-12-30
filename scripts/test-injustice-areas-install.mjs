import assert from "node:assert/strict";
import {
  applyLowestLevelBan,
  buildInjusticeAreaRows,
  installInjusticeAreas,
  linkInjusticeAreas,
  INJUSTICE_AREAS_DDL,
} from "../api/_lib/injusticeAreasInstall.js";

const rows = buildInjusticeAreaRows("2026-12-29T00:00:00.000Z");
assert.equal(rows.length, 151);
assert.equal(rows.filter((row) => row.level === "banned").length, 38);
assert.equal(rows.filter((row) => row.level === "review").length, 113);
assert.equal(new Set(rows.map((row) => row.slug)).size, 151);
assert.ok(rows.every((row) => Array.isArray(row.aliases) && row.aliases.length));
assert.ok(!("is_published" in rows[0]), "upsert must not unpublish existing rows");
assert.equal(INJUSTICE_AREAS_DDL.length, 8);
assert.ok(INJUSTICE_AREAS_DDL.every((statement) => !/begin;|commit;/i.test(statement)));

function jsonResponse(payload, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? "OK" : "Error",
    async text() {
      return payload === null ? "" : JSON.stringify(payload);
    },
  };
}

async function runScenario({ tableMissing = false, extraRow = false } = {}) {
  const calls = [];
  let published = false;

  const fetchImpl = async (url, options = {}) => {
    const path = new URL(url).pathname + new URL(url).search;
    const body = options.body ? JSON.parse(options.body) : null;
    calls.push({ path, method: options.method || "GET", body, headers: options.headers });

    if (path === "/rest/v1/injustice_areas?select=slug&limit=1") {
      return tableMissing
        ? jsonResponse(
            { code: "PGRST205", message: "Could not find the table 'public.injustice_areas' in the schema cache" },
            404
          )
        : jsonResponse([], 200);
    }
    if (path === "/rest/v1/injustice_areas?select=slug&limit=5000") {
      return jsonResponse(rows.map((row) => ({ slug: row.slug })), 200);
    }
    if (path.startsWith("/rest/v1/injustice_areas?slug=in.")) {
      assert.equal(options.method, "DELETE");
      return jsonResponse(null, 204);
    }
    if (path.startsWith("/rest/v1/injustice_areas?on_conflict=slug")) {
      assert.equal(options.method, "POST");
      assert.ok(Array.isArray(body) && body.length <= 35);
      return jsonResponse(null, 201);
    }
    if (path.startsWith("/rest/v1/injustice_areas?select=")) {
      const current = rows.map((row) => ({
        slug: row.slug,
        level: row.level,
        is_published: published,
      }));
      if (extraRow) current.push({ slug: "extra", level: "review", is_published: false });
      return jsonResponse(current, 200);
    }
    if (path === "/rest/v1/injustice_areas?is_published=eq.false") {
      assert.equal(options.method, "PATCH");
      published = true;
      return jsonResponse(null, 204);
    }
    throw new Error(`unexpected request ${path}`);
  };

  const result = await installInjusticeAreas({
    supabaseUrl: "https://example.supabase.co",
    serviceRoleKey: "test-service-key",
    fetchImpl,
    now: "2026-12-29T00:00:00.000Z",
  }).catch((error) => ({ error: error.message }));

  return { calls, result, published };
}

const ok = await runScenario();
assert.deepEqual(ok.result, { total: 151, banned: 38, review: 113, published: 151 });
assert.ok(!ok.calls.some((call) => call.path.includes("/rpc/")), "no DDL RPC attempts");
assert.equal(
  ok.calls.filter((call) => call.path.startsWith("/rest/v1/injustice_areas?on_conflict=")).length,
  5
);
assert.equal(ok.published, true);

const missing = await runScenario({ tableMissing: true });
assert.match(missing.result.error, /injustice-1\.sql/);
assert.equal(missing.published, false);
assert.ok(
  !missing.calls.some((call) => call.path.startsWith("/rest/v1/injustice_areas?on_conflict=")),
  "must not fill a missing table"
);

const extra = await runScenario({ extraRow: true });
assert.match(extra.result.error, /لم يُنشر شيء/);
assert.equal(extra.published, false);
assert.ok(
  !extra.calls.some((call) => call.path === "/rest/v1/injustice_areas?is_published=eq.false"),
  "must not publish when the table contains an unexpected row"
);

// ربط صريح: أعمدة غائبة توقف برسالة اللصق، ووجودها يعبّئ الروابط.
async function runLinkScenario({ columnsMissing = false } = {}) {
  const patches = [];
  const areas = [
    { slug: "qusayr", name: "القصير وغرب العاصي", governorate: "حمص", level: "banned", aliases: ["القصير"] },
    { slug: "cluster", name: "عنقود واسع", governorate: "حمص", level: "review", aliases: ["عنقود واسع"] },
  ];
  const fetchImpl = async (url, options = {}) => {
    const path = new URL(url).pathname + new URL(url).search;
    const body = options.body ? JSON.parse(options.body) : null;
    if (path === "/rest/v1/injustice_areas?select=district_id,village_id&limit=1") {
      return columnsMissing
        ? jsonResponse({ code: "PGRST204", message: "Could not find the 'district_id' column" }, 400)
        : jsonResponse([], 200);
    }
    if (path.startsWith("/rest/v1/injustice_areas?select=slug,name")) return jsonResponse(areas, 200);
    if (path.startsWith("/rest/v1/cities?")) return jsonResponse([{ id: 1, name: "حمص" }], 200);
    if (path.startsWith("/rest/v1/districts?")) {
      return jsonResponse([{ id: 10, name: "القصير", city_id: 1, is_restricted: false, is_suspicious: true }], 200);
    }
    if (path.startsWith("/rest/v1/villages?")) {
      return jsonResponse([{ id: 20, name: "القصير", district_id: 10, is_restricted: true, is_suspicious: false }], 200);
    }
    if (path.startsWith("/rest/v1/injustice_areas?slug=eq.")) {
      assert.equal(options.method, "PATCH");
      patches.push({ path, body });
      return jsonResponse(null, 204);
    }
    if (path.startsWith("/rest/v1/injustice_areas?select=slug,district_id")) {
      return jsonResponse(
        patches.map((patch) => ({
          slug: decodeURIComponent(patch.path.split("slug=eq.")[1]),
          district_id: patch.body.district_id,
          village_id: patch.body.village_id,
        })),
        200
      );
    }
    throw new Error(`unexpected request ${path}`);
  };
  const result = await linkInjusticeAreas({
    supabaseUrl: "https://example.supabase.co",
    serviceRoleKey: "test-service-key",
    fetchImpl,
    now: "2026-12-29T00:00:00.000Z",
  }).catch((error) => ({ error: error.message }));
  return { patches, result };
}

const linked = await runLinkScenario();
assert.deepEqual(linked.result, { total: 2, linked: 1, districtLinks: 0, villageLinks: 1, unlinked: 1 });
assert.equal(linked.patches.find((p) => p.path.includes("qusayr")).body.village_id, 20);
assert.match(linked.patches.find((p) => p.path.includes("cluster")).body.location_link_note, /بلا رابط/);
const noColumns = await runLinkScenario({ columnsMissing: true });
assert.match(noColumns.result.error, /tabu-akhdar-injustice-location-links\.sql/);
assert.equal(noColumns.patches.length, 0);

// الحظر على أدنى مستوى فقط: عفرين/الكيلانية تصيران مشبوهتين، والعنقود
// يُفكك إلى مفرداته المحظورة ويصير سجله مشبوهاً.
async function runLowestScenario() {
  const cities = [{ id: 1, name: "حلب" }, { id: 2, name: "حماة" }, { id: 3, name: "الحسكة" }];
  const districts = [
    { id: 10, name: "عفرين", city_id: 1, is_restricted: true, restriction_reason: "استيلاء", is_suspicious: false, suspicion_reason: null },
    { id: 11, name: "الكيلانية", city_id: 2, is_restricted: true, restriction_reason: "استملاك", is_suspicious: false, suspicion_reason: null },
    { id: 12, name: "الحسكة", city_id: 3, is_restricted: false, is_suspicious: false },
  ];
  const villages = [
    { id: 20, name: "جنديرس", district_id: 10, is_restricted: true, is_suspicious: false },
  ];
  let nextId = 100;
  const fetchImpl = async (url, options = {}) => {
    const path = new URL(url).pathname + new URL(url).search;
    const body = options.body ? JSON.parse(options.body) : null;
    if (path.startsWith("/rest/v1/cities?")) return jsonResponse(cities, 200);
    if (path.startsWith("/rest/v1/districts?") && options.method === "PATCH") {
      const id = Number(path.split("id=eq.")[1]);
      Object.assign(districts.find((row) => row.id === id), body);
      return jsonResponse(null, 204);
    }
    if (path.startsWith("/rest/v1/districts?")) return jsonResponse(districts, 200);
    if (path === "/rest/v1/villages" && options.method === "POST") {
      const row = { id: nextId++, ...body };
      villages.push(row);
      return jsonResponse([row], 201);
    }
    if (path.startsWith("/rest/v1/villages?") && options.method === "PATCH") {
      const id = Number(path.split("id=eq.")[1]);
      Object.assign(villages.find((row) => row.id === id), body);
      return jsonResponse(null, 204);
    }
    if (path.startsWith("/rest/v1/villages?")) return jsonResponse(villages, 200);
    throw new Error(`unexpected request ${path}`);
  };
  const result = await applyLowestLevelBan({
    supabaseUrl: "https://example.supabase.co",
    serviceRoleKey: "test-service-key",
    fetchImpl,
  });
  return { result, districts, villages };
}

const lowest = await runLowestScenario();
assert.equal(lowest.result.before.districtsRestricted, 2);
assert.equal(lowest.result.after.districtsRestricted, 0);
assert.equal(lowest.result.districtsConverted, 2);
assert.ok(lowest.districts.every((row) => !row.is_restricted));
assert.ok(lowest.villages.some((row) => row.name === "الكيلانية" && row.district_id === 11 && row.is_restricted));

console.log("injustice areas install tests passed");
