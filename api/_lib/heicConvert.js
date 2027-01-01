// تحويل HEIC/HEIF إلى JPEG على الخادم — الطبقة الأخيرة عندما يفشل
// تحويل المتصفح على هاتف المستخدم. فكّ بـ libheif (heic-decode)،
// تصغير لأطول ضلع 1920، وترميز JPEG بلا EXIF/GPS.
import decode from "heic-decode";
import jpeg from "jpeg-js";

const HEIC_BRANDS = new Set([
  "heic", "heix", "hevc", "hevx", "heim", "heis",
  "hevm", "hevs", "mif1", "mif2", "msf1", "avif", "avis",
]);

export function isHeicBuffer(buffer) {
  if (!buffer || buffer.length < 12) return false;
  if (buffer.toString("ascii", 4, 8) !== "ftyp") return false;
  for (let off = 8; off + 4 <= Math.min(buffer.length, 64); off += 4) {
    if (HEIC_BRANDS.has(buffer.toString("ascii", off, off + 4).toLowerCase())) {
      return true;
    }
  }
  return false;
}

function downscale(width, height, data, maxSide) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  if (scale >= 1) return { width, height, data };
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const out = Buffer.alloc(w * h * 4);
  // أخذ عيّنة ثنائية الخطية بسيطة — العميل يعيد الترميز بعدها أصلاً.
  for (let y = 0; y < h; y++) {
    const sy = (y + 0.5) / scale - 0.5;
    const y0 = Math.max(0, Math.floor(sy));
    const y1 = Math.min(height - 1, y0 + 1);
    const fy = Math.min(1, Math.max(0, sy - y0));
    for (let x = 0; x < w; x++) {
      const sx = (x + 0.5) / scale - 0.5;
      const x0 = Math.max(0, Math.floor(sx));
      const x1 = Math.min(width - 1, x0 + 1);
      const fx = Math.min(1, Math.max(0, sx - x0));
      const dst = (y * w + x) * 4;
      for (let c = 0; c < 4; c++) {
        const top = data[(y0 * width + x0) * 4 + c] * (1 - fx) +
          data[(y0 * width + x1) * 4 + c] * fx;
        const bottom = data[(y1 * width + x0) * 4 + c] * (1 - fx) +
          data[(y1 * width + x1) * 4 + c] * fx;
        out[dst + c] = Math.round(top * (1 - fy) + bottom * fy);
      }
    }
  }
  return { width: w, height: h, data: out };
}

export async function convertHeicBufferToJpeg(buffer, maxSide = 1920) {
  const { width, height, data } = await decode({ buffer });
  if (!width || !height || !data?.length) {
    throw new Error("HEIC decode produced no image");
  }
  const scaled = downscale(width, height, Buffer.from(data), maxSide);
  const encoded = jpeg.encode(
    { width: scaled.width, height: scaled.height, data: scaled.data }, 85);
  return Buffer.from(encoded.data);
}
