import { adminCount, adminDelete, adminGet, adminPatch, adminPost } from "./adminApi.js";

function text(value) {
  return String(value || "").trim();
}

function nullableText(value) {
  return text(value) || null;
}

function coordinate(value) {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function integer(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.trunc(number) : 0;
}

function firstRow(value) {
  return Array.isArray(value) ? value[0] || null : null;
}

function hasChanged(previousValue, nextValue) {
  return text(previousValue) !== text(nextValue);
}

function buildEqQuery(filters = {}) {
  const parts = Object.entries(filters)
    .filter(([, value]) => text(value))
    .map(([key, value]) => `${encodeURIComponent(key)}=eq.${encodeURIComponent(text(value))}`);

  return parts.join("&");
}

async function patchMatchingListings(filters, payload) {
  const entries = Object.entries(filters).filter(([, value]) => text(value));
  if (entries.length !== Object.keys(filters).length || !entries.length) return;

  const query = buildEqQuery(filters);
  if (!query) return;

  await adminPatch(`/rest/v1/listings?${query}`, payload);
}

async function fetchCityById(id) {
  if (!id) return null;
  const rows = await adminGet(
    `/rest/v1/cities?id=eq.${encodeURIComponent(id)}&select=id,name`,
    []
  );
  return firstRow(rows);
}

async function fetchDistrictById(id) {
  if (!id) return null;
  const rows = await adminGet(
    `/rest/v1/districts?id=eq.${encodeURIComponent(id)}&select=id,name,city_id`,
    []
  );
  return firstRow(rows);
}

// تصنيف أولي قبل لصق SQL المستويات: المنطقة أكبر من الحي.
// دمشق كلها أحياء، وريف دمشق والمحافظات الصغيرة كلها مناطق،
// وفي حلب وحمص وحماة المناطق الإدارية معروفة بالاسم والباقي أحياء.
const REGION_NAMES_BY_CITY = {
  "حلب": ["اعزاز", "الباب", "السفيرة", "جبل سمعان", "عين العرب (كوباني)", "منبج", "عفرين"],
  "حمص": ["الرستن", "تدمر", "تلدو", "تلكلخ", "المخرم", "القصير"],
  "حماة": ["صوران", "طيبة الإمام", "السقيلبية", "السلمية", "اللطامنة", "قمحانة", "كفرزيتا", "محردة", "مصياف", "مورك"],
};
const ALL_REGION_CITIES = new Set(["ريف دمشق", "اللاذقية", "طرطوس", "درعا", "السويداء", "القنيطرة", "دير الزور", "الرقة", "إدلب", "الحسكة"]);

export function classifyDistrictLevel(district, cityName) {
  if (district?.level_type === "region" || district?.level_type === "neighborhood") {
    return district.level_type;
  }
  if (ALL_REGION_CITIES.has(cityName)) return "region";
  return (REGION_NAMES_BY_CITY[cityName] || []).includes(district?.name) ? "region" : "neighborhood";
}

async function fetchVillageById(id) {
  if (!id) return null;
  const rows = await adminGet(
    `/rest/v1/villages?id=eq.${encodeURIComponent(id)}&select=id,name,district_id`,
    []
  );
  return firstRow(rows);
}

async function fetchDistrictContext(id) {
  const district = await fetchDistrictById(id);
  if (!district) return null;
  const city = await fetchCityById(district.city_id);
  return {
    district,
    city,
  };
}

export async function fetchLocationsAdminData() {
  let schemaReady = true;
  const districtsPromise = adminGet(
    "/rest/v1/districts?select=id,name,city_id,parent_id,level_type,lat,lng,sort_order,is_restricted,restriction_reason,is_suspicious,suspicion_reason&order=sort_order.asc,name.asc&limit=2000",
    []
  ).catch(async () => {
    // غياب أعمدة المشبوه وحدها لا يعني غياب parent_id/level_type:
    // جرّب بهما أولاً حتى لا يضيع ربط الحي بمنطقته، والشكل القديم آخر ملاذ.
    try {
      return await adminGet(
        "/rest/v1/districts?select=id,name,city_id,parent_id,level_type,lat,lng,sort_order,is_restricted,restriction_reason&order=sort_order.asc,name.asc&limit=2000",
        []
      );
    } catch {
      schemaReady = false;
      return adminGet(
        "/rest/v1/districts?select=id,name,city_id,lat,lng,sort_order,is_restricted,restriction_reason&order=sort_order.asc,name.asc&limit=2000",
        []
      );
    }
  });
  const [cities, districts, villages] = await Promise.all([
    adminGet(
      "/rest/v1/cities?select=id,name,lat,lng,sort_order&order=sort_order.asc,name.asc&limit=200",
      []
    ),
    districtsPromise,
    adminGet(
      "/rest/v1/villages?select=id,name,district_id,lat,lng,sort_order,is_restricted,restriction_reason,is_suspicious,suspicion_reason&order=sort_order.asc,name.asc&limit=5000",
      []
    ).catch(() => adminGet(
      "/rest/v1/villages?select=id,name,district_id,lat,lng,sort_order,is_restricted,restriction_reason&order=sort_order.asc,name.asc&limit=5000",
      []
    )),
  ]);

  if (!Array.isArray(cities) || !Array.isArray(districts) || !Array.isArray(villages)) {
    throw new Error("رد غير متوقع من جداول المواقع");
  }
  const cityNameById = new Map(cities.map(city => [String(city.id), city.name]));
  const normalizedDistricts = districts.map(district => ({
    ...district,
    parent_id: district.parent_id ?? null,
    level_type: classifyDistrictLevel(district, cityNameById.get(String(district.city_id))),
  }));
  return { cities, districts: normalizedDistricts, villages, schemaReady };
}

export async function saveCity({ id = null, name, lat = null, lng = null, sortOrder = 0 }) {
  const payload = {
    name: text(name),
    lat: coordinate(lat),
    lng: coordinate(lng),
    sort_order: integer(sortOrder),
  };

  if (id) {
    const previous = await fetchCityById(id);
    await adminPatch(`/rest/v1/cities?id=eq.${encodeURIComponent(id)}`, payload);

    if (previous?.name && hasChanged(previous.name, payload.name)) {
      await patchMatchingListings(
        { city: previous.name },
        { city: payload.name }
      );
    }

    return id;
  }

  await adminPost("/rest/v1/cities", payload);
  return null;
}

export async function saveDistrict({
  id = null,
  name,
  cityId,
  parentId = null,
  levelType = "neighborhood",
  schemaReady = false,
  lat = null,
  lng = null,
  sortOrder = 0,
  isRestricted = false,
  reason = "",
}) {
  if (schemaReady && levelType === "neighborhood" && parentId) {
    const parentRows = await adminGet(
      `/rest/v1/districts?id=eq.${encodeURIComponent(parentId)}&select=id,city_id,level_type`,
      []
    );
    const parent = firstRow(parentRows);
    if (!parent || parent.level_type !== "region" || String(parent.city_id) !== String(cityId)) {
      throw new Error("المنطقة المختارة لا تتبع هذه المدينة، لم يُحفظ شيء");
    }
  }
  const payload = {
    name: text(name),
    city_id: cityId,
    ...(schemaReady
      ? {
          level_type: levelType === "region" ? "region" : "neighborhood",
          parent_id: levelType === "neighborhood" && parentId ? parentId : null,
        }
      : {}),
    lat: coordinate(lat),
    lng: coordinate(lng),
    sort_order: integer(sortOrder),
    // الحظر على أدنى مستوى فقط: منطقة/حي في districts لا يُحظر كاملاً.
    is_restricted: false,
    restriction_reason: null,
    ...(isRestricted
      ? { is_suspicious: true, suspicion_reason: nullableText(reason) }
      : {}),
  };

  if (id) {
    const previousContext = await fetchDistrictContext(id);
    const nextCity = await fetchCityById(cityId);

    await adminPatch(`/rest/v1/districts?id=eq.${encodeURIComponent(id)}`, payload);

    const previousDistrict = previousContext?.district;
    const previousCity = previousContext?.city;
    const locationChanged =
      hasChanged(previousDistrict?.name, payload.name) ||
      String(previousDistrict?.city_id || "") !== String(cityId || "");

    if (locationChanged && previousCity?.name && previousDistrict?.name && nextCity?.name) {
      await patchMatchingListings(
        {
          city: previousCity.name,
          district: previousDistrict.name,
        },
        {
          city: nextCity.name,
          district: payload.name,
        }
      );
    }

    return id;
  }

  await adminPost("/rest/v1/districts", payload);
  return null;
}

export async function saveVillage({
  id = null,
  name,
  districtId,
  lat = null,
  lng = null,
  sortOrder = 0,
  isRestricted = false,
  reason = "",
}) {
  const payload = {
    name: text(name),
    district_id: districtId,
    lat: coordinate(lat),
    lng: coordinate(lng),
    sort_order: integer(sortOrder),
    is_restricted: Boolean(isRestricted),
    restriction_reason: isRestricted ? nullableText(reason) : null,
  };

  if (id) {
    const previousVillage = await fetchVillageById(id);
    const previousContext = await fetchDistrictContext(previousVillage?.district_id);
    const nextContext = await fetchDistrictContext(districtId);

    await adminPatch(`/rest/v1/villages?id=eq.${encodeURIComponent(id)}`, payload);

    const parentChanged = String(previousVillage?.district_id || "") !== String(districtId || "");
    const locationChanged = hasChanged(previousVillage?.name, payload.name) || parentChanged;

    if (
      locationChanged &&
      previousVillage?.name &&
      previousContext?.city?.name &&
      previousContext?.district?.name &&
      nextContext?.city?.name &&
      nextContext?.district?.name
    ) {
      await patchMatchingListings(
        {
          city: previousContext.city.name,
          district: previousContext.district.name,
          village: previousVillage.name,
        },
        {
          city: nextContext.city.name,
          district: nextContext.district.name,
          village: payload.name,
        }
      );
    }

    return id;
  }

  await adminPost("/rest/v1/villages", payload);
  return null;
}

// الحظر على أدنى مستوى فقط: تفعيل حظر منطقة/حي يصير اشتباهاً، وإلغاؤه
// يرفع علم الحظر القديم وحده.
export function updateDistrictRestriction(id, isRestricted, reason = "") {
  return adminPatch(`/rest/v1/districts?id=eq.${encodeURIComponent(id)}`, {
    is_restricted: false,
    restriction_reason: null,
    ...(isRestricted
      ? { is_suspicious: true, suspicion_reason: nullableText(reason) }
      : {}),
  });
}

export function updateVillageRestriction(id, isRestricted, reason = "") {
  return adminPatch(`/rest/v1/villages?id=eq.${encodeURIComponent(id)}`, {
    is_restricted: Boolean(isRestricted),
    restriction_reason: isRestricted ? nullableText(reason) : null,
  });
}

// عدد الإعلانات المرتبطة باسم الموقع، لمنع حذف موقع ما زالت إعلانات تشير إليه بالاسم.
export async function countListingsForLocation(kind, item, { cityName = "", districtName = "" } = {}) {
  const eq = (key, value) => `${key}=eq.${encodeURIComponent(value)}`;
  if (kind === "city") {
    return adminCount(`/rest/v1/listings?select=id&${eq("city", item.name)}`);
  }
  if (kind === "region" || kind === "neighborhood") {
    const cityFilter = cityName ? `&${eq("city", cityName)}` : "";
    return adminCount(`/rest/v1/listings?select=id&${eq("district", item.name)}${cityFilter}`);
  }
  const [byVillage, byDistrict] = await Promise.all([
    adminCount(`/rest/v1/listings?select=id&${eq("village", item.name)}`),
    adminCount(`/rest/v1/listings?select=id&${eq("district", item.name)}`),
  ]);
  return byVillage + byDistrict;
}

// حذف سجل موقع. الصفحة تمنع الحذف عند وجود أبناء أو إعلانات مرتبطة، وقاعدة البيانات ترفض إن بقيت روابط.
export function deleteLocation(kind, id) {
  const table = kind === "city" ? "cities" : kind === "district" ? "districts" : "villages";
  return adminDelete(`/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`);
}
