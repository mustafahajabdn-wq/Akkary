import React, { useEffect, useRef, useState } from "react";
import { MAX_VOICE_SECONDS, MAX_VOICE_TRANSCRIPT_LENGTH, formatVoiceDuration } from "../services/messagingUtils.js";

// صندوق رسائل مثل واتساب لكن بالعربية واتجاه RTL:
// حقل دائري فيه إيموجي يميناً (بداية الاتجاه) ومشبك وكاميرا يساراً داخله،
// وزر دائري أخضر خارج الحقل يساراً (نهاية الاتجاه): ميكروفون يتحول
// لزر إرسال عند الكتابة. ضغط الميكروفون يسجّل رسالة صوتية تُفرَّغ نصاً
// على الجهاز نفسه (TinyASR الموجود في البحث الصوتي) قبل الإرسال،
// فيرى المستخدم النص ويعدّله ثم يرسل الصوت مع نصه أو النص وحده.

const EMOJIS = ["😀", "😂", "🙂", "😍", "🤔", "👍", "🙏", "❤️", "🏠", "🔑", "💰", "📍", "📞", "✅", "⏰", "🤝", "👋", "🌹", "☀️", "🌙", "🔥", "⭐", "💯", "🆗"];
const GREEN = "#22A35A";

const Icon = ({ path, size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={path} /></svg>
);
const PATHS = {
  emoji: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-3.5 6A1.5 1.5 0 1 1 8.5 11 1.5 1.5 0 0 1 8.5 8zm7 0A1.5 1.5 0 1 1 15.5 11 1.5 1.5 0 0 1 15.5 8zM12 18a5.2 5.2 0 0 1-4.3-2.3c-.2-.3 0-.7.4-.7h7.8c.4 0 .6.4.4.7A5.2 5.2 0 0 1 12 18z",
  clip: "M21.4 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48 1.41 1.41-8.49 8.49a.5.5 0 0 0 .71.71L17.29 7.14a2.5 2.5 0 0 0-3.54-3.54L5.18 12.17a4.5 4.5 0 0 0 6.37 6.36l9.19-9.19a1 1 0 0 1 1.41 1.41z",
  camera: "M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM9 2L7.17 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3.17L15 2H9zm3 15a5 5 0 1 1 0-10 5 5 0 0 1 0 10z",
  mic: "M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z",
  // سهم إرسال واتساب معكوس لليسار بما يناسب اتجاه العربية.
  send: "M3.4 20.4l17.45-7.5c.81-.35.81-1.45 0-1.8L3.4 3.6c-.66-.29-1.39.2-1.39.91L2 9.12c0 .5.37.93.87.99L17 12 2.87 13.88c-.5.07-.87.5-.87 1l.01 4.61c0 .71.73 1.2 1.39.91z",
};

function pickRecorderMime() {
  if (typeof MediaRecorder === "undefined") return "";
  return ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]
    .find(type => MediaRecorder.isTypeSupported?.(type)) || "";
}

export default function WhatsAppComposer({
  DC,
  text,
  onTextChange,
  onSendText,
  onSendImage,
  onSendVoice,
  notifyTyping,
  maxLength,
  onNotice,
}) {
  const [showEmoji, setShowEmoji] = useState(false);
  // idle | confirm | loading | recording | finishing | preview
  const [voiceState, setVoiceState] = useState("idle");
  const [voiceStatus, setVoiceStatus] = useState("");
  const [voiceProgress, setVoiceProgress] = useState(null);
  const [partial, setPartial] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [preview, setPreview] = useState(null); // { blob, url, transcript, durationSec }
  const [sendingVoice, setSendingVoice] = useState(false);

  const textRef = useRef(null);
  const galleryRef = useRef(null);
  const cameraRef = useRef(null);
  const sessionRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const startedAtRef = useRef(0);
  const timerRef = useRef(null);
  const stateRef = useRef("idle");
  stateRef.current = voiceState;

  const hasText = !!text.trim();

  // الحقل يكبر مع النص حتى أربعة أسطر مثل واتساب.
  useEffect(() => {
    const el = textRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 104)}px`;
  }, [text, voiceState]);

  useEffect(() => () => {
    clearInterval(timerRef.current);
    sessionRef.current?.dispose();
    streamRef.current?.getTracks().forEach(track => track.stop());
    if (preview?.url) URL.revokeObjectURL(preview.url);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const notice = msg => onNotice?.(msg);

  function startRecorder(stream) {
    chunksRef.current = [];
    const mimeType = pickRecorderMime();
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    recorder.ondataavailable = event => {
      if (event.data?.size) chunksRef.current.push(event.data);
    };
    recorderRef.current = recorder;
    startedAtRef.current = Date.now();
    setElapsed(0);
    recorder.start(250);
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      const seconds = Math.floor((Date.now() - startedAtRef.current) / 1000);
      setElapsed(seconds);
      if (seconds >= MAX_VOICE_SECONDS && stateRef.current === "recording") stopRecording();
    }, 250);
  }

  function stopRecorder() {
    clearInterval(timerRef.current);
    const recorder = recorderRef.current;
    recorderRef.current = null;
    if (!recorder || recorder.state === "inactive") return Promise.resolve(null);
    return new Promise(resolve => {
      recorder.onstop = () => {
        const type = recorder.mimeType || "audio/webm";
        resolve(new Blob(chunksRef.current, { type }));
      };
      recorder.stop();
    });
  }

  async function startVoice({ forceDownload = false, transcribe = true } = {}) {
    if (["loading", "recording", "finishing", "preview"].includes(voiceState)) return;
    setShowEmoji(false);
    setPartial("");
    try {
      if (!transcribe) {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("هذا المتصفح لا يتيح الميكروفون هنا. افتح الموقع في Chrome.");
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        startRecorder(stream);
        setVoiceState("recording");
        setVoiceStatus("🔴 يسجّل الآن… اضغط إيقاف عند الانتهاء.");
        return;
      }
      const mod = await import("../services/voiceSearch.js");
      if (!forceDownload && !(await mod.isVoiceModelCached())) {
        setVoiceState("confirm");
        return;
      }
      setVoiceState("loading");
      setVoiceStatus("تجهيز التفريغ الصوتي…");
      const session = mod.createVoiceSearch({
        onPartial: value => setPartial(value || ""),
        onStatus: value => setVoiceStatus(value),
        onProgress: (pct, value) => {
          setVoiceProgress(pct);
          if (value) setVoiceStatus(value);
        },
        onStream: stream => { streamRef.current = stream; },
      });
      sessionRef.current = session;
      await session.prepareAndRecord({
        contextTitle: "طابو أخضر، شقة، بيت عربي، محل، أرض، طابو أخضر، حكم محكمة، من المالك، بدون وسيط، سعر، متر، غرف، طابق، دولار",
      });
      // التسجيل الصوتي نفسه من نفس تيار الميكروفون، بالتوازي مع التفريغ.
      if (streamRef.current) startRecorder(streamRef.current);
      setVoiceState("recording");
    } catch (err) {
      setVoiceState("idle");
      setVoiceProgress(null);
      setVoiceStatus("");
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      if (err?.name !== "AbortError") notice(err?.message || "تعذّر بدء التسجيل الصوتي");
    }
  }

  async function stopRecording() {
    if (stateRef.current !== "recording") return;
    setVoiceState("finishing");
    setVoiceStatus("إنهاء التسجيل وتفريغ النص…");
    const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    try {
      const [blob, transcript] = await Promise.all([
        stopRecorder(),
        sessionRef.current ? sessionRef.current.stop() : Promise.resolve(""),
      ]);
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      setVoiceStatus("");
      setPartial("");
      if (!blob || blob.size < 800 || durationSec < 1) {
        setVoiceState("idle");
        notice("التسجيل قصير جداً — جرّب مرة أخرى");
        return;
      }
      setPreview({
        blob,
        url: URL.createObjectURL(blob),
        transcript: String(transcript || "").trim().slice(0, MAX_VOICE_TRANSCRIPT_LENGTH),
        durationSec,
      });
      setVoiceState("preview");
    } catch {
      setVoiceState("idle");
      setVoiceStatus("");
      notice("تعذّر إنهاء التسجيل الصوتي");
    }
  }

  async function cancelRecording() {
    clearInterval(timerRef.current);
    await stopRecorder().catch(() => null);
    if (sessionRef.current) await sessionRef.current.stop().catch(() => "");
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    setPartial("");
    setVoiceStatus("");
    setVoiceState("idle");
  }

  function discardPreview() {
    if (preview?.url) URL.revokeObjectURL(preview.url);
    setPreview(null);
    setVoiceState("idle");
  }

  async function sendPreviewVoice() {
    if (!preview || sendingVoice) return;
    setSendingVoice(true);
    const result = await onSendVoice({
      blob: preview.blob,
      transcript: preview.transcript,
      durationSec: preview.durationSec,
    });
    setSendingVoice(false);
    if (result?.ok) discardPreview();
  }

  async function sendPreviewText() {
    const value = preview?.transcript?.trim();
    if (!value || sendingVoice) return;
    setSendingVoice(true);
    const result = await onSendText(value);
    setSendingVoice(false);
    if (result?.ok !== false) discardPreview();
  }

  const sx = {
    wrap: { flexShrink: 0, background: DC.white, borderTop: `1px solid ${DC.border}` },
    bar: {
      display: "flex", alignItems: "flex-end", gap: 8,
      padding: "8px 10px calc(8px + env(safe-area-inset-bottom))",
      position: "relative",
    },
    pill: {
      flex: 1, minWidth: 0, display: "flex", alignItems: "flex-end", gap: 2,
      background: DC.bg, border: `1px solid ${DC.border}`, borderRadius: 26,
      padding: "4px 6px",
    },
    iconBtn: {
      width: 38, height: 38, borderRadius: "50%", border: "none", background: "none",
      color: DC.text2, cursor: "pointer", flexShrink: 0,
      display: "flex", alignItems: "center", justifyContent: "center", padding: 0,
    },
    input: {
      flex: 1, minWidth: 0, border: "none", outline: "none", background: "none",
      resize: "none", fontFamily: "inherit", fontSize: 15, lineHeight: 1.45,
      color: DC.text, padding: "8px 4px", maxHeight: 104, overflowY: "auto",
    },
    greenBtn: {
      width: 48, height: 48, borderRadius: "50%", border: "none", flexShrink: 0,
      background: GREEN, color: "white", cursor: "pointer",
      display: "flex", alignItems: "center", justifyContent: "center", padding: 0,
      boxShadow: "0 2px 8px rgba(34,163,90,0.4)",
    },
    emojiPanel: {
      display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: 2,
      padding: "10px 14px 4px",
    },
    emojiBtn: {
      border: "none", background: "none", fontSize: 23, cursor: "pointer",
      padding: "6px 0", borderRadius: 10, lineHeight: 1.2,
    },
    note: { padding: "10px 16px 2px", fontSize: 12.5, color: DC.text2, lineHeight: 1.7 },
    noteBtns: { display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" },
    chip: {
      border: `1px solid ${DC.border}`, background: DC.bg, color: DC.text,
      borderRadius: 18, padding: "7px 14px", fontSize: 12.5, fontWeight: 700,
      cursor: "pointer", fontFamily: "inherit",
    },
    chipGreen: { background: GREEN, borderColor: GREEN, color: "white" },
    status: {
      padding: "8px 16px 0", fontSize: 12.5, fontWeight: 700,
      color: voiceState === "recording" ? "#b3261e" : DC.primary,
      whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
    },
    progressTrack: { height: 6, background: DC.primarySoft, borderRadius: 99, margin: "6px 16px 0", overflow: "hidden" },
    progressFill: { height: "100%", width: `${voiceProgress || 0}%`, background: GREEN, transition: "width .2s" },
    recBar: {
      display: "flex", alignItems: "center", gap: 10,
      padding: "10px 14px calc(10px + env(safe-area-inset-bottom))",
    },
    recDot: { width: 12, height: 12, borderRadius: "50%", background: "#e02424", flexShrink: 0, animation: "waPulse 1s infinite" },
    recTime: { fontSize: 16, fontWeight: 800, color: DC.text, fontVariantNumeric: "tabular-nums" },
    previewBox: { padding: "10px 14px calc(10px + env(safe-area-inset-bottom))" },
    transcript: {
      width: "100%", boxSizing: "border-box", border: `1px solid ${DC.border}`,
      borderRadius: 14, background: DC.bg, color: DC.text, fontFamily: "inherit",
      fontSize: 14, lineHeight: 1.6, padding: "10px 12px", resize: "none", outline: "none",
      marginTop: 8,
    },
  };

  const pickImage = event => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) onSendImage(file);
  };

  return (
    <div style={sx.wrap}>
      <style>{"@keyframes waPulse{0%,100%{opacity:1}50%{opacity:.25}}@keyframes waPop{from{transform:scale(.6)}to{transform:scale(1)}}.wa-pop{animation:waPop .18s ease}"}</style>
      <input ref={galleryRef} type="file" accept="image/*" style={{ display: "none" }} onChange={pickImage} />
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" style={{ display: "none" }} onChange={pickImage} />

      {voiceState === "confirm" && (
        <div style={sx.note}>
          التفريغ النصي ينزّل نموذجاً عربياً نحو <b>34MB</b> مرة واحدة فقط ثم يُحفظ على جهازك،
          وصوتك يُفرَّغ على جهازك نفسه ولا يُرفع لأي خادم. يُفضَّل Wi-Fi.
          <div style={sx.noteBtns}>
            <button style={{ ...sx.chip, ...sx.chipGreen }} onClick={() => startVoice({ forceDownload: true })}>⬇️ نزّل وفرّغ نصاً</button>
            <button style={sx.chip} onClick={() => startVoice({ transcribe: false })}>🎙️ سجّل بلا نص</button>
            <button style={sx.chip} onClick={() => setVoiceState("idle")}>إلغاء</button>
          </div>
        </div>
      )}

      {(voiceState === "loading" || voiceState === "finishing") && (
        <>
          <div style={sx.status}>{voiceStatus || "جارٍ التجهيز…"}</div>
          {voiceProgress != null && <div style={sx.progressTrack}><div style={sx.progressFill} /></div>}
          {voiceState === "loading" && (
            <div style={{ padding: "6px 16px 0" }}>
              <button style={{ ...sx.chip, padding: "4px 12px" }} onClick={() => sessionRef.current?.cancelDownload()}>إلغاء التنزيل</button>
            </div>
          )}
        </>
      )}

      {voiceState === "recording" && partial && <div style={{ ...sx.status, color: DC.text2 }}>{partial}</div>}

      {voiceState === "preview" && preview ? (
        <div style={sx.previewBox}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 13, fontWeight: 800, color: DC.text }}>🎙️ {formatVoiceDuration(preview.durationSec)}</span>
            <audio controls preload="metadata" src={preview.url} style={{ flex: 1, minWidth: 0, height: 38 }} />
          </div>
          <textarea
            value={preview.transcript}
            maxLength={MAX_VOICE_TRANSCRIPT_LENGTH}
            rows={2}
            placeholder="النص المفرَّغ من صوتك — عدّله قبل الإرسال إن أردت"
            onChange={event => setPreview(current => ({ ...current, transcript: event.target.value }))}
            style={sx.transcript}
          />
          <div style={{ ...sx.noteBtns, marginTop: 10 }}>
            <button style={{ ...sx.chip, ...sx.chipGreen }} disabled={sendingVoice} onClick={sendPreviewVoice}>
              {sendingVoice ? "جارٍ الإرسال…" : "إرسال الصوتية مع نصها"}
            </button>
            {!!preview.transcript.trim() && (
              <button style={sx.chip} disabled={sendingVoice} onClick={sendPreviewText}>إرسال كنص فقط</button>
            )}
            <button style={sx.chip} disabled={sendingVoice} onClick={discardPreview}>🗑 حذف</button>
          </div>
        </div>
      ) : voiceState === "recording" || voiceState === "finishing" ? (
        <div style={sx.recBar}>
          <span style={sx.recDot} />
          <span style={sx.recTime}>{formatVoiceDuration(elapsed)}</span>
          <span style={{ flex: 1, fontSize: 12.5, color: DC.text2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {voiceState === "finishing" ? "إنهاء وتفريغ النص…" : "يسجّل الآن… تكلم بالشامية"}
          </span>
          <button style={sx.chip} disabled={voiceState === "finishing"} onClick={cancelRecording}>🗑 إلغاء</button>
          <button
            style={{ ...sx.greenBtn, width: 44, height: 44 }}
            disabled={voiceState === "finishing"}
            onClick={stopRecording}
            aria-label="إيقاف التسجيل ومعاينته"
            title="إيقاف ومعاينة"
          >
            <span style={{ width: 16, height: 16, borderRadius: 3, background: "white", display: "block" }} />
          </button>
        </div>
      ) : (
        <>
          {showEmoji && (
            <div style={sx.emojiPanel}>
              {EMOJIS.map(emoji => (
                <button
                  key={emoji}
                  style={sx.emojiBtn}
                  onClick={() => {
                    onTextChange((text + emoji).slice(0, maxLength));
                    textRef.current?.focus();
                  }}
                >{emoji}</button>
              ))}
            </div>
          )}
          <div style={sx.bar}>
            <div style={sx.pill}>
              <button
                style={sx.iconBtn}
                onClick={() => setShowEmoji(value => !value)}
                aria-label="الإيموجي"
                title="الإيموجي"
              ><Icon path={PATHS.emoji} /></button>
              <textarea
                ref={textRef}
                value={text}
                maxLength={maxLength}
                rows={1}
                placeholder="رسالة"
                onChange={event => {
                  onTextChange(event.target.value);
                  if (event.target.value.trim()) notifyTyping?.();
                }}
                onKeyDown={event => {
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    if (hasText) { setShowEmoji(false); onSendText(); }
                  }
                }}
                style={sx.input}
              />
              <button
                style={sx.iconBtn}
                onClick={() => galleryRef.current?.click()}
                aria-label="إرفاق صورة"
                title="إرفاق صورة"
              ><Icon path={PATHS.clip} size={21} /></button>
              {!hasText && (
                <button
                  style={sx.iconBtn}
                  onClick={() => cameraRef.current?.click()}
                  aria-label="التقاط صورة"
                  title="التقاط صورة"
                ><Icon path={PATHS.camera} /></button>
              )}
            </div>
            {hasText ? (
              <button
                key="send"
                className="wa-pop"
                style={sx.greenBtn}
                onClick={() => { setShowEmoji(false); onSendText(); }}
                aria-label="إرسال الرسالة"
                title="إرسال"
              ><span style={{ display: "flex", transform: "scaleX(-1)" }}><Icon path={PATHS.send} size={23} /></span></button>
            ) : (
              <button
                key="mic"
                className="wa-pop"
                style={sx.greenBtn}
                onClick={() => startVoice()}
                aria-label="تسجيل رسالة صوتية"
                title="رسالة صوتية"
              ><Icon path={PATHS.mic} size={24} /></button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
