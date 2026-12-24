// الإعلانات التي فتحها المستخدم، حتى تبقى بطاقاتها بلون مختلف قليلاً
// فيعرف ما شاهده مما لم يشاهده بعد. تُحفظ معرّفاتها في localStorage
// فتبقى بعد إغلاق التبويب والعودة لاحقاً، بحد أقصى معقول يطرد الأقدم،
// مع نسخة في الذاكرة لتعمل حتى لو حُظر التخزين.
const STORAGE_KEY = "viewedListingIds";
const LEGACY_SESSION_KEY = "lastOpenedListingId";
const MAX_VIEWED = 1000;

let viewedIds = null;
let viewedSet = null;

function normalizeId(id) {
  if (id === null || id === undefined || id === "") return null;
  return String(id);
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(viewedIds));
  } catch {
    // عند امتلاء التخزين نحتفظ بالأحدث فقط ونحاول مرة أخرى.
    try {
      viewedIds = viewedIds.slice(0, 250);
      viewedSet = new Set(viewedIds);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(viewedIds));
    } catch {}
  }
}

function loadViewed() {
  if (viewedSet) return viewedSet;

  let stored = [];
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (Array.isArray(parsed)) stored = parsed;
  } catch {}

  const seen = new Set();
  viewedIds = [];
  for (const value of stored) {
    const id = normalizeId(value);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    viewedIds.push(id);
    if (viewedIds.length >= MAX_VIEWED) break;
  }

  // ترحيل آخر إعلان مفتوح من آلية الجلسة السابقة حتى لا يضيع تمييزه.
  try {
    const legacyId = normalizeId(sessionStorage.getItem(LEGACY_SESSION_KEY));
    if (legacyId) {
      sessionStorage.removeItem(LEGACY_SESSION_KEY);
      if (!seen.has(legacyId)) {
        viewedIds.unshift(legacyId);
        viewedIds = viewedIds.slice(0, MAX_VIEWED);
        viewedSet = new Set(viewedIds);
        persist();
        return viewedSet;
      }
    }
  } catch {}

  viewedSet = new Set(viewedIds);
  return viewedSet;
}

export function markListingViewed(id) {
  const normalized = normalizeId(id);
  if (!normalized) return;

  loadViewed();
  // الأحدث أولاً، فيطرد الحد الأقصى أقدم المشاهدات لا أحدثها.
  viewedIds = [normalized, ...viewedIds.filter((value) => value !== normalized)]
    .slice(0, MAX_VIEWED);
  viewedSet = new Set(viewedIds);
  persist();
}

export function isListingViewed(id) {
  const normalized = normalizeId(id);
  if (!normalized) return false;
  return loadViewed().has(normalized);
}
