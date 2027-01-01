// معالجة ورفع صور الإعلان بشكل موثوق:
// - إعادة ترميز دائمة إلى JPEG: تنزع EXIF وإحداثيات GPS وتضغط الصورة
//   دون أي علامة مائية. لا يُرفع الملف الأصلي أبداً، حتى لو كان أصغر.
// - يبدأ الرفع فور تجهيز كل صورة وقبل إنشاء الإعلان، فيكون النشر إرفاقاً فقط.
// - رفع REST بـ XHR لتقدّم حقيقي لكل صورة، مع إعادة محاولة تلقائية
//   عند انقطاع الشبكة وانتظار عودة الاتصال، وتوازٍ محدود.
// - مسارات حتمية: إعادة رفع الصورة نفسها تكتب فوق ملفها لا تنشئ يتيماً.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "../../shared/utils/env.js";
import { uploadToListingImages, removeListingImagePaths } from "./mediaService.js";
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

// HEIC/HEIF (آيفون): سفاري يفكّها أصلاً، وكروم لا. عند فشل الفكّ الأصلي
// نحوّلها في المتصفح بمكتبة heic-to المحمّلة عند الحاجة فقط (حزمة
// منفصلة لا تُحمَّل ولا تُخزَّن مسبقاً عند بقية الزوار)، ثم تكمل
// كأي صورة: JPEG مضغوطة بلا EXIF/GPS وبلا علامة مائية.
const HEIC_BRANDS = ["heic", "heix", "hevc", "hevx", "heim", "heis",
  "hevm", "hevs", "mif1", "mif2", "msf1", "avif"];
async function isHeicFile(file) {
  const type = String(file?.type || "").toLowerCase();
  if (type === "image/heic" || type === "image/heif") return true;
  if (/\.(heic|heif)$/i.test(file?.name || "")) return true;
  try {
    const head = new Uint8Array(await file.slice(0, 32).arrayBuffer());
    const brand = String.fromCharCode(...head.slice(8, 12)).toLowerCase();
    return String.fromCharCode(...head.slice(4, 8)) === "ftyp" &&
      HEIC_BRANDS.includes(brand);
  } catch { return false; }
}
// تحويل واحد في كل مرة: فكّ HEIC ثقيل على ذاكرة الهاتف.
let heicQueue = Promise.resolve();
function convertHeic(file) {
  const run = async () => {
    const { heicTo } = await import("heic-to");
    return heicTo({ blob: file, type: "bitmap" });
  };
  const result = heicQueue.then(run, run);
  heicQueue = result.catch(() => {});
  return result;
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
  } catch {
    if (await isHeicFile(file)) {
      try { bitmap = await convertHeic(file); } catch { /* للرسالة أدناه */ }
    }
    if (!bitmap) throw new Error(
      "تعذّرت قراءة صورة — جرّب JPG أو لقطة شاشة لها."
    );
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
