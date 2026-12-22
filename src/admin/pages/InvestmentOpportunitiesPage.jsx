import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, Navigate } from "react-router-dom";
import { adminGet, adminPost } from "../services/adminApi.js";
import { BackButton } from "../../shared/components/common/BackButton.jsx";
import { C } from "../../shared/constants/colors.js";
import { S } from "../../shared/styles/primitives.js";

const PAGE_SIZE = 1000;
const REVIEW_PREFIX = "investment_review_";
const STOP_WORDS = new Set(["في", "من", "على", "الى", "إلى", "عن", "مع", "لل", "ال", "مطلوب", "ابحث", "عن", "عقار", "عقارات", "عندي", "لدينا"]);
const DEMAND_WORDS = ["مطلوب", "طلب شراء", "طلب استئجار", "ابحث عن", "نبحث عن", "للبحث عن", "شراء عقار", "استئجار", "مطلوب شراء", "مطلوب للايجار"];
const SUPPLY_WORDS = ["للبيع", "للإيجار", "للايجار", "معروض", "متوفر", "للبيع", "للتأجير"];
const ASSET_WORDS = ["أرض", "ارض", "مزرعة", "مستودع", "هنغار", "مصنع", "محل", "تجاري", "فندق", "مشروع", "بناء", "مبنى", "معمل", "مكتب", "مخزن", "ورشة"];

function norm(value) {
  return String(value ?? "").toLowerCase().replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
    .replace(/ؤ/g, "و").replace(/ئ/g, "ي")
    .replace(/[^\u0600-\u06FFa-z0-9.]+/g, " ").trim();
}
function words(value) {
  return norm(value).split(/\s+/).filter(word => word.length > 1 && !STOP_WORDS.has(word));
}
function textOf(item) {
  return norm([item.title, item.category, item.type, item.city, item.district].filter(Boolean).join(" "));
}
function includesAny(text, list) {
  return list.some(word => text.includes(norm(word)));
}
function parseJsonValue(value) {
  if (value && typeof value === "object") return value;
  if (typeof value !== "string" || !value.trim()) return null;
  try { return JSON.parse(value); } catch { return null; }
}

function safeObject(value) {
  if (value && typeof value === "object" && !Array.isArray(value)) return value;
  if (typeof value === "string") {
    try { const parsed = JSON.parse(value); return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {}; }
    catch { return {}; }
  }
  return {};
}
function numeric(value) {
  if (value == null || value === "") return null;
  const raw = String(value).replace(/[٬,،]/g, "").replace(/[^0-9.]/g, "");
  const number = Number(raw);
  return Number.isFinite(number) && number > 0 ? number : null;
}
function amountOf(item) {
  return numeric(item.price ?? safeObject(item.extra_fields).price ?? safeObject(item.extra_fields).budget);
}
function areaOf(item) {
  const extra = safeObject(item.extra_fields);
  return numeric(item.total_area ?? item.area ?? item.land_area ?? extra.total_area ?? extra.area ?? extra.land_area ?? extra.space);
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
function transactionOf(item) {
  const type = norm(item.type);
  if (["want_rent", "rent", "lease", "للايجار", "تاجير"].includes(type)) return "rent";
  if (["want_buy", "sell", "للبيع"].includes(type)) return "sale";
  const text = textOf(item);
  if (includesAny(text, ["ايجار", "استئجار", "للايجار", "للتأجير", "تاجير"])) return "rent";
  if (includesAny(text, ["للبيع", "بيع", "شراء"])) return "sale";
  return "unknown";
}
function categoryTokens(item) {
  return new Set(words([item.category, item.type, item.title].join(" ")).filter(w => w.length > 2));
}
function listingLabel(item) {
  return item.title || item.category || item.type || "إعلان بدون عنوان";
}
function listingLocation(item) {
  return [item.city, item.district].filter(Boolean).join(" · ") || "الموقع غير محدد";
}
function listingKey(kind, ids) {
  const clean = ids.map(String).sort((a, b) => a.localeCompare(b, "en"));
  return REVIEW_PREFIX + kind + "_" + clean.join("_");
}
// تصنيف نوع الأصل العقاري بشكل مستقل عن نوع العملية (بيع/إيجار).
// لا ننشئ مطابقة تلقائية إذا كان النوع مجهولاً أو ملتبساً.
const ASSET_TYPE_GROUPS = [
  ["residential", ["منزل", "منازل", "بيت", "بيوت", "دار", "شقة", "شقق", "فيلا", "فلل", "قصر", "استديو", "استوديو", "سكني", "سكن"]],
  ["shop", ["محل", "محلات", "متجر", "متاجر", "دكان", "دكاكين", "تجاري", "معرض", "معارض"]],
  ["office", ["مكتب", "مكاتب", "عيادة", "عيادات", "مقر اداري"]],
  ["warehouse", ["مستودع", "مستودعات", "مخزن", "مخازن", "هنغار", "هناغر"]],
  ["land", ["ارض", "اراضي", "قطعة ارض", "ارض زراعية", "ارض سكنية"]],
  ["farm", ["مزرعة", "مزارع", "استراحة زراعية"]],
  ["industrial", ["مصنع", "مصانع", "معمل", "معامل", "ورشة", "ورش", "صناعي"]],
  ["building", ["بناء", "مبنى", "عمارة", "ابراج", "برج"]],
  ["hotel", ["فندق", "فنادق", "شاليه", "شاليهات", "منتجع", "منتجعات"]],
];

function assetTypeFromText(value) {
  const text = norm(value);
  const matches = new Set();
  for (const [group, terms] of ASSET_TYPE_GROUPS) {
    if (terms.some(term => text.includes(norm(term)))) matches.add(group);
  }
  return matches.size === 1 ? [...matches][0] : matches.size > 1 ? "ambiguous" : null;
}

function assetTypeOf(item) {
  const extra = safeObject(item.extra_fields);
  const explicit = assetTypeFromText([
    item.category, item.property_type, item.asset_type,
    extra.category, extra.property_type, extra.asset_type,
  ].filter(Boolean).join(" "));
  const title = assetTypeFromText(item.title);

  if (explicit === "ambiguous" || title === "ambiguous") return null;
  if (explicit && title && explicit !== title) return null;
  return explicit || title;
}

function matchScore(demand, supply) {
  const assetA = assetTypeOf(demand);
  const assetB = assetTypeOf(supply);
  if (!assetA || !assetB || assetA !== assetB) return null;

  const reasons = [];
  let score = 0;
  const warnings = [];
  const cityA = norm(demand.city);
  const cityB = norm(supply.city);
  const districtA = norm(demand.district);
  const districtB = norm(supply.district);

  if (cityA && cityB) {
    if (cityA !== cityB) return null;
    score += 30;
    reasons.push("المدينة متطابقة");
  } else warnings.push("المدينة غير مكتملة في أحد الإعلانين");

  if (districtA && districtB) {
    if (districtA === districtB) { score += 15; reasons.push("المنطقة/الحي متطابق"); }
    else warnings.push("المنطقة مختلفة؛ يلزم التأكد من نطاق الطلب");
  }

  const categoryA = categoryTokens(demand);
  const categoryB = categoryTokens(supply);
  const overlap = [...categoryA].filter(token => categoryB.has(token));
  const union = new Set([...categoryA, ...categoryB]);
  const categoryRatio = union.size ? overlap.length / union.size : 0;
  if (categoryRatio >= 0.45) {
    score += Math.round(25 * categoryRatio);
    reasons.push("تقارب نوع العقار: " + overlap.slice(0, 4).join("، "));
  } else if (categoryA.size && categoryB.size) {
    warnings.push("نوع العقار غير متطابق بما يكفي");
  }

  const demandArea = areaOf(demand);
  const supplyArea = areaOf(supply);
  if (demandArea && supplyArea) {
    const ratio = Math.min(demandArea, supplyArea) / Math.max(demandArea, supplyArea);
    if (ratio < 0.4) return null;
    score += ratio >= 0.8 ? 15 : 8;
    reasons.push("المساحة متقاربة (" + Math.round(ratio * 100) + "%)");
  }

  const demandPrice = amountOf(demand);
  const supplyPrice = amountOf(supply);
  if (demandPrice && supplyPrice) {
    const ratio = Math.min(demandPrice, supplyPrice) / Math.max(demandPrice, supplyPrice);
    if (ratio < 0.35) return null;
    score += ratio >= 0.8 ? 15 : 7;
    reasons.push("السعر/الميزانية متقاربان");
    if (demand.currency && supply.currency && norm(demand.currency) !== norm(supply.currency)) warnings.push("العملتان مختلفتان");
  }

  const demandTransaction = transactionOf(demand);
  const supplyTransaction = transactionOf(supply);
  if (demandTransaction !== "unknown" && supplyTransaction !== "unknown") {
    if (demandTransaction !== supplyTransaction) return null;
    score += 15;
    reasons.push(demandTransaction === "rent" ? "الطلب والعرض للإيجار" : "الطلب والعرض للبيع");
  } else warnings.push("نوع العملية غير واضح في أحد الإعلانين");

  if (score < 55 || !cityA || !cityB || categoryRatio < 0.25) return null;
  return { score: Math.min(99, score), reasons, warnings };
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

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      // Load saved decisions and approved snapshots first, so the default tab
      // does not wait for a full listings scan or a fresh matching pass.
      const reviewRows = await adminGet("/rest/v1/app_settings?select=key,value&key=like.investment_*", []);
      const reviewMap = {};
      let savedSnapshot = [];
      (Array.isArray(reviewRows) ? reviewRows : []).forEach(row => {
        const parsedValue = parseJsonValue(row?.value);
        if (row?.key === "investment_approved_snapshot_v1" && Array.isArray(parsedValue?.rows)) {
          savedSnapshot = parsedValue.rows;
        } else if (row?.key?.startsWith(REVIEW_PREFIX) && parsedValue && typeof parsedValue === "object") {
          reviewMap[row.key] = parsedValue;
        }
      });
      setReviews(reviewMap);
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
            return <div key={row.key} style={{ background: "#fff", border: "1px solid #DDE8E1", borderRadius: 14, padding: 12 }}>
              {isGroup ? <>
                <div style={{ borderRight: "3px solid #16A34A", paddingRight: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", marginBottom: 8 }}>
                    <strong style={{ color: "#173B29", fontSize: 12 }}>{row.grouping === "demand" ? "🔎 الطلب الرئيسي" : "🏠 العرض الرئيسي"}</strong>
                    <button type="button" onClick={() => setExpandedMatchGroups(prev => ({ ...prev, [row.key]: !prev[row.key] }))} aria-expanded={!!expandedMatchGroups[row.key]} style={{ border: "1px solid #CFE3D6", background: expandedMatchGroups[row.key] ? "#E8F4F0" : "#F8FAFC", color: "#155B3A", borderRadius: 20, padding: "5px 9px", fontSize: 10, fontWeight: 900, cursor: "pointer", whiteSpace: "nowrap" }}>
                      {expandedMatchGroups[row.key] ? "− إخفاء" : "+ عرض"} {row.pairs.length} {row.pairs.length === 1 ? "تطابق" : "تطابقات"}
                    </button>
                  </div>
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
