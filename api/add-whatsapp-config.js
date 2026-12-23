import { FALLBACK_WA, fetchWhatsappOffer } from "./_lib/whatsappOffer.js";

export default async function handler(req, res) {
  const whatsapp_offer = await fetchWhatsappOffer("", "add-whatsapp-config");

  res.statusCode = 200;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.end(JSON.stringify({ whatsapp_offer: whatsapp_offer || FALLBACK_WA }));
}
