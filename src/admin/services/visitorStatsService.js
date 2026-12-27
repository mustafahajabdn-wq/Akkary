import { adminGet } from "./adminApi.js";
import { getPeriodStart } from "./engagementStatsService.js";

// قراءة جلسات الزوار للإدارة عبر الوكيل الخادمي نفسه. الجداول مغلقة
// على الزوار (RLS بلا سياسات) فلا قراءة إلا من هنا. قبل لصق SQL
// التفعيل ترجع notActivated وتقول الصفحة ذلك صراحة بدل أصفار كاذبة.

const PAGE_SIZE = 1000;
const SESSION_COLUMNS =
  "id,device_id,user_id,source,referrer_host,utm_source,utm_medium,utm_campaign," +
  "landing_path,device_type,browser,os,in_app_browser,display_mode,language," +
  "screen_width,screen_height,page_count,duration_seconds,phone_clicks," +
  "whatsapp_clicks,started_at,last_seen_at";

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function isMissingTableError(error) {
  const text = `${error?.message || ""} ${JSON.stringify(error?.payload || {})}`;
  return /visitor_sessions|visitor_page_views|PGRST205|42P01|does not exist|Could not find the table/i.test(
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

export async function getVisitorStats(period = "today") {
  const start = getPeriodStart(period);
  const params = new URLSearchParams();
  params.set("select", SESSION_COLUMNS);
  params.set("order", "started_at.desc");
  if (start) params.set("started_at", `gte.${start}`);

  let sessions;
  try {
    sessions = await getAll(`/rest/v1/visitor_sessions?${params.toString()}`);
  } catch (error) {
    if (isMissingTableError(error)) return { notActivated: true };
    throw error;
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

  const uniqueVisitors = new Set(sessions.map(s => s.device_id).filter(Boolean)).size;
  const totalDuration = sessions.reduce(
    (sum, s) => sum + Math.max(0, Number(s.duration_seconds || 0)),
    0
  );

  return {
    notActivated: false,
    sessions: sessions.map(s => ({ ...s, user_name: s.user_id ? names[s.user_id] || "" : "" })),
    totals: {
      sessions: sessions.length,
      uniqueVisitors,
      registered: sessions.filter(s => s.user_id).length,
      pageViews: sessions.reduce((sum, s) => sum + Math.max(0, Number(s.page_count || 0)), 0),
      averageDuration: sessions.length ? Math.round(totalDuration / sessions.length) : 0,
      phoneClicks: sessions.reduce((sum, s) => sum + Math.max(0, Number(s.phone_clicks || 0)), 0),
      whatsappClicks: sessions.reduce(
        (sum, s) => sum + Math.max(0, Number(s.whatsapp_clicks || 0)),
        0
      ),
    },
    bySource: countBy(sessions, s =>
      s.utm_source ? `${s.source}|${s.utm_source}` : s.source
    ),
    byLanding: countBy(sessions, s => s.landing_path).slice(0, 10),
    byDevice: countBy(sessions, s => s.device_type),
    byBrowser: countBy(sessions, s =>
      s.in_app_browser ? `inapp:${s.in_app_browser}` : s.browser || "—"
    ),
    byDisplayMode: countBy(sessions, s =>
      s.in_app_browser ? "inapp" : s.display_mode === "standalone" ? "standalone" : "browser"
    ),
    byOs: countBy(sessions, s => s.os),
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
