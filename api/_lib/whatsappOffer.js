// منطق مشترك لنقطتي add-whatsapp وadd-whatsapp-config.
export const FALLBACK_WA = "963000000000";

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY;

export function cleanPhone(value = "") {
  return String(value || "").replace(/[^0-9]/g, "");
}

export async function fetchWhatsappOffer(fallback = FALLBACK_WA, label = "add-whatsapp") {
  if (!SUPABASE_URL || !SUPABASE_KEY) return fallback;

  try {
    const endpoint = `${SUPABASE_URL}/rest/v1/app_settings?select=value&key=eq.whatsapp_offer&limit=1`;
    const response = await fetch(endpoint, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        Accept: "application/json",
      },
    });

    if (!response.ok) return fallback;

    const rows = await response.json();
    const value = rows?.[0]?.value;
    const clean = cleanPhone(
      typeof value === "string" || typeof value === "number"
        ? value
        : JSON.stringify(value || "")
    );

    return clean || fallback;
  } catch (error) {
    console.warn(`[${label}] failed to load whatsapp_offer:`, error);
    return fallback;
  }
}
