// البحث الصوتي TinyASR داخل «طابو أخضر».
// يُستورد كسولاً عند أول ضغطة ميكروفون فقط، فلا يدخل حزمة الموقع
// الأساسية ولا الـprecache. النموذج العربي (~34MB) يُنزَّل مرة واحدة
// بعد موافقة المستخدم ويُحفظ في كاش الجهاز نفسه الذي تستعمله صفحة
// الاختبار المخفية، والتفريغ كله على الجهاز: الصوت لا يغادره.
// المحرك والنماذج Apache-2.0: https://github.com/dkaraush/tinyasr

const CACHE_NAME = "tabu-tinyasr-v10-82df8aa";
const ASSET_BASE = "/voice-lab-9k2/";
const HF = "https://huggingface.co/TelegramMessenger/TinyASR/resolve/main/models/";
const GH = "https://dkaraush.github.io/tinyasr/models/";
const MODEL_FILES = [
  { key: "vad", name: "silero_vad.onnx.gz", label: "كاشف الصوت", mb: 2.0 },
  { key: "para", name: "tinypar.tpar.gz", label: "تقسيم الفقرات", mb: 0.7 },
  { key: "model", name: "ar.tzf.gz", label: "النموذج العربي", mb: 31.3 }
];

function cacheKey(name) {
  return new URL(ASSET_BASE + "cache/" + name, window.location.href).href;
}

export async function isVoiceModelCached() {
  if (!("caches" in window)) return false;
  try {
    const cache = await caches.open(CACHE_NAME);
    return !!(await cache.match(cacheKey("ar.tzf.gz")));
  } catch {
    return false;
  }
}

async function gunzip(buf) {
  const b = new Uint8Array(buf, 0, Math.min(2, buf.byteLength));
  if (b[0] !== 0x1f || b[1] !== 0x8b) return buf;
  if (typeof DecompressionStream !== "function") {
    throw new Error("هذا المتصفح لا يدعم فك ضغط النموذج. جرّب Chrome حديثاً.");
  }
  return new Response(
    new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))
  ).arrayBuffer();
}

async function fetchWithProgress(url, signal, onBytes) {
  const r = await fetch(url, { signal, mode: "cors", credentials: "omit" });
  if (!r.ok) throw new Error(url + " → " + r.status);
  if (!r.body?.getReader) {
    const buf = await r.arrayBuffer();
    onBytes(buf.byteLength);
    return buf;
  }
  const reader = r.body.getReader();
  const chunks = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.byteLength;
    onBytes(got);
  }
  const out = new Uint8Array(got);
  let off = 0;
  for (const c of chunks) { out.set(c, off); off += c.byteLength; }
  return out.buffer;
}

async function getFile(file, signal, onProgress) {
  const cache = "caches" in window
    ? await caches.open(CACHE_NAME).catch(() => null)
    : null;
  if (cache) {
    const hit = await cache.match(cacheKey(file.name)).catch(() => null);
    if (hit) {
      const buf = await hit.arrayBuffer();
      onProgress(buf.byteLength, true);
      return { buf, cached: true };
    }
  }
  const urls = file.urls || [HF + file.name, GH + file.name];
  let lastErr = null;
  for (const url of urls) {
    try {
      const buf = await fetchWithProgress(url, signal, n => onProgress(n, false));
      if (cache) {
        await cache.put(cacheKey(file.name), new Response(buf, {
          headers: { "Content-Type": "application/octet-stream" }
        })).catch(() => {});
      }
      return { buf, cached: false };
    } catch (err) {
      if (err?.name === "AbortError") throw err;
      lastErr = err;
    }
  }
  throw lastErr || new Error("تعذّر تنزيل " + file.name);
}

async function pickWasm(signal, onProgress) {
  const relaxed = await getFile(
    { name: "tinyasr-relaxed.wasm", urls: [ASSET_BASE + "tinyasr-relaxed.wasm"] },
    signal, onProgress
  ).catch(() => null);
  if (relaxed && WebAssembly.validate(relaxed.buf)) return relaxed.buf;
  const plain = await getFile(
    { name: "tinyasr.wasm", urls: [ASSET_BASE + "tinyasr.wasm"] },
    signal, onProgress
  );
  return plain.buf;
}

function wordsText(words) {
  let out = "";
  for (const w of words || []) {
    if (out && !w.join) out += " ";
    out += w.text;
  }
  return out;
}

export function createVoiceSearch({ onPartial, onStatus, onProgress, onStream } = {}) {
  let worker = null;
  let ready = false;
  let recording = null;
  let abort = null;
  let committed = [];
  let openWords = [];
  let tailWords = [];
  let readyResolve = null;
  let readyReject = null;
  let stoppedResolve = null;

  const transcript = () =>
    [wordsText(committed), wordsText(openWords), wordsText(tailWords)]
      .filter(Boolean).join(" ").replace(/\s+([،.؟!؛:])/g, "$1").trim();

  function onWorker(ev) {
    const m = ev.data;
    if (m.type === "ready") {
      ready = true;
      readyResolve?.(m);
    } else if (m.type === "events") {
      for (const e of m.ev || []) {
        if (e.type === "commit") {
          committed.push(...(e.words || []));
          openWords = []; tailWords = [];
        } else if (e.type === "replace") {
          committed = [...(e.words || [])];
          openWords = []; tailWords = [];
        } else if (e.type === "partial") {
          openWords = e.open || [];
          tailWords = e.tail || [];
        }
      }
      onPartial?.(transcript());
    } else if (m.type === "stopped") {
      stoppedResolve?.(transcript());
      stoppedResolve = null;
    } else if (m.type === "error") {
      readyReject?.(new Error(m.text));
      stoppedResolve?.(transcript());
      stoppedResolve = null;
      onStatus?.("حدث خطأ أثناء التفريغ الصوتي.");
    }
  }

  async function ensureEngine() {
    if (ready && worker) return;
    abort = new AbortController();
    const totalMB = MODEL_FILES.reduce((s, f) => s + f.mb, 0) + 0.9;
    let doneMB = 0;
    const report = (label) => (n, cached) => {
      const pct = Math.min(100, ((doneMB + n / 1048576) / totalMB) * 100);
      onProgress?.(pct, cached ? label + " من كاش الجهاز…" : "تنزيل " + label + "…");
    };
    try {
      if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
      const wasm = await pickWasm(abort.signal, report("محرك التفريغ"));
      doneMB += 0.9;
      const parts = { wasm };
      for (const file of MODEL_FILES) {
        const got = await getFile(file, abort.signal, report(file.label));
        parts[file.key] = await gunzip(got.buf);
        doneMB += file.mb;
      }
      onStatus?.("تحميل النموذج الصوتي…");
      worker = new Worker(ASSET_BASE + "worker.js");
      worker.onmessage = onWorker;
      worker.onerror = () => onStatus?.("تعذّر تشغيل محرك التفريغ الصوتي.");
      const readyPromise = new Promise((resolve, reject) => {
        readyResolve = resolve;
        readyReject = reject;
      });
      worker.postMessage(
        { type: "init", wasm: parts.wasm, model: parts.model, vad: parts.vad, para: parts.para },
        [parts.wasm, parts.model, parts.vad, parts.para]
      );
      await readyPromise;
    } finally {
      abort = null;
      onProgress?.(null, "");
    }
  }

  async function getMicStream() {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("هذا المتصفح لا يتيح الميكروفون هنا. افتح الموقع في Chrome.");
    }
    // صوت خام بلا معالجة متصفح: النموذج مدرَّب عليه.
    // يُطلب فوراً عند ضغطة المستخدم قبل تحميل النموذج، حتى لا تضيع
    // إيماءة المستخدم فيرفض المتصفح الإذن.
    try {
      return await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });
    } catch (err) {
      if (err?.name === "NotAllowedError" || err?.name === "SecurityError") {
        throw new Error("الميكروفون مرفوض أو محجوب. اسمح به من إعدادات الموقع، أو افتح الموقع في Chrome خارج فيسبوك.");
      }
      throw err;
    }
  }

  async function attachMic(stream, onChunk) {
    const ctx = new AudioContext();
    const proc = `class P extends AudioWorkletProcessor{constructor(){super();this.r=sampleRate/16000;this.t=0;this.p=0;this.q=0;this.o=[]}
process(i){const c=i[0][0];if(!c)return true;const r=this.r,n=c.length,x=new Float32Array(n);
for(let j=0;j<n;j++){const a=j>0?c[j-1]:this.p,b=c[j],d=j+1<n?c[j+1]:c[j];x[j]=r>=2?(a+b+d)/3:b}
let t=this.t;while(t<n-1){const k=Math.floor(t),f=t-k,a=k<0?this.q:x[k];this.o.push(a+(x[k+1]-a)*f);t+=r}
this.t=t-n;this.p=c[n-1];this.q=x[n-1];
if(this.o.length>=640){const o=Float32Array.from(this.o);this.o=[];this.port.postMessage(o,[o.buffer])}return true}}
registerProcessor("p",P)`;
    await ctx.audioWorklet.addModule(
      URL.createObjectURL(new Blob([proc], { type: "text/javascript" })));
    const src = ctx.createMediaStreamSource(stream);
    const node = new AudioWorkletNode(ctx, "p");
    node.port.onmessage = e => onChunk(e.data);
    src.connect(node);
    if (ctx.state === "suspended") await ctx.resume();
    return { stream, ctx };
  }

  return {
    async prepareAndRecord({ contextTitle = "", contextDescription = "" } = {}) {
      const stream = await getMicStream();
      // صندوق الرسائل يسجّل الرسالة الصوتية من نفس التيار بالتوازي مع التفريغ.
      onStream?.(stream);
      try {
        await ensureEngine();
      } catch (err) {
        stream.getTracks().forEach(t => t.stop());
        throw err;
      }
      committed = []; openWords = []; tailWords = [];
      worker.postMessage({
        type: "start",
        lang: "ar-Levantine",
        beam: 4,
        context: contextTitle,
        contextDescription
      });
      try {
        recording = await attachMic(stream, chunk => {
          worker.postMessage({ type: "audio", x: chunk }, [chunk.buffer]);
        });
      } catch (err) {
        stream.getTracks().forEach(t => t.stop());
        worker.postMessage({ type: "stop" });
        throw err;
      }
      onStatus?.("🔴 يسمعك الآن… تكلم بالشامية ثم اضغط إيقاف.");
    },
    async stop() {
      if (!recording || !worker) return transcript();
      const r = recording;
      recording = null;
      r.stream.getTracks().forEach(t => t.stop());
      r.ctx.close().catch(() => {});
      onStatus?.("إنهاء التفريغ ومراجعة النص…");
      const done = new Promise(resolve => { stoppedResolve = resolve; });
      worker.postMessage({ type: "stop" });
      return done;
    },
    cancelDownload() {
      abort?.abort();
    },
    get isRecording() {
      return !!recording;
    },
    dispose() {
      abort?.abort();
      if (recording) {
        recording.stream.getTracks().forEach(t => t.stop());
        recording.ctx.close().catch(() => {});
        recording = null;
      }
      worker?.terminate();
      worker = null;
      ready = false;
    }
  };
}
