import { adminGet, adminPost } from "./adminApi.js";
import {
  aggregateVisitorSearches,
  isIndexingBotSession,
  visitorIdentity,
} from "../../shared/utils/visitorClassify.js";
import { ADMIN_ID } from "../../shared/utils/env.js";

export { aggregateVisitorSearches };

// قراءة جلسات الزوار للإدارة عبر الوكيل الخادمي نفسه. الجداول مغلقة
// على الزوار (RLS بلا سياسات) فلا قراءة إلا من هنا. قبل لصق SQL
// التفعيل ترجع notActivated وتقول الصفحة ذلك صراحة بدل أصفار كاذبة.

const PAGE_SIZE = 1000;
const SESSION_COLUMNS =
  "id,device_id,user_id,source,referrer_host,utm_source,utm_medium,utm_campaign," +
  "landing_path,device_type,browser,os,in_app_browser,display_mode,language," +
  "country,city,screen_width,screen_height,page_count,duration_seconds,phone_clicks," +
  "whatsapp_clicks,started_at,last_seen_at";
// قبل لصق SQL البلد/المدينة لا توجد الأعمدة الجديدة، فنرجع للأعمدة
// القديمة بدل أن تبدو الصفحة غير مفعلة.
const SESSION_COLUMNS_LEGACY = SESSION_COLUMNS.replace("country,city,", "");

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function isMissingTableError(error) {
  const text = `${error?.message || ""} ${JSON.stringify(error?.payload || {})}`;
  return /PGRST205|42P01|does not exist|Could not find the table/i.test(
    text
  );
}

async function getAll(basePath) {
  const rows = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const separator = basePath.includes("?") ? "&" : "?";
    const page = asArray(
      await adminGet(`${basePath}${separator}limit=${PAGE_SIZE}&offset=${offset}`, [])
    );
    rows.push(...page);
    if (page.length < PAGE_SIZE) break;
  }
  return rows;
}

function countBy(rows, keyOf) {
  const counts = new Map();
  for (const row of rows) {
    const key = String(keyOf(row) || "").trim() || "—";
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return [...counts.entries()]
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count);
}

// بداية الفترة بتوقيت ألمانيا Europe/Berlin كما طلب مصطفى، مع
// مراعاة التوقيت الصيفي: منتصف ليل برلين لليوم المطلوب محوّلاً UTC.
function berlinMidnightUtc(year, month, day) {
  let guess = Date.UTC(year, month - 1, day);
  for (let i = 0; i < 3; i += 1) {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Berlin",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(guess));
    const value = type => Number(parts.find(part => part.type === type)?.value || 0);
    const shownAsUtc = Date.UTC(
      value("year"),
      value("month") - 1,
      value("day"),
      value("hour"),
      value("minute"),
      value("second")
    );
    const target = Date.UTC(year, month - 1, day);
    const next = guess + (target - shownAsUtc);
    if (next === guess) break;
    guess = next;
  }
  return guess;
}

export function getBerlinPeriodStart(period, now = new Date()) {
  const daysBack = period === "today" ? 0 : period === "week" ? 6 : period === "month" ? 29 : null;
  if (daysBack === null) return "";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const value = type => Number(parts.find(part => part.type === type)?.value || 0);
  const startDay = new Date(
    Date.UTC(value("year"), value("month") - 1, value("day") - daysBack)
  );
  return new Date(
    berlinMidnightUtc(
      startDay.getUTCFullYear(),
      startDay.getUTCMonth() + 1,
      startDay.getUTCDate()
    )
  ).toISOString();
}

// أجهزة مصطفى الموسومة بزر «هذا جهازي» محفوظة في إعدادات الإدارة
// الموجودة app_settings بلا SQL جديد، قائمة JSON من معرّفات الجهاز
// العشوائية نفسها المستعملة في التتبع.
const OWNER_DEVICES_KEY = "visitor_owner_device_ids";

function parseOwnerDeviceIds(value) {
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    return Array.isArray(parsed)
      ? [...new Set(parsed.map(id => String(id || "")).filter(Boolean))]
      : [];
  } catch {
    return [];
  }
}

export async function getVisitorOwnerDeviceIds() {
  try {
    const rows = asArray(
      await adminGet(
        `/rest/v1/app_settings?key=eq.${OWNER_DEVICES_KEY}&select=value`,
        []
      )
    );
    return parseOwnerDeviceIds(rows[0]?.value);
  } catch {
    return [];
  }
}

export async function setVisitorOwnerDevice(deviceId, marked) {
  const current = await getVisitorOwnerDeviceIds();
  const next = marked
    ? [...new Set([...current, String(deviceId || "")].filter(Boolean))]
    : current.filter(id => id !== String(deviceId || ""));
  await adminPost(
    "/rest/v1/app_settings?on_conflict=key",
    { key: OWNER_DEVICES_KEY, value: JSON.stringify(next) },
    { prefer: "resolution=merge-duplicates,return=minimal", responseType: "none" }
  );
  return next;
}

export async function getVisitorStats(period = "today") {
  const start = getBerlinPeriodStart(period);
  const sessionsPath = columns => {
    const params = new URLSearchParams();
    params.set("select", columns);
    params.set("order", "started_at.desc");
    if (start) params.set("started_at", `gte.${start}`);
    return `/rest/v1/visitor_sessions?${params.toString()}`;
  };

  let sessions;
  try {
    sessions = await getAll(sessionsPath(SESSION_COLUMNS));
  } catch (error) {
    if (!isMissingTableError(error)) throw error;
    try {
      sessions = await getAll(sessionsPath(SESSION_COLUMNS_LEGACY));
    } catch (legacyError) {
      if (isMissingTableError(legacyError)) return { notActivated: true };
      throw legacyError;
    }
  }

  // أسماء المسجلين فقط؛ الزائر المجهول يبقى بلا اسم كما هو.
  const userIds = [...new Set(sessions.map(s => s.user_id).filter(Boolean))];
  const names = {};
  if (userIds.length) {
    try {
      const profiles = await getAll(
        `/rest/v1/profiles?select=id,name&id=in.(${userIds.map(encodeURIComponent).join(",")})`
      );
      for (const profile of profiles) {
        if (profile?.id) names[profile.id] = String(profile.name || "").trim();
      }
    } catch {}
  }

  // علامات الفهرسة تبقى ظاهرة في القائمة موسومة، لكنها لا تدخل
  // إجمالي الجلسات ولا الزوار الفريدين ولا بقية الملخصات.
  const ownerDeviceIds = await getVisitorOwnerDeviceIds();
  const annotated = sessions.map(s => {
    // الحساب الرسمي معروف بمعرّفه الموجود أصلاً في env.js؛ العلم
    // وحده يصل المصنّف والصفحة، فلا معرّف جديد يظهر في الواجهة.
    const isOfficialAccount = Boolean(s.user_id) && s.user_id === ADMIN_ID;
    return {
      ...s,
      user_name: s.user_id ? names[s.user_id] || "" : "",
      is_official_account: isOfficialAccount,
      is_indexing_bot: isIndexingBotSession(s),
      identity: visitorIdentity(
        { ...s, is_official_account: isOfficialAccount },
        ownerDeviceIds
      ),
    };
  });
  const humanSessions = annotated.filter(s => !s.is_indexing_bot);
  const indexingBots = annotated.length - humanSessions.length;

  // عمليات البحث لجلسات الفترة البشرية فقط، بلا علامات فهرسة وبلا
  // جلسات «موسى». قبل لصق SQL الجديد لا جدول بحث، فنرجع لنصوص
  // البحث القديمة في صفحات الجلسة بعدد نتائج غير معروف.
  const searchableSessions = humanSessions.filter(
    s => s.identity?.key !== "muse"
  );
  let searchRows = [];
  if (searchableSessions.length) {
    const ids = searchableSessions.map(s => s.id);
    const chunks = [];
    for (let i = 0; i < ids.length; i += 100) chunks.push(ids.slice(i, i + 100));
    try {
      for (const chunk of chunks) {
        searchRows.push(
          ...(await getAll(
            `/rest/v1/visitor_searches?select=session_id,search_text,results_count&session_id=in.(${chunk
              .map(encodeURIComponent)
              .join(",")})&order=created_at.desc`
          ))
        );
      }
    } catch {
      searchRows = [];
      try {
        for (const chunk of chunks) {
          const pages = await getAll(
            `/rest/v1/visitor_page_views?select=session_id,search_text&search_text=neq.&session_id=in.(${chunk
              .map(encodeURIComponent)
              .join(",")})`
          );
          searchRows.push(
            ...pages.map(page => ({ ...page, results_count: -1 }))
          );
        }
      } catch {}
    }
  }
  const searchStats = aggregateVisitorSearches(searchRows);

  const uniqueVisitors = new Set(
    humanSessions.map(s => s.device_id).filter(Boolean)
  ).size;
  const totalDuration = humanSessions.reduce(
    (sum, s) => sum + Math.max(0, Number(s.duration_seconds || 0)),
    0
  );

  return {
    notActivated: false,
    sessions: annotated,
    ownerDeviceIds,
    totals: {
      sessions: humanSessions.length,
      indexingBots,
      uniqueVisitors,
      registered: humanSessions.filter(s => s.user_id).length,
      pageViews: humanSessions.reduce(
        (sum, s) => sum + Math.max(0, Number(s.page_count || 0)),
        0
      ),
      averageDuration: humanSessions.length
        ? Math.round(totalDuration / humanSessions.length)
        : 0,
      phoneClicks: humanSessions.reduce(
        (sum, s) => sum + Math.max(0, Number(s.phone_clicks || 0)),
        0
      ),
      whatsappClicks: humanSessions.reduce(
        (sum, s) => sum + Math.max(0, Number(s.whatsapp_clicks || 0)),
        0
      ),
    },
    bySource: countBy(humanSessions, s =>
      s.utm_source ? `${s.source}|${s.utm_source}` : s.source
    ),
    byLanding: countBy(humanSessions, s => s.landing_path).slice(0, 10),
    byDevice: countBy(humanSessions, s => s.device_type),
    byBrowser: countBy(humanSessions, s =>
      s.in_app_browser ? `inapp:${s.in_app_browser}` : s.browser || "—"
    ),
    byDisplayMode: countBy(humanSessions, s =>
      s.in_app_browser ? "inapp" : s.display_mode === "standalone" ? "standalone" : "browser"
    ),
    byOs: countBy(humanSessions, s => s.os),
    byCountry: countBy(
      humanSessions.filter(s => String(s.country || "").trim()),
      s => s.country
    ),
    byCity: countBy(
      humanSessions.filter(s => String(s.city || "").trim()),
      s => (s.country ? `${s.city}|${s.country}` : s.city)
    ).slice(0, 15),
    ...searchStats,
  };
}

export async function getVisitorSessionPages(sessionId) {
  const params = new URLSearchParams();
  params.set("select", "id,seq,path,search_text,duration_seconds,entered_at");
  params.set("session_id", `eq.${sessionId}`);
  params.set("order", "seq.asc");
  try {
    return await getAll(`/rest/v1/visitor_page_views?${params.toString()}`);
  } catch (error) {
    if (isMissingTableError(error)) return [];
    throw error;
  }
}
