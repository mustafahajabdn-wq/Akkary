// TinyASR recognition worker for the hidden «طابو أخضر» voice test page.
// Adapted from the TinyASR web demo (https://github.com/dkaraush/tinyasr),
// Apache License 2.0 — see LICENSE-tinyasr.txt beside this file.
// Single-threaded on purpose: no cross-origin isolation headers on the site.

let x = null;      // wasm exports
let models = 0;    // tinyasr_models*
let session = 0;   // tinyasr_session*
let cancelFile = false;

const mem = () => new Uint8Array(x.memory.buffer);
function str(p) {
  if (!p) return null;
  const m = mem();
  let e = p;
  while (m[e]) e++;
  return new TextDecoder().decode(m.slice(p, e));
}
function put(bytes) {
  const p = x.tinyasr_alloc(bytes.length);
  mem().set(bytes, p);
  return [p, bytes.length];
}
function cstr(s) {
  return put(new TextEncoder().encode(String(s || "") + "\0"));
}
function free([p, n]) { x.tinyasr_dealloc(p, n); }
function withPcm(a, f) {
  const p = x.tinyasr_alloc(a.length * 4);
  new Float32Array(x.memory.buffer, p, a.length).set(a);
  try { return f(p); } finally { x.tinyasr_dealloc(p, a.length * 4); }
}
function create(make, lang) {
  const l = cstr(lang);
  const err = x.tinyasr_alloc(512);
  mem()[err] = 0;
  const p = make(l[0], err, 512);
  const e = str(err);
  free(l);
  x.tinyasr_dealloc(err, 512);
  if (!p) throw new Error(e || "could not start recognition");
  return p;
}
function setContext(setter, handle, context, description) {
  if ((!context && !description) || !setter) return;
  const title = context ? cstr(context) : null;
  const desc = description ? cstr(description) : null;
  try {
    setter(handle, title ? title[0] : 0, desc ? desc[0] : 0, 0, 0);
  } finally {
    if (title) free(title);
    if (desc) free(desc);
  }
}
function stopSession() {
  if (!session) return;
  const ev = JSON.parse(str(x.tinyasr_session_finish(session)));
  x.tinyasr_session_free(session);
  session = 0;
  postMessage({ type: "events", ev });
}

onmessage = async (ev) => {
  const m = ev.data;
  try {
    if (m.type === "init") {
      const t = performance.now();
      const instance = await WebAssembly.instantiate(m.wasm, {
        env: { now: () => performance.now() / 1000 },
      });
      x = instance.instance.exports;
      const asr = put(new Uint8Array(m.model));
      const vad = put(new Uint8Array(m.vad));
      const err = x.tinyasr_alloc(512);
      mem()[err] = 0;
      models = x.tinyasr_load(asr[0], asr[1], vad[0], vad[1], err, 512);
      const e = str(err);
      free(asr); free(vad); x.tinyasr_dealloc(err, 512);
      if (!models) throw new Error(e || "could not load the Arabic model");
      if (m.para) {
        const para = put(new Uint8Array(m.para));
        const perr = x.tinyasr_alloc(256);
        x.tinyasr_set_para(models, para[0], para[1], perr, 256);
        free(para); x.tinyasr_dealloc(perr, 256);
      }
      postMessage({
        type: "ready",
        version: x.tinyasr_version ? x.tinyasr_version() : null,
        loadMs: Math.round(performance.now() - t),
      });
    } else if (m.type === "start") {
      stopSession();
      session = create(
        (l, err, n) => x.tinyasr_session_new(models, l, x.tinyasr_clock(), m.beam || 4, 0, err, n),
        m.lang
      );
      setContext(x.tinyasr_session_set_context, session, m.context, m.contextDescription);
      postMessage({ type: "started", lang: str(x.tinyasr_session_lang(session)) });
    } else if (m.type === "audio") {
      if (session) {
        const events = JSON.parse(str(withPcm(m.x, (p) => x.tinyasr_session_push(session, p, m.x.length))));
        if (events.length) postMessage({ type: "events", ev: events });
      }
    } else if (m.type === "stop") {
      const t = performance.now();
      stopSession();
      postMessage({ type: "stopped", processMs: Math.round(performance.now() - t) });
    } else if (m.type === "cancelFile") {
      cancelFile = true;
    } else if (m.type === "file") {
      stopSession();
      cancelFile = false;
      const t = performance.now();
      const totalSec = m.x.length / 16000;
      const f = create((l, err, n) => x.tinyasr_file_new(models, l, m.beam || 4, err, n), m.lang);
      setContext(x.tinyasr_file_set_context, f, m.context, m.contextDescription);
      const drain = () => {
        let r;
        while ((r = x.tinyasr_file_next(f))) {
          postMessage({ type: "events", ev: [{ type: "commit", words: JSON.parse(str(r)) }] });
          postMessage({
            type: "progress",
            done: totalSec > 0 ? Math.min(1, x.tinyasr_file_position(f) / totalSec) : 1,
          });
        }
      };
      let chunks = 0;
      for (let off = 0; off < m.x.length && !cancelFile; off += 80000) {
        const ch = m.x.subarray(off, Math.min(off + 80000, m.x.length));
        withPcm(ch, (p) => x.tinyasr_file_push(f, p, ch.length));
        drain();
        if (++chunks % 4 === 0) await new Promise((r) => setTimeout(r, 0));
      }
      if (!cancelFile) {
        x.tinyasr_file_finish(f);
        drain();
      }
      const lang = str(x.tinyasr_file_lang(f));
      x.tinyasr_file_free(f);
      const ms = performance.now() - t;
      postMessage({
        type: "filedone",
        cancelled: cancelFile,
        ms: Math.round(ms),
        rtf: totalSec > 0 ? ms / 1000 / totalSec : 0,
        lang,
      });
    }
  } catch (err) {
    postMessage({ type: "error", text: String((err && err.stack) || err) });
  }
};
