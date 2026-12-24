import { readJsonBody, requireAdminUser, sendJson } from "./_lib/adminUtils.js";
import { tokenForDemand } from "./_lib/matchToken.js";

// يسلّم رموز روابط خيارات التطابقات للإدارة فقط، لتضمينها في رسالة الواتساب.
export default async function handler(req, res) {
  try {
    if (req.method !== "POST") return sendJson(res, 405, { error: "Method not allowed" });
    await requireAdminUser(req);
    const body = await readJsonBody(req);
    const ids = [...new Set((Array.isArray(body?.demand_ids) ? body.demand_ids : [])
      .map(String).filter(id => /^\d+$/.test(id)))].slice(0, 500);
    const tokens = {};
    ids.forEach(id => { tokens[id] = tokenForDemand(id); });
    return sendJson(res, 200, { tokens });
  } catch (error) {
    return sendJson(res, error?.status || 500, { error: error?.message || "Unable to issue match tokens" });
  }
}
