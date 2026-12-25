// إعادة تصدير الألوان من tokens — اختصار C يُستخدم في كل الواجهة
import { COLORS, DARK_COLORS } from "../styles/tokens.js";

export const C = COLORS;
export const DARK_C = DARK_COLORS;

export const LISTING_TYPE_COLORS = {
  sell: {
    key: "sell",
    label: "للبيع",
    color: "#1A4A2E",
    bg: "#E8F4F0",
    border: "#1A4A2E",
    icon: "🏷️"
  },
  rent: {
    key: "rent",
    label: "للإيجار",
    color: "#2C5F8A",
    bg: "#EFF6FF",
    border: "#2C5F8A",
    icon: "🔑"
  },
  lease: {
    key: "lease",
    label: "تأجير",
    color: "#2C5F8A",
    bg: "#EFF6FF",
    border: "#2C5F8A",
    icon: "🔑"
  },
  want_buy: {
    key: "want_buy",
    label: "مطلوب شراء",
    color: "#C8952A",
    bg: "#FEF3C7",
    border: "#C8952A",
    icon: "🔍"
  },
  want_rent: {
    key: "want_rent",
    label: "مطلوب للإيجار",
    color: "#7A3E1D",
    bg: "#FFF3EA",
    border: "#7A3E1D",
    icon: "🔍"
  }
};

export function getListingTypeKey(value) {
  if (value === "للبيع" || value === "sell") return "sell";
  if (value === "للإيجار" || value === "rent") return "rent";
  if (value === "lease" || value === "تأجير") return "lease";
  if (value === "want_buy" || value === "مطلوب شراء") return "want_buy";
  if (value === "want_rent" || value === "مطلوب للإيجار" || value === "مطلوب إيجار") return "want_rent";
  return "sell";
}

const LISTING_TYPE_DARK = {
  sell: { color: "#6FB98C", bg: "rgba(111,185,140,0.14)", border: "#6FB98C", strong: "#35734E" },
  rent: { color: "#8AB6D9", bg: "rgba(138,182,217,0.14)", border: "#8AB6D9", strong: "#3D6E96" },
  lease: { color: "#8AB6D9", bg: "rgba(138,182,217,0.14)", border: "#8AB6D9", strong: "#3D6E96" },
  want_buy: { color: "#D8B56A", bg: "rgba(216,181,106,0.14)", border: "#D8B56A", strong: "#8F6B1F" },
  want_rent: { color: "#D9A07A", bg: "rgba(217,160,122,0.14)", border: "#D9A07A", strong: "#96582F" },
};

export function getListingTypeStyle(value, palette) {
  const key = getListingTypeKey(value);
  const base = LISTING_TYPE_COLORS[key] || LISTING_TYPE_COLORS.sell;
  return palette?.isDark ? { ...base, ...LISTING_TYPE_DARK[key] } : { ...base, strong: base.color };
}

export function getListingTypeLabel(value) {
  return getListingTypeStyle(value).label;
}

export function getListingTypeColor(value) {
  return getListingTypeStyle(value).color;
}
