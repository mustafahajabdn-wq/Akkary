import { createHmac, timingSafeEqual } from "node:crypto";
import { ensureAdminEnv } from "./adminUtils.js";

// رمز رابط خيارات التطابقات مشتق خادمياً بـHMAC من مفتاح service_role،
// فلا يُحفظ في قاعدة البيانات أصلاً: الزوار يجلبون كل app_settings،
// وأي رمز محفوظ فيها مكشوف. التحقق إعادة اشتقاق ومقارنة ثابتة الزمن.
export function tokenForDemand(demandId) {
  const { SUPABASE_SERVICE_ROLE_KEY } = ensureAdminEnv();
  return createHmac("sha256", SUPABASE_SERVICE_ROLE_KEY)
    .update("match-action:" + String(demandId))
    .digest("hex")
    .slice(0, 48);
}

export function isValidDemandToken(demandId, given) {
  if (typeof given !== "string" || given.length < 32) return false;
  const expected = Buffer.from(tokenForDemand(demandId));
  const actual = Buffer.from(given);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
