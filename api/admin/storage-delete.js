import { createClient } from "@supabase/supabase-js";
import {
  ensureAdminEnv,
  readJsonBody,
  requireAdminUser,
  sendJson
} from "../_lib/adminUtils.js";

const ALLOWED_BUCKETS = new Set(["listing-images"]);
const SAFE_STORAGE_PATH = /^[\w./-]+$/;
const MAX_DELETE_PER_REQUEST = 300;

function cleanPaths(paths = []) {
  return [
    ...new Set(
      (Array.isArray(paths) ? paths : [])
        .map(path => String(path || "").trim().replace(/^\/+/, ""))
        .filter(Boolean)
        .filter(path => !path.includes(".."))
        .filter(path => !path.includes("\\"))
        .filter(path => SAFE_STORAGE_PATH.test(path))
    )
  ];
}

function chunk(arr, size) {
  const out = [];

  for (let i = 0; i < arr.length; i += size) {
    out.push(arr.slice(i, i + size));
  }

  return out;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, 405, {
      ok: false,
      error: "Method Not Allowed"
    });
  }

  try {
    const admin = await requireAdminUser(req);

    const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = ensureAdminEnv();

    const body = await readJsonBody(req);
    const {
      bucket = "listing-images",
      paths = []
    } = body || {};

    // حذف صورة ملف مستخدم (شخصية/غلاف): مدير كامل فقط، يمسح
    // حقل profiles وملف التخزين إن كان في bucketنا تحت profiles/{id}/.
    if (body?.action === "delete_profile_image") {
      if (admin.role !== "admin") {
        return sendJson(res, 403, { ok: false, error: "للمدير الكامل فقط" });
      }
      const userId = String(body.userId || "").trim();
      const kind = body.kind === "cover" ? "cover" : body.kind === "avatar" ? "avatar" : "";
      if (!userId || !kind) {
        return sendJson(res, 400, { ok: false, error: "userId/kind مطلوبان" });
      }
      const field = kind === "avatar" ? "avatar_url" : "cover_url";
      const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false }
      });
      const { data: profile, error: fetchError } = await supabase
        .from("profiles").select(field).eq("id", userId).maybeSingle();
      if (fetchError) throw fetchError;
      if (!profile) return sendJson(res, 404, { ok: false, error: "المستخدم غير موجود" });
      const oldUrl = profile[field] || "";
      if (!oldUrl) return sendJson(res, 200, { ok: true, deleted: false, reason: "no_image", kind });
      const { error: updateError } = await supabase
        .from("profiles").update({ [field]: null }).eq("id", userId);
      if (updateError) throw updateError;
      let storageRemoved = false;
      const marker = "/storage/v1/object/public/listing-images/";
      const idx = oldUrl.indexOf(marker);
      if (idx >= 0) {
        const path = decodeURIComponent(oldUrl.slice(idx + marker.length).split("?")[0]);
        if (path.startsWith(`profiles/${userId}/`) && SAFE_STORAGE_PATH.test(path) && !path.includes("..")) {
          const { error: removeError } = await supabase.storage.from("listing-images").remove([path]);
          storageRemoved = !removeError;
        }
      }
      return sendJson(res, 200, { ok: true, deleted: true, kind, storageRemoved });
    }

    if (!ALLOWED_BUCKETS.has(bucket)) {
      return sendJson(res, 400, {
        ok: false,
        error: "Bucket is not allowed"
      });
    }

    const clean = cleanPaths(paths);

    if (!clean.length) {
      return sendJson(res, 200, {
        ok: true,
        bucket,
        removed: 0,
        paths: []
      });
    }

    if (clean.length > MAX_DELETE_PER_REQUEST) {
      return sendJson(res, 413, {
        ok: false,
        error: `Too many files. Max is ${MAX_DELETE_PER_REQUEST} per request`
      });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });

    const removed = [];

    for (const batch of chunk(clean, 100)) {
      const { data, error } = await supabase
        .storage
        .from(bucket)
        .remove(batch);

      if (error) throw error;

      removed.push(...(Array.isArray(data) ? data : batch.map(name => ({ name }))));
    }

    return sendJson(res, 200, {
      ok: true,
      bucket,
      removed: removed.length,
      paths: clean,
      data: removed
    });
  } catch (error) {
    return sendJson(res, error.status || 500, {
      ok: false,
      error: error.message || "Unexpected storage delete error"
    });
  }
}
