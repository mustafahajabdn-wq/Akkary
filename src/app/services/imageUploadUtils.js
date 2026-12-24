// دوال نقية لرفع صور الإعلان — قابلة للاختبار في Node بلا متصفح.
// تُستخدم من listingImageUpload.js وAddPage.jsx.

export const MAX_LISTING_IMAGES = 10;
// حد حجم الصورة الأصلية قبل الضغط. صور الهواتف الحديثة قد تصل 15-20MB،
// وما فوق ذلك غالباً ملف خاطئ أو صورة خام لن يفيد رفعها.
export const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
// الهدف بعد إعادة الترميز: صورة واضحة وخفيفة على شبكة سوريا.
export const TARGET_IMAGE_BYTES = 1200 * 1024;
export const MAX_IMAGE_SIDE = 1920;
export const IMAGE_UPLOAD_CONCURRENCY = 3;
export const IMAGE_PROCESS_CONCURRENCY = 2;
export const UPLOAD_MAX_ATTEMPTS = 4;

// صيغ الهواتف الشائعة. HEIC/HEIF من آيفون، وAVIF/WebP من أندرويد حديث.
// كلها تُحوَّل إلى JPEG عند المعالجة؛ ما لا يستطيع المتصفح فكّه
// (HEIC على كروم مثلاً) يُرفض برسالة واضحة ولا يُرفع أصلياً أبداً.
export const ACCEPTED_IMAGE_EXTENSIONS = [
  "jpg", "jpeg", "png", "webp", "heic", "heif", "gif", "bmp", "avif", "tif", "tiff",
];
export const IMAGE_ACCEPT_ATTR =
  "image/jpeg,image/png,image/webp,image/heic,image/heif,image/gif,image/bmp,image/avif,image/tiff,.heic,.heif,.avif";

export function imageExtension(name) {
  const m = String(name || "").toLowerCase().match(/\.([a-z0-9]+)$/);
  return m ? m[1] : "";
}

export function isAcceptedImageFile(file) {
  if (!file) return false;
  const type = String(file.type || "").toLowerCase();
  if (type.startsWith("image/")) return true;
  // بعض الهواتف ترسل HEIC بلا نوع MIME.
  return ACCEPTED_IMAGE_EXTENSIONS.includes(imageExtension(file.name));
}

export function fileFingerprint(file) {
  if (!file) return "";
  return `${file.name || ""}|${file.size || 0}|${file.lastModified || 0}`;
}

// بصمة قصيرة ثابتة لاستخدامها في مسار التخزين الحتمي:
// إعادة رفع الصورة نفسها تكتب فوق الملف نفسه بدل إنشاء يتيم جديد.
export function shortHash(text) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  const s = String(text || "");
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(36) + (h1 >>> 0).toString(36);
}

export function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n}B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)}KB`;
  return `${(n / 1024 / 1024).toFixed(1)}MB`;
}

/**
 * فحص اختيار جديد فوق الموجود (إضافة تراكمية).
 * يعيد المقبول والمرفوض مع سبب كل رفض لعرض تنبيه واضح،
 * بدل الاقتطاع الصامت السابق عند حد العشر صور.
 */
export function validateImageSelection(existingItems, incomingFiles) {
  const existing = Array.isArray(existingItems) ? existingItems : [];
  const incoming = Array.from(incomingFiles || []);
  const seen = new Set(existing.map(it => it.fingerprint || fileFingerprint(it.file)));
  const accepted = [];
  const rejected = [];
  let slots = MAX_LISTING_IMAGES - existing.length;

  for (const file of incoming) {
    if (!isAcceptedImageFile(file)) {
      rejected.push({ file, reason: "unsupported", message: `«${file?.name || "ملف"}» ليست صورة مدعومة` });
      continue;
    }
    if ((file.size || 0) > MAX_IMAGE_BYTES) {
      rejected.push({
        file, reason: "too_large",
        message: `«${file.name}» حجمها ${formatBytes(file.size)} ويتجاوز الحد ${formatBytes(MAX_IMAGE_BYTES)}`,
      });
      continue;
    }
    const fp = fileFingerprint(file);
    if (seen.has(fp)) {
      rejected.push({ file, reason: "duplicate", message: `«${file.name}» مختارة أصلاً` });
      continue;
    }
    if (slots <= 0) {
      rejected.push({
        file, reason: "over_limit",
        message: `الحد الأقصى ${MAX_LISTING_IMAGES} صور — لم تُضف «${file.name}»`,
      });
      continue;
    }
    seen.add(fp);
    slots -= 1;
    accepted.push(file);
  }
  return { accepted, rejected };
}

// نقل عنصر داخل القائمة (ترتيب الصور). يعيد قائمة جديدة.
export function moveItem(items, index, direction) {
  const list = [...(items || [])];
  const target = index + direction;
  if (index < 0 || index >= list.length || target < 0 || target >= list.length) return list;
  [list[index], list[target]] = [list[target], list[index]];
  return list;
}

// تعيين صورة رئيسية واحدة فقط.
export function setMainImage(items, id) {
  return (items || []).map(it => ({ ...it, isMain: it.id === id }));
}

// ضمان وجود رئيسية واحدة: إن حُذفت الرئيسية صارت الأولى رئيسية.
export function ensureMainImage(items) {
  const list = [...(items || [])];
  if (!list.length) return list;
  const mainIndex = list.findIndex(it => it.isMain);
  const keep = mainIndex >= 0 ? mainIndex : 0;
  return list.map((it, i) => ({ ...it, isMain: i === keep }));
}

/**
 * تقدّم الرفع الكلي مرجّحاً بحجم كل صورة بعد الضغط،
 * فلا تقفز النسبة عند صورة صغيرة وتبقى عند الكبيرة.
 * items: [{ size, progress 0..100, status }]
 */
export function weightedUploadProgress(items) {
  const list = items || [];
  if (!list.length) return 100;
  let total = 0;
  let done = 0;
  for (const it of list) {
    const size = Math.max(1, Number(it.size) || 1);
    total += size;
    const p = it.status === "done" ? 100 : Math.min(100, Math.max(0, Number(it.progress) || 0));
    done += (size * p) / 100;
  }
  return total ? Math.round((done / total) * 100) : 0;
}

// تأخير إعادة المحاولة: تصاعدي مع اهتزاز عشوائي خفيف حتى لا تتزامن الطلبات.
export function retryDelayMs(attempt, random = Math.random) {
  const base = [1000, 2500, 5000, 10000][Math.min(attempt, 3)] || 10000;
  return Math.round(base * (0.8 + random() * 0.4));
}

// أخطاء تستحق إعادة محاولة تلقائية: انقطاع شبكة، مهلة، 429، و5xx.
// أخطاء 4xx الأخرى (صلاحية/حجم/صيغة) لن تنجح بالإعادة نفسها.
export function isRetryableUploadError(error) {
  if (!error) return false;
  const status = Number(error.status || error.statusCode || 0);
  if (status === 429 || status >= 500) return true;
  if (status >= 400 && status < 500) return false;
  const msg = String(error.message || error || "").toLowerCase();
  return /network|fetch|timeout|timed out|abort|offline|connection|econn|socket|failed to fetch|load failed/.test(msg)
    || error.name === "AbortError"
    || error.name === "TypeError";
}

export function isAuthUploadError(error) {
  const status = Number(error?.status || error?.statusCode || 0);
  return status === 401 || status === 403;
}

// أبعاد مصغّرة مع الحفاظ على النسبة، بلا تكبير صورة صغيرة.
export function scaledDimensions(width, height, maxSide = MAX_IMAGE_SIDE) {
  const w = Math.max(1, Math.round(Number(width) || 1));
  const h = Math.max(1, Math.round(Number(height) || 1));
  const ratio = Math.min(1, maxSide / Math.max(w, h));
  return {
    width: Math.max(1, Math.round(w * ratio)),
    height: Math.max(1, Math.round(h * ratio)),
  };
}

// خطوات جودة JPEG حتى الوصول للحجم الهدف دون تدمير الوضوح.
export function qualitySteps() {
  return [0.82, 0.74, 0.66, 0.58];
}

// جودة المحاولة الثانية مباشرة من حجم المحاولة الأولى، بدل ترميز الصورة
// أربع مرات متتالية على هاتف المستخدم. علاقة حجم JPEG بالجودة تقريبية،
// والجذر التربيعي يعطي قفزة واحدة قريبة من الهدف دون هدم الوضوح.
export function nextJpegQuality(currentQuality, currentBytes, targetBytes = TARGET_IMAGE_BYTES) {
  const q = Number(currentQuality) || 0.82;
  const bytes = Math.max(1, Number(currentBytes) || 1);
  const target = Math.max(1, Number(targetBytes) || TARGET_IMAGE_BYTES);
  if (bytes <= target) return q;
  return Math.min(q - 0.04, Math.max(0.52, q * Math.sqrt(target / bytes)));
}

// مسار رفع فوري قبل إنشاء الإعلان: أول مقطع هو معرّف المستخدم (كما تتوقع
// سياسات التخزين)، والمفتاح يجعل إعادة المحاولة تكتب فوق الملف نفسه.
export function preuploadImagePath(userId, publishKey, file) {
  const key = String(publishKey || "draft").replace(/[^a-zA-Z0-9_-]/g, "");
  return `${userId}/preupload-${key}-${shortHash(fileFingerprint(file))}.jpg`;
}

// تقدّم خط الصور كاملاً من لحظة الاختيار: التجهيز جزء صغير، والرفع هو
// الجزء الأكبر. يعطي شريطاً واحداً سلساً بدل قفزات بين المراحل.
export function imagePipelineProgress(items) {
  const list = items || [];
  if (!list.length) return 100;
  let total = 0;
  let done = 0;
  for (const it of list) {
    const size = Math.max(1, Number(it.processedFile?.size || it.size || it.file?.size) || 1);
    total += size;
    let p = 0;
    if (it.status === "done") p = 100;
    else if (it.status === "uploading" || it.status === "failed") p = 15 + Math.min(100, Math.max(0, Number(it.progress) || 0)) * 0.85;
    else if (it.status === "ready") p = 15;
    else if (it.status === "processing") p = 7;
    done += (size * p) / 100;
  }
  return total ? Math.round((done / total) * 100) : 0;
}
