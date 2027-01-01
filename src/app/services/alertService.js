// التنبيهات الذكية — طبقة بيانات المستخدم (جدول alerts).
// قبل تنفيذ SQL يرجع إنشاء التنبيه إلى البحوث المحفوظة القديمة
// فلا ينكسر الزر، ويُرحَّل الصف عند تنفيذ SQL.
import { getSupabase } from "../../shared/services/supabaseClient.js";
import { parseSmartAlertSettings, hasWhatsappNumber } from "../../shared/services/smartAlerts.js";

// إعدادات التنبيهات تُقرأ طازجة دائماً من الخادم
// (/api/match-action?a=smart_alert_settings) لا من app_settings
// مباشرة: سياسة RLS على الجدول قائمة بيضاء لا تشمل مفاتيح
// smart_alerts_*، فكانت القراءة العامة تعود فارغة وتظهر الميزة
// رغم ضبط الإدارة false. ولا كاش هنا: الإخفاء يظهر عند إعادة
// التحميل فوراً. التكرار المتزامن فقط يُدمج في طلب واحد جارٍ،
// وأي عطل = enabled:false (إغلاق آمن، يختفي الزر لا يظهر).
let smartAlertSettingsPromise = null;
export function fetchSmartAlertSettings() {
  if (!smartAlertSettingsPromise) {
    smartAlertSettingsPromise = fetch("/api/match-action?a=smart_alert_settings", {
      cache: "no-store",
      headers: { Accept: "application/json" },
    })
      .then(async r => {
        if (!r.ok) throw new Error(`smart_alert_settings ${r.status}`);
        const data = await r.json();
        return {
          ...parseSmartAlertSettings({}),
          ...data,
          enabled: data?.enabled === true,
        };
      })
      .catch(() => parseSmartAlertSettings({}))
      .finally(() => { smartAlertSettingsPromise = null; });
  }
  return smartAlertSettingsPromise;
}

function isMissingAlertsTable(error) {
  const t = `${error?.code || ""} ${error?.message || ""}`;
  return /PGRST205|42P01|alerts/.test(t) && /exist|schema|find|relation/i.test(t);
}

async function resolveLocationIds(row) {
  try {
    const { getCities, getDistricts } = await import("./geoCache.js");
    const [cities, districts] = await Promise.all([getCities(), getDistricts()]);
    const city = (cities || []).find(c => c.name === row.city);
    if (city) row.city_id = String(city.id);
    const place = row.district || row.village;
    if (place) {
      const d = (districts || []).find(x => x.name === place &&
        (!city || String(x.city_id) === String(city.id)));
      if (d) row.district_id = String(d.id);
    }
  } catch { /* المعرّفات تحسين، الاسم يكفي للمطابقة */ }
  return row;
}

export async function createAlert(userId, criteria = {}) {
  const sb = getSupabase();
  if (!sb || !userId) return { error: new Error("سجّل دخولك أولاً") };
  // حتى لو بقي زر قديم ظاهراً في صفحة مفتوحة، الإخفاء يمنع الإنشاء
  const settings = await fetchSmartAlertSettings().catch(() => null);
  if (!settings?.enabled) return { error: new Error("التنبيهات متوقفة حالياً من الإدارة") };
  const row = await resolveLocationIds({
    user_id: userId,
    query: criteria.query || null,
    city: criteria.city || null,
    district: criteria.district || null,
    village: criteria.village || null,
    operation_type: ["sell", "rent"].includes(criteria.operation_type) ? criteria.operation_type : null,
    category: criteria.category || null,
    max_price: criteria.max_price ? Number(criteria.max_price) : null,
    currency: criteria.currency || null,
    rooms: criteria.rooms ? Number(criteria.rooms) : null,
  });
  // منع التكرار بنفس المعايير
  const { data: mine } = await sb.from("alerts").select("*").eq("user_id", userId);
  const dup = (mine || []).find(a =>
    (a.city || "") === (row.city || "") &&
    (a.district || "") === (row.district || "") &&
    (a.operation_type || "") === (row.operation_type || "") &&
    (a.category || "") === (row.category || "") &&
    Number(a.max_price || 0) === Number(row.max_price || 0) &&
    Number(a.rooms || 0) === Number(row.rooms || 0));
  if (dup) return { data: dup, duplicate: true };

  const result = await sb.from("alerts").insert(row).select().single();
  if (!result.error) return result;
  if (/smart_alerts_disabled/.test(result.error.message || "")) {
    return { error: new Error("التنبيهات متوقفة حالياً من الإدارة") };
  }
  if (/smart_alerts_max_per_user/.test(result.error.message || "")) {
    return { error: new Error("بلغت الحد الأقصى للتنبيهات في حسابك") };
  }
  if (isMissingAlertsTable(result.error)) {
    const legacy = await sb.from("saved_searches").insert({
      user_id: userId, query: row.query || "", city: row.city,
      district: row.district, type: row.operation_type,
      category: row.category, max_price: row.max_price, notif: true,
    }).select().single();
    if (!legacy.error) return { data: legacy.data, legacy: true };
    return legacy;
  }
  return result;
}

export async function fetchMyAlerts(userId) {
  const sb = getSupabase();
  if (!sb || !userId) return [];
  const { data, error } = await sb.from("alerts").select("*")
    .eq("user_id", userId).order("created_at", { ascending: false });
  if (!error) return data || [];
  if (isMissingAlertsTable(error)) {
    const legacy = await sb.from("saved_searches").select("*")
      .eq("user_id", userId).order("created_at", { ascending: false });
    return (legacy.data || []).map(s => ({
      ...s, operation_type: s.type, status: s.notif ? "active" : "paused", legacy: true,
    }));
  }
  return [];
}

export async function setAlertStatus(alert, status) {
  const sb = getSupabase();
  if (alert.legacy) return sb.from("saved_searches")
    .update({ notif: status === "active" }).eq("id", alert.id);
  return sb.from("alerts").update({ status }).eq("id", alert.id);
}

export async function renewAlert(alert) {
  const sb = getSupabase();
  // تغيير expires_at يُفعّل التجديد بمدة الإعدادات في قاعدة البيانات
  return sb.from("alerts")
    .update({ status: "active", expires_at: new Date().toISOString() })
    .eq("id", alert.id).select().single();
}

export async function deleteAlert(alert) {
  const sb = getSupabase();
  return sb.from(alert.legacy ? "saved_searches" : "alerts")
    .delete().eq("id", alert.id);
}

// حالة رقم الواتساب في حساب المستخدم الحالي: true يوجد،
// false لا يوجد، null تعذّر الفحص (لا نعطّل الزر عند الشك).
export async function fetchMyWhatsappState(userId) {
  const sb = getSupabase();
  if (!sb || !userId) return null;
  const { data, error } = await sb.from("profiles")
    .select("phone,whatsapp").eq("id", userId).maybeSingle();
  if (error) return null;
  return hasWhatsappNumber(data || {});
}
