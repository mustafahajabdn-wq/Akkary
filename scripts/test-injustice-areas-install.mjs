import assert from "node:assert/strict";
import {
  buildInjusticeAreaRows,
  installInjusticeAreas,
  INJUSTICE_AREAS_DDL,
} from "../api/_lib/injusticeAreasInstall.js";

const rows = buildInjusticeAreaRows("2026-12-29T00:00:00.000Z");
assert.equal(rows.length, 210);
assert.equal(rows.filter((row) => row.level === "banned").length, 66);
assert.equal(rows.filter((row) => row.level === "review").length, 144);
assert.equal(new Set(rows.map((row) => row.slug)).size, 210);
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

async function runScenario({ execSqlFails = false, extraRow = false } = {}) {
  const calls = [];
  let published = false;

  const fetchImpl = async (url, options = {}) => {
    const path = new URL(url).pathname + new URL(url).search;
    const body = options.body ? JSON.parse(options.body) : null;
    calls.push({ path, method: options.method || "GET", body, headers: options.headers });

    if (path === "/rest/v1/rpc/exec_sql") {
      return execSqlFails
        ? jsonResponse({ message: "function exec_sql does not exist" }, 404)
        : jsonResponse(null, 204);
    }
    if (path === "/rest/v1/rpc/run_admin_query") {
      return jsonResponse([], 200);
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
assert.deepEqual(ok.result, { total: 210, banned: 66, review: 144, published: 210 });
assert.equal(ok.calls.filter((call) => call.path === "/rest/v1/rpc/exec_sql").length, 8);
assert.equal(
  ok.calls.filter((call) => call.path.startsWith("/rest/v1/injustice_areas?on_conflict=")).length,
  6
);
assert.equal(ok.published, true);

const fallback = await runScenario({ execSqlFails: true });
assert.deepEqual(fallback.result, { total: 210, banned: 66, review: 144, published: 210 });
assert.equal(
  fallback.calls.filter((call) => call.path === "/rest/v1/rpc/run_admin_query").length,
  8
);

const extra = await runScenario({ extraRow: true });
assert.match(extra.result.error, /لم يُنشر شيء/);
assert.equal(extra.published, false);
assert.ok(
  !extra.calls.some((call) => call.path === "/rest/v1/injustice_areas?is_published=eq.false"),
  "must not publish when the table contains an unexpected row"
);

console.log("injustice areas install tests passed");
