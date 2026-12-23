// أدوات وقت بسيطة
const HR = 3600000;

export const nowMs = () => Date.now();

export const timeAgo = (ms) => {
  const d = Date.now() - ms;
  if (d < 60000) return "الآن";
  if (d < HR) return Math.floor(d / 60000) + " دقيقة";
  return Math.floor(d / HR) + " ساعة";
};

// صيغة موحدة لـ«منذ» من تاريخ: مختصرة (د/س) افتراضياً أو كاملة (دقيقة/ساعة).
export function formatTimeAgo(date, { long = false } = {}) {
  if (!date) return "";
  const minutes = Math.floor((Date.now() - new Date(date).getTime()) / 60000);
  if (minutes < 60) return long ? `${minutes} دقيقة` : `${minutes} د`;
  if (minutes < 1440) return long ? `${Math.floor(minutes / 60)} ساعة` : `${Math.floor(minutes / 60)} س`;
  return `${Math.floor(minutes / 1440)} يوم`;
}

export function formatListingTimeAgo(createdAt) {
  if (!createdAt) return "";

  const createdMs = new Date(createdAt).getTime();
  if (!Number.isFinite(createdMs)) return "";

  const diff = Math.max(0, Date.now() - createdMs);
  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;
  const month = 30 * day;
  const year = 365 * day;

  if (diff < minute) return "الآن";
  if (diff < hour) return `منذ ${Math.floor(diff / minute)} د`;
  if (diff < day) return `منذ ${Math.floor(diff / hour)} س`;
  if (diff < month) return `منذ ${Math.floor(diff / day)} يوم`;
  if (diff < year) return `منذ ${Math.floor(diff / month)} شهر`;
  return `منذ ${Math.floor(diff / year)} سنة`;
}
