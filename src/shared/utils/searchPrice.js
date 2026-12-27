// استخراج السعر من نص بحث حر: نطاق أو حد أو سعر دقيق.
// منطق نقي بلا جلب بيانات، حتى يُختبر وحده (scripts/test-search-price.mjs).
// صفحة البحث تمرّر النص بعد حذف عبارات المساحة، حتى لا تُقرأ المساحة سعراً.

import { norm } from "./wantMatching.js";

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

// تطبيع يطابق ما تتوقعه الأنماط أدناه: أرقام عربية إلى لاتينية،
// فواصل الآلاف تُحذف، والفاصلة العشرية تبقى نقطة حتى لا تصبح 1,5 مليون = 5 ملايين.
function fold(text = "") {
  let x = String(text).replace(/[٠-٩]/g, d => String(ARABIC_DIGITS.indexOf(d)));
  x = x.replace(/(\d),(?=\d{3}(?:\D|$))/g, "$1").replace(/(\d),(?=\d{3}(?:\D|$))/g, "$1");
  x = x.replace(/(\d)[.,](\d)/g, "$1.$2");
  return norm(x).replace(/\.(?=\s|$)/g, " ").replace(/\s+/g, " ").trim();
}

function priceUnitMultiplier(token = "") {
  const n = fold(token);
  if (/(?:مليار|مليارات)(?=$|\s)/.test(n)) return 1_000_000_000;
  if (/(?:مليون|ملايين)(?=$|\s)/.test(n) || /\dم$/.test(n) || /(?:^|\s)م$/.test(n)) return 1_000_000;
  if (/(?:الف|k|ك)(?=$|\s)/.test(n)) return 1000;
  return 1;
}

function parseNumberWithUnit(token, inheritedMultiplier = 1) {
  const n = fold(token);
  const m = n.match(/(\d+(?:\.\d+)?)/);
  if (!m) return null;
  const value = +m[1];
  const multiplier = priceUnitMultiplier(n);
  // رقم مكتوب كاملاً مع وحدة مكررة لا يُضرب: «25000 الف» = 25,000 لا 25 مليوناً،
  // و«5000000 مليون» تبقى كما هي. الرقم الأصغر من وحدته يُضرب كالمعتاد: «25 الف».
  if (multiplier !== 1) return value >= multiplier ? value : value * multiplier;
  if (inheritedMultiplier !== 1) {
    return value >= inheritedMultiplier ? value : value * inheritedMultiplier;
  }
  return value >= 1000 ? value : null;
}

const EMPTY = { min: null, max: null, exact: null, minExclusive: false, maxExclusive: false };

// يعيد { min, max, exact, minExclusive, maxExclusive } — null يعني غير محدد.
export function extractSearchPrice(text) {
  // أرقام الهاتف والأسهم والسنوات ليست أسعاراً.
  // الهاتف كلمة كاملة تبدأ بصفر، حتى لا تُؤكل أصفار سعر مثل 30000 فيبقى 3.
  const n = fold(text)
    .replace(/(?:^|\s)0\d{3,}(?=$|\s)/g, " ")
    .replace(/\d+(?:\.\d+)?\s*(?:سهم|اسهم)(?=$|\s)/g, " ")
    .replace(/(?:^|\s)(?:19|20)\d{2}(?=$|\s)/g, " ");
  const token = "([0-9]+(?:\\.[0-9]+)?\\s*(?:مليار|مليارات|مليون|ملايين|الف|k|ك|م)?)";
  let m = n.match(new RegExp(`بين\\s*${token}\\s*(?:و|الى|حتى)\\s*${token}`));
  if (m) {
    const minMultiplier = priceUnitMultiplier(m[1]);
    const maxMultiplier = priceUnitMultiplier(m[2]);
    return {
      min: parseNumberWithUnit(m[1], maxMultiplier),
      max: parseNumberWithUnit(m[2], minMultiplier),
      exact: null, minExclusive: false, maxExclusive: false
    };
  }
  const lower = n.match(new RegExp(`(اكثر من|فوق|على الاقل)\\s*${token}`));
  const upper = n.match(new RegExp(`(اقل من|تحت|حتى)\\s*${token}`));
  if (lower || upper) return {
    min: lower ? parseNumberWithUnit(lower[2]) : null,
    max: upper ? parseNumberWithUnit(upper[2]) : null,
    exact: null,
    minExclusive: !!lower && lower[1] !== "على الاقل",
    maxExclusive: !!upper && upper[1] !== "حتى"
  };
  // «بحدود/حوالي/تقريباً/نحو X» ميزانية تقريبية لا مساواة تامة:
  // نطاق ±20% حول X، فيدخل الأقرب لنية المشتري دون إغراقه بكل ما هو أرخص بكثير.
  const approx =
    n.match(new RegExp(`(?:بحدود|حدود|حوالي|تقريبا|نحو|قرابه)\\s*(?:ال)?\\s*${token}`)) ||
    n.match(new RegExp(`${token}\\s*(?:تقريبا|حوالي)(?=$|\\s)`));
  if (approx) {
    // سعر صغير بلا وحدة («بحدود 500» إيجاراً) مقصود كما هو رغم أنه دون 1000.
    const value = parseNumberWithUnit(approx[1]) ?? Number(approx[1].match(/\d+(?:\.\d+)?/)?.[0]);
    if (Number.isFinite(value) && value > 0) {
      return {
        min: Math.round(value * 0.8),
        max: Math.round(value * 1.2),
        exact: null, minExclusive: false, maxExclusive: false
      };
    }
  }
  const withUnit = n.match(new RegExp(token));
  if (withUnit && priceUnitMultiplier(withUnit[1]) !== 1) {
    return { min: null, max: null, exact: parseNumberWithUnit(withUnit[1]), minExclusive: false, maxExclusive: false };
  }
  const plain = n.match(/\d{4,}(?:\.\d+)?/);
  return { ...EMPTY, exact: plain ? +plain[0] : null };
}
