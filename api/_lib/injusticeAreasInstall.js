// تنفيذ معدّ مسبقاً لجدول مناطق الظلم الموحد من صفحة محرر SQL.
// المتصفح لا يرسل أي SQL: يرسل اسم الإجراء فقط، والخادم وحده يبني
// العبارات الثابتة أدناه ويعبّئ المناطق من ملف البيانات نفسه، ثم لا
// ينشر شيئاً إلا بعد تحقق العدد والمجموعة كاملة (العدد مشتق من البيانات).
import { INJUSTICE_AREAS } from "../../src/shared/data/injusticeAreas.js";
import {
  injusticeAreaAliases,
  matchInjusticeAreaLocation,
  injusticeConfidence,
} from "../../src/shared/utils/restrictedAreas.js";

// العدّادات مشتقة من البيانات نفسها حتى لا تنكسر التعبئة عند تغيير
// مستوى منطقة (حرق/تهجير لا يغيّر الملكية) دون تحديث رقم مثبّت.
export const INJUSTICE_AREAS_EXPECTED = Object.freeze({
  total: INJUSTICE_AREAS.length,
  banned: INJUSTICE_AREAS.filter((a) => a.level === "banned").length,
  review: INJUSTICE_AREAS.filter((a) => a.level === "review").length,
});

// عبارات الإنشاء نفسها في supabase/injustice_areas.sql (الجزء الأول).
// مرجع موثق فقط: لا تُنفَّذ من التطبيق، فلا دالة DDL في القاعدة.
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
  district_id bigint references public.districts(id) on delete set null,
  village_id bigint references public.villages(id) on delete set null,
  location_link_note text,
  constraint injustice_areas_single_location_link
    check (district_id is null or village_id is null),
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
    confidence: injusticeConfidence(area),
    polygon_geojson: area.polygon_geojson || area.polygon || null,
    boundary_source: area.boundary_source || null,
    restitution_status: area.restitution_status || "unknown",
    status_after_fall: area.status_after_fall || null,
    status_source: area.status_source || null,
    status_source_url: area.status_source_url || null,
    status_date: area.status_date || null,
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

  const rows = buildInjusticeAreaRows(now);
  const expectedSlugs = new Set(rows.map((row) => row.slug));

  // إنشاء جدول (DDL) مستحيل من التطبيق: لا توجد دالة exec_sql في
  // قاعدة البيانات، وrun_admin_query تلفّ الاستعلام داخل SELECT فلا
  // تقبل CREATE، ولا امتداد DDL مثبتاً. لذلك يُنشأ الجدول مرة واحدة
  // بلصق injustice-1.sql الصغير في Supabase، وبعدها هذا الزر يعبّئ
  // وينشر عبر REST بمفتاح الخدمة. إن غاب الجدول نوقف برسالة واضحة
  // بدل محاولة RPC محكوم عليها بالفشل.
  try {
    await supabaseRequest("/rest/v1/injustice_areas?select=slug&limit=1");
  } catch (probeError) {
    const missing =
      probeError.status === 404 ||
      /injustice_areas|schema cache|does not exist|PGRST205/i.test(
        probeError.message || ""
      );
    if (missing) {
      throw new Error(
        "جدول مناطق الظلم غير موجود بعد، وإنشاؤه من التطبيق مستحيل: الصق ملف injustice-1.sql وحده في Supabase SQL Editor ثم اضغط هذا الزر مجدداً ليعبّئ المناطق وينشرها"
      );
    }
    throw probeError;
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
      `لم يُنشر شيء: العدد الحالي total=${beforePublish.total} banned=${beforePublish.banned} review=${beforePublish.review} والمتوقع ${INJUSTICE_AREAS_EXPECTED.total}/${INJUSTICE_AREAS_EXPECTED.banned}/${INJUSTICE_AREAS_EXPECTED.review} بالمجموعة نفسها`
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

// تعبئة الرابط الصريح district_id/village_id بعد لصق SQL إضافة الأعمدة:
// مطابقة مؤكدة بالاسم داخل المحافظة، والعناقيد الواسعة تبقى بلا رابط
// مع سببها في location_link_note. لا SQL من المتصفح، اسم الإجراء فقط.
export async function linkInjusticeAreas({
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

  try {
    await supabaseRequest("/rest/v1/injustice_areas?select=district_id,village_id&limit=1");
  } catch (probeError) {
    const missing =
      probeError.status === 400 ||
      probeError.status === 404 ||
      /district_id|village_id|schema cache|does not exist|PGRST/i.test(probeError.message || "");
    if (missing) {
      throw new Error(
        "أعمدة الربط غير موجودة بعد: الصق ملف tabu-akhdar-injustice-location-links.sql وحده في Supabase SQL Editor ثم اضغط زر الربط مجدداً"
      );
    }
    throw probeError;
  }

  const [areas, cities, districts, villages] = await Promise.all([
    supabaseRequest(
      "/rest/v1/injustice_areas?select=slug,name,governorate,level,aliases,district_id,village_id&limit=5000"
    ),
    supabaseRequest("/rest/v1/cities?select=id,name&limit=5000"),
    supabaseRequest(
      "/rest/v1/districts?select=id,name,city_id,is_restricted,is_suspicious&limit=5000"
    ),
    supabaseRequest(
      "/rest/v1/villages?select=id,name,district_id,is_restricted,is_suspicious&limit=5000"
    ),
  ]);

  const districtIds = new Set((districts || []).map((row) => String(row.id)));
  const villageIds = new Set((villages || []).map((row) => String(row.id)));
  const updates = (Array.isArray(areas) ? areas : []).map((area) => {
    const link = matchInjusticeAreaLocation(area, { cities, districts, villages });
    // لا نمسح رابطاً صالحاً قائماً لمجرد أن تفكيك عنقود أضاف سجلات
    // مفردة جعلت المطابقة بالاسم غامضة لاحقاً (هبط المرتبط 139→132).
    const keepExisting =
      !link.district_id &&
      !link.village_id &&
      ((area.district_id != null && districtIds.has(String(area.district_id))) ||
        (area.village_id != null && villageIds.has(String(area.village_id))));
    return {
      slug: area.slug,
      district_id: keepExisting ? area.district_id : link.district_id,
      village_id: keepExisting ? area.village_id : link.village_id,
      location_link_note: keepExisting
        ? "رابط صريح قائم محفوظ: المطابقة بالاسم صارت غامضة بعد تفكيك العنقود"
        : link.location_link_note,
      updated_at: now,
    };
  });

  const batchSize = 14;
  for (let index = 0; index < updates.length; index += batchSize) {
    await Promise.all(
      updates.slice(index, index + batchSize).map((update) =>
        supabaseRequest(
          `/rest/v1/injustice_areas?slug=eq.${encodeURIComponent(update.slug)}`,
          {
            method: "PATCH",
            body: {
              district_id: update.district_id,
              village_id: update.village_id,
              location_link_note: update.location_link_note,
              updated_at: update.updated_at,
            },
            prefer: "return=minimal",
          }
        )
      )
    );
  }

  const current = await supabaseRequest(
    "/rest/v1/injustice_areas?select=slug,district_id,village_id&limit=5000"
  );
  const list = Array.isArray(current) ? current : [];
  const districtLinks = list.filter((row) => row.district_id != null).length;
  const villageLinks = list.filter((row) => row.village_id != null).length;
  const expectedLinked = updates.filter(
    (update) => update.district_id != null || update.village_id != null
  ).length;
  if (districtLinks + villageLinks !== expectedLinked) {
    throw new Error(
      `لم يكتمل الربط: المرتبط الآن ${districtLinks + villageLinks} والمتوقع ${expectedLinked}`
    );
  }
  return {
    total: list.length,
    linked: districtLinks + villageLinks,
    districtLinks,
    villageLinks,
    unlinked: list.length - districtLinks - villageLinks,
  };
}

// الحظر على أدنى مستوى فقط (مصطفى 2026-12-29): لا مدينة ولا منطقة ولا
// حي في districts محظور كاملاً؛ الحظر في villages (قرى/أحياء) وحدها،
// وما فوقه مشبوه. العناقيد في أدنى مستوى تُفكك إلى قراها/أحيائها
// المفردة المسماة في منطقة الظلم نفسها، وسجل العنقود بعد تفكيكه يصير
// مشبوهاً. ما لا يتفكك بمصدر موثوق يبقى سجل عنقود واحداً في أدنى
// مستوى، موسوماً للإدارة في صفحة المواقع والخريطة، ولا يُحظر بسببه
// ما حوله. التنفيذ عبر REST بمفتاح الخدمة، آمن لإعادة الضغط، بلا SQL.
export const CLUSTER_DECOMPOSITIONS = Object.freeze([
  { slug: "afrin", names: ["عفرين المركز"], parentDistrict: "عفرين", parentCity: "حلب" },
  { slug: "sharran", names: ["شران"], parentDistrict: "عفرين", parentCity: "حلب" },
  { slug: "hama-old-quarters-1982", names: ["الكيلانية", "بين الحيرين", "الزنبقي", "الشرقية", "البارودية"], parentDistrict: "الكيلانية", parentCity: "حماة" },
  { slug: "fijeh", names: ["عين الفيجة", "بسيمة", "عين الخضراء"] },
  { slug: "sumariya", names: ["الزهريات"], parentDistrict: "معضمية الشام", parentCity: "ريف دمشق", clusterName: "السومرية" },
  { slug: "dahiyat-qudsaya", names: ["أبيات هيلز"], parentDistrict: "قدسيا", parentCity: "ريف دمشق", clusterName: "ضاحية قدسيا" },
  { slug: "qamishli-khalij-masarif", names: ["حي الخليج", "حي المصارف"] },
  { slug: "qamishli-wusta-gharbi", names: ["الحي الوسطى", "الحي الغربي"] },
  { slug: "hasakah-shahada-mahatta", names: ["مساكن الشهداء", "مساكن المحطة", "تل عزا"], parentDistrict: "الحسكة", parentCity: "الحسكة" },
  { slug: "maizila-ghazala", names: ["معيزيلة", "غزالة شرقية"] },
  { slug: "mayadin-tammu", names: ["حي التمو", "حاوي", "المجري"] },
  { slug: "barhaniya", names: ["البرهانية"] },
  { slug: "suwayda-bedouin-maqwas", names: ["حي المقوس", "الحروبي", "المشورب"] },
  { slug: "suwayda-bedouin-shahba", names: ["حي البدو", "تل لحف", "ميامس", "عفينة"] },
  { slug: "suwayda-bedouin-villages", names: ["الثعلة", "الكفر", "سهوة بلاطة", "الرحى", "لوزة", "رجم الزيتون", "المنصورة"] },
]);

export async function applyLowestLevelBan({
  supabaseUrl,
  serviceRoleKey,
  fetchImpl = fetch,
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

  const [cities, districts, villages] = await Promise.all([
    supabaseRequest("/rest/v1/cities?select=id,name&limit=5000"),
    supabaseRequest(
      "/rest/v1/districts?select=id,name,city_id,is_restricted,restriction_reason,is_suspicious,suspicion_reason&limit=5000"
    ),
    supabaseRequest(
      "/rest/v1/villages?select=id,name,district_id,lat,lng,is_restricted,restriction_reason,is_suspicious,suspicion_reason&limit=5000"
    ),
  ]);
  const cityById = new Map((cities || []).map((row) => [String(row.id), row]));
  const districtById = new Map((districts || []).map((row) => [String(row.id), row]));
  const before = {
    districtsRestricted: (districts || []).filter((row) => row.is_restricted).length,
    districtsSuspicious: (districts || []).filter((row) => row.is_suspicious).length,
    villages: (villages || []).length,
    villagesRestricted: (villages || []).filter((row) => row.is_restricted).length,
    villagesSuspicious: (villages || []).filter((row) => row.is_suspicious).length,
  };

  // 1) كل منطقة/حي محظور كاملاً يصير مشبوهاً، وسببه ينتقل لسبب الاشتباه.
  let districtsConverted = 0;
  for (const district of districts || []) {
    if (!district.is_restricted) continue;
    await supabaseRequest(`/rest/v1/districts?id=eq.${encodeURIComponent(district.id)}`, {
      method: "PATCH",
      body: {
        is_restricted: false,
        restriction_reason: null,
        is_suspicious: true,
        suspicion_reason: district.suspicion_reason || district.restriction_reason || "الحظر على أدنى مستوى فقط: فروعها المحظورة وحدها محظورة",
      },
      prefer: "return=minimal",
    });
    districtsConverted += 1;
  }

  // 2) تفكيك العناقيد: سجل قرية/حي مفرد محظور لكل اسم موثق، تحت أب
  // سجل العنقود نفسه إن وجد، أو الأب المسمى صراحة. الإحداثيات مركز
  // منطقة الظلم تقريباً، كسائر سجلات العناقيد.
  const areaBySlug = new Map(INJUSTICE_AREAS.map((area) => [String(area.id || area.slug), area]));
  const villageKey = (districtId, name) => `${districtId}|${String(name || "").trim()}`;
  const existing = new Map((villages || []).map((row) => [villageKey(row.district_id, row.name), row]));
  let inserted = 0;
  let clustersDecomposed = 0;
  for (const item of CLUSTER_DECOMPOSITIONS) {
    const area = areaBySlug.get(item.slug);
    if (!area) continue;
    let parent = null;
    let clusterRecord = null;
    if (item.parentDistrict) {
      parent = (districts || []).find(
        (row) => row.name === item.parentDistrict && cityById.get(String(row.city_id))?.name === item.parentCity
      );
    }
    clusterRecord = (villages || []).find(
      (row) =>
        row.is_restricted &&
        (item.clusterName
          ? row.name === item.clusterName
          : item.names.some((name) => row.name.includes(name)))
    );
    // سجل مفرد كالسومرية لا يصير مشبوهاً لمجرد إضافة جاره المفرد.
    if (clusterRecord && item.clusterName) clusterRecord = null;
    if (!parent) {
      parent = clusterRecord ? districtById.get(String(clusterRecord.district_id)) : null;
    }
    if (!parent) continue;
    let addedHere = 0;
    for (const name of item.names) {
      if (existing.has(villageKey(parent.id, name))) continue;
      const created = await supabaseRequest("/rest/v1/villages", {
        method: "POST",
        body: {
          name,
          district_id: parent.id,
          lat: area.lat ?? null,
          lng: area.lng ?? null,
          is_restricted: true,
          restriction_reason: area.reason || "منطقة ظلم محظورة موثقة",
          is_suspicious: false,
        },
        prefer: "return=representation",
      });
      const row = Array.isArray(created) ? created[0] : created;
      if (row) existing.set(villageKey(parent.id, name), row);
      inserted += 1;
      addedHere += 1;
    }
    // سجل العنقود بعد تفكيكه يصير مشبوهاً لا محظوراً، فالحظر للمفردات.
    if (clusterRecord && addedHere > 0) {
      await supabaseRequest(`/rest/v1/villages?id=eq.${encodeURIComponent(clusterRecord.id)}`, {
        method: "PATCH",
        body: {
          is_restricted: false,
          restriction_reason: null,
          is_suspicious: true,
          suspicion_reason: "عنقود فُكك إلى قراه/أحيائه المفردة المحظورة، وبقي مشبوهاً",
        },
        prefer: "return=minimal",
      });
      clustersDecomposed += 1;
    }
  }

  const [afterDistricts, afterVillages] = await Promise.all([
    supabaseRequest("/rest/v1/districts?select=id,is_restricted,is_suspicious&limit=5000"),
    supabaseRequest("/rest/v1/villages?select=id,name,is_restricted,is_suspicious&limit=5000"),
  ]);
  const after = {
    districtsRestricted: (afterDistricts || []).filter((row) => row.is_restricted).length,
    districtsSuspicious: (afterDistricts || []).filter((row) => row.is_suspicious).length,
    villages: (afterVillages || []).length,
    villagesRestricted: (afterVillages || []).filter((row) => row.is_restricted).length,
    villagesSuspicious: (afterVillages || []).filter((row) => row.is_suspicious).length,
  };
  if (after.districtsRestricted !== 0) {
    throw new Error(`لم يكتمل التحويل: بقي ${after.districtsRestricted} منطقة/حي محظوراً كاملاً`);
  }
  return { before, after, districtsConverted, inserted, clustersDecomposed };
}
