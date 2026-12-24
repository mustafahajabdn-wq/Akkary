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

function opportunityReasons(item) {
  const text = textOf(item);
  const reasons = [];
  if (includesAny(text, ["ارض", "أرض", "مزرعة"])) reasons.push("أرض قد تناسب التطوير أو الاستثمار الزراعي");
  if (includesAny(text, ["محل", "تجاري", "مستودع", "هنغار", "مخزن"])) reasons.push("أصل تجاري قابل لدراسة التشغيل أو التأجير");
  if (includesAny(text, ["مصنع", "معمل", "ورشة"])) reasons.push("أصل إنتاجي قد يناسب التشغيل أو الشراكة");
  if (includesAny(text, ["فندق", "مشروع", "بناء", "مبنى", "مكتب"])) reasons.push("عقار أو مشروع يستحق دراسة جدوى");
  return reasons;
}
function ListingMini({ item }) {
  const location = useLocation();
  const createdAt = item.created_at ? new Date(item.created_at) : null;
  const listingDate = createdAt && !Number.isNaN(createdAt.getTime())
    ? createdAt.toLocaleDateString("ar-SY", { year: "numeric", month: "2-digit", day: "2-digit" })
    : "غير متوفر";
  return <Link to={`/listing/${encodeURIComponent(item.id)}`} state={{ from: location.pathname }} style={{
    display: "block", border: "1px solid #E2E8F0", borderRadius: 12, padding: 12,
    minWidth: 0, background: "#fff", color: "inherit", textDecoration: "none",
    cursor: "pointer"
  }} aria-label={`فتح الإعلان رقم ${item.id}: ${listingLabel(item)}`}>
    <div style={{ fontSize: 13, fontWeight: 900, color: "#172B20", lineHeight: 1.6 }}>{listingLabel(item)}</div>
    <div style={{ fontSize: 11, color: "#64748B", marginTop: 5 }}>{listingLocation(item)} · {item.category || item.type || "التصنيف غير محدد"}</div>
    <div style={{ fontSize: 10, color: "#94A3B8", marginTop: 5 }}>رقم الإعلان: {item.id}{item.price ? " · السعر: " + item.price + " " + (item.currency || "") : ""}{areaOf(item) ? " · المساحة: " + areaOf(item) : ""}</div>
    <div style={{ fontSize: 10, color: "#64748B", marginTop: 5 }}>📅 تاريخ الإعلان: {listingDate}</div>
    <div style={{ fontSize: 10, color: "#166534", marginTop: 7, fontWeight: 800 }}>اضغط لفتح الإعلان ←</div>
  </Link>;
}

export default function InvestmentOpportunitiesPage({ setPage, DC, user }) {
  const [listings, setListings] = useState([]);
  const [reviews, setReviews] = useState({});
  const [optouts, setOptouts] = useState({ stopped_searches: {}, blocked_phones: {}, more_requests: {} });
  const [sentMatches, setSentMatches] = useState({});
  const [matchTokens, setMatchTokens] = useState({});
  const [savingOptout, setSavingOptout] = useState(false);
  const [savingSent, setSavingSent] = useState(false);
  const [pendingSends, setPendingSends] = useState({});
  const [expandedSentLogs, setExpandedSentLogs] = useState({});
  const [approvedSnapshot, setApprovedSnapshot] = useState([]);
  const [reviewsLoaded, setReviewsLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState("approved");
  const [matchGrouping, setMatchGrouping] = useState("demand");
  const [expandedMatchGroups, setExpandedMatchGroups] = useState({});
  const [query, setQuery] = useState("");
  const [phoneFilterEnabled, setPhoneFilterEnabled] = useState(true);
  const [maxPhoneAds, setMaxPhoneAds] = useState("1");
  const [visibleLimit, setVisibleLimit] = useState(50);
  const analysisCacheRef = useRef({ listings: null, result: null });
  const optoutsRef = useRef(optouts);
  optoutsRef.current = optouts;
  // هل أُنشئ جدول match_optouts؟ حتى يُنشأ تعمل الصفحة بالمفتاح القديم.
  const optoutsTableReadyRef = useRef(false);
  const legacyOptoutsRef = useRef({ stopped_searches: {}, blocked_phones: {}, more_requests: {} });
  const tokenAttemptedRef = useRef(new Set());

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      // Load saved decisions and approved snapshots first, so the default tab
      // does not wait for a full listings scan or a fresh matching pass.
      const reviewRows = await adminGet("/rest/v1/app_settings?select=key,value&key=like.investment_*", []);
      const reviewMap = {};
      let savedSnapshot = [];
      let savedOptouts = { stopped_searches: {}, blocked_phones: {}, more_requests: {} };
      let savedSent = {};
      (Array.isArray(reviewRows) ? reviewRows : []).forEach(row => {
        const parsedValue = parseJsonValue(row?.value);
        if (row?.key === OPTOUTS_KEY && parsedValue && typeof parsedValue === "object") {
          savedOptouts = {
            stopped_searches: parsedValue.stopped_searches && typeof parsedValue.stopped_searches === "object" ? parsedValue.stopped_searches : {},
            blocked_phones: parsedValue.blocked_phones && typeof parsedValue.blocked_phones === "object" ? parsedValue.blocked_phones : {},
            more_requests: parsedValue.more_requests && typeof parsedValue.more_requests === "object" ? parsedValue.more_requests : {}
          };
        } else if (row?.key === SENT_KEY && parsedValue && typeof parsedValue === "object") {
          savedSent = parsedValue;
        } else if (row?.key === "investment_approved_snapshot_v1" && Array.isArray(parsedValue?.rows)) {
          savedSnapshot = parsedValue.rows;
        } else if (row?.key?.startsWith(REVIEW_PREFIX) && parsedValue && typeof parsedValue === "object") {
          reviewMap[row.key] = parsedValue;
        }
      });
      legacyOptoutsRef.current = savedOptouts;
      try {
        const optoutRows = await adminGet(
          `/rest/v1/${OPTOUTS_TABLE}?select=id,phone,action,demand_listing_id,source,status,request_count,created_by,created_at,updated_at,revoked_at&order=created_at.asc&limit=10000`,
          []
        );
        optoutsTableReadyRef.current = true;
        savedOptouts = mergeOptoutRows(Array.isArray(optoutRows) ? optoutRows : [], savedOptouts);
      } catch {
        // الجدول لم يُنشأ بعد (ملف SQL لم يُلصق): المفتاح القديم وحده.
        optoutsTableReadyRef.current = false;
      }
      setReviews(reviewMap);
      setOptouts(savedOptouts);
      setSentMatches(savedSent);
      setApprovedSnapshot(savedSnapshot);
      setReviewsLoaded(true);
      setLoading(false);

      // Other tabs refresh the live source in the background.
      const all = [];
      for (let offset = 0; ; offset += PAGE_SIZE) {
        const rows = await adminGet(
          `/rest/v1/listings?select=id,title,city,district,type,category,price,currency,extra_fields,status,admin_status,created_at,phone,phone2&status=eq.active&admin_status=eq.approved&order=created_at.desc&limit=${PAGE_SIZE}&offset=${offset}`,
          []
        );
        if (!Array.isArray(rows) || rows.length === 0) break;
        all.push(...rows);
        if (rows.length < PAGE_SIZE) break;
      }
      // Restore approved decisions that predate the persisted snapshot.
      // Fetch their source listings by ID (including inactive listings), then
      // rebuild display rows without running a new all-pairs analysis.
      const savedApproved = Object.entries(reviewMap)
        .filter(([, review]) => review?.status === "approved" && Array.isArray(review.listing_ids))
        .map(([key, review]) => ({ key, review }));
      const knownIds = new Set(all.map(item => String(item.id)));
      const missingIds = [...new Set(savedApproved.flatMap(({ review }) => review.listing_ids.map(String)))]
        .filter(id => !knownIds.has(id));
      const recoveredRows = [];
      for (let offset = 0; offset < missingIds.length; offset += 100) {
        const batch = missingIds.slice(offset, offset + 100);
        if (!batch.length) continue;
        const rows = await adminGet(
          `/rest/v1/listings?select=id,title,city,district,type,category,price,currency,extra_fields,status,admin_status,created_at,phone,phone2&id=in.(${batch.join(",")})&limit=100`,
          []
        );
        if (Array.isArray(rows)) recoveredRows.push(...rows);
      }
      const listingsById = new Map([...all, ...recoveredRows].map(item => [String(item.id), item]));
      const snapshotByKey = new Map(savedSnapshot.map(row => [row.key, row]));
      savedApproved.forEach(({ key, review }) => {
        if (snapshotByKey.has(key)) return;
        const ids = review.listing_ids.map(String);
        if (review.kind === "match" && ids.length >= 2) {
          const first = listingsById.get(ids[0]);
          const second = listingsById.get(ids[1]);
          if (!first || !second) return;
          const firstIntent = intentOf(first);
          const secondIntent = intentOf(second);
          const demand = firstIntent === "demand" ? first : secondIntent === "demand" ? second : first;
          const supply = demand === first ? second : first;
          const score = matchScore(demand, supply);
          snapshotByKey.set(key, {
            kind: "match", key, demand, supply,
            score: score?.score ?? null,
            reasons: score?.reasons ?? [],
            warnings: score?.warnings ?? ["استُعيدت هذه المطابقة من قرار اعتماد محفوظ؛ تعذر إعادة حساب درجة التوافق الحالية."]
          });
        } else if (review.kind === "opportunity" && ids.length >= 1) {
          const item = listingsById.get(ids[0]);
          if (!item) return;
          snapshotByKey.set(key, {
            kind: "opportunity", key, item,
            reasons: opportunityReasons(item)
          });
        }
      });
      const restoredSnapshot = [...snapshotByKey.values()];
      setListings(all);
      if (restoredSnapshot.length > savedSnapshot.length) {
        const snapshotValue = {
          rows: restoredSnapshot,
          updated_at: new Date().toISOString()
        };
        try {
          await adminPost(
            "/rest/v1/app_settings?on_conflict=key",
            { key: "investment_approved_snapshot_v1", value: JSON.stringify(snapshotValue) },
            { prefer: "resolution=merge-duplicates,return=minimal", responseType: "none" }
          );
          setApprovedSnapshot(restoredSnapshot);
          setNotice("تم استرجاع قرارات الاعتماد القديمة وإضافتها إلى النسخة المحفوظة.");
        } catch (snapshotError) {
          setApprovedSnapshot(restoredSnapshot);
          setError(snapshotError?.message || "تم استرجاع النتائج مؤقتاً، لكن تعذر تحديث النسخة المحفوظة.");
        }
      } else {
        setApprovedSnapshot(restoredSnapshot);
      }
    } catch (e) {
      setError(e?.message || "تعذر تحميل بيانات الفرص والمراجعات");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function saveReview(row, status) {
    const ids = row.kind === "match" ? [row.demand.id, row.supply.id] : [row.item.id];
    const key = row.key;
    if (savingKey) return;
    setSavingKey(key);
    setError("");
    setNotice("");
    const value = {
      kind: row.kind,
      listing_ids: ids.map(String),
      status,
      reviewed_at: new Date().toISOString(),
      reviewed_by: user?.id || null,
    };
    try {
      await adminPost(
        "/rest/v1/app_settings?on_conflict=key",
        { key, value: JSON.stringify(value) },
        { prefer: "resolution=merge-duplicates,return=minimal", responseType: "none" }
      );
      const nextSnapshot = status === "approved"
        ? [...approvedSnapshot.filter(saved => saved.key !== key), JSON.parse(JSON.stringify(row))]
        : approvedSnapshot.filter(saved => saved.key !== key);
      await adminPost(
        "/rest/v1/app_settings?on_conflict=key",
        { key: "investment_approved_snapshot_v1", value: JSON.stringify({ rows: nextSnapshot, updated_at: new Date().toISOString() }) },
        { prefer: "resolution=merge-duplicates,return=minimal", responseType: "none" }
      );
      setReviews(previous => ({ ...previous, [key]: value }));
      setApprovedSnapshot(nextSnapshot);
      setNotice(status === "approved" ? "تم اعتماد الفرصة وحفظ نتيجتها للعرض السريع." : "تم استبعاد النتيجة وحذفها من المعتمدة.");
    } catch (e) {
      setError(e?.message || "تعذر حفظ قرار المراجعة أو نسخة المعتمدة");
    } finally {
      setSavingKey("");
    }
  }

  // كتابة إجراء إيقاف/حذف/طلب مزيد: في جدول match_optouts إن وُجد
  // (مع ترحيل حالات المفتاح القديم عند أول كتابة ثم تفريغه)،
  // وإلا في المفتاح القديم كما كان حتى يُلصق ملف SQL.
  async function migrateLegacyOptouts() {
    const entries = legacyOptoutEntries(legacyOptoutsRef.current);
    if (!entries.length) return;
    for (const entry of entries) {
      try {
        await adminPost(`/rest/v1/${OPTOUTS_TABLE}`, entry, { prefer: "return=minimal", responseType: "none" });
      } catch { /* موجود أصلاً في الجدول أو رُحّل بملف SQL */ }
    }
    await adminPost(
      "/rest/v1/app_settings?on_conflict=key",
      { key: OPTOUTS_KEY, value: JSON.stringify({ stopped_searches: {}, blocked_phones: {}, more_requests: {} }) },
      { prefer: "resolution=merge-duplicates,return=minimal", responseType: "none" }
    );
    legacyOptoutsRef.current = { stopped_searches: {}, blocked_phones: {}, more_requests: {} };
  }

  async function writeOptoutRow({ action, phone = null, demandId = null, active }) {
    const filter = action === "block_phone"
      ? `action=eq.block_phone&phone=eq.${encodeURIComponent(phone)}`
      : `action=eq.${action}&demand_listing_id=eq.${demandId}`;
    const now = new Date().toISOString();
    const patch = active
      ? { status: "active", source: "admin", phone: phone || undefined, created_by: user?.id ? String(user.id) : null, revoked_at: null, revoked_by: null }
      : { status: "revoked", revoked_at: now, revoked_by: user?.id ? String(user.id) : null };
    const updated = await adminPatch(`/rest/v1/${OPTOUTS_TABLE}?${filter}`, patch, {
      prefer: "return=representation", responseType: "json"
    });
    if (Array.isArray(updated) && updated.length) return;
    await adminPost(`/rest/v1/${OPTOUTS_TABLE}`, {
      action,
      phone: phone || null,
      demand_listing_id: demandId == null ? null : Number(demandId),
      source: "admin",
      status: active ? "active" : "revoked",
      created_by: user?.id ? String(user.id) : null,
      ...(active ? {} : { revoked_at: now, revoked_by: user?.id ? String(user.id) : null })
    }, { prefer: "return=minimal", responseType: "none" });
  }

  async function saveOptoutAction({ action, phone = null, demandId = null, active, next, noticeText }) {
    if (savingOptout) return;
    setSavingOptout(true);
    setError("");
    setNotice("");
    try {
      if (optoutsTableReadyRef.current) {
        await migrateLegacyOptouts();
        await writeOptoutRow({ action, phone, demandId, active });
        if (active && demandId != null && action !== "more_request") {
          // إيقاف البحث أو حذف الرقم يلغي «طلب المزيد» المعلّق.
          await writeOptoutRow({ action: "more_request", demandId, active: false }).catch(() => {});
        }
      } else {
        await adminPost(
          "/rest/v1/app_settings?on_conflict=key",
          { key: OPTOUTS_KEY, value: JSON.stringify(next) },
          { prefer: "resolution=merge-duplicates,return=minimal", responseType: "none" }
        );
        legacyOptoutsRef.current = next;
      }
      setOptouts(next);
      setNotice(noticeText);
    } catch (e) {
      setError(e?.message || "تعذر حفظ إيقاف رسائل التطابقات");
    } finally {
      setSavingOptout(false);
    }
  }

  // الضغط على زر الإرسال يفتح واتساب فقط ولا يُسجَّل شيء؛
  // التسجيل يحدث بعد تأكيد «هل أرسلت الرسالة فعلاً؟» حتى لا يُحسب إرسال لم يحدث.
  function queuePendingSend(demand, pairs, isMore) {
    const id = String(demand.id);
    if (!pairs.length || pendingSends[id]) return;
    setError("");
    setNotice("");
    setPendingSends(previous => ({
      ...previous,
      [id]: {
        demand,
        isMore,
        opened_at: new Date().toISOString(),
        supplies: pairs.map(pair => sentSupplySnapshot(pair.supply))
      }
    }));
  }

  function cancelPendingSend(demandId) {
    const id = String(demandId);
    setPendingSends(previous => {
      const next = { ...previous };
      delete next[id];
      return next;
    });
    setNotice("لم يُسجَّل الإرسال، وستبقى هذه التطابقات في الدفعة التالية.");
  }

  async function confirmPendingSend(pending) {
    // Remember which supplies already went to this demand, with a per-batch
    // log, so «إرسال المزيد» only ever sends the next unsent batch.
    if (savingSent || !pending?.supplies?.length) return;
    const demand = pending.demand;
    const id = String(demand.id);
    const previous = normalizeSentEntry(sentMatches[id]);
    const sentAt = new Date().toISOString();
    const mergedIds = [...new Set([...previous.supplyIds, ...pending.supplies.map(supply => supply.id)])];
    const next = {
      ...sentMatches,
      [id]: {
        supply_ids: mergedIds,
        batches: [...previous.batches, { sent_at: sentAt, sent_by: user?.id || null, supplies: pending.supplies }],
        updated_at: sentAt,
        sent_by: user?.id || null
      }
    };
    setSavingSent(true);
    setError("");
    try {
      await adminPost(
        "/rest/v1/app_settings?on_conflict=key",
        { key: SENT_KEY, value: JSON.stringify(next) },
        { prefer: "resolution=merge-duplicates,return=minimal", responseType: "none" }
      );
      setSentMatches(next);
      setPendingSends(previousPending => {
        const nextPending = { ...previousPending };
        delete nextPending[id];
        return nextPending;
      });
      setNotice(`تم تسجيل إرسال ${pending.supplies.length} ${pending.supplies.length === 1 ? "تطابق" : "تطابقات"} لهذا الطلب.`);
      if (optoutsRef.current.more_requests?.[id]) {
        const moreRequests = { ...optoutsRef.current.more_requests };
        delete moreRequests[id];
        const nextOptouts = { ...optoutsRef.current, more_requests: moreRequests };
        try {
          if (optoutsTableReadyRef.current) {
            await migrateLegacyOptouts();
            await writeOptoutRow({ action: "more_request", demandId: id, active: false });
          } else {
            await adminPost(
              "/rest/v1/app_settings?on_conflict=key",
              { key: OPTOUTS_KEY, value: JSON.stringify(nextOptouts) },
              { prefer: "resolution=merge-duplicates,return=minimal", responseType: "none" }
            );
            legacyOptoutsRef.current = nextOptouts;
          }
          setOptouts(nextOptouts);
        } catch { /* يبقى «طلب المزيد» ظاهراً ويمكن تجاهله */ }
      }
    } catch (e) {
      setError(e?.message || "تعذر تسجيل التطابقات المرسلة؛ اضغط تأكيد الإرسال مجدداً حتى لا تتكرر في الدفعة التالية.");
    } finally {
      setSavingSent(false);
    }
  }

  function toggleStopSearch(demand) {
    const id = String(demand.id);
    const stopped = { ...optouts.stopped_searches };
    const moreRequests = { ...optouts.more_requests };
    if (stopped[id]) {
      delete stopped[id];
      saveOptoutAction({
        action: "stop_search", phone: whatsappNumberOf(demand) || null, demandId: id, active: false,
        next: { ...optouts, stopped_searches: stopped },
        noticeText: "تم إلغاء إيقاف التطابقات لهذا البحث، ويمكن الإرسال له مجدداً."
      });
    } else {
      stopped[id] = { stopped_at: new Date().toISOString(), stopped_by: user?.id || null };
      delete moreRequests[id];
      saveOptoutAction({
        action: "stop_search", phone: whatsappNumberOf(demand) || null, demandId: id, active: true,
        next: { ...optouts, stopped_searches: stopped, more_requests: moreRequests },
        noticeText: "تم إيقاف التطابقات لهذا البحث. لن يُرسل له شيء حتى تلغي الإيقاف."
      });
    }
  }

  function toggleBlockPhone(demand) {
    const number = whatsappNumberOf(demand);
    if (!number) return;
    const blocked = { ...optouts.blocked_phones };
    if (blocked[number]) {
      delete blocked[number];
      saveOptoutAction({
        action: "block_phone", phone: number, demandId: demand.id, active: false,
        next: { ...optouts, blocked_phones: blocked },
        noticeText: "تم إلغاء حذف الرقم، ويمكن إرسال التطابقات له مجدداً."
      });
      return;
    }
    if (!window.confirm("حذف هذا الرقم نهائياً من رسائل التطابقات؟ لن تُرسل أي تطابقات لأي طلب يحمل هذا الرقم. هذا لا يحذف إعلاناته من التطبيق، ويمكنك التراجع لاحقاً.")) return;
    blocked[number] = { blocked_at: new Date().toISOString(), blocked_by: user?.id || null };
    const moreRequests = { ...optouts.more_requests };
    delete moreRequests[String(demand.id)];
    saveOptoutAction({
      action: "block_phone", phone: number, demandId: demand.id, active: true,
      next: { ...optouts, blocked_phones: blocked, more_requests: moreRequests },
      noticeText: "تم حذف الرقم نهائياً من رسائل التطابقات. لن يُرسل لأي طلب يحمله حتى تلغي الحذف."
    });
  }

  const phoneAllowed = useMemo(() => {
    // Normalize Syrian phone formats so 09..., 9639... and 009639... count as one number.
    const phoneKey = value => {
      let digits = String(value ?? "").replace(/\D/g, "");
      if (!digits) return "";
      if (digits.startsWith("00963")) digits = "0" + digits.slice(5);
      else if (digits.startsWith("963")) digits = "0" + digits.slice(3);
      return digits;
    };
    const phoneCounts = new Map();
    listings.forEach(item => {
      const keys = new Set([phoneKey(item.phone), phoneKey(item.phone2)].filter(Boolean));
      keys.forEach(key => phoneCounts.set(key, (phoneCounts.get(key) || 0) + 1));
    });
    const phoneAdCount = item => {
      const keys = [phoneKey(item.phone), phoneKey(item.phone2)].filter(Boolean);
      return keys.length ? Math.max(...keys.map(key => phoneCounts.get(key) || 0)) : 0;
    };
    return item => !phoneFilterEnabled || phoneAdCount(item) <= Number(maxPhoneAds);
  }, [listings, phoneFilterEnabled, maxPhoneAds]);

  const analysis = useMemo(() => {
    // Reuse the matching result across tab switches; only new listings rerun it.
    if (analysisCacheRef.current.listings === listings && analysisCacheRef.current.result) {
      return analysisCacheRef.current.result;
    }
    // Approved results come from the persisted snapshot; skip the expensive
    // all-listings pair analysis entirely while this tab is active.
    if (tab === "approved") {
      return { pairs: [], opportunities: [], demands: 0, supplies: 0 };
    }
    const demands = listings.filter(item => intentOf(item) === "demand");
    const supplies = listings.filter(item => intentOf(item) === "supply");
    // فهرسة العروض بالمدينة ونوع الأصل حتى لا نقارن كل طلب بكل عرض.
    const supplyIndex = new Map();
    for (const supply of supplies) {
      const asset = assetTypeOf(supply);
      const city = norm(supply.city);
      if (!asset || !city) continue;
      const indexKey = city + "|" + asset;
      if (!supplyIndex.has(indexKey)) supplyIndex.set(indexKey, []);
      supplyIndex.get(indexKey).push(supply);
    }
    const pairs = [];
    const seen = new Set();
    for (const demand of demands) {
      const asset = assetTypeOf(demand);
      const city = norm(demand.city);
      if (!asset || !city) continue;
      for (const supply of supplyIndex.get(city + "|" + asset) || []) {
        if (String(demand.id) === String(supply.id)) continue;
        const result = matchScore(demand, supply);
        if (!result) continue;
        const key = listingKey("match", [demand.id, supply.id]);
        if (seen.has(key)) continue;
        seen.add(key);
        pairs.push({ kind: "match", key, demand, supply, ...result });
      }
    }
    pairs.sort((a, b) => b.score - a.score);
    const opportunities = listings
      .filter(item => intentOf(item) !== "demand")
      .map(item => ({ kind: "opportunity", key: listingKey("opportunity", [item.id]), item, reasons: opportunityReasons(item) }))
      .filter(row => row.reasons.length > 0);
    const result = { pairs, opportunities, demands: demands.length, supplies: supplies.length };
    analysisCacheRef.current = { listings, result };
    return result;
  }, [listings, tab]);

  useEffect(() => {
    // رموز روابط خيارات الرسالة (المزيد/إيقاف/احذف رقمي) يصدرها الخادم
    // للإدارة فقط ولا تُحفظ في قاعدة البيانات؛ يتحقق منها api/match-action.js.
    if (!reviewsLoaded || !analysis.pairs.length) return;
    const missing = [...new Set(analysis.pairs
      .filter(pair => whatsappNumberOf(pair.demand))
      .map(pair => String(pair.demand.id)))]
      .filter(id => !matchTokens[id] && !tokenAttemptedRef.current.has(id));
    if (!missing.length) return;
    missing.forEach(id => tokenAttemptedRef.current.add(id));
    adminFetchJson("/api/match-token", { demand_ids: missing })
      .then(data => {
        if (data?.tokens) setMatchTokens(previous => ({ ...previous, ...data.tokens }));
      })
      .catch(e => {
        setError(e?.message || "تعذر جلب رموز روابط خيارات التطابقات؛ ستُرسل الرسالة بكلمات الرد فقط.");
      });
  }, [analysis, reviewsLoaded, matchTokens]);

  const allRows = useMemo(() => {
    const visiblePairs = analysis.pairs.filter(row => reviews[row.key]?.status !== "rejected" && phoneAllowed(row.demand) && phoneAllowed(row.supply));
    const groupsMap = new Map();
    visiblePairs.forEach(pair => {
      const anchor = matchGrouping === "demand" ? pair.demand : pair.supply;
      const related = matchGrouping === "demand" ? pair.supply : pair.demand;
      const groupKey = String(anchor.id);
      if (!groupsMap.has(groupKey)) groupsMap.set(groupKey, {
        kind: "match_group", key: "match_group_" + matchGrouping + "_" + groupKey,
        grouping: matchGrouping, anchor, pairs: []
      });
      groupsMap.get(groupKey).pairs.push({ ...pair, related });
    });
    const matchGroups = [...groupsMap.values()].sort((a, b) => b.pairs.length - a.pairs.length);
    let rows = [];
    if (tab === "all" || tab === "matches") rows.push(...matchGroups);
    if (tab === "all" || tab === "opportunities") rows.push(...analysis.opportunities.filter(row => reviews[row.key]?.status !== "rejected" && phoneAllowed(row.item)));
    if (tab === "reviewed") rows = [...analysis.pairs.filter(row => phoneAllowed(row.demand) && phoneAllowed(row.supply)), ...analysis.opportunities.filter(row => phoneAllowed(row.item))].filter(row => reviews[row.key]?.status);
    if (tab === "approved") rows = approvedSnapshot.filter(row => reviews[row.key]?.status === "approved");
    if (tab === "rejected") rows = [...analysis.pairs.filter(row => phoneAllowed(row.demand) && phoneAllowed(row.supply)), ...analysis.opportunities.filter(row => phoneAllowed(row.item))].filter(row => reviews[row.key]?.status === "rejected");
    const needle = norm(query);
    return rows.filter(row => {
      if (!needle) return true;
      const source = row.kind === "match_group"
        ? [listingLabel(row.anchor), ...row.pairs.flatMap(pair => [listingLabel(pair.related), pair.demand.city, pair.supply.city])].join(" ")
        : row.kind === "match"
          ? [listingLabel(row.demand), listingLabel(row.supply), row.demand.city, row.supply.city].join(" ")
          : [listingLabel(row.item), row.item.city, row.item.district].join(" ");
      return norm(source).includes(needle);
    });
  }, [analysis, tab, query, reviews, matchGrouping, phoneAllowed, approvedSnapshot]);

  const reviewedCount = Object.values(reviews).filter(value => value?.status).length;
  const approvedCount = Object.values(reviews).filter(value => value?.status === "approved").length;
  const rejectedCount = Object.values(reviews).filter(value => value?.status === "rejected").length;
  const buttonStyle = active => ({
    border: active ? "1px solid #1F6B46" : "1px solid #DDE8E1",
    background: active ? "#E8F4F0" : "#fff",
    color: active ? "#155B3A" : "#64748B",
    borderRadius: 20, padding: "8px 11px", fontFamily: "inherit",
    fontSize: 10.5, fontWeight: 800, cursor: "pointer", whiteSpace: "nowrap"
  });
  const actionStyle = (kind, disabled) => ({
    border: "none", borderRadius: 9, padding: "9px 12px", fontFamily: "inherit",
    fontSize: 11, fontWeight: 900, cursor: disabled ? "wait" : "pointer",
    background: kind === "approve" ? "#166534" : "#FEE2E2",
    color: kind === "approve" ? "#fff" : "#991B1B",
    opacity: disabled ? .6 : 1
  });

  if (user?.role !== "admin") return <Navigate to="/admin/dashboard" replace />;

  function ReviewActions({ row }) {
    const review = reviews[row.key];
    const isSaving = savingKey === row.key;
    return <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 7, marginTop: 10 }}>
      <button type="button" disabled={!!savingKey} onClick={() => saveReview(row, "approved")} style={actionStyle("approve", !!savingKey)}>
        {isSaving ? "جارٍ الحفظ..." : review?.status === "approved" ? "✓ معتمدة — تحديث القرار" : "✓ اعتماد الفرصة"}
      </button>
      <button type="button" disabled={!!savingKey} onClick={() => saveReview(row, "rejected")} style={actionStyle("reject", !!savingKey)}>
        {review?.status === "rejected" ? "تم الاستبعاد — تحديث القرار" : "استبعاد كمطابقة خاطئة"}
      </button>
      {review?.status && <span style={{ fontSize: 10, color: review.status === "approved" ? "#166534" : "#991B1B", fontWeight: 800 }}>
        {review.status === "approved" ? "قرار محفوظ: معتمدة" : "قرار محفوظ: مستبعدة"} · {review.reviewed_at ? new Date(review.reviewed_at).toLocaleDateString("ar-SY") : ""}
      </span>}
    </div>;
  }

  return <div style={S.pageShell(DC)}>
    <div style={S.primaryHero(C.primary)}>
      <div style={{ position: "absolute", top: 14, right: 14 }}><BackButton onPress={() => setPage("adminDashboard")} /></div>
      <div style={{ position: "relative", zIndex: 1, paddingTop: 14 }}>
        <div style={{ fontSize: 11, color: "rgba(255,255,255,.72)", fontWeight: 800 }}>تحليل الإعلانات واكتشاف الفرص</div>
        <div style={{ fontSize: 21, color: "#fff", fontWeight: 900, marginTop: 5 }}>💡 الفرص الاستثمارية والمطابقات</div>
        <div style={{ fontSize: 11, color: "rgba(255,255,255,.78)", marginTop: 7 }}>مطابقات أدق مع سجل دائم لقرارات الإدارة</div>
      </div>
    </div>
    <div style={{ padding: 14, paddingBottom: 80 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 8, marginBottom: 12 }}>
        {[
          ["إعلانات مفحوصة", listings.length],
          ["مطابقات مرشحة", analysis.pairs.length],
          ["فرص مستقلة", analysis.opportunities.length],
          ["معتمدة", approvedCount],
          ["مستبعدة", rejectedCount],
          ["تمت مراجعتها", reviewedCount]
        ].map(([label, value]) => <div key={label} style={{ background: "#fff", border: "1px solid #DDE8E1", borderRadius: 12, padding: 10 }}>
          <div style={{ color: "#64748B", fontSize: 10, fontWeight: 700 }}>{label}</div>
          <div style={{ color: "#173B29", fontSize: 19, fontWeight: 900, marginTop: 4 }}>{loading ? "…" : value}</div>
        </div>)}
      </div>
      <div style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 12, padding: 11, marginBottom: 12, fontSize: 11, color: "#475569", lineHeight: 1.8 }}>
        تُقارن النتائج بحسب نوع العملية والمدينة والمنطقة والتصنيف والمساحة والسعر عند توفرها. درجة التوافق تقيس تشابه البيانات فقط ولا تعني ضمان نجاح الصفقة. الاعتماد والاستبعاد يحفظان قرار الإدارة ولا يغيران الإعلان الأصلي.
      </div>
      {notice && <div role="status" style={{ background: "#F0FDF4", color: "#166534", borderRadius: 10, padding: 10, fontSize: 11, marginBottom: 10 }}>{notice}</div>}
      {error && <div role="alert" style={{ background: "#FEF2F2", color: "#991B1B", borderRadius: 10, padding: 10, fontSize: 11, marginBottom: 10 }}>{error}</div>}
      {Object.values(pendingSends).map(pending => <div key={String(pending.demand.id)} role="alertdialog" aria-label="تأكيد إرسال التطابقات" style={{ background: "#FFFBEB", border: "1px solid #FCD34D", borderRadius: 12, padding: 12, marginBottom: 10 }}>
        <div style={{ fontSize: 12, fontWeight: 900, color: "#92400E" }}>هل أرسلت الرسالة فعلاً؟</div>
        <div style={{ fontSize: 11, color: "#78350F", lineHeight: 1.8, marginTop: 4 }}>
          فُتح واتساب لإرسال {pending.supplies.length} {pending.supplies.length === 1 ? "تطابق" : "تطابقات"} إلى صاحب الطلب: {listingLabel(pending.demand)}. لن يُسجَّل الإرسال إلا بعد تأكيدك.
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginTop: 9 }}>
          <button type="button" disabled={savingSent} onClick={() => confirmPendingSend(pending)} style={{ border: "none", borderRadius: 20, padding: "8px 14px", background: "#128C4B", color: "#fff", fontFamily: "inherit", fontSize: 11, fontWeight: 900, cursor: savingSent ? "wait" : "pointer", opacity: savingSent ? .6 : 1 }}>
            {savingSent ? "جارٍ التسجيل..." : "✓ نعم، أرسلتها — سجّل"}
          </button>
          <button type="button" disabled={savingSent} onClick={() => cancelPendingSend(pending.demand.id)} style={{ border: "1px solid #FCD34D", borderRadius: 20, padding: "8px 14px", background: "#fff", color: "#92400E", fontFamily: "inherit", fontSize: 11, fontWeight: 900, cursor: savingSent ? "wait" : "pointer", opacity: savingSent ? .6 : 1 }}>
            لا، لم أرسلها
          </button>
        </div>
      </div>)}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
        {[
          ["all", "الكل"], ["matches", "المطابقات"], ["opportunities", "الفرص المستقلة"],
          ["reviewed", "تمت مراجعتها"], ["approved", "معتمدة"], ["rejected", "مستبعدة"]
        ].map(([value, label]) => <button key={value} type="button" style={buttonStyle(tab === value)} onClick={() => { setTab(value); setVisibleLimit(50); }}>{label}</button>)}
      </div>
      {(tab === "all" || tab === "matches") && <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginBottom: 12, padding: 9, background: "#F8FAFC", borderRadius: 10 }}>
        <span style={{ fontSize: 10, color: "#64748B", fontWeight: 800 }}>تجميع المطابقات حسب:</span>
        <button type="button" style={buttonStyle(matchGrouping === "demand")} onClick={() => setMatchGrouping("demand")}>الطلب ← العروض المناسبة</button>
        <button type="button" style={buttonStyle(matchGrouping === "supply")} onClick={() => setMatchGrouping("supply")}>العرض ← الطلبات المناسبة</button>
      </div>}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 9, marginBottom: 10, padding: 10, background: "#F0FDF4", border: "1px solid #D1E7D8", borderRadius: 11 }}>
        <label style={{ display: "flex", alignItems: "center", gap: 6, color: "#155B3A", fontSize: 11, fontWeight: 900, cursor: "pointer" }}>
          <input type="checkbox" checked={phoneFilterEnabled} onChange={event => setPhoneFilterEnabled(event.target.checked)} style={{ accentColor: "#166534", width: 15, height: 15 }} />
          استبعاد أرقام المكاتب والوسطاء
        </label>
        <span style={{ fontSize: 10, color: "#475569" }}>الحد الأقصى لإعلانات الرقم:</span>
        <select value={maxPhoneAds} onChange={event => setMaxPhoneAds(event.target.value)} disabled={!phoneFilterEnabled} style={{ border: "1px solid #C8D9CE", borderRadius: 8, padding: "6px 9px", background: phoneFilterEnabled ? "#fff" : "#F1F5F9", color: "#173B29", fontFamily: "inherit", fontSize: 11, fontWeight: 800 }}>
          <option value="1">1 إعلان</option>
          <option value="2">2 إعلان</option>
          <option value="3">3 إعلانات</option>
          <option value="5">5 إعلانات</option>
          <option value="10">10 إعلانات</option>
        </select>
        <span style={{ fontSize: 9, color: "#64748B" }}>يُحسب العدد من الإعلانات المنشورة والفعالة.</span>
      </div>
      <div style={{ display: "flex", gap: 7, marginBottom: 12 }}>
        <input value={query} onChange={event => setQuery(event.target.value)} placeholder="ابحث بالعنوان أو المدينة..." style={{ flex: 1, minWidth: 0, boxSizing: "border-box", padding: 11, border: "1px solid #DDE8E1", borderRadius: 11, fontFamily: "inherit", fontSize: 12 }} />
        <button type="button" onClick={load} disabled={loading} style={buttonStyle(false)}>تحديث</button>
      </div>
      {(loading && (tab !== "approved" || !reviewsLoaded)) ? <div style={{ textAlign: "center", padding: 30, color: "#64748B" }}>⏳ جارٍ تحميل البيانات...</div>
        : allRows.length === 0 ? <div style={{ textAlign: "center", padding: 28, color: "#64748B", fontSize: 12 }}>لا توجد نتائج في هذا القسم حالياً.</div>
        : <div style={{ display: "grid", gap: 10 }}>
          {allRows.slice(0, visibleLimit).map(row => {
            const isGroup = row.kind === "match_group";
            const review = reviews[row.key];
            const isMatch = row.kind === "match";
            const demandSend = isGroup && row.grouping === "demand" ? (() => {
              const demandId = String(row.anchor.id);
              const demandNumber = whatsappNumberOf(row.anchor);
              const searchStopped = !!optouts.stopped_searches[demandId];
              const phoneBlocked = !!demandNumber && !!optouts.blocked_phones[demandNumber];
              const sortedPairs = [...row.pairs].sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
              const sentEntry = normalizeSentEntry(sentMatches[demandId]);
              const sentIds = new Set(sentEntry.supplyIds);
              const sentCount = sortedPairs.filter(pair => sentIds.has(String(pair.supply.id))).length;
              const unsentPairs = sortedPairs.filter(pair => !sentIds.has(String(pair.supply.id)));
              const pending = pendingSends[demandId] || null;
              const firstBatch = sentCount === 0 ? unsentPairs.slice(0, SENT_BATCH_SIZE) : [];
              const moreBatch = sentCount > 0 ? unsentPairs.slice(0, SENT_BATCH_SIZE) : [];
              const sendBlocked = searchStopped || phoneBlocked || !demandNumber || savingSent || !!pending;
              const demandToken = matchTokens[demandId] || "";
              return {
                demandId, demandNumber, searchStopped, phoneBlocked, sortedPairs,
                sentEntry, sentCount, totalSent: sentIds.size,
                remainingCount: unsentPairs.length, pending, firstBatch, moreBatch,
                moreRequested: optouts.more_requests?.[demandId],
                whatsappUrl: !sendBlocked && firstBatch.length ? matchesWhatsappUrl(row.anchor, firstBatch, false, demandToken) : "",
                moreUrl: !sendBlocked && moreBatch.length ? matchesWhatsappUrl(row.anchor, moreBatch, true, demandToken) : ""
              };
            })() : null;
            return <div key={row.key} style={{ background: "#fff", border: "1px solid #DDE8E1", borderRadius: 14, padding: 12 }}>
              {isGroup ? <>
                <div style={{ borderRight: "3px solid #16A34A", paddingRight: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 8 }}>
                    <strong style={{ color: "#173B29", fontSize: 12 }}>{row.grouping === "demand" ? "🔎 الطلب الرئيسي" : "🏠 العرض الرئيسي"}</strong>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                      {demandSend && (() => {
                        const { demandNumber, searchStopped, phoneBlocked, sentCount, remainingCount, pending, firstBatch, moreBatch, moreRequested, whatsappUrl, moreUrl } = demandSend;
                        const whatsappStyle = { border: "none", borderRadius: 20, padding: "6px 11px", fontSize: 10, fontWeight: 900, whiteSpace: "nowrap", textDecoration: "none", fontFamily: "inherit" };
                        const optoutStyle = (active, danger) => ({
                          border: "1px solid " + (active ? (danger ? "#FCA5A5" : "#FCD34D") : "#E2E8F0"),
                          background: active ? (danger ? "#FEF2F2" : "#FFFBEB") : "#fff",
                          color: active ? (danger ? "#991B1B" : "#92400E") : "#64748B",
                          borderRadius: 20, padding: "6px 11px", fontSize: 10, fontWeight: 900,
                          whiteSpace: "nowrap", fontFamily: "inherit",
                          cursor: savingOptout ? "wait" : "pointer", opacity: savingOptout ? .6 : 1
                        });
                        const blockedReason = pending ? "بانتظار تأكيد الإرسال السابق"
                          : phoneBlocked ? "الرقم محذوف نهائياً من رسائل التطابقات"
                          : searchStopped ? "التطابقات موقوفة لهذا البحث"
                          : !demandNumber ? "رقم هاتف الطلب الرئيسي مفقود أو وهمي" : "";
                        return <>
                          {whatsappUrl
                            ? <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" onClick={() => queuePendingSend(row.anchor, firstBatch, false)} title={`يفتح واتساب بأفضل ${firstBatch.length} تطابقات، ويُسجَّل الإرسال بعد تأكيدك`} style={{ ...whatsappStyle, background: "#128C4B", color: "#fff", cursor: "pointer" }}>إرسال التطابقات واتساب</a>
                            : <button type="button" disabled title={blockedReason || (sentCount > 0 ? "أُرسلت الدفعة الأولى؛ استخدم «إرسال المزيد» للدفعة التالية" : "لا توجد تطابقات لإرسالها")} style={{ ...whatsappStyle, background: "#E2E8F0", color: "#94A3B8", cursor: "not-allowed" }}>{phoneBlocked ? "الرقم محذوف نهائياً" : searchStopped ? "الإرسال موقوف لهذا البحث" : pending ? "بانتظار التأكيد" : "إرسال التطابقات واتساب"}</button>}
                          {moreUrl
                            ? <a href={moreUrl} target="_blank" rel="noopener noreferrer" onClick={() => queuePendingSend(row.anchor, moreBatch, true)} title={`يفتح واتساب بالدفعة التالية: ${moreBatch.length} تطابقات لم تُرسل بعد، ويُسجَّل الإرسال بعد تأكيدك`} style={{ ...whatsappStyle, background: "#fff", color: "#128C4B", border: "1px solid #128C4B", cursor: "pointer" }}>إرسال المزيد</a>
                            : <button type="button" disabled title={blockedReason || (sentCount === 0 ? "أرسل الدفعة الأولى أولاً" : "لا توجد تطابقات جديدة لم تُرسل بعد")} style={{ ...whatsappStyle, background: "#F8FAFC", color: "#94A3B8", border: "1px solid #E2E8F0", cursor: "not-allowed" }}>{pending ? "بانتظار التأكيد" : "إرسال المزيد"}</button>}
                          {moreRequested && !searchStopped && !phoneBlocked && <span title={moreRequested.requested_at ? "طلب المزيد في " + new Date(moreRequested.requested_at).toLocaleString("ar-SY") : undefined} style={{ background: "#FEF3C7", color: "#92400E", borderRadius: 20, padding: "5px 9px", fontSize: 10, fontWeight: 900, whiteSpace: "nowrap" }}>📩 طلب المزيد</span>}
                          <button type="button" disabled={savingOptout} onClick={() => toggleStopSearch(row.anchor)} style={optoutStyle(searchStopped, false)}>
                            {searchStopped ? "إلغاء الإيقاف" : "إيقاف لهذا البحث"}
                          </button>
                          <button type="button" disabled={savingOptout || !demandNumber} title={!demandNumber ? "رقم هاتف الطلب الرئيسي مفقود أو وهمي" : undefined} onClick={() => toggleBlockPhone(row.anchor)} style={{ ...optoutStyle(phoneBlocked, true), cursor: !demandNumber ? "not-allowed" : savingOptout ? "wait" : "pointer", opacity: !demandNumber ? .5 : savingOptout ? .6 : 1 }}>
                            {phoneBlocked ? "إلغاء حذف الرقم" : "حذف الرقم نهائياً"}
                          </button>
                        </>;
                      })()}
                      <button type="button" onClick={() => setExpandedMatchGroups(prev => ({ ...prev, [row.key]: !prev[row.key] }))} aria-expanded={!!expandedMatchGroups[row.key]} style={{ border: "1px solid #CFE3D6", background: expandedMatchGroups[row.key] ? "#E8F4F0" : "#F8FAFC", color: "#155B3A", borderRadius: 20, padding: "5px 9px", fontSize: 10, fontWeight: 900, cursor: "pointer", whiteSpace: "nowrap" }}>
                        {expandedMatchGroups[row.key] ? "− إخفاء" : "+ عرض"} {row.pairs.length} {row.pairs.length === 1 ? "تطابق" : "تطابقات"}
                      </button>
                    </div>
                  </div>
                  {demandSend && <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginBottom: 8, padding: "8px 10px", background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 10 }}>
                    <span style={{ fontSize: 11, color: "#334155", fontWeight: 900 }}>
                      {demandSend.totalSent > 0
                        ? <>📤 أُرسل {demandSend.totalSent} · بقي {demandSend.remainingCount} · آخر إرسال: {formatSentDateTime(demandSend.sentEntry.lastSentAt)}</>
                        : <>📭 لم يُرسل بعد · بقي {demandSend.remainingCount}</>}
                    </span>
                    {demandSend.pending && <span style={{ fontSize: 10, color: "#92400E", fontWeight: 900 }}>⏳ بانتظار تأكيد الإرسال</span>}
                    {demandSend.sentEntry.batches.length > 0 && <button type="button" aria-expanded={!!expandedSentLogs[demandSend.demandId]} onClick={() => setExpandedSentLogs(prev => ({ ...prev, [demandSend.demandId]: !prev[demandSend.demandId] }))} style={{ border: "1px solid #CFE3D6", background: expandedSentLogs[demandSend.demandId] ? "#E8F4F0" : "#fff", color: "#155B3A", borderRadius: 20, padding: "5px 10px", fontSize: 10, fontWeight: 900, cursor: "pointer", fontFamily: "inherit" }}>
                      {expandedSentLogs[demandSend.demandId] ? "− إخفاء سجل الإرسال" : `+ سجل الإرسال (${demandSend.sentEntry.batches.length} ${demandSend.sentEntry.batches.length === 1 ? "دفعة" : "دفعات"})`}
                    </button>}
                    {expandedSentLogs[demandSend.demandId] && <div style={{ flexBasis: "100%", display: "grid", gap: 8 }}>
                      {[...demandSend.sentEntry.batches].reverse().map((batch, batchIndex) => {
                        const batchNumber = demandSend.sentEntry.batches.length - batchIndex;
                        const titleById = new Map(demandSend.sortedPairs.map(pair => [String(pair.supply.id), listingLabel(pair.supply)]));
                        return <div key={batchNumber + "-" + (batch.sent_at || "")} style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 10, padding: 10 }}>
                          <div style={{ fontSize: 11, fontWeight: 900, color: "#173B29" }}>
                            الدفعة {batchNumber} · {formatSentDateTime(batch.sent_at)} · {batch.supplies.length} {batch.supplies.length === 1 ? "تطابق" : "تطابقات"}
                            {batch.legacy && <span style={{ color: "#94A3B8", fontWeight: 700 }}> · دفعة سابقة قبل السجل التفصيلي</span>}
                          </div>
                          <div style={{ display: "grid", gap: 4, marginTop: 7 }}>
                            {batch.supplies.map((supply, supplyIndex) => <a key={supply.id + "-" + supplyIndex} href={supply.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 11, color: "#166534", fontWeight: 800, textDecoration: "none", lineHeight: 1.7 }}>
                              {supplyIndex + 1}) {supply.title || titleById.get(supply.id) || ("إعلان رقم " + supply.id)} 🔗
                            </a>)}
                          </div>
                        </div>;
                      })}
                    </div>}
                  </div>}
                  <ListingMini item={row.anchor} />
                  {expandedMatchGroups[row.key] && <div style={{ marginTop: 10, marginRight: 12, paddingRight: 13, borderRight: "2px solid #D7E8DE", display: "grid", gap: 9 }}>
                    {row.pairs.map(pair => <div key={pair.key} style={{ position: "relative", border: "1px solid #E2E8F0", borderRadius: 11, padding: 9, background: "#FBFDFC" }}>
                      <span style={{ position: "absolute", right: -15, top: 20, width: 13, borderTop: "2px solid #D7E8DE" }} />
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", marginBottom: 6 }}>
                        <strong style={{ fontSize: 10, color: "#475569" }}>{row.grouping === "demand" ? "↳ العرض المطابق" : "↳ الطلب المطابق"}</strong>
                        <span style={{ fontSize: 10, fontWeight: 900, color: "#166534" }}>{pair.score}% توافق</span>
                      </div>
                      <ListingMini item={pair.related} />
                      <div style={{ marginTop: 7, fontSize: 10, color: "#475569", lineHeight: 1.8 }}>أسباب الترشيح: {pair.reasons.join(" · ")}</div>
                      {pair.warnings?.length > 0 && <div style={{ marginTop: 4, fontSize: 10, color: "#92400E", lineHeight: 1.7 }}>تنبيهات: {pair.warnings.join(" · ")}</div>}
                      <ReviewActions row={pair} />
                    </div>)}
                  </div>}
                </div>
              </> : <>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", marginBottom: 9 }}>
                  <strong style={{ color: "#173B29", fontSize: 12 }}>{isMatch ? "🔗 مطابقة طلب مع عرض" : "🌱 فرصة استثمارية محتملة"}</strong>
                  <span style={{ background: review?.status === "approved" ? "#DCFCE7" : review?.status === "rejected" ? "#FEE2E2" : "#F1F5F9", color: review?.status === "approved" ? "#166534" : review?.status === "rejected" ? "#991B1B" : "#475569", borderRadius: 20, padding: "4px 8px", fontSize: 10, fontWeight: 900 }}>
                    {review?.status === "approved" ? "معتمدة" : review?.status === "rejected" ? "مستبعدة" : isMatch ? (row.score != null ? row.score + "% توافق" : "اعتماد محفوظ") : "بانتظار المراجعة"}
                  </span>
                </div>
                {isMatch ? <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 8 }}>
                  <div><div style={{ fontSize: 10, color: "#64748B", marginBottom: 5 }}>الطلب</div><ListingMini item={row.demand} /></div>
                  <div><div style={{ fontSize: 10, color: "#64748B", marginBottom: 5 }}>العرض</div><ListingMini item={row.supply} /></div>
                </div> : <ListingMini item={row.item} />}
                <div style={{ marginTop: 8, fontSize: 10, color: "#475569", lineHeight: 1.8 }}>أسباب الترشيح: {row.reasons.join(" · ")}</div>
                {row.warnings?.length > 0 && <div style={{ marginTop: 5, fontSize: 10, color: "#92400E", lineHeight: 1.7 }}>تنبيهات: {row.warnings.join(" · ")}</div>}
                <ReviewActions row={row} />
              </>}
            </div>;
          })}
        </div>}
      {allRows.length > visibleLimit && <button type="button" onClick={() => setVisibleLimit(limit => limit + 50)} style={{ ...buttonStyle(false), display: "block", margin: "14px auto 0", padding: "10px 18px" }}>عرض المزيد ({allRows.length - visibleLimit} متبقية)</button>}
      <div style={{ marginTop: 14, fontSize: 10, color: "#94A3B8", lineHeight: 1.7 }}>
        قرارات المراجعة ونسخ الفرص المعتمدة تحفظ في app_settings. تبويب «معتمدة» يعرض النسخ المحفوظة مباشرة دون انتظار إعادة تحليل الإعلانات. لا يتم حذف الإعلانات أو تعديل حالتها.
      </div>
    </div>
  </div>;
}
