// معالجة ورفع صور الإعلان بشكل موثوق:
// - إعادة ترميز دائمة إلى JPEG: تنزع EXIF وإحداثيات GPS وتضيف العلامة
//   المائية دائماً. لا يُرفع الملف الأصلي أبداً، حتى لو كان أصغر.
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
  qualitySteps,
  retryDelayMs,
  scaledDimensions,
  shortHash,
} from "./imageUploadUtils.js";

const BUCKET = "listing-images";
const UPLOAD_TIMEOUT_MS = 90000;

function drawRoundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function addWatermark(ctx, width, height) {
  const label = "طابو أخضر";
  const fontSize = Math.max(22, Math.round(Math.min(width, height) * 0.04));
  const padX = Math.round(fontSize * 0.7);
  const padY = Math.round(fontSize * 0.45);
  const margin = Math.max(18, Math.round(fontSize * 0.8));
  ctx.save();
  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 ${fontSize}px Arial, Tahoma, sans-serif`;
  const textWidth = ctx.measureText(label).width;
  const boxWidth = Math.round(textWidth + padX * 2);
  const boxHeight = Math.round(fontSize + padY * 2);
  const x = Math.round((width - boxWidth) / 2);
  const y = height - boxHeight - margin;
  ctx.shadowColor = "rgba(0,0,0,0.18)";
  ctx.shadowBlur = Math.max(8, Math.round(fontSize * 0.35));
  ctx.fillStyle = "rgba(22, 163, 74, 0.82)";
  drawRoundedRect(ctx, x, y, boxWidth, boxHeight, Math.round(boxHeight / 2));
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.fillStyle = "rgba(255,255,255,0.98)";
  ctx.fillText(label, x + boxWidth / 2, y + boxHeight / 2 + 1);
  ctx.restore();
}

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

function canvasToBlob(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      blob => (blob ? resolve(blob) : reject(new Error("تعذر ضغط الصورة"))),
      "image/jpeg",
      quality
    );
  });
}

/**
 * تحويل أي صورة مقبولة إلى JPEG مضغوطة بعلامة مائية وبلا EXIF/GPS.
 * إن تعذّر فكّ الصيغة في هذا المتصفح (HEIC على كروم غالباً) نرمي خطأ
 * واضحاً بدل رفع الأصلية ببيانات موقع صاحبها.
 */
export async function processImageFile(file) {
  let bitmap = null;
  try {
    bitmap = await decodeImage(file);
  } catch {
    throw new Error(
      "تعذر قراءة هذه الصورة في متصفحك (صيغة HEIC غالباً). حوّلها إلى JPG أو خذ لقطة شاشة لها ثم أضفها."
    );
  }
  try {
    const srcW = bitmap.naturalWidth || bitmap.width;
    const srcH = bitmap.naturalHeight || bitmap.height;
    if (!srcW || !srcH) throw new Error("تعذر قراءة أبعاد الصورة");

    let { width, height } = scaledDimensions(srcW, srcH);
    let blob = null;

    // جرّب الجودات تنازلياً، وإن بقي الحجم كبيراً صغّر الأبعاد مرة أخرى.
    for (let round = 0; round < 3; round++) {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d", { alpha: false });
      if (!ctx) throw new Error("تعذر تجهيز الصورة");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(bitmap, 0, 0, width, height);
      addWatermark(ctx, width, height);
      for (const q of qualitySteps()) {
        blob = await canvasToBlob(canvas, q);
        if (blob.size <= TARGET_IMAGE_BYTES) break;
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
