// TinyTranslate worker for the hidden test page: Arabic -> German,
// single-threaded WebAssembly, all on-device. Adapted from the
// TinyTranslate web demo worker (Apache License 2.0,
// see LICENSE-tinytranslate.txt, https://github.com/dkaraush/tinytranslate).

"use strict";

let x = null;
let MEM = null;
let corePtr = 0;
let trPtr = 0;
const langBufs = {};
const inBufs = {};
const outBufs = {};

const mem = () => new Uint8Array(MEM.buffer);
function str(p) {
  if (!p) return "";
  const m = mem();
  let e = p;
  while (m[e]) e++;
  return new TextDecoder().decode(m.slice(p, e));
}
function put(b) {
  const p = x.tinytranslate_alloc(b.length);
  if (!p) throw new Error("WASM allocation failed (" + b.length + " bytes)");
  mem().set(b, p);
  return [p, b.length];
}
function free([p, n]) { x.tinytranslate_dealloc(p, n); }

function ensureCore(buf) {
  if (corePtr) return 0;
  const t = performance.now();
  const a = put(new Uint8Array(buf));
  const err = x.tinytranslate_alloc(256);
  mem()[err] = 0;
  const c = x.tinytranslate_core_load(a[0], a[1], err, 256);
  free(a);
  const e = c ? "" : str(err);
  x.tinytranslate_dealloc(err, 256);
  if (!c) throw new Error(e || "could not load core");
  corePtr = c;
  return performance.now() - t;
}

function ensurePair(src, tgt) {
  if (trPtr) return 0;
  if (!corePtr) throw new Error("core not loaded");
  const sl = langBufs[src], ib = inBufs[src], tl = langBufs[tgt], ob = outBufs[tgt];
  if (!sl || !ib || !tl || !ob) throw new Error("language packs missing for " + src + "->" + tgt);
  const t = performance.now();
  const a = put(sl), b = put(ib), c = put(tl), d = put(ob);
  const err = x.tinytranslate_alloc(256);
  mem()[err] = 0;
  const tr = x.tinytranslate_load(corePtr, a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1], err, 256);
  free(a); free(b); free(c); free(d);
  const e = tr ? "" : str(err);
  x.tinytranslate_dealloc(err, 256);
  if (!tr) throw new Error(e || "could not load " + src + "->" + tgt);
  trPtr = tr;
  return performance.now() - t;
}

onmessage = (ev) => {
  const m = ev.data;
  try {
    if (m.type === "init") {
      x = new WebAssembly.Instance(new WebAssembly.Module(m.wasm), {}).exports;
      MEM = x.memory;
      postMessage({ type: "ready" });
    } else if (m.type === "core") {
      postMessage({ type: "core_loaded", ms: ensureCore(m.buf) });
    } else if (m.type === "pack") {
      if (m.kind === "lang") langBufs[m.lang] = new Uint8Array(m.buf);
      else if (m.kind === "in") inBufs[m.lang] = new Uint8Array(m.buf);
      else outBufs[m.lang] = new Uint8Array(m.buf);
      postMessage({ type: "pack_loaded", kind: m.kind, lang: m.lang });
    } else if (m.type === "translate") {
      const loadMs = ensurePair("ar", "de");
      const utf8 = new TextEncoder().encode(m.text);
      const inp = put(utf8);
      const t0 = performance.now();
      try {
        const s = x.tinytranslate_stream_new(trPtr, inp[0], inp[1], 1, 4, 0);
        if (!s) throw new Error("could not start translation stream");
        let last = "", steps = 0, lastEmit = 0;
        try {
          for (;;) {
            const p = x.tinytranslate_stream_next(s);
            if (!p) break;
            const txt = str(p);
            steps++;
            if (txt !== last) {
              last = txt;
              const now = performance.now();
              if (steps === 1 || now - lastEmit >= 30) {
                lastEmit = now;
                postMessage({ type: "partial", id: m.id, text: last });
              }
            }
          }
        } finally {
          x.tinytranslate_stream_free(s);
        }
        postMessage({ type: "done", id: m.id, text: last, ms: performance.now() - t0, loadMs, steps });
      } finally {
        free(inp);
      }
    }
  } catch (err) {
    postMessage({ type: "error", id: m.id, text: String((err && err.stack) || err) });
  }
};
