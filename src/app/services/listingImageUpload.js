// معالجة ورفع صور الإعلان بشكل موثوق:
// - إعادة ترميز دائمة إلى JPEG: تنزع EXIF وإحداثيات GPS وتضغط الصورة
//   دون أي علامة مائية. لا يُرفع الملف الأصلي أبداً، حتى لو كان أصغر.
// - يبدأ الرفع فور تجهيز كل صورة وقبل إنشاء الإعلان، فيكون النشر إرفاقاً فقط.
// - رفع REST بـ XHR لتقدّم حقيقي لكل صورة، مع إعادة محاولة تلقائية
//   عند انقطاع الشبكة وانتظار عودة الاتصال، وتوازٍ محدود.
// - مسارات حتمية: إعادة رفع الصورة نفسها تكتب فوق ملفها لا تنشئ يتيماً.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "../../shared/utils/env.js";
import { uploadToListingImages, removeListingImagePaths } from "./mediaService.js";
import { getSupabase } from "../../shared/services/supabaseClient.js";
import {
  TARGET_IMAGE_BYTES,
  UPLOAD_MAX_ATTEMPTS,
  fileFingerprint,
  isAuthUploadError,
  isRetryableUploadError,
  nextJpegQuality,
  preuploadImagePath,
  retryDelayMs,
  scaledDimensions,
  shortHash,
} from "./imageUploadUtils.js";

const BUCKET = "listing-images";
const UPLOAD_TIMEOUT_MS = 90000;

async function decodeImage(file) {
  // createImageBitmap مع imageOrientation يطبّق اتجاه EXIF على البكسلات،
  // ثم إعادة الترميز تنزع البيانات الوصفية كلها.
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      try {
        return await createImageBitmap(file);
      } catch {
        // نكمل لمحاولة <img> أدناه.
      }
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error("decode_failed"));
    });
    return img;
  } finally {
    // لا نلغي الرابط قبل الرسم؛ يُلغى في processImageFile بعد الانتهاء.
    decodeImage._lastUrl = url;
  }
}

async function canvasToBlob(canvas, quality) {
  // OffscreenCanvas يرمّز بصورة غير متزامنة ولا يجمّد تمرير الواجهة.
  if (typeof canvas.convertToBlob === "function") {
    return canvas.convertToBlob({ type: "image/jpeg", quality });
  }
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      blob => (blob ? resolve(blob) : reject(new Error("تعذر ضغط الصورة"))),
      "image/jpeg",
      quality
    );
  });
}

function makeCanvas(width, height) {
  if (typeof OffscreenCanvas === "function") {
    try { return new OffscreenCanvas(width, height); } catch { /* نكمل بالعادية */ }
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// HEIC/HEIF (آيفون وسامسونغ): سفاري يفكّها أصلاً، وكروم أندرويد لا.
// عند فشل الفكّ الأصلي نحوّل بطبقات متتالية حتى تنجح واحدة:
// ١) heic-to في Worker، ٢) heic2any في الخيط الرئيسي، ٣) تحويل على
// الخادم (دالة upload) — لأن أي طبقة وحدها قد تفشل على هاتف بعينه:
// حزمة كسولة لا تصل، Worker يُقتل، أو ذاكرة صورة 48MP. رسالة
// «حوّلها بنفسك» لا تظهر إلا بعد فشل الطبقات كلها.
const HEIC_BRANDS = ["heic", "heix", "hevc", "hevx", "heim", "heis",
  "hevm", "hevs", "mif1", "mif2", "msf1", "avif", "avis"];
async function isHeicFile(file) {
  const type = String(file?.type || "").toLowerCase();
  if (type.startsWith("image/heic") || type.startsWith("image/heif")) return true;
  if (/\.(heic|heif|hif)$/i.test(file?.name || "")) return true;
  try {
    const head = new Uint8Array(await file.slice(0, 64).arrayBuffer());
    if (String.fromCharCode(...head.slice(4, 8)) !== "ftyp") return false;
    // العلامة الرئيسية ثم علامات التوافق داخل صندوق ftyp.
    for (let off = 8; off + 4 <= head.length; off += 4) {
      const brand = String.fromCharCode(...head.slice(off, off + 4)).toLowerCase();
      if (HEIC_BRANDS.includes(brand)) return true;
    }
    return false;
  } catch { return false; }
}

function withTimeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`${label}_timeout`)), ms)),
  ]);
}

// تحويل واحد في كل مرة: فكّ HEIC ثقيل على ذاكرة الهاتف.
let heicQueue = Promise.resolve();
function queuedHeic(run) {
  const result = heicQueue.then(run, run);
  heicQueue = result.catch(() => {});
  return result;
}

async function convertWithHeicTo(file) {
  const { heicTo } = await import("heic-to");
  return withTimeout(heicTo({ blob: file, type: "bitmap" }), 90000, "heic_to");
}

async function convertWithHeic2Any(file) {
  const mod = await import("heic2any");
  const heic2any = mod.default || mod;
  const out = await withTimeout(
    heic2any({ blob: file, toType: "image/jpeg", quality: 0.92 }),
    90000, "heic2any");
  const blob = Array.isArray(out) ? out[0] : out;
  if (!blob) throw new Error("heic2any_empty");
  return decodeImage(new File([blob], "converted.jpg", { type: "image/jpeg" }));
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = () => reject(new Error("read_failed"));
    reader.readAsDataURL(blob);
  });
}

function base64ToBlob(base64, type) {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

// الطبقة الأخيرة: تحويل على الخادم. الملف الصغير يُرسل مباشرة،
// والكبير يُرفع مؤقتاً لتخزينه الخاص بالمستخدم ثم يحذفه الخادم
// بعد التحويل، فلا يبقى الأصل ببيانات موقعه منشوراً.
async function convertOnServer(file) {
  const sb = getSupabase();
  const session = (await sb.auth.getSession()).data?.session;
  if (!session?.access_token) throw new Error("server_no_session");
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${session.access_token}`,
  };
  const post = async body => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 120000);
    try {
      const res = await fetch("/api/admin/upload?action=convert-heic", {
        method: "POST", headers, body: JSON.stringify(body), signal: ctrl.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        throw new Error(`server_http_${res.status}:${data.error || ""}`);
      }
      return data;
    } finally { clearTimeout(timer); }
  };

  let jpegBlob;
  if (file.size <= 3000000) {
    const data = await post({ base64: await blobToBase64(file) });
    jpegBlob = base64ToBlob(data.base64, "image/jpeg");
  } else {
    const userId = session.user?.id;
    if (!userId) throw new Error("server_no_user");
    const tempPath = `${userId}/heic-temp-${shortHash(fileFingerprint(file))}-${Date.now().toString(36)}.heic`;
    const original = new File([file], file.name || "photo.heic",
      { type: file.type || "image/heic" });
    await uploadListingImageReliable(tempPath, original, {
      getToken: async () =>
        (await sb.auth.getSession()).data?.session?.access_token || null,
    });
    try {
      const data = await post({ storagePath: tempPath });
      const res = await fetch(data.publicUrl);
      if (!res.ok) throw new Error(`server_fetch_${res.status}`);
      jpegBlob = await res.blob();
      await cleanupUploadedImages([data.path]);
    } catch (err) {
      await cleanupUploadedImages([tempPath]);
      throw err;
    }
  }
  return decodeImage(new File([jpegBlob], "converted.jpg", { type: "image/jpeg" }));
}

async function convertHeicLayered(file, diag) {
  const layers = [
    ["heic-to", convertWithHeicTo],
    ["heic2any", convertWithHeic2Any],
    ["server", convertOnServer],
  ];
  for (const [name, run] of layers) {
    try {
      const bitmap = await queuedHeic(() => run(file));
      if (bitmap) return bitmap;
      diag.push(`${name}:empty`);
    } catch (err) {
      diag.push(`${name}:${err?.message || String(err)}`);
      console.warn(`[heic] ${name} failed`, err);
    }
  }
  return null;
}

/**
 * تحويل أي صورة مقبولة إلى JPEG مضغوطة بلا علامة مائية وبلا EXIF/GPS.
 * HEIC تُحوَّل في المتصفح عند الحاجة؛ وإن تعذّر كل شيء خطأ قصير واحد
 * بدل رفع الأصلية ببيانات موقع صاحبها.
 */
export async function processImageFile(file) {
  let bitmap = null;
  try {
    bitmap = await decodeImage(file);
  } catch (nativeErr) {
    // لا نشترط كشف HEIC: ملف مسمّى .jpg وهو HEIC، أو علامة غير
    // معروفة، يجب أن يمر بالتحويل أيضاً قبل أي رفض.
    const diag = [`native:${nativeErr?.message || nativeErr}`,
      `heic:${await isHeicFile(file)}`];
    bitmap = await convertHeicLayered(file, diag);
    if (!bitmap) {
      console.warn("[heic] all layers failed", {
        name: file.name, type: file.type, size: file.size, diag,
      });
      const kind = (file.type || file.name?.split(".").pop() || "صورة")
        .replace("image/", "").toUpperCase();
      const mb = file.size ? `، ${(file.size / 1048576).toFixed(1)}MB` : "";
      throw new Error(
        `تعذّرت قراءة «${file.name || "الصورة"}» (${kind}${mb}) — جرّب JPG أو لقطة شاشة لها.`
      );
    }
  }
  try {
    const srcW = bitmap.naturalWidth || bitmap.width;
    const srcH = bitmap.naturalHeight || bitmap.height;
    if (!srcW || !srcH) throw new Error("تعذر قراءة أبعاد الصورة");

    let { width, height } = scaledDimensions(srcW, srcH);
    let blob = null;

    // ترميز أول بجودة عالية، وثانٍ فقط عند الحاجة وبجودة محسوبة من
    // حجم الأول. هذا أسرع بكثير من تجربة أربع جودات لكل صورة.
    for (let round = 0; round < 3; round++) {
      const canvas = makeCanvas(width, height);
      const ctx = canvas.getContext("2d", { alpha: false });
      if (!ctx) throw new Error("تعذر تجهيز الصورة");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "medium";
      ctx.drawImage(bitmap, 0, 0, width, height);
      blob = await canvasToBlob(canvas, 0.82);
      if (blob.size > TARGET_IMAGE_BYTES && blob.size <= TARGET_IMAGE_BYTES * 1.8) {
        blob = await canvasToBlob(canvas, nextJpegQuality(0.82, blob.size));
      }
      canvas.width = 1;
      canvas.height = 1;
      if (blob.size <= TARGET_IMAGE_BYTES * 1.6) break;
      width = Math.max(640, Math.round(width * 0.75));
      height = Math.max(480, Math.round(height * 0.75));
    }

    const base = String(file.name || "image").replace(/\.[^.]+$/, "") || "image";
    return new File([blob], `${base}.jpg`, {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
  } finally {
    if (bitmap?.close) bitmap.close();
    if (decodeImage._lastUrl) {
      URL.revokeObjectURL(decodeImage._lastUrl);
      decodeImage._lastUrl = null;
    }
  }
}

// مسار حتمي لكل صورة داخل إعلانها: الاستئناف وإعادة المحاولة
// يكتبان فوق الملف نفسه (upsert) فلا تتولد نسخ يتيمة.
export function listingImagePath(userId, listingId, file) {
  return `${userId}/${listingId}-${shortHash(fileFingerprint(file))}.jpg`;
}

export { preuploadImagePath };

function publicUrlForPath(path) {
  return `${String(SUPABASE_URL).replace(/\/+$/, "")}/storage/v1/object/public/${BUCKET}/${path}`;
}

function uploadViaXhr(path, file, accessToken, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const url = `${String(SUPABASE_URL).replace(/\/+$/, "")}/storage/v1/object/${BUCKET}/${path}`;
    xhr.open("POST", url, true);
    xhr.timeout = UPLOAD_TIMEOUT_MS;
    xhr.setRequestHeader("apikey", SUPABASE_ANON_KEY);
    xhr.setRequestHeader("Authorization", `Bearer ${accessToken || SUPABASE_ANON_KEY}`);
    xhr.setRequestHeader("Content-Type", file.type || "image/jpeg");
    xhr.setRequestHeader("x-upsert", "true");
    xhr.setRequestHeader("cache-control", "3600");
    if (xhr.upload && onProgress) {
      xhr.upload.onprogress = e => {
        if (e.lengthComputable && e.total > 0) {
          onProgress(Math.min(99, Math.round((e.loaded / e.total) * 100)));
        }
      };
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve(publicUrlForPath(path));
        return;
      }
      const err = new Error(
        xhr.status === 413
          ? "الصورة أكبر من حد الرفع في الخادم"
          : `فشل رفع الصورة (HTTP ${xhr.status})`
      );
      err.status = xhr.status;
      reject(err);
    };
    xhr.onerror = () => {
      const err = new Error("انقطع الاتصال أثناء رفع الصورة");
      err.name = "TypeError";
      reject(err);
    };
    xhr.ontimeout = () => {
      const err = new Error("انتهت مهلة رفع الصورة");
      err.name = "AbortError";
      reject(err);
    };
    xhr.send(file);
  });
}

function waitForOnline(timeoutMs = 30000) {
  if (typeof navigator === "undefined" || navigator.onLine) return Promise.resolve();
  return new Promise(resolve => {
    const done = () => {
      window.removeEventListener("online", done);
      resolve();
    };
    window.addEventListener("online", done);
    setTimeout(done, timeoutMs);
  });
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

/**
 * رفع صورة واحدة مع إعادة محاولة تلقائية:
 * - انقطاع شبكة/مهلة/5xx/429: انتظار عودة الاتصال ثم إعادة بتراجع تصاعدي.
 * - 401/403: تحديث رمز الجلسة مرة ثم إعادة.
 * - غير ذلك: خطأ فوري واضح.
 * getToken: دالة async تعيد أحدث access token.
 */
export async function uploadListingImageReliable(path, file, { getToken, onProgress, onAttempt } = {}) {
  let token = getToken ? await getToken().catch(() => null) : null;
  let refreshed = false;
  let lastError = null;

  for (let attempt = 0; attempt < UPLOAD_MAX_ATTEMPTS; attempt++) {
    try {
      onAttempt?.(attempt + 1);
      if (attempt > 0) onProgress?.(0);
      return await uploadViaXhr(path, file, token, onProgress);
    } catch (err) {
      lastError = err;
      if (isAuthUploadError(err) && !refreshed && getToken) {
        refreshed = true;
        token = await getToken(true).catch(() => token);
        continue;
      }
      if (!isRetryableUploadError(err) || attempt === UPLOAD_MAX_ATTEMPTS - 1) break;
      await waitForOnline();
      await sleep(retryDelayMs(attempt));
    }
  }

  // ملاذ أخير: رفع SDK الرسمي مرة واحدة قبل إعلان الفشل للمستخدم.
  try {
    const url = await uploadToListingImages(path, file, {
      upsert: true,
      contentType: file.type || "image/jpeg",
    });
    onProgress?.(100);
    return url;
  } catch {
    throw lastError || new Error("فشل رفع الصورة");
  }
}

/**
 * تشغيل مهام بتوازٍ محدود مع الحفاظ على ترتيب النتائج.
 * مهمة فاشلة لا توقف البقية؛ النتيجة لكل عنصر { ok, value|error }.
 */
export async function runPool(items, limit, worker) {
  const list = Array.from(items || []);
  const results = new Array(list.length);
  let next = 0;
  const runners = Array.from({ length: Math.min(limit, list.length) }, async () => {
    while (next < list.length) {
      const i = next;
      next += 1;
      try {
        results[i] = { ok: true, value: await worker(list[i], i) };
      } catch (error) {
        results[i] = { ok: false, error };
      }
    }
  });
  await Promise.all(runners);
  return results;
}

// حذف ملفات صور رُفعت ثم أُلغيت (إزالة صورة بعد رفعها، أو إلغاء نشر).
export async function cleanupUploadedImages(paths) {
  const clean = [...new Set((paths || []).filter(Boolean))];
  if (!clean.length) return;
  await removeListingImagePaths(clean).catch(() => {});
}
