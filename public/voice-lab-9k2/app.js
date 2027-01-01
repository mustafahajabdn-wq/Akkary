// Hidden TinyASR test page for «طابو أخضر».
// The Arabic model is downloaded once (explicit button), cached on the
// device, and all recognition runs locally in a Web Worker + WebAssembly.
// Audio never leaves the device. Adapted in part from the TinyASR web demo
// (Apache License 2.0, see LICENSE-tinyasr.txt).

"use strict";

const $ = (id) => document.getElementById(id);
const CACHE_NAME = "tabu-tinyasr-v10-82df8aa";
const HF = "https://huggingface.co/TelegramMessenger/TinyASR/resolve/main/models/";
const GH = "https://dkaraush.github.io/tinyasr/models/";
const MODEL_FILES = [
  { key: "vad", name: "silero_vad.onnx.gz", label: "كاشف الصوت", mb: 2.0 },
  { key: "para", name: "tinypar.tpar.gz", label: "تقسيم الفقرات", mb: 0.7 },
  { key: "model", name: "ar.tzf.gz", label: "النموذج العربي", mb: 31.3 },
];
const SAMPLES = [
  "بدي شقة بالجميلية بحلب، ثلاث غرف، مساحتها مية وعشرين متر، بحدود خمسة وعشرين ألف دولار، طابو أخضر ومن المالك مباشرة.",
  "عندي محل تجاري بالمزة بدمشق، خمسة وثلاثين متر، طابق أرضي، السعر أربعين ألف دولار وقابل للتفاوض.",
  "مطلوب بيت عربي بحمص القديمة، أربع غرف وصحن دار، حكم محكمة، بحدود ثلاثين ألف.",
  "أرض زراعية قريبة من اللاذقية، دونمين ونص، فيها بير مي وكهربا، الطابو أخضر والإفراز جاهز.",
];

let worker = null;
let ready = false;
let loading = false;
let recording = null;
let fileBusy = false;
let loadAbort = null;
let committed = [];
let openWords = [];
let tailWords = [];
let recChunks = [];
let recStartedAt = 0;
let playerUrl = null;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const fmtMB = (n) => (n / 1048576).toFixed(1) + "MB";
const fmtSec = (s) => (s < 60 ? s.toFixed(1) + " ث" : Math.floor(s / 60) + ":" + String(Math.round(s % 60)).padStart(2, "0"));

function setStatus(text, detail) {
  $("status").textContent = text;
  if (detail !== undefined) $("detail").textContent = detail || "";
}
function wordsText(words) {
  let out = "";
  for (const w of words) {
    if (out && !w.join) out += " ";
    out += w.text;
  }
  return out;
}
function transcript() {
  return [wordsText(committed), wordsText(openWords), wordsText(tailWords)]
    .filter(Boolean).join(" ").replace(/\s+([،.؟!؛:])/g, "$1").trim();
}
function render() {
  const main = [wordsText(committed), wordsText(openWords)].filter(Boolean).join(" ");
  const tail = wordsText(tailWords);
  if (!main && !tail) {
    $("out").innerHTML = '<span class="empty">النص سيظهر هنا أثناء الكلام…</span>';
  } else {
    $("out").innerHTML = esc(main) + (tail ? (main ? " " : "") + '<span class="tail">' + esc(tail) + "</span>" : "");
    $("out").scrollTop = $("out").scrollHeight;
  }
  const text = transcript();
  $("copy").disabled = !text;
  $("clear").disabled = !text;
  const nums = text.match(/[0-9٠-٩]+(?:[.,][0-9٠-٩]+)?/g) || [];
  $("numbers").textContent = nums.length ? "أرقام سمعها: " + nums.join("، ") : "";
}
function clearText() {
  committed = []; openWords = []; tailWords = [];
  render();
  if (typeof clearGerman === "function") clearGerman();
}
function onEvents(events) {
  for (const e of events || []) {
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
  render();
}

// ---- download + device cache ---------------------------------------------

async function gunzip(buf) {
  const b = new Uint8Array(buf, 0, Math.min(2, buf.byteLength));
  if (b[0] !== 0x1f || b[1] !== 0x8b) return buf; // already unpacked by the server
  if (typeof DecompressionStream !== "function") {
    throw new Error("هذا المتصفح لا يدعم فك ضغط النموذج. جرّب Chrome حديثاً.");
  }
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}

async function fetchWithProgress(url, signal, onBytes) {
  const r = await fetch(url, { signal, mode: "cors", credentials: "omit" });
  if (!r.ok) throw new Error(url + " → " + r.status);
  if (!r.body || !r.body.getReader) {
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
  const cache = "caches" in window ? await caches.open(file.cacheName || CACHE_NAME).catch(() => null) : null;
  const key = new URL("cache/" + file.name, location.href).href;
  if (cache) {
    const hit = await cache.match(key).catch(() => null);
    if (hit) {
      const buf = await hit.arrayBuffer();
      onProgress(buf.byteLength, true);
      return { buf, cached: true, source: "من كاش الجهاز" };
    }
  }
  const urls = file.urls || [HF + file.name, GH + file.name];
  let lastErr = null;
  for (const url of urls) {
    try {
      const buf = await fetchWithProgress(url, signal, (n) => onProgress(n, false));
      if (cache) {
        await cache.put(key, new Response(buf, {
          headers: { "Content-Type": "application/octet-stream" },
        })).catch(() => {});
      }
      return { buf, cached: false, source: new URL(url).hostname };
    } catch (err) {
      if (err && err.name === "AbortError") throw err;
      lastErr = err;
    }
  }
  throw lastErr || new Error("تعذّر تنزيل " + file.name);
}

async function pickWasm(signal, onProgress) {
  const relaxed = await getFile(
    { name: "tinyasr-relaxed.wasm", urls: [new URL("tinyasr-relaxed.wasm", location.href).href] },
    signal, onProgress
  ).catch(() => null);
  if (relaxed && WebAssembly.validate(relaxed.buf)) return { ...relaxed, variant: "relaxed-SIMD" };
  const plain = await getFile(
    { name: "tinyasr.wasm", urls: [new URL("tinyasr.wasm", location.href).href] },
    signal, onProgress
  );
  return { ...plain, variant: "SIMD" };
}

function setControls() {
  $("load").disabled = loading || ready;
  $("load").textContent = ready ? "✅ النموذج جاهز" : loading ? "جارٍ التجهيز…" : "⬇️ حمّل النموذج وجهّزه";
  $("cancelLoad").classList.toggle("hidden", !loading);
  $("mic").disabled = !ready || fileBusy;
  $("cancelFile").classList.toggle("hidden", !fileBusy);
  $("file").disabled = !ready || !!recording || fileBusy;
  $("fileBtn").style.opacity = $("file").disabled ? ".45" : "1";
  const lock = !!recording || fileBusy;
  $("lang").disabled = lock;
  $("beam").disabled = lock;
  $("context").disabled = lock;
}

async function ensureEngine() {
  if (ready || loading) return;
  loading = true;
  loadAbort = new AbortController();
  setControls();
  const totalMB = MODEL_FILES.reduce((s, f) => s + f.mb, 0) + 0.9;
  let doneMB = 0;
  const bar = $("progress");
  bar.classList.remove("hidden");
  bar.value = 0;
  const started = performance.now();
  const notes = [];
  try {
    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(() => {});
    }
    const parts = {};
    const wasm = await pickWasm(loadAbort.signal, (n, cached) => {
      bar.value = Math.min(100, ((doneMB + n / 1048576) / totalMB) * 100);
      setStatus(cached ? "محرك التفريغ من كاش الجهاز…" : "تنزيل محرك التفريغ… " + fmtMB(n));
    });
    parts.wasm = wasm.buf;
    doneMB += 0.9;
    notes.push("المحرك " + wasm.variant + " (" + wasm.source + ")");
    for (const file of MODEL_FILES) {
      const got = await getFile(file, loadAbort.signal, (n, cached) => {
        bar.value = Math.min(100, ((doneMB + n / 1048576) / totalMB) * 100);
        setStatus(
          cached
            ? file.label + " من كاش الجهاز…"
            : "تنزيل " + file.label + "… " + fmtMB(n) + " من نحو " + file.mb + "MB"
        );
      });
      parts[file.key] = await gunzip(got.buf);
      doneMB += file.mb;
      notes.push(file.label + ": " + got.source);
    }
    bar.value = 100;
    setStatus("تحميل النموذج في الذاكرة…", notes.join(" · "));
    worker = new Worker(new URL("worker.js", location.href));
    worker.onmessage = onWorker;
    worker.onerror = (e) => setStatus("خطأ في محرك التفريغ.", String(e.message || e));
    const readyPromise = new Promise((resolve, reject) => {
      worker._readyResolve = resolve;
      worker._readyReject = reject;
    });
    worker.postMessage(
      { type: "init", wasm: parts.wasm, model: parts.model, vad: parts.vad, para: parts.para },
      [parts.wasm, parts.model, parts.vad, parts.para]
    );
    const info = await readyPromise;
    ready = true;
    const secs = (performance.now() - started) / 1000;
    $("mDownload").textContent = fmtSec(secs);
    $("mLoad").textContent = fmtSec(info.loadMs / 1000);
    setStatus(
      "✅ جاهز. اضغط «ابدأ التسجيل» وتكلم بالشامية.",
      notes.join(" · ") + (info.version ? " · TinyASR v" + info.version : "")
    );
  } catch (err) {
    if (worker) { worker.terminate(); worker = null; }
    if (err && err.name === "AbortError") {
      setStatus("أُلغي التنزيل. ما اكتمل منه محفوظ في الكاش.", "");
    } else {
      setStatus("تعذّر تجهيز النموذج.", String((err && err.message) || err));
    }
  } finally {
    loading = false;
    loadAbort = null;
    bar.classList.add("hidden");
    setControls();
  }
}

function onWorker(ev) {
  const m = ev.data;
  if (m.type === "ready") {
    if (worker && worker._readyResolve) worker._readyResolve(m);
  } else if (m.type === "events") {
    onEvents(m.ev);
  } else if (m.type === "stopped") {
    const audioSec = recChunks.reduce((s, c) => s + c.length, 0) / 16000;
    $("mAudio").textContent = fmtSec(audioSec);
    $("mSpeed").textContent = "إنهاء خلال " + fmtSec(m.processMs / 1000);
    setStatus("✅ انتهى التسجيل. النص النهائي أعلاه.");
    setControls();
    translateToGerman(true);
  } else if (m.type === "progress") {
    setStatus("تفريغ الملف… " + Math.round(m.done * 100) + "%");
  } else if (m.type === "filedone") {
    fileBusy = false;
    $("mSpeed").textContent = m.rtf > 0 ? (1 / m.rtf).toFixed(1) + "× أسرع من الزمن الحقيقي" : "—";
    setStatus(m.cancelled ? "أُلغي تفريغ الملف." : "✅ انتهى تفريغ الملف خلال " + fmtSec(m.ms / 1000) + ".");
    setControls();
    if (!m.cancelled) translateToGerman(true);
  } else if (m.type === "error") {
    fileBusy = false;
    if (worker && worker._readyReject) worker._readyReject(new Error(m.text));
    setStatus("حدث خطأ أثناء التفريغ.", m.text);
    setControls();
  }
}

// ---- microphone ------------------------------------------------------------

async function openMic(onChunk) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error("هذا المتصفح لا يتيح الميكروفون هنا. افتح الرابط في Chrome.");
  }
  // Raw audio: the model was trained without browser echo/noise processing.
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  const ctx = new AudioContext();
  const proc = `class P extends AudioWorkletProcessor{constructor(){super();this.r=sampleRate/16000;this.t=0;this.p=0;this.q=0;this.o=[]}
process(i){const c=i[0][0];if(!c)return true;const r=this.r,n=c.length,x=new Float32Array(n);
for(let j=0;j<n;j++){const a=j>0?c[j-1]:this.p,b=c[j],d=j+1<n?c[j+1]:c[j];x[j]=r>=2?(a+b+d)/3:b}
let t=this.t;while(t<n-1){const k=Math.floor(t),f=t-k,a=k<0?this.q:x[k];this.o.push(a+(x[k+1]-a)*f);t+=r}
this.t=t-n;this.p=c[n-1];this.q=x[n-1];
if(this.o.length>=640){const o=Float32Array.from(this.o);this.o=[];this.port.postMessage(o,[o.buffer])}return true}}
registerProcessor("p",P)`;
  await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([proc], { type: "text/javascript" })));
  const src = ctx.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(ctx, "p");
  node.port.onmessage = (e) => onChunk(e.data);
  src.connect(node);
  if (ctx.state === "suspended") await ctx.resume();
  return { stream, ctx };
}

function wavBlob(chunks) {
  const n = chunks.reduce((s, c) => s + c.length, 0);
  const b = new DataView(new ArrayBuffer(44 + 2 * n));
  const put = (o, t) => { for (let i = 0; i < t.length; i++) b.setUint8(o + i, t.charCodeAt(i)); };
  put(0, "RIFF"); b.setUint32(4, 36 + 2 * n, true); put(8, "WAVEfmt ");
  b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
  b.setUint32(24, 16000, true); b.setUint32(28, 32000, true);
  b.setUint16(32, 2, true); b.setUint16(34, 16, true); put(36, "data");
  b.setUint32(40, 2 * n, true);
  let o = 44;
  for (const c of chunks) for (const v of c) {
    b.setInt16(o, Math.max(-1, Math.min(1, v)) * 32767, true); o += 2;
  }
  return new Blob([b], { type: "audio/wav" });
}

async function toggleMic() {
  if (recording) {
    const r = recording;
    recording = null;
    r.stream.getTracks().forEach((t) => t.stop());
    r.ctx.close().catch(() => {});
    $("mic").textContent = "🎙️ ابدأ التسجيل";
    $("mic").classList.remove("danger");
    $("mic").classList.add("primary");
    setStatus("إنهاء التفريغ ومراجعة النص…");
    worker.postMessage({ type: "stop" });
    if (recChunks.length) {
      if (playerUrl) URL.revokeObjectURL(playerUrl);
      playerUrl = URL.createObjectURL(wavBlob(recChunks));
      $("player").src = playerUrl;
      $("player").classList.remove("hidden");
    }
    setControls();
    return;
  }
  try {
    clearText();
    recChunks = [];
    worker.postMessage({
      type: "start",
      lang: $("lang").value,
      beam: Number($("beam").value),
      context: $("context").value.trim(),
    });
    recording = await openMic((chunk) => {
      recChunks.push(chunk.slice());
      worker.postMessage({ type: "audio", x: chunk }, [chunk.buffer]);
      const sec = (performance.now() - recStartedAt) / 1000;
      $("mic").textContent = "⏹️ أوقف التسجيل · " + fmtSec(sec);
    });
    recStartedAt = performance.now();
    $("mic").textContent = "⏹️ أوقف التسجيل";
    $("mic").classList.remove("primary");
    $("mic").classList.add("danger");
    setStatus("🔴 يسمعك الآن… تكلم بالشامية.");
    setControls();
  } catch (err) {
    recording = null;
    const denied = err && (err.name === "NotAllowedError" || err.name === "SecurityError");
    setStatus(
      denied ? "الميكروفون مرفوض أو محجوب في هذا المتصفح." : "تعذّر فتح الميكروفون.",
      denied
        ? "اسمح بالميكروفون من إعدادات الموقع، أو افتح الرابط في Chrome خارج فيسبوك."
        : String((err && err.message) || err)
    );
    setControls();
  }
}

// ---- file transcription ----------------------------------------------------

async function transcribeFile(file) {
  if (!ready || fileBusy) return;
  fileBusy = true;
  clearText();
  setControls();
  try {
    setStatus("قراءة الملف الصوتي…");
    const tmp = new AudioContext();
    const decoded = await tmp.decodeAudioData(await file.arrayBuffer());
    tmp.close().catch(() => {});
    const off = new OfflineAudioContext(1, Math.ceil(decoded.duration * 16000), 16000);
    const src = off.createBufferSource();
    src.buffer = decoded;
    src.connect(off.destination);
    src.start();
    const x = (await off.startRendering()).getChannelData(0).slice();
    $("mAudio").textContent = fmtSec(x.length / 16000);
    if (playerUrl) URL.revokeObjectURL(playerUrl);
    playerUrl = URL.createObjectURL(file);
    $("player").src = playerUrl;
    $("player").classList.remove("hidden");
    setStatus("تفريغ الملف… 0%");
    worker.postMessage(
      { type: "file", x, lang: $("lang").value, beam: Number($("beam").value), context: $("context").value.trim() },
      [x.buffer]
    );
  } catch (err) {
    fileBusy = false;
    setStatus("تعذّر قراءة هذا الملف.", String((err && err.message) || err));
    setControls();
  }
}


// ---- Arabic -> German translation (TinyTranslate, on-device) -------------

const DE_CACHE = "tabu-tinytranslate-v1";
const DE_BASE = "https://dkaraush.github.io/tinytranslate/models/";
const DE_FILES = [
  { kind: "core", lang: "", name: "core.ttpack.gz", label: "نواة الترجمة", mb: 25.4 },
  { kind: "lang", lang: "ar", name: "ar.ttpack.gz", label: "العربية", mb: 3.4 },
  { kind: "in", lang: "ar", name: "ar_in.ttpack.gz", label: "فهم العربية", mb: 7.0 },
  { kind: "lang", lang: "de", name: "de.ttpack.gz", label: "الألمانية", mb: 3.4 },
  { kind: "out", lang: "de", name: "de_out.ttpack.gz", label: "كتابة الألمانية", mb: 7.5 },
];
let deWorker = null;
let deReady = false;
let deLoading = false;
let deCached = false;
let deAbort = null;
let deText = "";
let deReqId = 0;
const deWaiters = {};

function setDeStatus(text) { $("deStatus").textContent = text; }
function clearGerman() {
  deText = "";
  $("deOut").innerHTML = '<span class="empty">Die deutsche Übersetzung erscheint hier…</span>';
  $("deCopy").disabled = true;
}
function renderGerman(text) {
  deText = text;
  $("deOut").textContent = text;
  $("deCopy").disabled = !text;
}
function setDeControls() {
  $("deLoad").disabled = deLoading;
  $("deLoad").textContent = deLoading
    ? "جارٍ تجهيز الترجمة…"
    : deReady
      ? "🇩🇪 ترجم النص الحالي"
      : "⬇️ نزّل نموذج الترجمة وترجم";
  $("deCancel").classList.toggle("hidden", !deLoading);
  $("deWarn").classList.toggle("hidden", deReady || deCached);
}

async function pickTranslateWasm(signal, onProgress) {
  const relaxed = await getFile(
    { name: "tinytranslate-relaxed.wasm", cacheName: DE_CACHE, urls: [new URL("tinytranslate-relaxed.wasm", location.href).href] },
    signal, onProgress
  ).catch(() => null);
  if (relaxed && WebAssembly.validate(relaxed.buf)) return relaxed.buf;
  const plain = await getFile(
    { name: "tinytranslate.wasm", cacheName: DE_CACHE, urls: [new URL("tinytranslate.wasm", location.href).href] },
    signal, onProgress
  );
  return plain.buf;
}

function dePostAndWait(key, msg, transfer) {
  return new Promise((resolve, reject) => {
    deWaiters[key] = { resolve, reject };
    deWorker.postMessage(msg, transfer || []);
  });
}

async function ensureTranslateEngine() {
  if (deReady) return true;
  if (deLoading) return false;
  deLoading = true;
  deAbort = new AbortController();
  setDeControls();
  const totalMB = DE_FILES.reduce((s, f) => s + f.mb, 0) + 0.6;
  let doneMB = 0;
  const bar = $("deProgress");
  bar.classList.remove("hidden");
  bar.value = 0;
  try {
    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(() => {});
    }
    const wasm = await pickTranslateWasm(deAbort.signal, (n, cached) => {
      bar.value = Math.min(100, ((doneMB + n / 1048576) / totalMB) * 100);
      setDeStatus(cached ? "محرك الترجمة من كاش الجهاز…" : "تنزيل محرك الترجمة… " + fmtMB(n));
    });
    doneMB += 0.6;
    deWorker = new Worker(new URL("translate-worker.js", location.href));
    deWorker.onmessage = onTranslateWorker;
    deWorker.onerror = (e) => setDeStatus("خطأ في محرك الترجمة: " + String(e.message || e));
    await dePostAndWait("ready", { type: "init", wasm }, [wasm]);
    for (const file of DE_FILES) {
      const got = await getFile(
        { name: file.name, cacheName: DE_CACHE, urls: [DE_BASE + file.name] },
        deAbort.signal,
        (n, cached) => {
          bar.value = Math.min(100, ((doneMB + n / 1048576) / totalMB) * 100);
          setDeStatus(
            cached
              ? file.label + " من كاش الجهاز…"
              : "تنزيل " + file.label + "… " + fmtMB(n) + " من نحو " + file.mb + "MB"
          );
        }
      );
      const buf = await gunzip(got.buf);
      doneMB += file.mb;
      if (file.kind === "core") {
        await dePostAndWait("core", { type: "core", buf }, [buf]);
      } else {
        await dePostAndWait(file.kind + ":" + file.lang,
          { type: "pack", kind: file.kind, lang: file.lang, buf }, [buf]);
      }
    }
    bar.value = 100;
    deReady = true;
    deCached = true;
    setDeStatus("✅ نموذج الترجمة جاهز. كل جملة عربية بعد الكلام ستُترجم تلقائياً.");
    return true;
  } catch (err) {
    if (deWorker) { deWorker.terminate(); deWorker = null; }
    if (err && err.name === "AbortError") {
      setDeStatus("أُلغي تنزيل نموذج الترجمة. ما اكتمل منه محفوظ في الكاش.");
    } else {
      setDeStatus("تعذّر تجهيز الترجمة: " + String((err && err.message) || err));
    }
    return false;
  } finally {
    deLoading = false;
    deAbort = null;
    bar.classList.add("hidden");
    setDeControls();
  }
}

function onTranslateWorker(ev) {
  const m = ev.data;
  if (m.type === "ready") {
    deWaiters.ready?.resolve();
    delete deWaiters.ready;
  } else if (m.type === "core_loaded") {
    deWaiters.core?.resolve();
    delete deWaiters.core;
  } else if (m.type === "pack_loaded") {
    const key = m.kind + ":" + m.lang;
    deWaiters[key]?.resolve();
    delete deWaiters[key];
  } else if (m.type === "partial") {
    if (m.id === deReqId) renderGerman(m.text);
  } else if (m.type === "done") {
    if (m.id !== deReqId) return;
    renderGerman(m.text);
    setDeStatus("✅ تُرجمت على الجهاز خلال " + fmtSec(m.ms / 1000) + ".");
  } else if (m.type === "error") {
    for (const k of Object.keys(deWaiters)) {
      deWaiters[k].reject(new Error(m.text));
      delete deWaiters[k];
    }
    setDeStatus("حدث خطأ أثناء الترجمة: " + m.text);
  }
}

async function translateToGerman(auto) {
  const text = transcript() || (auto ? "" : $("prompt").textContent.trim());
  if (!text) {
    if (!auto) setDeStatus("تكلم أولاً أو فرّغ ملفاً، ثم اضغط الترجمة.");
    return;
  }
  if (!deReady && auto && !deCached) {
    setDeStatus("النص العربي جاهز. اضغط «نزّل نموذج الترجمة وترجم» مرة واحدة، وبعدها ستُترجم كل جملة تلقائياً بعد الكلام.");
    $("deLoad").scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  if (!(await ensureTranslateEngine())) return;
  const id = ++deReqId;
  setDeStatus("جارٍ الترجمة إلى الألمانية…");
  deWorker.postMessage({ type: "translate", id, text });
}

// ---- wire up ----------------------------------------------------------------

for (const s of SAMPLES) {
  const b = document.createElement("button");
  b.className = "chip";
  b.textContent = s.slice(0, 34) + "…";
  b.onclick = () => { $("prompt").textContent = s; };
  $("samples").appendChild(b);
}
$("load").onclick = ensureEngine;
$("cancelLoad").onclick = () => loadAbort && loadAbort.abort();
$("clearCache").onclick = async () => {
  if (recording || fileBusy) return;
  if (worker) { worker.terminate(); worker = null; }
  ready = false;
  if (deWorker) { deWorker.terminate(); deWorker = null; }
  deReady = false;
  deCached = false;
  clearGerman();
  setDeStatus("نموذج الترجمة لم يُحمَّل بعد.");
  setDeControls();
  if ("caches" in window) {
    await caches.delete(CACHE_NAME).catch(() => {});
    await caches.delete(DE_CACHE).catch(() => {});
  }
  $("mDownload").textContent = "—";
  $("mLoad").textContent = "—";
  setStatus("حُذف النموذج من هذا الجهاز. التنزيل القادم سيكون من جديد.");
  setControls();
};
$("mic").onclick = toggleMic;
$("cancelFile").onclick = () => worker && worker.postMessage({ type: "cancelFile" });
$("file").onchange = () => {
  const f = $("file").files[0];
  $("file").value = "";
  if (f) transcribeFile(f);
};
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(transcript());
    setStatus("📋 نُسخ النص.");
  } catch {
    setStatus("تعذّر النسخ التلقائي؛ حدّد النص وانسخه يدوياً.");
  }
};
$("clear").onclick = clearText;
$("deLoad").onclick = () => translateToGerman(false);
$("deCancel").onclick = () => deAbort && deAbort.abort();
$("deCopy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(deText);
    setDeStatus("📋 نُسخت الترجمة الألمانية.");
  } catch {
    setDeStatus("تعذّر النسخ التلقائي؛ حدّد الترجمة وانسخها يدوياً.");
  }
};
render();
setControls();
setDeControls();
if ("caches" in window) {
  caches.open(DE_CACHE)
    .then((c) => c.match(new URL("cache/core.ttpack.gz", location.href).href))
    .then((hit) => {
      if (hit) {
        deCached = true;
        setDeStatus("نموذج الترجمة محفوظ على هذا الجهاز. بعد الكلام ستُترجم الجملة تلقائياً.");
        setDeControls();
      }
    })
    .catch(() => {});
}
if ("caches" in window) {
  caches.open(CACHE_NAME)
    .then((c) => c.match(new URL("cache/ar.tzf.gz", location.href).href))
    .then((hit) => {
      if (hit && !ready && !loading) {
        setStatus("النموذج محفوظ على هذا الجهاز. اضغط «حمّل النموذج وجهّزه» وسيبدأ من الكاش بلا تنزيل.");
      }
    })
    .catch(() => {});
}
