// تنفيذ معدّ مسبقاً لجدول مناطق الظلم الموحد من صفحة محرر SQL.
// المتصفح لا يرسل أي SQL: يرسل اسم الإجراء فقط، والخادم وحده يبني
// العبارات الثابتة أدناه ويعبّئ المناطق من ملف البيانات نفسه، ثم لا
// ينشر شيئاً إلا بعد تحقق العدد والمجموعة كاملة (210 = 66 + 144).
import { INJUSTICE_AREAS } from "../../src/shared/data/injusticeAreas.js";
import { injusticeAreaAliases } from "../../src/shared/utils/restrictedAreas.js";

export const INJUSTICE_AREAS_EXPECTED = Object.freeze({
  total: 210,
  banned: 66,
  review: 144,
});

// عبارات الإنشاء نفسها في supabase/injustice_areas.sql (الجزء الأول)،
// مقسمة عبارة عبارة لأن دوال RPC الحالية لا تقبل ملفاً متعدد العبارات
// مع begin/commit. كلها آمنة لإعادة التشغيل.
export const INJUSTICE_AREAS_DDL = Object.freeze([
  `create table if not exists public.injustice_areas (
  id bigint generated always as identity primary key,
  slug text unique not null,
  name text not null,
  governorate text not null,
  level text not null check (level in ('banned', 'review')),
  lat double precision,
  lng double precision,
  radius_m integer,
  category text,
  reason text,
  source text,
  source_url text,
  aliases jsonb not null default '[]'::jsonb,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
)`,
  `create index if not exists injustice_areas_level_published_idx
  on public.injustice_areas (level, is_published)`,
  `create index if not exists injustice_areas_governorate_idx
  on public.injustice_areas (governorate)`,
  `alter table public.injustice_areas enable row level security`,
  `drop policy if exists injustice_areas_select_published on public.injustice_areas`,
  // إنشاء السياسة داخل DO يجعل إعادة المحاولة آمنة إن نجح الإنشاء
  // الأول ثم تعثرت الاستجابة.
  `do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'injustice_areas'
      and policyname = 'injustice_areas_select_published'
  ) then
    create policy injustice_areas_select_published
      on public.injustice_areas
      for select
      to anon, authenticated
      using (is_published = true);
  end if;
end $$`,
  `revoke insert, update, delete on table public.injustice_areas from anon, authenticated`,
  `grant select on table public.injustice_areas to anon, authenticated`,
]);

export function buildInjusticeAreaRows(now = new Date().toISOString()) {
  const rows = INJUSTICE_AREAS.map((area) => ({
    slug: String(area.id || area.slug || "").trim(),
    name: String(area.name || "").trim(),
    governorate: String(area.governorate || "").trim(),
    level: area.level === "banned" ? "banned" : "review",
    lat: area.lat === null || area.lat === undefined ? null : Number(area.lat),
    lng: area.lng === null || area.lng === undefined ? null : Number(area.lng),
    radius_m: Number(area.radius_m ?? area.radius ?? 0) || null,
    category: String(area.category || "").trim() || null,
    reason: String(area.reason || "").trim() || null,
    source: String(area.source || "").trim() || null,
    source_url: String(area.source_url || area.sourceUrl || "").trim() || null,
    aliases: injusticeAreaAliases(area),
    updated_at: now,
  }));

  const banned = rows.filter((row) => row.level === "banned").length;
  const review = rows.length - banned;
  const slugs = new Set(rows.map((row) => row.slug));
  if (
    rows.length !== INJUSTICE_AREAS_EXPECTED.total ||
    banned !== INJUSTICE_AREAS_EXPECTED.banned ||
    review !== INJUSTICE_AREAS_EXPECTED.review ||
    slugs.size !== rows.length ||
    rows.some((row) => !row.slug || !row.name || !row.governorate)
  ) {
    throw new Error(
      `بيانات مناطق الظلم غير مكتملة: total=${rows.length} banned=${banned} review=${review}`
    );
  }
  return rows;
}

function errorMessage(payload, fallback) {
  if (!payload) return fallback;
  if (typeof payload === "string") return payload || fallback;
  return (
    payload.message ||
    payload.hint ||
    payload.error ||
    payload.error_description ||
    payload.msg ||
    fallback
  );
}

async function readPayload(response) {
  if (response.status === 204) return null;
  const text = await response.text().catch(() => "");
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export async function installInjusticeAreas({
  supabaseUrl,
  serviceRoleKey,
  fetchImpl = fetch,
  now = new Date().toISOString(),
} = {}) {
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("إعدادات Supabase الخادمية ناقصة");
  }

  const baseUrl = String(supabaseUrl).replace(/\/+$/, "");
  const headers = {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    "Content-Type": "application/json",
  };

  async function supabaseRequest(path, { method = "GET", body, prefer } = {}) {
    const response = await fetchImpl(`${baseUrl}${path}`, {
      method,
      headers: prefer ? { ...headers, Prefer: prefer } : headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const payload = await readPayload(response);
    if (!response.ok) {
      const error = new Error(errorMessage(payload, response.statusText || "Supabase request failed"));
      error.status = response.status;
      error.payload = payload;
      throw error;
    }
    return payload;
  }

  async function executePreparedStatement(statement) {
    // exec_sql هي دالة التنفيذ الموجودة أصلاً، وrun_admin_query هي
    // التي يستعملها زر الصفحة الحالي. العبارات كلها آمنة للإعادة،
    // فعند تعذر الأولى تُجرَّب الثانية للعبارة نفسها فقط.
    try {
      await supabaseRequest("/rest/v1/rpc/exec_sql", {
        method: "POST",
        body: { query: statement },
      });
      return "exec_sql";
    } catch (execError) {
      try {
        await supabaseRequest("/rest/v1/rpc/run_admin_query", {
          method: "POST",
          body: { query_sql: statement },
        });
        return "run_admin_query";
      } catch (rpcError) {
        throw new Error(
          `تعذر تنفيذ إنشاء جدول مناطق الظلم: exec_sql: ${execError.message} | run_admin_query: ${rpcError.message}`
        );
      }
    }
  }

  const rows = buildInjusticeAreaRows(now);
  const expectedSlugs = new Set(rows.map((row) => row.slug));

  for (const statement of INJUSTICE_AREAS_DDL) {
    await executePreparedStatement(statement);
  }

  // التعبئة عبر REST بمفتاح الخدمة، دون لمس is_published: الصفوف
  // الجديدة تدخل غير منشورة بالافتراضي، والمنشورة سابقاً تبقى منشورة
  // حتى يكتمل التحقق أدناه.
  const chunkSize = 35;
  for (let index = 0; index < rows.length; index += chunkSize) {
    await supabaseRequest("/rest/v1/injustice_areas?on_conflict=slug", {
      method: "POST",
      body: rows.slice(index, index + chunkSize),
      prefer: "resolution=merge-duplicates,return=minimal",
    });
  }

  async function fetchCounts() {
    const current = await supabaseRequest(
      "/rest/v1/injustice_areas?select=slug,level,is_published&limit=5000"
    );
    const list = Array.isArray(current) ? current : [];
    return {
      rows: list,
      total: list.length,
      banned: list.filter((row) => row.level === "banned").length,
      review: list.filter((row) => row.level === "review").length,
      published: list.filter((row) => row.is_published === true).length,
      slugs: new Set(list.map((row) => row.slug)),
    };
  }

  const beforePublish = await fetchCounts();
  const sameSet =
    beforePublish.slugs.size === expectedSlugs.size &&
    [...expectedSlugs].every((slug) => beforePublish.slugs.has(slug));
  if (
    beforePublish.total !== INJUSTICE_AREAS_EXPECTED.total ||
    beforePublish.banned !== INJUSTICE_AREAS_EXPECTED.banned ||
    beforePublish.review !== INJUSTICE_AREAS_EXPECTED.review ||
    !sameSet
  ) {
    throw new Error(
      `لم يُنشر شيء: العدد الحالي total=${beforePublish.total} banned=${beforePublish.banned} review=${beforePublish.review} والمتوقع 210/66/144 بالمجموعة نفسها`
    );
  }

  if (beforePublish.published < INJUSTICE_AREAS_EXPECTED.total) {
    await supabaseRequest("/rest/v1/injustice_areas?is_published=eq.false", {
      method: "PATCH",
      body: { is_published: true, updated_at: now },
      prefer: "return=minimal",
    });
  }

  const afterPublish = await fetchCounts();
  if (
    afterPublish.total !== INJUSTICE_AREAS_EXPECTED.total ||
    afterPublish.banned !== INJUSTICE_AREAS_EXPECTED.banned ||
    afterPublish.review !== INJUSTICE_AREAS_EXPECTED.review ||
    afterPublish.published !== INJUSTICE_AREAS_EXPECTED.total
  ) {
    throw new Error(
      `اكتملت التعبئة ولم يكتمل النشر: total=${afterPublish.total} banned=${afterPublish.banned} review=${afterPublish.review} published=${afterPublish.published}`
    );
  }

  return {
    total: afterPublish.total,
    banned: afterPublish.banned,
    review: afterPublish.review,
    published: afterPublish.published,
  };
}
