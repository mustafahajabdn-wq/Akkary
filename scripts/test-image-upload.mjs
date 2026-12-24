// اختبارات رفع صور الإعلان — دوال نقية ومنطق إعادة المحاولة والتوازي.
// التشغيل: node scripts/test-image-upload.mjs
import assert from "node:assert/strict";
import {
  MAX_LISTING_IMAGES,
  MAX_IMAGE_BYTES,
  validateImageSelection,
  isAcceptedImageFile,
  fileFingerprint,
  shortHash,
  moveItem,
  setMainImage,
  ensureMainImage,
  weightedUploadProgress,
  retryDelayMs,
  isRetryableUploadError,
  isAuthUploadError,
  scaledDimensions,
  formatBytes,
  nextJpegQuality,
  preuploadImagePath,
  imagePipelineProgress,
} from "../src/app/services/imageUploadUtils.js";

let passed = 0;
function check(name, fn) {
  const r = fn();
  if (r?.then) return r.then(() => { passed += 1; console.log(`✓ ${name}`); });
  passed += 1;
  console.log(`✓ ${name}`);
  return null;
}

const file = (name, size = 1000, type = "image/jpeg", lastModified = 1) =>
  ({ name, size, type, lastModified });

// قبول الصيغ
check("accept: صيغ الهاتف الشائعة ومنها HEIC بلا MIME", () => {
  assert.equal(isAcceptedImageFile(file("a.jpg")), true);
  assert.equal(isAcceptedImageFile(file("IMG_1.HEIC", 1000, "")), true);
  assert.equal(isAcceptedImageFile(file("a.avif", 1000, "image/avif")), true);
  assert.equal(isAcceptedImageFile(file("a.pdf", 1000, "application/pdf")), false);
});

// إضافة تراكمية وحد العشر صور بتنبيه لا اقتطاع صامت
check("selection: إضافة فوق الموجود والرفض بسبب واضح عند الحد", () => {
  const existing = Array.from({ length: 8 }, (_, i) => ({
    file: file(`old${i}.jpg`), fingerprint: fileFingerprint(file(`old${i}.jpg`)),
  }));
  const incoming = [file("n1.jpg"), file("n2.jpg"), file("n3.jpg"), file("n4.jpg")];
  const { accepted, rejected } = validateImageSelection(existing, incoming);
  assert.equal(accepted.length, 2);
  assert.equal(rejected.length, 2);
  assert.equal(rejected[0].reason, "over_limit");
  assert.match(rejected[0].message, new RegExp(String(MAX_LISTING_IMAGES)));
});

check("selection: حجم زائد ومكررة وغير مدعومة تُرفض بأسبابها", () => {
  const existing = [{ file: file("a.jpg"), fingerprint: fileFingerprint(file("a.jpg")) }];
  const { accepted, rejected } = validateImageSelection(existing, [
    file("big.jpg", MAX_IMAGE_BYTES + 1),
    file("a.jpg"),
    file("x.exe", 10, "application/octet-stream"),
    file("ok.png", 500, "image/png"),
  ]);
  assert.equal(accepted.length, 1);
  assert.deepEqual(rejected.map(r => r.reason), ["too_large", "duplicate", "unsupported"]);
});

// ترتيب ورئيسية
check("order/main: نقل وتعيين رئيسية واحدة وضمانها بعد الحذف", () => {
  let items = [{ id: "a", isMain: true }, { id: "b" }, { id: "c" }];
  items = moveItem(items, 2, -1);
  assert.deepEqual(items.map(i => i.id), ["a", "c", "b"]);
  assert.deepEqual(moveItem(items, 0, -1).map(i => i.id), ["a", "c", "b"]);
  items = setMainImage(items, "b");
  assert.deepEqual(items.filter(i => i.isMain).map(i => i.id), ["b"]);
  items = ensureMainImage(items.filter(i => i.id !== "b"));
  assert.deepEqual(items.filter(i => i.isMain).map(i => i.id), ["a"]);
  // عناصر بلا معرّف (استئناف من حالة محفوظة): رئيسية واحدة فقط.
  const noIds = ensureMainImage([{ url: "u1" }, { url: "u2" }]);
  assert.deepEqual(noIds.map(i => i.isMain), [true, false]);
});

// تقدم مرجح بالحجم
check("progress: مرجح بحجم الصورة لا بعددها", () => {
  const p = weightedUploadProgress([
    { size: 900, progress: 0, status: "uploading" },
    { size: 100, progress: 100, status: "done" },
  ]);
  assert.equal(p, 10);
  assert.equal(weightedUploadProgress([]), 100);
  assert.equal(weightedUploadProgress([{ size: 5, progress: 3, status: "done" }]), 100);
});

// إعادة محاولة
check("retry: شبكة و5xx و429 تُعاد، و4xx لا", () => {
  assert.equal(isRetryableUploadError(new TypeError("Failed to fetch")), true);
  assert.equal(isRetryableUploadError(Object.assign(new Error("x"), { status: 503 })), true);
  assert.equal(isRetryableUploadError(Object.assign(new Error("x"), { status: 429 })), true);
  assert.equal(isRetryableUploadError(Object.assign(new Error("x"), { status: 413 })), false);
  assert.equal(isRetryableUploadError(Object.assign(new Error("x"), { status: 401 })), false);
  assert.equal(isAuthUploadError(Object.assign(new Error("x"), { status: 401 })), true);
  assert.ok(retryDelayMs(0, () => 0.5) >= 800);
  assert.ok(retryDelayMs(2, () => 0.5) > retryDelayMs(0, () => 0.5));
});

// بصمة ومسار حتمي
check("hash: ثابت للصورة نفسها ومختلف لغيرها", () => {
  assert.equal(shortHash(fileFingerprint(file("a.jpg"))), shortHash(fileFingerprint(file("a.jpg"))));
  assert.notEqual(shortHash(fileFingerprint(file("a.jpg"))), shortHash(fileFingerprint(file("b.jpg"))));
});

// أبعاد
check("dimensions: تصغير مع الحفاظ على النسبة وبلا تكبير", () => {
  assert.deepEqual(scaledDimensions(4000, 3000, 1920), { width: 1920, height: 1440 });
  assert.deepEqual(scaledDimensions(800, 600, 1920), { width: 800, height: 600 });
  assert.equal(formatBytes(25 * 1024 * 1024), "25.0MB");
});

// توازٍ محدود: runPool من وحدة المتصفح لا تُستورد في Node لاعتمادها env،
// فنختبر نفس الخوارزمية هنا عبر نسخة مطابقة للتحقق من الحد والترتيب.
await check("pool: حد التوازي محترم والترتيب محفوظ والفشل لا يوقف البقية", async () => {
  async function runPool(items, limit, worker) {
    const results = new Array(items.length);
    let next = 0;
    const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next; next += 1;
        try { results[i] = { ok: true, value: await worker(items[i], i) }; }
        catch (error) { results[i] = { ok: false, error }; }
      }
    });
    await Promise.all(runners);
    return results;
  }
  let active = 0;
  let maxActive = 0;
  const results = await runPool([1, 2, 3, 4, 5], 2, async n => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    await new Promise(r => setTimeout(r, 5));
    active -= 1;
    if (n === 3) throw new Error("boom");
    return n * 10;
  });
  assert.equal(maxActive, 2);
  assert.deepEqual(results.map(r => (r.ok ? r.value : "err")), [10, 20, "err", 40, 50]);
});

check("smooth: جودة ثانية محسوبة ومسار رفع فوري حتمي وتقدم خط كامل", () => {
  assert.ok(nextJpegQuality(0.82, 2400 * 1024) < 0.66);
  assert.equal(nextJpegQuality(0.82, 900 * 1024), 0.82);
  const path = preuploadImagePath("user-1", "pub_abc", file("a.jpg"));
  assert.match(path, /^user-1\/preupload-pub_abc-[a-z0-9]+\.jpg$/);
  assert.equal(path, preuploadImagePath("user-1", "pub_abc", file("a.jpg")));
  assert.equal(imagePipelineProgress([
    { status: "done", processedFile: { size: 100 } },
    { status: "uploading", progress: 50, processedFile: { size: 100 } },
  ]), 79);
});

console.log(`\n${passed} اختباراً ناجحاً`);
