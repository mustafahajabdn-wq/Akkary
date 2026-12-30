import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, Navigate } from "react-router-dom";
import { adminFetchJson, adminGet, adminPatch, adminPost } from "../services/adminApi.js";
import { BackButton } from "../../shared/components/common/BackButton.jsx";
import { C } from "../../shared/constants/colors.js";
import { S } from "../../shared/styles/primitives.js";
import { norm, textOf, includesAny, safeObject, areaOf, assetTypeOf, matchScore } from "../../shared/utils/wantMatching.js";

const PAGE_SIZE = 1000;
const REVIEW_PREFIX = "investment_review_";
const OPTOUTS_KEY = "investment_match_optouts_v1"; // مفتاح قديم: احتياط وترحيل فقط
const OPTOUTS_TABLE = "match_optouts"; // جدول صف لكل إجراء (supabase/match_optouts.sql)
const SENT_KEY = "investment_match_sent_v1";
const SENT_BATCH_SIZE = 5;
const DEMAND_WORDS = ["مطلوب", "طلب شراء", "طلب استئجار", "ابحث عن", "نبحث عن", "للبحث عن", "شراء عقار", "استئجار", "مطلوب شراء", "مطلوب للايجار"];
const SUPPLY_WORDS = ["للبيع", "للإيجار", "للايجار", "معروض", "متوفر", "للبيع", "للتأجير"];
const ASSET_WORDS = ["أرض", "ارض", "مزرعة", "مستودع", "هنغار", "مصنع", "محل", "تجاري", "فندق", "مشروع", "بناء", "مبنى", "معمل", "مكتب", "مخزن", "ورشة"];

function parseJsonValue(value) {
  if (value && typeof value === "object") return value;
  if (typeof value !== "string" || !value.trim()) return null;
  try { return JSON.parse(value); } catch { return null; }
}

function intentOf(item) {
  const type = norm(item.type);
  if (["want_buy", "want_rent", "مطلوب شراء", "مطلوب ايجار", "مطلوب للايجار"].includes(type)) return "demand";
  if (["sell", "rent", "lease", "للبيع", "للايجار", "تاجير"].includes(type)) return "supply";
  const text = textOf(item);
  if (includesAny(text, DEMAND_WORDS)) return "demand";
  if (includesAny(text, SUPPLY_WORDS)) return "supply";
  return "unknown";
}
function listingLabel(item) {
  return item.title || item.category || item.type || "إعلان بدون عنوان";
}
function listingLocation(item) {
  return [item.city, item.district].filter(Boolean).join(" · ") || "الموقع غير محدد";
}
function whatsappNumberOf(item) {
  // Syrian local 09xxxxxxxx becomes 9639xxxxxxxx for wa.me; the dummy
  // placeholder number and anything that is not a Syrian mobile are rejected.
  for (const value of [item?.phone, item?.phone2]) {
    let digits = String(value ?? "").replace(/\D/g, "");
    if (!digits || digits === "0999999999") continue;
    if (digits.startsWith("00963")) digits = digits.slice(2);
    else if (digits.startsWith("09")) digits = "963" + digits.slice(1);
    else if (/^9\d{8}$/.test(digits)) digits = "963" + digits;
    if (/^9639\d{8}$/.test(digits) && digits !== "963999999999") return digits;
  }
  return "";
}

// دمج صفوف جدول match_optouts فوق حالات المفتاح القديم؛
// صف revoked في الجدول يلغي أي حالة قديمة متبقية.
function mergeOptoutRows(rows, legacy) {
  const state = JSON.parse(JSON.stringify(legacy));
  const sorted = [...(rows || [])].sort(
    (a, b) => String(a.created_at || "").localeCompare(String(b.created_at || ""))
  );
  for (const row of sorted) {
    const demandId = row.demand_listing_id == null ? "" : String(row.demand_listing_id);
    const phone = String(row.phone || "");
    if (row.action === "stop_search" && demandId) {
      if (row.status === "active") state.stopped_searches[demandId] = { stopped_at: row.created_at, stopped_by: row.created_by || row.source };
      else delete state.stopped_searches[demandId];
    } else if (row.action === "block_phone" && phone) {
      if (row.status === "active") state.blocked_phones[phone] = { blocked_at: row.created_at, blocked_by: row.created_by || row.source };
      else delete state.blocked_phones[phone];
    } else if (row.action === "more_request" && demandId) {
      if (row.status === "active") state.more_requests[demandId] = { requested_at: row.updated_at || row.created_at, count: Math.max(Number(row.request_count) || 1, 1) };
      else delete state.more_requests[demandId];
    }
  }
  return state;
}
function legacyOptoutEntries(legacy) {
  const entries = [];
  for (const [id, value] of Object.entries(legacy.stopped_searches || {})) {
    if (/^\d+$/.test(id)) entries.push({ action: "stop_search", demand_listing_id: Number(id), phone: null, source: "migration", created_by: value?.stopped_by ? String(value.stopped_by) : null, ...(value?.stopped_at ? { created_at: value.stopped_at } : {}) });
  }
  for (const [phone, value] of Object.entries(legacy.blocked_phones || {})) {
    if (/^9639\d{8}$/.test(phone)) entries.push({ action: "block_phone", demand_listing_id: null, phone, source: "migration", created_by: value?.blocked_by ? String(value.blocked_by) : null, ...(value?.blocked_at ? { created_at: value.blocked_at } : {}) });
  }
  for (const [id, value] of Object.entries(legacy.more_requests || {})) {
    if (/^\d+$/.test(id)) entries.push({ action: "more_request", demand_listing_id: Number(id), phone: null, source: "migration", request_count: Math.max(Number(value?.count) || 1, 1), ...(value?.requested_at ? { created_at: value.requested_at } : {}) });
  }
  return entries;
}
function scrubOwnPhones(text, item) {
  // Never let a matched supply owner's number ride along in the message,
  // even if it was typed into the listing title.
  let clean = String(text ?? "");
  for (const value of [item?.phone, item?.phone2]) {
    const raw = String(value ?? "").trim();
    if (raw) clean = clean.split(raw).join("");
    const digits = raw.replace(/\D/g, "");
    if (digits.length >= 9) clean = clean.split(digits).join("");
  }
  return clean.replace(/\s{2,}/g, " ").trim();
}
function matchActionUrl(demand, action, token) {
  return "https://www.blabladar.com/match-action?d=" + encodeURIComponent(demand.id)
    + "&a=" + action + "&t=" + encodeURIComponent(token);
}
function matchesWhatsappUrl(demand, pairs, isMore = false, token = "") {
  const number = whatsappNumberOf(demand);
  if (!number || !pairs.length) return "";
  const lines = [
    isMore ? "مرحباً، إليك عروضاً إضافية مطابقة لطلبك في طابو أخضر:" : "مرحباً، وجدنا لك عروضاً مطابقة لطلبك في طابو أخضر:",
    "",
    "🔎 طلبك: " + listingLabel(demand),
    ""
  ];
  pairs.forEach((pair, index) => {
    const supply = pair.supply;
    const price = Number(supply.price) > 0
      ? Number(supply.price).toLocaleString("en-US") + " " + (supply.currency || "")
      : "السعر عند التواصل";
    const location = [supply.city, supply.district].filter(Boolean).join(" — ") || "الموقع غير محدد";
    lines.push(
      `${index + 1}) ${scrubOwnPhones(listingLabel(supply), supply)}`,
      "💰 السعر: " + price.trim(),
      "📍 " + scrubOwnPhones(location, supply),
      ...(pair.score != null ? ["🎯 نسبة التطابق: " + pair.score + "%"] : []),
      "🔗 https://www.blabladar.com/listing/" + encodeURIComponent(supply.id),
      ""
    );
  });
  lines.push(
    "للاستفسار عن أي عرض، ردّ على هذه الرسالة وسنساعدك.",
    "",
    token ? "خياراتك، اضغط الرابط أو ردّ بكلمة واحدة:" : "خياراتك، ردّ بكلمة واحدة:",
    "• المزيد: لعروض مطابقة إضافية",
    ...(token ? [matchActionUrl(demand, "more", token)] : []),
    "• إيقاف: لإيقاف التطابقات لهذا البحث",
    ...(token ? [matchActionUrl(demand, "stop", token)] : []),
    "• احذف رقمي: لحذف رقمك نهائياً من التطبيق",
    ...(token ? [matchActionUrl(demand, "delete", token)] : [])
  );
  return "https://wa.me/" + number + "?text=" + encodeURIComponent(lines.join("\n"));
}
function formatSentDateTime(value) {
  if (!value) return "غير معروف";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "غير معروف";
  return date.toLocaleString("ar-SY-u-nu-latn", {
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit"
  });
}
function sentSupplySnapshot(supply) {
  return {
    id: String(supply.id),
    title: scrubOwnPhones(listingLabel(supply), supply),
    url: "https://www.blabladar.com/listing/" + encodeURIComponent(supply.id)
  };
}
// تطبيع سجل الإرسال المحفوظ في investment_match_sent_v1:
// الصيغة القديمة {supply_ids, updated_at, sent_by} تُقرأ كدفعة واحدة سابقة،
// والصيغة الجديدة تضيف batches: [{sent_at, sent_by, supplies:[{id,title,url}]}].
function normalizeSentEntry(entry) {
  const supplyIds = Array.isArray(entry?.supply_ids) ? entry.supply_ids.map(String) : [];
  let batches = Array.isArray(entry?.batches) ? entry.batches
    .filter(batch => batch && Array.isArray(batch.supplies) && batch.supplies.length)
    .map(batch => ({
      sent_at: batch.sent_at || null,
      sent_by: batch.sent_by || null,
      legacy: !!batch.legacy,
      supplies: batch.supplies.map(supply => ({
        id: String(supply?.id ?? ""),
        title: String(supply?.title || ""),
        url: String(supply?.url || ("https://www.blabladar.com/listing/" + encodeURIComponent(supply?.id ?? "")))
      })).filter(supply => supply.id)
    }))
    .filter(batch => batch.supplies.length) : [];
  if (!batches.length && supplyIds.length) {
    batches = [{
      sent_at: entry?.updated_at || null,
      sent_by: entry?.sent_by || null,
      legacy: true,
      supplies: supplyIds.map(id => ({ id, title: "", url: "https://www.blabladar.com/listing/" + encodeURIComponent(id) }))
    }];
  }
  const lastSentAt = batches.reduce((latest, batch) => {
    if (!batch.sent_at) return latest;
    return !latest || String(batch.sent_at) > String(latest) ? batch.sent_at : latest;
  }, entry?.updated_at || null);
  return { supplyIds, batches, lastSentAt };
}
function listingKey(kind, ids) {
  const clean = ids.map(String).sort((a, b) => a.localeCompare(b, "en"));
  return REVIEW_PREFIX + kind + "_" + clean.join("_");
}

// فرصة حقيقية فقط: من المالك حصراً، بيع بالدولار، سعر متر أقل بـ30%+
// من وسيط الحي (أو المدينة إن قلّت عينة الحي) بعينة 5+، مع فحص سلامة السعر.
// الليرة مستبعدة لاختلاط القديمة بالجديدة في الأسعار المعلنة.
const OPP_MIN_DISCOUNT = 0.30;
const OPP_MIN_SAMPLES = 5;
function oppGroup(category) {
  const c = String(category || "");
  if (c.includes("مزرعة")) return "مزرعة";
  if (c.includes("أرض") || c.includes("ارض")) return "أرض";
  if (["محل", "تجاري", "مكتب", "مستودع", "صالة", "عيادة", "معمل", "مطعم", "صيدلية", "قبو"].some(w => c.includes(w))) return "تجاري";
  return "سكني";
}
const OPP_PPM_BOUNDS = { "أرض": [3, 3000], "مزرعة": [3, 3000], "سكني": [40, 8000], "تجاري": [80, 15000] };
function oppPpm(item) {
  if (norm(item.type) !== "sell" || item.currency !== "USD") return 0;
  const price = Number(item.price) || 0;
  const area = Number(item.total_area) || Number(item.net_area) || 0;
  if (price < 1000 || area <= 0) return 0;
  const ppm = price / area;
  const [lo, hi] = OPP_PPM_BOUNDS[oppGroup(item.category)];
  return ppm >= lo && ppm <= hi ? ppm : 0;
}
function isOwnerDirect(item) {
  return item.owner_direct === true || item.advertiser_type === "مالك";
}
function medianOf(values) {
  const v = [...values].sort((a, b) => a - b);
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}
function findOpportunities(listings, reviews) {
  const byDistrict = new Map(), byCity = new Map();
  const push = (map, key, ppm) => { if (!map.has(key)) map.set(key, []); map.get(key).push(ppm); };
  for (const item of listings) {
    const ppm = oppPpm(item);
    if (!ppm || !item.city) continue;
    push(byDistrict, item.city + "|" + (item.district || "") + "|" + oppGroup(item.category), ppm);
    push(byCity, item.city + "|" + oppGroup(item.category), ppm);
  }
  const seen = new Set();
  const out = [];
  for (const item of listings) {
    if (!isOwnerDirect(item)) continue;
    const ppm = oppPpm(item);
    if (!ppm || !item.city) continue;
    const districtVals = byDistrict.get(item.city + "|" + (item.district || "") + "|" + oppGroup(item.category)) || [];
    const cityVals = byCity.get(item.city + "|" + oppGroup(item.category)) || [];
    const scope = districtVals.length >= OPP_MIN_SAMPLES ? "الحي" : "المدينة";
    const vals = scope === "الحي" ? districtVals : cityVals;
    if (vals.length < OPP_MIN_SAMPLES) continue;
    const median = medianOf(vals);
    const discount = 1 - ppm / median;
    if (discount < OPP_MIN_DISCOUNT) continue;
    const dedupeKey = [String(item.phone || "").replace(/\D/g, ""), item.price, Number(item.total_area) || Number(item.net_area) || 0].join("|");
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    const key = listingKey("opportunity", [item.id]);
    if (reviews[key]?.status === "rejected") continue;
    out.push({
      kind: "opportunity", key, item, discount,
      reasons: [
        "من المالك مباشرة",
        "أقل بـ" + Math.round(discount * 100) + "% من وسيط " + scope + " (" + Math.round(ppm) + "$/م² مقابل " + Math.round(median) + "$/م²، عينة " + vals.length + ")"
      ]
    });
  }
  return out.sort((a, b) => b.discount - a.discount);
}
// ===== تصميم جديد كلياً: 3 تبويبات، بطاقة واحدة لكل طلب، زر إرسال واحد =====
const CACHE_KEY = "opp_listings_cache_v3";
const COLS = "id,title,city,district,type,category,price,currency,status,admin_status,created_at,phone,phone2,total_area,net_area,rooms,advertiser_type:extra_fields->>advertiser_type,owner_direct:extra_fields->owner_direct";

function priceText(item) {
  return Number(item?.price) > 0 ? Number(item.price).toLocaleString("en-US") + " " + (item.currency || "") : "السعر عند التواصل";
}
function ScoreBadge({ score }) {
  const color = score >= 80 ? "#166534" : score >= 65 ? "#B45309" : "#64748B";
  const bg = score >= 80 ? "#DCFCE7" : score >= 65 ? "#FEF3C7" : "#F1F5F9";
  return <span style={{ background: bg, color, borderRadius: 20, padding: "3px 10px", fontSize: 12, fontWeight: 900, whiteSpace: "nowrap" }}>{score}%</span>;
}
function Mini({ item, score, children }) {
  const location = useLocation();
  return <div style={{ display: "flex", gap: 8, alignItems: "center", padding: "9px 0", borderTop: "1px solid #EEF2F0" }}>
    {score != null && <ScoreBadge score={score} />}
    <Link to={`/listing/${encodeURIComponent(item.id)}`} state={{ from: location.pathname }} style={{ flex: 1, minWidth: 0, color: "inherit", textDecoration: "none" }}>
      <div style={{ fontSize: 13, fontWeight: 800, color: "#172B20", lineHeight: 1.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{listingLabel(item)}</div>
      <div style={{ fontSize: 11, color: "#64748B" }}>{listingLocation(item)} · {priceText(item)}{areaOf(item) ? " · " + areaOf(item) + "م²" : ""}</div>
    </Link>
    {children}
  </div>;
}

export default function InvestmentOpportunitiesPage({ setPage, DC, user }) {
  const [listings, setListings] = useState([]);
  const [reviews, setReviews] = useState({});
  const [optouts, setOptouts] = useState({ stopped_searches: {}, blocked_phones: {}, more_requests: {} });
  const [sentMatches, setSentMatches] = useState({});
  const [matchTokens, setMatchTokens] = useState({});
  const [approvedSnapshot, setApprovedSnapshot] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState("send");
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  const [limit, setLimit] = useState(20);
  const [openId, setOpenId] = useState("");
  const [menuId, setMenuId] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [phoneFilterEnabled, setPhoneFilterEnabled] = useState(true);
  const [maxPhoneAds, setMaxPhoneAds] = useState("1");
  const [pendingSends, setPendingSends] = useState({});
  const [savingKey, setSavingKey] = useState("");
  const [savingSent, setSavingSent] = useState(false);
  const optoutsRef = useRef(optouts); optoutsRef.current = optouts;
  const optoutsTableReadyRef = useRef(false);
  const legacyOptoutsRef = useRef({ stopped_searches: {}, blocked_phones: {}, more_requests: {} });
  const tokenAttemptedRef = useRef(new Set());

  const load = useCallback(async (force = false) => {
    setError("");
    // كاش جلسة 3 دقائق: فتح الصفحة ثانيةً فوري
    if (!force) {
      try {
        const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || "null");
        if (cached && Date.now() - cached.at < 180000 && cached.rows?.length) {
          setListings(cached.rows); setLoading(false); setRefreshing(true);
        }
      } catch {}
    }
    try {
      const [reviewRows, optoutRows] = await Promise.all([
        adminGet("/rest/v1/app_settings?select=key,value&key=like.investment_*", []),
        adminGet(`/rest/v1/${OPTOUTS_TABLE}?select=id,phone,action,demand_listing_id,source,status,request_count,created_by,created_at,updated_at,revoked_at&order=created_at.asc&limit=10000`, null).catch(() => null),
      ]);
      const reviewMap = {}; let savedSnapshot = [];
      let savedOptouts = { stopped_searches: {}, blocked_phones: {}, more_requests: {} };
      let savedSent = {};
      (Array.isArray(reviewRows) ? reviewRows : []).forEach(row => {
        const v = parseJsonValue(row?.value);
        if (row?.key === OPTOUTS_KEY && v) savedOptouts = { stopped_searches: v.stopped_searches || {}, blocked_phones: v.blocked_phones || {}, more_requests: v.more_requests || {} };
        else if (row?.key === SENT_KEY && v) savedSent = v;
        else if (row?.key === "investment_approved_snapshot_v1" && Array.isArray(v?.rows)) savedSnapshot = v.rows;
        else if (row?.key?.startsWith(REVIEW_PREFIX) && v) reviewMap[row.key] = v;
      });
      legacyOptoutsRef.current = savedOptouts;
      if (Array.isArray(optoutRows)) { optoutsTableReadyRef.current = true; savedOptouts = mergeOptoutRows(optoutRows, savedOptouts); }
      setReviews(reviewMap); setOptouts(savedOptouts); setSentMatches(savedSent); setApprovedSnapshot(savedSnapshot);

      // الإعلانات: أعمدة خفيفة فقط (بلا extra_fields) وصفحات متوازية
      const first = await adminGet(`/rest/v1/listings?select=${COLS}&status=eq.active&admin_status=eq.approved&order=created_at.desc&limit=${PAGE_SIZE}&offset=0`, []);
      let all = Array.isArray(first) ? [...first] : [];
      if (all.length === PAGE_SIZE) {
        const pages = await Promise.all([1, 2, 3, 4].map(i =>
          adminGet(`/rest/v1/listings?select=${COLS}&status=eq.active&admin_status=eq.approved&order=created_at.desc&limit=${PAGE_SIZE}&offset=${i * PAGE_SIZE}`, []).catch(() => [])));
        pages.forEach(p => { if (Array.isArray(p)) all.push(...p); });
      }
      setListings(all);
      try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), rows: all })); } catch {}
    } catch (e) {
      setError(e?.message || "تعذر تحميل البيانات");
    } finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function saveReview(row, status) {
    const ids = row.kind === "match" ? [row.demand.id, row.supply.id] : [row.item.id];
    if (savingKey) return;
    setSavingKey(row.key); setError("");
    const value = { kind: row.kind, listing_ids: ids.map(String), status, reviewed_at: new Date().toISOString(), reviewed_by: user?.id || null };
    try {
      const nextSnapshot = status === "approved"
        ? [...approvedSnapshot.filter(s => s.key !== row.key), JSON.parse(JSON.stringify(row))]
        : approvedSnapshot.filter(s => s.key !== row.key);
      await Promise.all([
        adminPost("/rest/v1/app_settings?on_conflict=key", { key: row.key, value: JSON.stringify(value) }, { prefer: "resolution=merge-duplicates,return=minimal", responseType: "none" }),
        adminPost("/rest/v1/app_settings?on_conflict=key", { key: "investment_approved_snapshot_v1", value: JSON.stringify({ rows: nextSnapshot, updated_at: new Date().toISOString() }) }, { prefer: "resolution=merge-duplicates,return=minimal", responseType: "none" }),
      ]);
      setReviews(p => ({ ...p, [row.key]: value })); setApprovedSnapshot(nextSnapshot);
      setNotice(status === "approved" ? "✓ اعتُمدت" : "استُبعدت");
    } catch (e) { setError(e?.message || "تعذر الحفظ"); }
    finally { setSavingKey(""); }
  }

  async function migrateLegacyOptouts() {
    const entries = legacyOptoutEntries(legacyOptoutsRef.current);
    if (!entries.length) return;
    for (const entry of entries) { try { await adminPost(`/rest/v1/${OPTOUTS_TABLE}`, entry, { prefer: "return=minimal", responseType: "none" }); } catch {} }
    await adminPost("/rest/v1/app_settings?on_conflict=key", { key: OPTOUTS_KEY, value: JSON.stringify({ stopped_searches: {}, blocked_phones: {}, more_requests: {} }) }, { prefer: "resolution=merge-duplicates,return=minimal", responseType: "none" });
    legacyOptoutsRef.current = { stopped_searches: {}, blocked_phones: {}, more_requests: {} };
  }
  async function writeOptoutRow({ action, phone = null, demandId = null, active }) {
    const filter = action === "block_phone" ? `action=eq.block_phone&phone=eq.${encodeURIComponent(phone)}` : `action=eq.${action}&demand_listing_id=eq.${demandId}`;
    const now = new Date().toISOString();
    const patch = active
      ? { status: "active", source: "admin", phone: phone || undefined, created_by: user?.id ? String(user.id) : null, revoked_at: null, revoked_by: null }
      : { status: "revoked", revoked_at: now, revoked_by: user?.id ? String(user.id) : null };
    const updated = await adminPatch(`/rest/v1/${OPTOUTS_TABLE}?${filter}`, patch, { prefer: "return=representation", responseType: "json" });
    if (Array.isArray(updated) && updated.length) return;
    await adminPost(`/rest/v1/${OPTOUTS_TABLE}`, { action, phone: phone || null, demand_listing_id: demandId == null ? null : Number(demandId), source: "admin", status: active ? "active" : "revoked", created_by: user?.id ? String(user.id) : null, ...(active ? {} : { revoked_at: now, revoked_by: user?.id ? String(user.id) : null }) }, { prefer: "return=minimal", responseType: "none" });
  }
  async function saveOptout({ action, phone = null, demandId = null, active, next, noticeText }) {
    setError("");
    try {
      if (optoutsTableReadyRef.current) {
        await migrateLegacyOptouts();
        await writeOptoutRow({ action, phone, demandId, active });
        if (active && demandId != null && action !== "more_request") await writeOptoutRow({ action: "more_request", demandId, active: false }).catch(() => {});
      } else {
        await adminPost("/rest/v1/app_settings?on_conflict=key", { key: OPTOUTS_KEY, value: JSON.stringify(next) }, { prefer: "resolution=merge-duplicates,return=minimal", responseType: "none" });
        legacyOptoutsRef.current = next;
      }
      setOptouts(next); setNotice(noticeText);
    } catch (e) { setError(e?.message || "تعذر الحفظ"); }
  }
  function toggleStop(demand) {
    const id = String(demand.id); const stopped = { ...optouts.stopped_searches }; const more = { ...optouts.more_requests };
    if (stopped[id]) { delete stopped[id]; saveOptout({ action: "stop_search", phone: whatsappNumberOf(demand) || null, demandId: id, active: false, next: { ...optouts, stopped_searches: stopped }, noticeText: "أُلغي الإيقاف" }); }
    else { stopped[id] = { stopped_at: new Date().toISOString(), stopped_by: user?.id || null }; delete more[id]; saveOptout({ action: "stop_search", phone: whatsappNumberOf(demand) || null, demandId: id, active: true, next: { ...optouts, stopped_searches: stopped, more_requests: more }, noticeText: "أُوقف هذا البحث" }); }
  }
  function toggleBlock(demand) {
    const number = whatsappNumberOf(demand); if (!number) return;
    const blocked = { ...optouts.blocked_phones };
    if (blocked[number]) { delete blocked[number]; saveOptout({ action: "block_phone", phone: number, demandId: demand.id, active: false, next: { ...optouts, blocked_phones: blocked }, noticeText: "أُلغي حذف الرقم" }); return; }
    if (!window.confirm("حذف هذا الرقم نهائياً من رسائل التطابقات؟")) return;
    blocked[number] = { blocked_at: new Date().toISOString(), blocked_by: user?.id || null };
    const more = { ...optouts.more_requests }; delete more[String(demand.id)];
    saveOptout({ action: "block_phone", phone: number, demandId: demand.id, active: true, next: { ...optouts, blocked_phones: blocked, more_requests: more }, noticeText: "حُذف الرقم من الرسائل" });
  }

  function queueSend(demand, pairs, isMore) {
    const id = String(demand.id);
    if (!pairs.length || pendingSends[id]) return;
    setPendingSends(p => ({ ...p, [id]: { demand, isMore, supplies: pairs.map(pair => sentSupplySnapshot(pair.supply)) } }));
  }
  async function confirmSend(pending) {
    if (savingSent || !pending?.supplies?.length) return;
    const id = String(pending.demand.id);
    const previous = normalizeSentEntry(sentMatches[id]);
    const sentAt = new Date().toISOString();
    const next = { ...sentMatches, [id]: { supply_ids: [...new Set([...previous.supplyIds, ...pending.supplies.map(s => s.id)])], batches: [...previous.batches, { sent_at: sentAt, sent_by: user?.id || null, supplies: pending.supplies }], updated_at: sentAt, sent_by: user?.id || null } };
    setSavingSent(true);
    try {
      await adminPost("/rest/v1/app_settings?on_conflict=key", { key: SENT_KEY, value: JSON.stringify(next) }, { prefer: "resolution=merge-duplicates,return=minimal", responseType: "none" });
      setSentMatches(next);
      setPendingSends(p => { const n = { ...p }; delete n[id]; return n; });
      setNotice(`✓ سُجّل إرسال ${pending.supplies.length}`);
      if (optoutsRef.current.more_requests?.[id]) {
        const more = { ...optoutsRef.current.more_requests }; delete more[id];
        const nextOptouts = { ...optoutsRef.current, more_requests: more };
        try {
          if (optoutsTableReadyRef.current) { await migrateLegacyOptouts(); await writeOptoutRow({ action: "more_request", demandId: id, active: false }); }
          else await adminPost("/rest/v1/app_settings?on_conflict=key", { key: OPTOUTS_KEY, value: JSON.stringify(nextOptouts) }, { prefer: "resolution=merge-duplicates,return=minimal", responseType: "none" });
          setOptouts(nextOptouts);
        } catch {}
      }
    } catch (e) { setError(e?.message || "تعذر تسجيل الإرسال"); }
    finally { setSavingSent(false); }
  }

  const phoneAllowed = useMemo(() => {
    const key = v => { let d = String(v ?? "").replace(/\D/g, ""); if (d.startsWith("00963")) d = "0" + d.slice(5); else if (d.startsWith("963")) d = "0" + d.slice(3); return d; };
    const counts = new Map();
    listings.forEach(item => new Set([key(item.phone), key(item.phone2)].filter(Boolean)).forEach(k => counts.set(k, (counts.get(k) || 0) + 1)));
    return item => {
      if (!phoneFilterEnabled) return true;
      const keys = [key(item.phone), key(item.phone2)].filter(Boolean);
      return !keys.length || Math.max(...keys.map(k => counts.get(k) || 0)) <= Number(maxPhoneAds);
    };
  }, [listings, phoneFilterEnabled, maxPhoneAds]);

  const analysis = useMemo(() => {
    const demands = listings.filter(i => intentOf(i) === "demand" && phoneAllowed(i));
    const supplies = listings.filter(i => intentOf(i) === "supply" && phoneAllowed(i));
    const index = new Map();
    for (const s of supplies) {
      const asset = assetTypeOf(s), c = norm(s.city);
      if (!asset || !c) continue;
      const k = c + "|" + asset;
      if (!index.has(k)) index.set(k, []);
      index.get(k).push(s);
    }
    const groups = [];
    for (const demand of demands) {
      const asset = assetTypeOf(demand), c = norm(demand.city);
      if (!asset || !c) continue;
      const pairs = [];
      for (const supply of index.get(c + "|" + asset) || []) {
        if (String(demand.id) === String(supply.id)) continue;
        const result = matchScore(demand, supply);
        if (!result) continue;
        const key = listingKey("match", [demand.id, supply.id]);
        if (reviews[key]?.status === "rejected") continue;
        pairs.push({ kind: "match", key, demand, supply, ...result });
      }
      if (pairs.length) { pairs.sort((a, b) => b.score - a.score); groups.push({ demand, pairs, best: pairs[0].score }); }
    }
    // الأهم أولاً: طلب المزيد، ثم غير المُرسل، ثم أعلى توافق
    groups.sort((a, b) => {
      const score = g => (optouts.more_requests?.[String(g.demand.id)] ? 1000 : 0) + (normalizeSentEntry(sentMatches[String(g.demand.id)]).supplyIds.length ? 0 : 500) + g.best;
      return score(b) - score(a);
    });
    const opportunities = findOpportunities(listings.filter(phoneAllowed), reviews);
    return { groups, opportunities };
  }, [listings, phoneAllowed, reviews, optouts, sentMatches]);

  const cities = useMemo(() => [...new Set(analysis.groups.map(g => g.demand.city).filter(Boolean))].sort(), [analysis]);
  const needle = norm(query);
  const matchText = text => !needle || norm(text).includes(needle);
  const visibleGroups = analysis.groups.filter(g => (!city || g.demand.city === city) && matchText(listingLabel(g.demand) + " " + g.demand.city + " " + (g.demand.district || "")));
  const visibleOpps = analysis.opportunities.filter(r => (!city || r.item.city === city) && matchText(listingLabel(r.item) + " " + r.item.city));
  const readyCount = analysis.groups.filter(g => whatsappNumberOf(g.demand) && !optouts.stopped_searches[String(g.demand.id)] && !optouts.blocked_phones[whatsappNumberOf(g.demand)]).length;
  const sentTotal = Object.values(sentMatches).reduce((n, e) => n + normalizeSentEntry(e).supplyIds.length, 0);

  // رموز روابط الخيارات للطلبات الظاهرة فقط
  useEffect(() => {
    const missing = visibleGroups.slice(0, limit).map(g => String(g.demand.id))
      .filter(id => !matchTokens[id] && !tokenAttemptedRef.current.has(id));
    if (!missing.length) return;
    missing.forEach(id => tokenAttemptedRef.current.add(id));
    adminFetchJson("/api/match-token", { demand_ids: missing })
      .then(data => { if (data?.tokens) setMatchTokens(p => ({ ...p, ...data.tokens })); })
      .catch(() => {});
  }, [visibleGroups, limit, matchTokens]);

  if (user?.role !== "admin") return <Navigate to="/admin/dashboard" replace />;

  const tabBtn = active => ({ flex: 1, border: "none", borderRadius: 12, padding: "11px 6px", fontFamily: "inherit", fontSize: 13, fontWeight: 900, cursor: "pointer", background: active ? "#166534" : "#EEF2F0", color: active ? "#fff" : "#475569" });
  const smallBtn = { border: "1px solid #DDE8E1", background: "#fff", borderRadius: 20, padding: "6px 12px", fontFamily: "inherit", fontSize: 11, fontWeight: 800, cursor: "pointer", color: "#475569" };

  return <div style={S.pageShell(DC)}>
    <div style={S.primaryHero(C.primary)}>
      <div style={{ position: "absolute", top: 14, right: 14 }}><BackButton onPress={() => setPage("adminDashboard")} /></div>
      <div style={{ position: "relative", zIndex: 1, paddingTop: 14 }}>
        <div style={{ fontSize: 21, color: "#fff", fontWeight: 900 }}>🎯 الفرص والمطابقات</div>
        <div style={{ fontSize: 12, color: "rgba(255,255,255,.85)", marginTop: 5 }}>
          {loading ? "جارٍ التحميل…" : `${readyCount} طلب جاهز للإرسال · ${analysis.opportunities.length} فرصة · أُرسل ${sentTotal} تطابقاً`}
          {refreshing ? " · تحديث…" : ""}
        </div>
      </div>
    </div>
    <div style={{ padding: 14, paddingBottom: 90, maxWidth: 760, margin: "0 auto" }}>
      {notice && <div role="status" style={{ background: "#F0FDF4", color: "#166534", borderRadius: 10, padding: 10, fontSize: 12, fontWeight: 800, marginBottom: 10 }}>{notice}</div>}
      {error && <div role="alert" style={{ background: "#FEF2F2", color: "#991B1B", borderRadius: 10, padding: 10, fontSize: 12, marginBottom: 10 }}>{error}</div>}

      {Object.values(pendingSends).map(pending => <div key={String(pending.demand.id)} style={{ background: "#FFFBEB", border: "1px solid #FCD34D", borderRadius: 14, padding: 14, marginBottom: 10 }}>
        <div style={{ fontSize: 14, fontWeight: 900, color: "#92400E" }}>هل أرسلت الرسالة فعلاً؟</div>
        <div style={{ fontSize: 12, color: "#78350F", marginTop: 4 }}>{pending.supplies.length} تطابقات إلى صاحب: {listingLabel(pending.demand)}</div>
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <button type="button" disabled={savingSent} onClick={() => confirmSend(pending)} style={{ flex: 1, border: "none", borderRadius: 12, padding: 12, background: "#128C4B", color: "#fff", fontFamily: "inherit", fontSize: 14, fontWeight: 900, cursor: "pointer" }}>{savingSent ? "جارٍ التسجيل…" : "✓ نعم أرسلتها"}</button>
          <button type="button" disabled={savingSent} onClick={() => setPendingSends(p => { const n = { ...p }; delete n[String(pending.demand.id)]; return n; })} style={{ flex: 1, border: "1px solid #FCD34D", borderRadius: 12, padding: 12, background: "#fff", color: "#92400E", fontFamily: "inherit", fontSize: 14, fontWeight: 900, cursor: "pointer" }}>لا</button>
        </div>
      </div>)}

      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <button type="button" style={tabBtn(tab === "send")} onClick={() => { setTab("send"); setLimit(20); }}>🎯 للإرسال ({readyCount})</button>
        <button type="button" style={tabBtn(tab === "opps")} onClick={() => { setTab("opps"); setLimit(20); }}>💡 فرص ({analysis.opportunities.length})</button>
        <button type="button" style={tabBtn(tab === "done")} onClick={() => { setTab("done"); setLimit(20); }}>✓ منتهية</button>
      </div>

      <div style={{ display: "flex", gap: 7, marginBottom: 12 }}>
        <input value={query} onChange={e => setQuery(e.target.value)} placeholder="🔍 ابحث…" style={{ flex: 1, minWidth: 0, boxSizing: "border-box", padding: 11, border: "1px solid #DDE8E1", borderRadius: 12, fontFamily: "inherit", fontSize: 13 }} />
        <select value={city} onChange={e => setCity(e.target.value)} style={{ border: "1px solid #DDE8E1", borderRadius: 12, padding: "0 10px", fontFamily: "inherit", fontSize: 12, fontWeight: 800, background: "#fff", maxWidth: 130 }}>
          <option value="">كل المدن</option>
          {cities.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <button type="button" onClick={() => load(true)} disabled={loading || refreshing} style={smallBtn} title="تحديث">↻</button>
        <button type="button" onClick={() => setShowSettings(v => !v)} style={smallBtn} title="إعدادات">⚙️</button>
      </div>

      {showSettings && <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 9, marginBottom: 12, padding: 12, background: "#F8FAFC", borderRadius: 12, fontSize: 12 }}>
        <label style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 900, color: "#155B3A", cursor: "pointer" }}>
          <input type="checkbox" checked={phoneFilterEnabled} onChange={e => setPhoneFilterEnabled(e.target.checked)} style={{ accentColor: "#166534", width: 16, height: 16 }} />
          إخفاء المكاتب والوسطاء
        </label>
        <span>رقم له أكثر من</span>
        <select value={maxPhoneAds} onChange={e => setMaxPhoneAds(e.target.value)} disabled={!phoneFilterEnabled} style={{ border: "1px solid #C8D9CE", borderRadius: 8, padding: "5px 8px", fontFamily: "inherit", fontWeight: 800 }}>
          {[1, 2, 3, 5, 10].map(n => <option key={n} value={n}>{n}</option>)}
        </select>
        <span>إعلان يُخفى</span>
      </div>}

      {loading && !listings.length ? <div style={{ textAlign: "center", padding: 40, color: "#64748B", fontSize: 14 }}>⏳ لحظة…</div>
      : tab === "send" ? <>
        {visibleGroups.length === 0 && <div style={{ textAlign: "center", padding: 36, color: "#64748B" }}>لا طلبات مطابقة حالياً 🎉</div>}
        <div style={{ display: "grid", gap: 12 }}>
          {visibleGroups.slice(0, limit).map(({ demand, pairs, best }) => {
            const id = String(demand.id);
            const number = whatsappNumberOf(demand);
            const stopped = !!optouts.stopped_searches[id];
            const blocked = !!number && !!optouts.blocked_phones[number];
            const sent = normalizeSentEntry(sentMatches[id]);
            const sentIds = new Set(sent.supplyIds);
            const unsent = pairs.filter(p => !sentIds.has(String(p.supply.id)));
            const batch = unsent.slice(0, SENT_BATCH_SIZE);
            const isMore = sent.supplyIds.length > 0;
            const pending = pendingSends[id];
            const canSend = number && !stopped && !blocked && !pending && batch.length;
            const url = canSend ? matchesWhatsappUrl(demand, batch, isMore, matchTokens[id] || "") : "";
            const open = openId === id;
            return <div key={id} style={{ background: "#fff", border: "1px solid #DDE8E1", borderRadius: 16, padding: 14, opacity: stopped || blocked ? .65 : 1 }}>
              <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                <ScoreBadge score={best} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <Link to={`/listing/${encodeURIComponent(demand.id)}`} style={{ fontSize: 14, fontWeight: 900, color: "#172B20", textDecoration: "none", lineHeight: 1.55 }}>{listingLabel(demand)}</Link>
                  <div style={{ fontSize: 11.5, color: "#64748B", marginTop: 3 }}>
                    📍 {listingLocation(demand)} · 💰 {priceText(demand)}
                  </div>
                  <div style={{ fontSize: 11.5, color: "#475569", marginTop: 3, fontWeight: 700 }}>
                    {pairs.length} عرض مطابق{sent.supplyIds.length ? ` · أُرسل ${sent.supplyIds.length} · بقي ${unsent.length}` : ""}
                    {optouts.more_requests?.[id] && <span style={{ color: "#B45309" }}> · 📩 طلب المزيد</span>}
                    {stopped && <span style={{ color: "#B45309" }}> · ⏸ موقوف</span>}
                    {blocked && <span style={{ color: "#991B1B" }}> · الرقم محذوف</span>}
                    {!number && <span style={{ color: "#991B1B" }}> · لا رقم</span>}
                  </div>
                </div>
                <button type="button" onClick={() => setMenuId(menuId === id ? "" : id)} style={{ ...smallBtn, padding: "4px 10px" }}>⋯</button>
              </div>

              {menuId === id && <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginTop: 10 }}>
                <button type="button" onClick={() => toggleStop(demand)} style={smallBtn}>{stopped ? "إلغاء الإيقاف" : "⏸ إيقاف هذا البحث"}</button>
                <button type="button" disabled={!number} onClick={() => toggleBlock(demand)} style={{ ...smallBtn, color: "#991B1B" }}>{blocked ? "إلغاء حذف الرقم" : "حذف الرقم نهائياً"}</button>
                {sent.batches.length > 0 && <span style={{ fontSize: 11, color: "#64748B", alignSelf: "center" }}>آخر إرسال: {formatSentDateTime(sent.lastSentAt)}</span>}
              </div>}

              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                {url
                  ? <a href={url} target="_blank" rel="noopener noreferrer" onClick={() => queueSend(demand, batch, isMore)} style={{ flex: 1, textAlign: "center", background: "#128C4B", color: "#fff", borderRadius: 12, padding: 13, fontSize: 14, fontWeight: 900, textDecoration: "none" }}>
                      📲 {isMore ? `إرسال المزيد (${batch.length})` : `إرسال أفضل ${batch.length} واتساب`}
                    </a>
                  : <button type="button" disabled style={{ flex: 1, border: "none", background: "#EEF2F0", color: "#94A3B8", borderRadius: 12, padding: 13, fontFamily: "inherit", fontSize: 14, fontWeight: 900 }}>
                      {pending ? "⏳ بانتظار تأكيدك" : !unsent.length ? "✓ أُرسل الكل" : "لا يمكن الإرسال"}
                    </button>}
                <button type="button" onClick={() => setOpenId(open ? "" : id)} style={{ ...smallBtn, borderRadius: 12, padding: "0 16px", fontSize: 13 }}>{open ? "إخفاء" : `العروض (${pairs.length})`}</button>
              </div>

              {open && <div style={{ marginTop: 6 }}>
                {pairs.map(pair => <Mini key={pair.key} item={pair.supply} score={pair.score}>
                  {sentIds.has(String(pair.supply.id))
                    ? <span style={{ fontSize: 11, color: "#166534", fontWeight: 900, whiteSpace: "nowrap" }}>✓ أُرسل</span>
                    : <button type="button" disabled={!!savingKey} onClick={() => saveReview(pair, "rejected")} title="مطابقة خاطئة" style={{ ...smallBtn, color: "#991B1B", padding: "4px 9px" }}>✕</button>}
                </Mini>)}
              </div>}
            </div>;
          })}
        </div>
        {visibleGroups.length > limit && <button type="button" onClick={() => setLimit(l => l + 20)} style={{ ...smallBtn, display: "block", margin: "16px auto 0", padding: "12px 24px", fontSize: 13 }}>عرض المزيد ({visibleGroups.length - limit})</button>}
      </>
      : tab === "opps" ? <>
        {visibleOpps.length === 0 && <div style={{ textAlign: "center", padding: 36, color: "#64748B" }}>لا فرص حالياً</div>}
        <div style={{ display: "grid", gap: 12 }}>
          {visibleOpps.slice(0, limit).map(row => <div key={row.key} style={{ background: "#fff", border: "1px solid #DDE8E1", borderRadius: 16, padding: 14 }}>
            <Mini item={row.item} />
            <div style={{ fontSize: 11.5, color: "#475569", lineHeight: 1.8 }}>{row.reasons.join(" · ")}</div>
            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
              <button type="button" disabled={!!savingKey} onClick={() => saveReview(row, "approved")} style={{ flex: 1, border: "none", borderRadius: 12, padding: 11, background: reviews[row.key]?.status === "approved" ? "#DCFCE7" : "#166534", color: reviews[row.key]?.status === "approved" ? "#166534" : "#fff", fontFamily: "inherit", fontSize: 13, fontWeight: 900, cursor: "pointer" }}>{reviews[row.key]?.status === "approved" ? "✓ معتمدة" : "✓ اعتماد"}</button>
              <button type="button" disabled={!!savingKey} onClick={() => saveReview(row, "rejected")} style={{ flex: 1, border: "none", borderRadius: 12, padding: 11, background: "#FEE2E2", color: "#991B1B", fontFamily: "inherit", fontSize: 13, fontWeight: 900, cursor: "pointer" }}>استبعاد</button>
            </div>
          </div>)}
        </div>
        {visibleOpps.length > limit && <button type="button" onClick={() => setLimit(l => l + 20)} style={{ ...smallBtn, display: "block", margin: "16px auto 0", padding: "12px 24px", fontSize: 13 }}>عرض المزيد ({visibleOpps.length - limit})</button>}
      </>
      : <>
        <div style={{ fontSize: 12, color: "#64748B", marginBottom: 10 }}>المعتمدة والمستبعدة والمُرسلة، للمراجعة فقط.</div>
        <div style={{ display: "grid", gap: 12 }}>
          {approvedSnapshot.filter(r => reviews[r.key]?.status === "approved").slice(0, limit).map(row => <div key={row.key} style={{ background: "#fff", border: "1px solid #DDE8E1", borderRadius: 16, padding: 14 }}>
            <span style={{ fontSize: 11, fontWeight: 900, color: "#166534" }}>✓ معتمدة {row.kind === "match" ? "مطابقة" : "فرصة"}</span>
            {row.kind === "match" ? <><Mini item={row.demand} /><Mini item={row.supply} score={row.score} /></> : <Mini item={row.item} />}
            <button type="button" disabled={!!savingKey} onClick={() => saveReview(row, "rejected")} style={{ ...smallBtn, color: "#991B1B", marginTop: 8 }}>إلغاء الاعتماد</button>
          </div>)}
          {analysis.groups.filter(g => normalizeSentEntry(sentMatches[String(g.demand.id)]).supplyIds.length && !g.pairs.some(p => !normalizeSentEntry(sentMatches[String(g.demand.id)]).supplyIds.includes(String(p.supply.id)))).map(g => <div key={"sent" + g.demand.id} style={{ background: "#fff", border: "1px solid #DDE8E1", borderRadius: 16, padding: 14 }}>
            <span style={{ fontSize: 11, fontWeight: 900, color: "#475569" }}>📤 أُرسل كل مطابقاته</span>
            <Mini item={g.demand} score={g.best} />
          </div>)}
        </div>
      </>}
    </div>
  </div>;
}
