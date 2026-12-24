// آخر إعلان فتحه المستخدم في هذه الجلسة، حتى تتميّز بطاقته عند الرجوع
// إلى القائمة فيعرف ما فتح. يُحفظ في sessionStorage فيبقى طوال الجلسة
// ويزول بإغلاق التبويب، مع نسخة في الذاكرة ليعمل حتى لو حُظر التخزين.
const STORAGE_KEY = "lastOpenedListingId";

let lastOpenedId = null;

export function setLastOpenedListingId(id) {
  if (id === null || id === undefined || id === "") return;
  lastOpenedId = String(id);
  try {
    sessionStorage.setItem(STORAGE_KEY, lastOpenedId);
  } catch {}
}

export function getLastOpenedListingId() {
  if (lastOpenedId) return lastOpenedId;
  try {
    lastOpenedId = sessionStorage.getItem(STORAGE_KEY) || null;
  } catch {}
  return lastOpenedId;
}

export function isLastOpenedListing(id) {
  if (id === null || id === undefined || id === "") return false;
  return getLastOpenedListingId() === String(id);
}
