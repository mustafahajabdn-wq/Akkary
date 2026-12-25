const DEVICE_ID_KEY = "aqari_anonymous_device_id";
let memoryDeviceId = "";

function createDeviceId() {
  try {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  } catch {}
  const bytes = new Uint8Array(16);
  try {
    globalThis.crypto?.getRandomValues?.(bytes);
  } catch {}
  if (!bytes.some(Boolean)) {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map(value => value.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// معرّف عشوائي مجهول لهذا المتصفح فقط: لا اسم ولا هاتف ولا بصمة جهاز.
// مسح بيانات المتصفح أو تغيير الهاتف يجعله جهازاً جديداً في الإحصاء.
export function getAnonymousDeviceId() {
  if (memoryDeviceId) return memoryDeviceId;
  try {
    const saved = window.localStorage.getItem(DEVICE_ID_KEY);
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(saved || "")) {
      memoryDeviceId = saved;
      return saved;
    }
    memoryDeviceId = createDeviceId();
    window.localStorage.setItem(DEVICE_ID_KEY, memoryDeviceId);
    return memoryDeviceId;
  } catch {
    // متصفحات داخل التطبيقات قد تمنع التخزين؛ يبقى المعرّف لعمر الصفحة.
    memoryDeviceId = memoryDeviceId || createDeviceId();
    return memoryDeviceId;
  }
}
