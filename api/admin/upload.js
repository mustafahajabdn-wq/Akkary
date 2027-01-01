import {
  buildAdminHeaders, buildSupabaseUrl, ensureAdminEnv, getBearerToken,
  readJsonBody, requireAdminUser, sendJson,
} from "../_lib/adminUtils.js";
import { convertHeicBufferToJpeg, isHeicBuffer } from "../_lib/heicConvert.js";

const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const SAFE_UPLOAD_PATH = /^[\w./-]+$/;

function assertUploadPath(path) {
  if (!path || typeof path !== "string") {
    const error = new Error("Missing upload path");
    error.status = 400;
    throw error;
  }
  if (path.startsWith("/") || path.includes("..") || path.includes("//") || path.includes("\\")) {
    const error = new Error("Unsafe upload path");
    error.status = 400;
    throw error;
  }
  if (!SAFE_UPLOAD_PATH.test(path)) {
    const error = new Error("Upload path contains unsupported characters");
    error.status = 400;
    throw error;
  }
}

function assertImageMimeType(mimeType) {
  if (!String(mimeType || "").startsWith("image/")) {
    const error = new Error("Only image uploads are allowed");
    error.status = 415;
    throw error;
  }
}


// ── تحويل HEIC على الخادم (?action=convert-heic) ──────────────
// طبقة أخيرة عندما يفشل تحويل المتصفح على هاتف المستخدم. أي مستخدم
// مسجل (لا إدارة فقط) برمز جلسة متحقق منه لدى Supabase نفسه.
// صغير: base64 مباشرة. كبير: مسار تخزين مؤقت داخل مجلد المستخدم،
// يُحذف الأصل بعد التحويل وتُرفع JPEG مكانه ليجلبها العميل.
const MAX_CONVERT_DIRECT_BYTES = 3200000;
const MAX_CONVERT_STORAGE_BYTES = 25 * 1024 * 1024;

async function requireSessionUser(req) {
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = ensureAdminEnv({ requireAnon: true });
  const token = getBearerToken(req);
  if (!token) {
    const error = new Error("Missing user authorization token");
    error.status = 401;
    throw error;
  }
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const error = new Error("Invalid user session");
    error.status = 401;
    throw error;
  }
  const user = await res.json().catch(() => null);
  if (!user?.id) {
    const error = new Error("Invalid user session");
    error.status = 401;
    throw error;
  }
  return user;
}

async function handleConvertHeic(req, res) {
  const user = await requireSessionUser(req);
  const { base64, storagePath } = await readJsonBody(req);

  if (base64) {
    const buffer = Buffer.from(base64, "base64");
    if (!buffer.length || buffer.length > MAX_CONVERT_DIRECT_BYTES) {
      return sendJson(res, 413, { ok: false, error: "HEIC file too large for direct convert" });
    }
    if (!isHeicBuffer(buffer)) {
      return sendJson(res, 415, { ok: false, error: "Not a HEIC/HEIF file" });
    }
    const jpeg = await convertHeicBufferToJpeg(buffer);
    return sendJson(res, 200, { ok: true, base64: jpeg.toString("base64") });
  }

  if (storagePath) {
    assertUploadPath(storagePath);
    if (!storagePath.startsWith(`${user.id}/`) ||
        !/\.(heic|heif|hif)$/i.test(storagePath)) {
      return sendJson(res, 403, { ok: false, error: "Storage path not allowed" });
    }
    const download = await fetch(
      buildSupabaseUrl(`/storage/v1/object/listing-images/${storagePath}`),
      { headers: buildAdminHeaders() });
    if (!download.ok) {
      return sendJson(res, download.status, { ok: false, error: "Temp HEIC download failed" });
    }
    const buffer = Buffer.from(await download.arrayBuffer());
    if (!buffer.length || buffer.length > MAX_CONVERT_STORAGE_BYTES) {
      return sendJson(res, 413, { ok: false, error: "HEIC file too large" });
    }
    if (!isHeicBuffer(buffer)) {
      return sendJson(res, 415, { ok: false, error: "Not a HEIC/HEIF file" });
    }
    const jpeg = await convertHeicBufferToJpeg(buffer);
    const jpegPath = storagePath.replace(/\.(heic|heif|hif)$/i, ".jpg");
    const upload = await fetch(
      buildSupabaseUrl(`/storage/v1/object/listing-images/${jpegPath}`),
      {
        method: "POST",
        headers: buildAdminHeaders({
          "Content-Type": "image/jpeg", "x-upsert": "true",
        }),
        body: jpeg,
      });
    if (!upload.ok) {
      return sendJson(res, upload.status, { ok: false, error: "Converted JPEG upload failed" });
    }
    // الأصل ببيانات موقعه لا يبقى منشوراً بعد التحويل.
    await fetch(buildSupabaseUrl(`/storage/v1/object/listing-images/${storagePath}`), {
      method: "DELETE", headers: buildAdminHeaders(),
    }).catch(() => {});
    return sendJson(res, 200, {
      ok: true,
      path: jpegPath,
      publicUrl: buildSupabaseUrl(`/storage/v1/object/public/listing-images/${jpegPath}`),
    });
  }

  return sendJson(res, 400, { ok: false, error: "Missing HEIC data" });
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, 405, { ok: false, error: "Method Not Allowed" });
  }

  try {
    const action = new URL(req.url || "", "http://localhost").searchParams.get("action");
    if (action === "convert-heic") {
      return await handleConvertHeic(req, res);
    }
    await requireAdminUser(req);

    const { path, mimeType = "application/octet-stream", base64 } = await readJsonBody(req);
    if (!base64) {
      return sendJson(res, 400, { ok: false, error: "Missing file data" });
    }

    assertUploadPath(path);
    assertImageMimeType(mimeType);

    const buffer = Buffer.from(base64, "base64");
    if (!buffer.length || buffer.length > MAX_UPLOAD_BYTES) {
      return sendJson(res, 413, { ok: false, error: "Upload file is empty or too large" });
    }

    const upstream = await fetch(buildSupabaseUrl(`/storage/v1/object/listing-images/${path}`), {
      method: "POST",
      headers: buildAdminHeaders({
        "Content-Type": mimeType,
        "x-upsert": "true",
      }),
      body: buffer,
    });

    if (!upstream.ok) {
      const text = await upstream.text().catch(() => "");
      return sendJson(res, upstream.status, {
        ok: false,
        error: text || upstream.statusText || "Upload failed",
      });
    }

    return sendJson(res, 200, {
      ok: true,
      publicUrl: buildSupabaseUrl(`/storage/v1/object/public/listing-images/${path}`),
    });
  } catch (error) {
    return sendJson(res, error.status || 500, {
      ok: false,
      error: error.message || "Unexpected upload error",
    });
  }
}
