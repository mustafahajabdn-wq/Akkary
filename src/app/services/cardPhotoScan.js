// مسح صورة كرت العمل في «حِرفتي»: كشف حواف الكرت الأربع، قياس
// محاذاتها لإطار 85×55 في الكاميرا الحية، وتصحيح المنظور لنسبة
// الكرت. دوال نقية على ImageData ({data,width,height}) بلا DOM،
// فتعمل في المتصفح وتُختبر محلياً في Node بصورة مولّدة.
export const CARD_RATIO = 85 / 55; // 1.545… أبعاد كرت العمل مم
export const CARD_W = 1020;
export const CARD_H = Math.round(CARD_W / CARD_RATIO); // 660

const clamp01 = v => Math.min(1, Math.max(0, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// ترتيب الزوايا: أعلى-يمين؟ نستعمل إحداثيات صورة (x يمين، y أسفل)
// والترتيب [أعلى-يسار، أعلى-يمين، أسفل-يمين، أسفل-يسار] بصرياً،
// بلا علاقة باتجاه RTL في الواجهة.
export function orderCorners(points) {
  if (!points || points.length !== 4) return null;
  const bySum = [...points].sort((a, b) => (a.x + a.y) - (b.x + b.y));
  const tl = bySum[0], br = bySum[3];
  const rest = bySum.slice(1, 3).sort((a, b) => (a.x - a.y) - (b.x - b.y));
  return [tl, rest[1], br, rest[0]]; // TL TR BR BL
}

export function quadArea(c) {
  let s = 0;
  for (let i = 0; i < 4; i++) {
    const a = c[i], b = c[(i + 1) % 4];
    s += a.x * b.y - b.x * a.y;
  }
  return Math.abs(s / 2);
}

function sideLengths(c) {
  return [dist(c[0], c[1]), dist(c[1], c[2]), dist(c[2], c[3]), dist(c[3], c[0])];
}

// إطار الكرت الهدف داخل صورة/بث بنسبة أبعاد معينة: أكبر مستطيل
// بنسبة 85×55 بهامش، مركزياً. الإحداثيات معيّرة 0..1.
export function targetFrameCorners(imgW, imgH, margin = 0.06) {
  const availW = 1 - margin * 2;
  const availH = 1 - margin * 2;
  // عرض الإطار كنسبة من عرض الصورة، وارتفاعه كنسبة من ارتفاعها.
  let w = availW;
  let h = (w * imgW / CARD_RATIO) / imgH;
  if (h > availH) { h = availH; w = (h * imgH * CARD_RATIO) / imgW; }
  const x0 = (1 - w) / 2, y0 = (1 - h) / 2;
  return [
    { x: x0, y: y0 }, { x: x0 + w, y: y0 },
    { x: x0 + w, y: y0 + h }, { x: x0, y: y0 + h },
  ];
}

// قياس المحاذاة: قرب زوايا الكرت المكشوفة من زوايا الإطار.
// عتبات عملية ليد مهني عادي (كانت mean<=0.028/max<=0.05 فلا يخضرّ
// إلا بعد محاولات كثيرة): الأخضر عند انحراف متوسط حتى 5.5% من
// عرض الصورة وأقصى زاوية 9% — وتصحيح المنظور بعد الالتقاط يصلح
// الباقي. near = اقتراب كافٍ لزر التقاط يدوي. edges[i] = الحافة i
// (أعلى/يمين/أسفل/يسار) قريبة، لإخضرار تدريجي حافةً حافة.
export function alignment(corners, target) {
  if (!corners || !target)
    return { score: 0, mean: 1, max: 1, aligned: false, near: false,
      edges: [false, false, false, false] };
  const ds = corners.map((c, i) => dist(c, target[i]));
  const mean = ds.reduce((a, b) => a + b, 0) / 4;
  const max = Math.max(...ds);
  const score = clamp01(1 - mean / 0.14);
  const edges = [0, 1, 2, 3].map(i =>
    (ds[i] + ds[(i + 1) % 4]) / 2 <= 0.07);
  return { score, mean, max, edges,
    aligned: mean <= 0.055 && max <= 0.09,
    near: mean <= 0.09 && max <= 0.14 };
}

function median(values) {
  const s = [...values].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
}

function convexHull(points) {
  const pts = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  if (pts.length < 4) return pts;
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower = [], upper = [];
  for (const p of pts) {
    while (lower.length >= 2 &&
      cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 &&
      cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  lower.pop(); upper.pop();
  return lower.concat(upper);
}

// تبسيط مضلع محدب إلى 4 زوايا بحذف النقطة الأصغر مساحة مثلث
// (Visvalingam) — يبقي الزوايا الحقيقية ويحذف نقاط الحواف المستقيمة.
function simplifyToQuad(hull) {
  const pts = [...hull];
  const triArea = (a, b, c) =>
    Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2;
  while (pts.length > 4) {
    let worst = 0, worstArea = Infinity;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[(i - 1 + pts.length) % pts.length];
      const b = pts[i], c = pts[(i + 1) % pts.length];
      const area = triArea(a, b, c);
      if (area < worstArea) { worstArea = area; worst = i; }
    }
    pts.splice(worst, 1);
  }
  return pts.length === 4 ? orderCorners(pts) : null;
}

function validQuad(c, w, h) {
  if (!c) return false;
  const area = quadArea(c) / (w * h);
  if (area < 0.06 || area > 0.96) return false;
  const [top, right, bottom, left] = sideLengths(c);
  if (Math.min(top, right, bottom, left) < Math.min(w, h) * 0.12) return false;
  const ratio = ((top + bottom) / 2) / Math.max(1, (left + right) / 2);
  // منظور معتدل مسموح، لكن لا شكل بعيد جداً عن كرت.
  if (ratio < 0.95 || ratio > 2.6) return false;
  // لا زاوية حادة جداً/منفرجة جداً.
  for (let i = 0; i < 4; i++) {
    const a = c[(i + 3) % 4], b = c[i], d = c[(i + 1) % 4];
    const v1 = { x: a.x - b.x, y: a.y - b.y };
    const v2 = { x: d.x - b.x, y: d.y - b.y };
    const cos = (v1.x * v2.x + v1.y * v2.y) /
      Math.max(1e-9, Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y));
    if (cos < -0.72 || cos > 0.72) return false;
  }
  return true;
}

// الطريقة الأولى: الكرت يختلف لونياً عن خلفية حواف الصورة.
// أكبر مكوّن متصل من البكسلات المختلفة = الكرت غالباً.
function detectByBackground(img) {
  const { data, width: w, height: h } = img;
  const rs = [], gs = [], bs = [];
  const sample = (x, y) => {
    const i = (y * w + x) * 4;
    rs.push(data[i]); gs.push(data[i + 1]); bs.push(data[i + 2]);
  };
  for (let x = 0; x < w; x += 2) { sample(x, 0); sample(x, h - 1); }
  for (let y = 0; y < h; y += 2) { sample(0, y); sample(w - 1, y); }
  const bg = [median(rs), median(gs), median(bs)];
  const dists = new Float32Array(w * h);
  let sum = 0;
  for (let i = 0, p = 0; p < w * h; i += 4, p++) {
    const d = Math.hypot(data[i] - bg[0], data[i + 1] - bg[1], data[i + 2] - bg[2]);
    dists[p] = d; sum += d;
  }
  // عتبة تكيفية: بين ضجيج الخلفية واختلاف الكرت.
  const sorted = [...dists].sort((a, b) => a - b);
  const p90 = sorted[Math.floor(sorted.length * 0.9)] || 0;
  const threshold = Math.min(70, Math.max(26, p90 * 0.45));
  const mask = new Uint8Array(w * h);
  for (let p = 0; p < w * h; p++) mask[p] = dists[p] > threshold ? 1 : 0;

  // أكبر مكوّن متصل (BFS تكراري).
  const seen = new Uint8Array(w * h);
  let best = null;
  const stack = [];
  for (let start = 0; start < w * h; start++) {
    if (!mask[start] || seen[start]) continue;
    const comp = [];
    stack.length = 0; stack.push(start); seen[start] = 1;
    while (stack.length) {
      const p = stack.pop(); comp.push(p);
      const x = p % w, y = (p / w) | 0;
      if (x > 0 && mask[p - 1] && !seen[p - 1]) { seen[p - 1] = 1; stack.push(p - 1); }
      if (x < w - 1 && mask[p + 1] && !seen[p + 1]) { seen[p + 1] = 1; stack.push(p + 1); }
      if (y > 0 && mask[p - w] && !seen[p - w]) { seen[p - w] = 1; stack.push(p - w); }
      if (y < h - 1 && mask[p + w] && !seen[p + w]) { seen[p + w] = 1; stack.push(p + w); }
    }
    if (!best || comp.length > best.length) best = comp;
  }
  if (!best || best.length < w * h * 0.05) return null;
  const inComp = new Uint8Array(w * h);
  for (const p of best) inComp[p] = 1;
  const boundary = [];
  for (const p of best) {
    const x = p % w, y = (p / w) | 0;
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1 ||
      !inComp[p - 1] || !inComp[p + 1] || !inComp[p - w] || !inComp[p + w])
      boundary.push({ x, y });
  }
  const quad = simplifyToQuad(convexHull(boundary));
  return validQuad(quad, w, h) ? quad : null;
}

// الطريقة الثانية عند تشابه لون الكرت والخلفية: أقوى حواف Sobel،
// غلافها المحدب مبسّطاً لأربع زوايا.
function detectByEdges(img) {
  const { data, width: w, height: h } = img;
  const gray = new Float32Array(w * h);
  for (let i = 0, p = 0; p < w * h; i += 4, p++)
    gray[p] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  const mag = new Float32Array(w * h);
  let maxMag = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const p = y * w + x;
    const gx = -gray[p - w - 1] - 2 * gray[p - 1] - gray[p + w - 1]
      + gray[p - w + 1] + 2 * gray[p + 1] + gray[p + w + 1];
    const gy = -gray[p - w - 1] - 2 * gray[p - w] - gray[p - w + 1]
      + gray[p + w - 1] + 2 * gray[p + w] + gray[p + w + 1];
    mag[p] = Math.hypot(gx, gy);
    if (mag[p] > maxMag) maxMag = mag[p];
  }
  if (maxMag < 120) return null;
  const threshold = maxMag * 0.32;
  const points = [];
  const mX = Math.max(2, w * 0.015), mY = Math.max(2, h * 0.015);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (x < mX || y < mY || x > w - mX || y > h - mY) continue;
    if (mag[y * w + x] > threshold) points.push({ x, y });
  }
  if (points.length < 80) return null;
  const quad = simplifyToQuad(convexHull(points));
  return validQuad(quad, w, h) ? quad : null;
}

// كشف زوايا الكرت: يرجع 4 نقاط معيّرة 0..1 أو null عند الفشل.
export function detectCardCorners(img) {
  if (!img?.data || img.width < 40 || img.height < 40) return null;
  const quad = detectByBackground(img) || detectByEdges(img);
  if (!quad) return null;
  return quad.map(p => ({
    x: clamp01(p.x / (img.width - 1)),
    y: clamp01(p.y / (img.height - 1)),
  }));
}

// حل نظام خطي صغير (Gauss) لمعاملات التحويل الإسقاطي.
function solveLinear(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++)
      if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    if (Math.abs(M[pivot][col]) < 1e-12) return null;
    [M[col], M[pivot]] = [M[pivot], M[col]];
    const div = M[col][col];
    for (let j = col; j <= n; j++) M[col][j] /= div;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      if (!factor) continue;
      for (let j = col; j <= n; j++) M[r][j] -= factor * M[col][j];
    }
  }
  return M.map(row => row[n]);
}

// معاملات تحويل من نقاط مصدر إلى هدف (8 معاملات، h33=1).
function homography(src, dst) {
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = src[i], { x: u, y: v } = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  return solveLinear(A, b);
}

// تصحيح المنظور: قصّ الرباعي من الصورة المصدر إلى مستطيل
// بنسبة الكرت تماماً. corners معيّرة 0..1 على المصدر.
export function warpCard(img, corners, outW = CARD_W, outH = CARD_H) {
  const { data, width: w, height: h } = img;
  const src = corners.map(p => ({ x: p.x * (w - 1), y: p.y * (h - 1) }));
  const dst = [
    { x: 0, y: 0 }, { x: outW - 1, y: 0 },
    { x: outW - 1, y: outH - 1 }, { x: 0, y: outH - 1 },
  ];
  // تحويل عكسي: من بكسل الناتج إلى موضعه في المصدر.
  const Hm = homography(dst, src);
  if (!Hm) return null;
  const out = new Uint8ClampedArray(outW * outH * 4);
  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const den = Hm[6] * x + Hm[7] * y + 1;
      const sx = (Hm[0] * x + Hm[1] * y + Hm[2]) / den;
      const sy = (Hm[3] * x + Hm[4] * y + Hm[5]) / den;
      const o = (y * outW + x) * 4;
      if (sx < 0 || sy < 0 || sx > w - 1 || sy > h - 1) {
        out[o + 3] = 255; continue;
      }
      const x0 = Math.floor(sx), y0 = Math.floor(sy);
      const x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1);
      const fx = sx - x0, fy = sy - y0;
      for (let ch = 0; ch < 4; ch++) {
        const top = data[(y0 * w + x0) * 4 + ch] * (1 - fx)
          + data[(y0 * w + x1) * 4 + ch] * fx;
        const bottom = data[(y1 * w + x0) * 4 + ch] * (1 - fx)
          + data[(y1 * w + x1) * 4 + ch] * fx;
        out[o + ch] = top * (1 - fy) + bottom * fy;
      }
      out[o + 3] = 255;
    }
  }
  return { data: out, width: outW, height: outH };
}
