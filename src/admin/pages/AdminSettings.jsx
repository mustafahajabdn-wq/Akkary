import { BackButton } from "../../shared/components/common/BackButton.jsx";
import { Navigate } from "react-router-dom";
import React, { useState, useEffect } from "react";
import { fetchAppSettings, updateAppSetting, fetchPendingAlertDeliveries, markAlertDeliverySent, fetchAdminAlerts, setAdminAlertStatus, deleteAdminAlert } from "../services/adminService.js";
import { C } from "../../shared/constants/colors.js";
import { IslamicPattern, Wave } from "../../shared/components/icons.jsx";
import { S } from "../../shared/styles/primitives.js";
import { DEFAULT_TRACKING_SETTINGS } from "../../shared/services/metaPixel.js";
import { requestLocalCacheRefresh } from "../../shared/services/cacheVersionService.js";

// مجموعات الإعدادات
const GROUPS = {
  "📢 الإعلانات المدفوعة": ["ads_enabled", "ads_interval", "featured_count"],
  "🏠 نشر الإعلانات": ["max_listings_individual", "max_listings_office", "want_auto_approve", "want_match_section_enabled", "supply_match_section_enabled", "neighborhood_map_enabled", "hotel_map_enabled", "max_images", "max_video_size_mb"],
  "🔔 التنبيهات الذكية": ["smart_alerts_enabled", "smart_alerts_duration_days", "smart_alerts_max_per_user", "smart_alerts_daily_limit", "smart_alerts_whatsapp_enabled"],
  "⏳ مدة الإعلانات (يوم)": ["listing_duration_sell", "listing_duration_rent", "listing_duration_want_buy", "listing_duration_want_rent"],
  "🚩 الإشراف": ["reports_limit_to_hide_listing", "maintenance"],
  "👁️ الزوار والإحصائيات": ["visitor_presence_enabled"],
  "📡 التتبع والتحليلات": ["meta_pixel_enabled", "meta_pixel_id", "track_page_view", "track_property_view", "track_contact_click", "track_search"],
  "💳 عرض البطاقات": ["card_show_seller_name", "card_show_price_on_contact", "card_show_time_ago"],
  "📞 التواصل": ["contact_numbers_login_required", "support_whatsapp", "support_email", "whatsapp_offer", "whatsapp_request"],
  "🌐 معلومات التطبيق": ["app_name_ar", "app_name_en", "tagline_ar", "tagline_en"]
};

const SETTING_LABELS = {
  ads_enabled: "🟢 تفعيل الإعلانات المدفوعة",
  ads_interval: "📊 فاصل الإعلانات",
  featured_count: "⭐ عدد المميزة",
  max_listings_individual: "👤 حد الإعلانات — فردي",
  max_listings_office: "🏢 حد الإعلانات — مكتب",
  want_auto_approve: "🔍 نشر الطلبات مباشرة",
  want_match_section_enabled: "🔗 قسم المطابقة عند فتح إعلان مطلوب — للموقع كله",
  supply_match_section_enabled: "🔗 قسم المطابقة عند فتح إعلان عرض — للموقع كله",
  neighborhood_map_enabled: "🏘️ خريطة أفضلية الأحياء — إظهار للعامة",
  hotel_map_enabled: "🏨 خريطة الفنادق — إظهار للعامة",
  max_images: "🖼️ عدد الصور الأقصى",
  max_video_size_mb: "🎥 حجم الفيديو (MB)",
  reports_limit_to_hide_listing: "🚩 بلاغات الإخفاء التلقائي",
  maintenance: "🛠️ وضع الصيانة",
  visitor_presence_enabled: "👁️ تفعيل عدّاد الزوار",
  meta_pixel_enabled: "📡 تفعيل Meta Pixel",
  meta_pixel_id: "🔢 رقم Meta Pixel ID",
  track_page_view: "👁️ تتبع فتح الصفحات",
  track_property_view: "🏠 تتبع مشاهدة العقار",
  track_contact_click: "📞 تتبع الضغط على التواصل",
  track_search: "🔎 تتبع عمليات البحث",
  card_show_seller_name: "👤 اسم المعلن على الكارد",
  card_show_price_on_contact: "💰 السعر عند التواصل",
  card_show_time_ago: "⏱️ وقت الإعلان على الكارد",
  contact_numbers_login_required: "🔒 إظهار أرقام المعلنين للأعضاء المسجلين فقط",
  support_whatsapp: "📞 واتساب الدعم",
  support_email: "📧 إيميل الدعم",
  whatsapp_offer: "💬 واتساب نشر إعلان",
  whatsapp_request: "💬 واتساب طلب عقار",
  app_name_ar: "📱 اسم التطبيق — عربي",
  app_name_en: "📱 اسم التطبيق — إنجليزي",
  tagline_ar: "🏷️ الشعار — عربي",
  tagline_en: "🏷️ الشعار — إنجليزي",
  smart_alerts_enabled: "🔔 إظهار التنبيهات الذكية للعامة",
  smart_alerts_duration_days: "⏳ مدة التنبيه (يوم) قبل انتهائه",
  smart_alerts_max_per_user: "👤 الحد الأقصى للتنبيهات لكل حساب",
  smart_alerts_daily_limit: "📨 الحد اليومي للرسائل لكل تنبيه",
  smart_alerts_whatsapp_enabled: "💬 إرسال التنبيه واتساب أيضاً",
  listing_duration_sell: "🏷️ مدة إعلان البيع",
  listing_duration_rent: "🔑 مدة إعلان التأجير",
  listing_duration_want_buy: "🔍 مدة طلب الشراء",
  listing_duration_want_rent: "🔍 مدة طلب الاستئجار"
};

const SETTING_OPTIONS = {
  contact_numbers_login_required: ["true", "false"],
  ads_enabled: ["true", "false"],
  ads_interval: ["5", "10", "15", "20", "30"],
  featured_count: ["3", "5", "6", "8", "10"],
  max_listings_individual: ["3", "5", "7", "10", "15", "20", "50"],
  max_listings_office: ["10", "15", "20", "30", "50", "100"],
  want_auto_approve: ["true", "false"],
  want_match_section_enabled: ["true", "false"],
  supply_match_section_enabled: ["true", "false"],
  neighborhood_map_enabled: ["true", "false"],
  hotel_map_enabled: ["true", "false"],
  max_images: ["5", "10", "15", "20"],
  max_video_size_mb: ["10", "20", "30", "50", "100"],
  reports_limit_to_hide_listing: ["1", "2", "3", "5", "10"],
  maintenance: ["true", "false"],
  visitor_presence_enabled: ["true", "false"],
  meta_pixel_enabled: ["true", "false"],
  track_page_view: ["true", "false"],
  track_property_view: ["true", "false"],
  track_contact_click: ["true", "false"],
  track_search: ["true", "false"],
  card_show_seller_name: ["true", "false"],
  card_show_price_on_contact: ["true", "false"],
  card_show_time_ago: ["true", "false"],
  smart_alerts_enabled: ["true", "false"],
  smart_alerts_duration_days: ["7", "14", "30", "60", "90", "180"],
  smart_alerts_max_per_user: ["1", "3", "5", "10", "20"],
  smart_alerts_daily_limit: ["1", "2", "3", "5", "10"],
  smart_alerts_whatsapp_enabled: ["true", "false"],
  listing_duration_sell: ["30", "60", "90", "120", "180", "365"],
  listing_duration_rent: ["30", "60", "90", "120", "180", "365"],
  listing_duration_want_buy: ["7", "14", "30", "60", "90"],
  listing_duration_want_rent: ["7", "14", "30", "60", "90"]
};

function mergeDefaultSettings(rows = []) {
  const map = new Map();

  (Array.isArray(rows) ? rows : []).forEach(row => {
    if (row?.key) map.set(row.key, row);
  });

  Object.entries({
    ...DEFAULT_TRACKING_SETTINGS,
    card_show_time_ago: "false",
    contact_numbers_login_required: "true",
    want_match_section_enabled: "true",
    supply_match_section_enabled: "true",
    neighborhood_map_enabled: "true",
    hotel_map_enabled: "true",
    smart_alerts_enabled: "true",
    smart_alerts_duration_days: "30",
    smart_alerts_max_per_user: "5",
    smart_alerts_daily_limit: "3",
    smart_alerts_whatsapp_enabled: "true"
  }).forEach(([key, value]) => {
    if (!map.has(key)) {
      map.set(key, {
        key,
        value,
        label: SETTING_LABELS[key] || key
      });
    }
  });

  return Array.from(map.values());
}

export default function AdminSettings({
  setPage,
  DC,
  user
}) {
  const sx = {
    s1: {
      background: "#374151",
      padding: "48px 16px 50px",
      position: "relative",
      overflow: "hidden"
    }
  };

  if (user?.role !== "admin" && !(user?.allowedPages || []).includes("adminSettings")) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  const [settings, setSettings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(null);
  const [forcingRefresh, setForcingRefresh] = useState(false);
  const [forceMessage, setForceMessage] = useState("");
  const [alertDeliveries, setAlertDeliveries] = useState([]);
  const [adminAlerts, setAdminAlerts] = useState([]);
  const [alertBusyId, setAlertBusyId] = useState(null);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    const data = await fetchAppSettings();
    setSettings(mergeDefaultSettings(data));
    setLoading(false);
    fetchPendingAlertDeliveries().then(setAlertDeliveries).catch(() => {});
    fetchAdminAlerts().then(setAdminAlerts).catch(() => {});
  }

  async function save(key, value) {
    try {
      await updateAppSetting(key, value);

      setSettings(p =>
        p.map(s =>
          s.key === key
            ? {
                ...s,
                value
              }
            : s
        )
      );

      setSaved(key);
      setTimeout(() => setSaved(null), 2000);
    } catch (error) {
      console.error("save app setting error:", error);
      alert(error?.message || "تعذر حفظ الإعداد");
    }
  }


  async function toggleAdminAlert(a) {
    if (alertBusyId) return;
    const next = a.status === "active" ? "paused" : "active";
    setAlertBusyId(a.id);
    try {
      await setAdminAlertStatus(a.id, next);
      setAdminAlerts(p => p.map(x => x.id === a.id ? { ...x, status: next } : x));
    } catch (error) {
      alert(error?.message || "تعذر تغيير حالة التنبيه");
    } finally {
      setAlertBusyId(null);
    }
  }

  async function removeAdminAlert(a) {
    if (alertBusyId) return;
    if (!window.confirm(`حذف تنبيه «${a.description}» لحساب ${a.account_name} نهائياً؟`)) return;
    setAlertBusyId(a.id);
    try {
      await deleteAdminAlert(a.id);
      setAdminAlerts(p => p.filter(x => x.id !== a.id));
    } catch (error) {
      alert(error?.message || "تعذر حذف التنبيه");
    } finally {
      setAlertBusyId(null);
    }
  }

  async function forceRefreshForEveryone() {
    if (forcingRefresh || user?.role !== "admin") return;

    const confirmed = window.confirm(
      "سيتم مسح كاش التطبيق وإعادة تحميله عند جميع المستخدمين المتصلين. هل تريد المتابعة؟"
    );

    if (!confirmed) return;

    setForcingRefresh(true);
    setForceMessage("");

    const version = String(Date.now());

    try {
      await updateAppSetting("force_cache_version", version);
      setForceMessage("تم إرسال أمر التحديث إلى جميع المستخدمين.");

      // يشمل جهاز المدير نفسه، ثم تعيد الصفحة التحميل بأحدث نسخة.
      window.setTimeout(() => {
        requestLocalCacheRefresh(version);
      }, 700);
    } catch (error) {
      console.error("force cache refresh error:", error);
      setForceMessage("");
      alert(error?.message || "تعذر إرسال أمر تحديث التطبيق");
      setForcingRefresh(false);
    }
  }

  const settingMap = Object.fromEntries(settings.map(s => [s.key, s]));

  return (
    <div style={S.pageShell(DC)}>
      <div style={sx.s1}>
        <IslamicPattern opacity={0.1} color="#FFFFFF" width={430} height={200} />

        <div style={S.absTopRight14}>
          <BackButton onPress={() => setPage("adminDashboard")} />
        </div>

        <div style={S.relZ1}>
          <div style={S.title20White}>⚙️ إعدادات التطبيق</div>
        </div>

        <Wave />
      </div>

      <div style={S.pad14Bottom80}>
        {loading ? (
          <div style={S.emptyStateCentered}>⏳</div>
        ) : (
          <>
            {user?.role === "admin" && (
              <div style={{ marginBottom: 18 }}>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 800,
                    color: DC?.text3 || "#8A9E90",
                    marginBottom: 8,
                    letterSpacing: 0.5
                  }}
                >
                  🔄 تحديث التطبيق لدى الجميع
                </div>

                <div
                  style={{
                    background: DC?.white || "#fff",
                    borderRadius: 12,
                    border: "1.5px solid " + (DC?.border || "#DDE8E1"),
                    padding: "16px"
                  }}
                >
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 800,
                      color: DC?.text || "#1A2E20",
                      marginBottom: 6
                    }}
                  >
                    مسح الكاش وإعادة تحميل التطبيق
                  </div>

                  <div
                    style={{
                      fontSize: 11,
                      lineHeight: 1.8,
                      color: DC?.text2 || "#64748B",
                      marginBottom: 12
                    }}
                  >
                    استخدمه بعد نشر تحديث مهم. يصل الأمر فورًا عبر Realtime، مع فحص احتياطي دوري للأجهزة التي لم يصلها الاتصال المباشر.
                  </div>

                  <button
                    type="button"
                    onClick={forceRefreshForEveryone}
                    disabled={forcingRefresh}
                    style={{
                      width: "100%",
                      padding: "11px 14px",
                      borderRadius: 10,
                      border: "none",
                      background: forcingRefresh ? "#94A3B8" : "#DC2626",
                      color: "#fff",
                      fontSize: 13,
                      fontWeight: 900,
                      cursor: forcingRefresh ? "wait" : "pointer",
                      fontFamily: "inherit"
                    }}
                  >
                    {forcingRefresh ? "جارٍ إرسال التحديث..." : "🔄 إجبار الجميع على تحديث التطبيق"}
                  </button>

                  {forceMessage && (
                    <div
                      style={{
                        marginTop: 9,
                        fontSize: 11,
                        fontWeight: 800,
                        color: "#15803D",
                        textAlign: "center"
                      }}
                    >
                      {forceMessage}
                    </div>
                  )}
                </div>
              </div>
            )}

            {Object.entries(GROUPS).map(([groupLabel, keys]) => {
              const groupSettings = keys.map(k => settingMap[k]).filter(Boolean);

              const sx = {
                s1: {
                  marginBottom: 16
                },
                s2: DC => ({
                  fontSize: 12,
                  fontWeight: 800,
                  color: DC?.text3 || "#8A9E90",
                  marginBottom: 8,
                  letterSpacing: 0.5
                }),
                s3: DC => ({
                  background: DC?.white || "#fff",
                  borderRadius: 12,
                  border: "1.5px solid " + (DC?.border || "#DDE8E1"),
                  overflow: "hidden"
                })
              };

              if (!groupSettings.length) return null;

              return (
                <div key={groupLabel} style={sx.s1}>
                  <div style={sx.s2(DC)}>{groupLabel}</div>

                  <div style={sx.s3(DC)}>
                    {groupSettings.map((s, i) => {
                      const opts = SETTING_OPTIONS[s.key];
                      const label = SETTING_LABELS[s.key] || s.label || s.key;
                      const isSaved = saved === s.key;

                      const sx = {
                        s1: (i, groupSettings, DC) => ({
                          padding: "14px 16px",
                          borderBottom:
                            i < groupSettings.length - 1
                              ? "1px solid " + (DC?.border || "#DDE8E1")
                              : "none"
                        }),
                        s2: DC => ({
                          fontSize: 13,
                          fontWeight: 700,
                          color: DC?.text || "#1A2E20",
                          marginBottom: 8
                        }),
                        s3: {
                          display: "flex",
                          gap: 5,
                          flexWrap: "wrap"
                        },
                        s4: DC => ({
                          flex: 1,
                          padding: "8px 12px",
                          borderRadius: 8,
                          border: "1.5px solid " + (DC?.border || "#DDE8E1"),
                          fontSize: 12,
                          fontFamily: "monospace",
                          direction: "ltr",
                          textAlign: "left",
                          outline: "none",
                          background: DC?.bg || "#F2F5F3",
                          color: DC?.text || "#1A2E20"
                        }),
                        s5: (isSaved, C) => ({
                          padding: "8px 14px",
                          borderRadius: 8,
                          border: "none",
                          background: isSaved ? "#16A34A" : C.primary,
                          color: "white",
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                          fontFamily: "inherit",
                          transition: "background 0.2s"
                        })
                      };

                      return (
                        <div key={s.key} style={sx.s1(i, groupSettings, DC)}>
                          <div style={sx.s2(DC)}>{label}</div>

                          {opts ? (
                            <div style={sx.s3}>
                              {opts.map(o => {
                                const sx = {
                                  s1: (s, o, C, DC) => ({
                                    padding: "6px 14px",
                                    borderRadius: 20,
                                    border:
                                      "1.5px solid " +
                                      (s.value === o ? C.primary : DC?.border || "#DDE8E1"),
                                    background:
                                      s.value === o ? "#E8F4F0" : DC?.bg || "#F2F5F3",
                                    color:
                                      s.value === o ? C.primary : DC?.text || "#1A2E20",
                                    fontSize: 12,
                                    fontWeight: s.value === o ? 800 : 600,
                                    cursor: "pointer",
                                    fontFamily: "inherit"
                                  })
                                };

                                return (
                                  <button
                                    type="button"
                                    key={o}
                                    onClick={() => save(s.key, o)}
                                    style={sx.s1(s, o, C, DC)}
                                  >
                                    {o}
                                    {isSaved && s.value === o ? " ✓" : ""}
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <div style={S.gap8}>
                              <input
                                defaultValue={s.value || ""}
                                id={`s-${s.key}`}
                                style={sx.s4(DC)}
                              />

                              <button
                                type="button"
                                onClick={() =>
                                  save(
                                    s.key,
                                    document.getElementById(`s-${s.key}`)?.value
                                  )
                                }
                                style={sx.s5(isSaved, C)}
                              >
                                {isSaved ? "✓" : "حفظ"}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {groupLabel === "🔔 التنبيهات الذكية" && (
                    <div style={{ marginTop: 10 }}>
                      <div style={{ fontSize: 12, fontWeight: 800, color: DC?.text3 || "#8A9E90", marginBottom: 8 }}>
                        👥 من فعّل التنبيهات ({adminAlerts.length})
                      </div>
                      <div style={{ background: DC?.white || "#fff", borderRadius: 12, border: "1.5px solid " + (DC?.border || "#DDE8E1"), overflow: "hidden" }}>
                        {adminAlerts.length === 0 ? (
                          <div style={{ padding: "12px 16px", fontSize: 12, color: DC?.text2 || "#64748B" }}>
                            لا تنبيهات بعد
                          </div>
                        ) : adminAlerts.map(a => {
                          const expired = a.expires_at && new Date(a.expires_at) <= new Date();
                          const state = expired ? "⏳ منتهي" : a.status === "active" ? "✅ مفعّل" : "⏸️ موقوف";
                          const busy = alertBusyId === a.id;
                          return (
                            <div key={a.id} style={{ padding: "12px 16px", borderBottom: "1px solid " + (DC?.border || "#DDE8E1") }}>
                              <div style={{ fontSize: 13, fontWeight: 800, color: DC?.text || "#1A2E20" }}>
                                {a.account_name}
                                {" · "}
                                {a.whatsapp_number
                                  ? <span dir="ltr">{a.whatsapp_number}</span>
                                  : "لا رقم"}
                              </div>
                              <div style={{ fontSize: 12, color: DC?.text2 || "#64748B", marginTop: 3 }}>
                                🔔 {a.description}
                              </div>
                              <div style={{ fontSize: 11, color: DC?.text2 || "#64748B", marginTop: 3 }}>
                                {state}
                                {a.expires_at ? ` · حتى ${new Date(a.expires_at).toLocaleDateString("ar-SY")}` : ""}
                              </div>
                              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                                <button type="button" disabled={busy}
                                  onClick={() => toggleAdminAlert(a)}
                                  style={{ padding: "7px 14px", borderRadius: 9, border: "1.5px solid " + (DC?.border || "#DDE8E1"), background: "transparent", color: DC?.text || "#1A2E20", fontSize: 11, fontWeight: 800, cursor: busy ? "wait" : "pointer", fontFamily: "inherit" }}>
                                  {a.status === "active" ? "⏸️ إيقاف" : "▶️ تشغيل"}
                                </button>
                                <button type="button" disabled={busy}
                                  onClick={() => removeAdminAlert(a)}
                                  style={{ padding: "7px 14px", borderRadius: 9, border: "1.5px solid #FECACA", background: "transparent", color: "#DC2626", fontSize: 11, fontWeight: 800, cursor: busy ? "wait" : "pointer", fontFamily: "inherit" }}>
                                  🗑 حذف
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {alertDeliveries.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: DC?.text3 || "#8A9E90", marginBottom: 8 }}>
                  💬 تنبيهات واتساب بانتظار الإرسال ({alertDeliveries.length})
                </div>
                <div style={{ background: DC?.white || "#fff", borderRadius: 12, border: "1.5px solid " + (DC?.border || "#DDE8E1"), overflow: "hidden" }}>
                  {alertDeliveries.map(d => {
                    const links = ["more", "stop", "delete"].map(a =>
                      `https://www.blabladar.com/api/match-action?d=${d.id}&a=alert_${a}&t=${d.token}`);
                    const text = d.message + "\n\nخياراتك:\nالمزيد: " + links[0] +
                      "\nإيقاف: " + links[1] + "\nاحذف رقمي: " + links[2];
                    return (
                      <div key={d.id} style={{ padding: "12px 16px", borderBottom: "1px solid " + (DC?.border || "#DDE8E1") }}>
                        <div style={{ fontSize: 12, whiteSpace: "pre-wrap", color: DC?.text || "#1A2E20", marginBottom: 8 }}>{d.message}</div>
                        <div style={{ display: "flex", gap: 8 }}>
                          <a href={`https://wa.me/${d.phone}?text=${encodeURIComponent(text)}`}
                            target="_blank" rel="noopener noreferrer"
                            style={{ padding: "7px 14px", borderRadius: 9, background: "#128C4B", color: "#fff", fontSize: 11, fontWeight: 800, textDecoration: "none" }}>
                            💬 إرسال واتساب
                          </a>
                          <button type="button"
                            onClick={async () => {
                              await markAlertDeliverySent(d.id);
                              setAlertDeliveries(p => p.filter(x => x.id !== d.id));
                            }}
                            style={{ padding: "7px 14px", borderRadius: 9, border: "1.5px solid " + (DC?.border || "#DDE8E1"), background: "transparent", color: DC?.text2 || "#64748B", fontSize: 11, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>
                            ✓ تم الإرسال
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
