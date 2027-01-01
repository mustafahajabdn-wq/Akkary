// حِرفتي — مصدر واحد لصور المهني الموحدة: صورة الكرت الورقي وصور
// الشغل قائمة واحدة مرتبة، الأولى هي الواجهة دائماً، وصورة الكرت
// وحدها موسومة card فتُعرض كاملة بلا قص وبشارة «🪪 كرت».
//
// التخزين: عمود gallery (jsonb: [{url, card}]) هو الأصل بعد تنفيذ
// SQL الدمج. قبل تنفيذه وبعده معاً تُكتب الأعمدة القديمة توافقاً:
// photos = روابط القائمة بترتيبها، وcard_photo_url = رابط الموسومة
// كرتاً — فلا يضيع شيء، والصفوف القديمة (card_photo_url + photos)
// تُقرأ مدمجة: الكرت أولاً موسوماً ثم صور الشغل بترتيبها.
export const MAX_PRO_PHOTOS = 10;

const cleanUrl = v => (typeof v === "string" ? v.trim() : "");

// تطبيع أي شكل وارد: [{url,card}] أو [url]، بلا تكرار وبلا فراغ،
// وكرت واحد كحد أقصى (أول موسومة تبقى، وما بعدها صور عادية).
export function normalizeGallery(list) {
  const out = [];
  const seen = new Set();
  let cardSeen = false;
  for (const item of Array.isArray(list) ? list : []) {
    const url = cleanUrl(typeof item === "string" ? item : item?.url);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    const card = Boolean(item && typeof item === "object" && item.card)
      && !cardSeen;
    if (card) cardSeen = true;
    out.push({ url, card });
  }
  return out;
}

// قائمة صور المهني الموحدة من صفه أياً كان جيل تخزينه.
export function proGallery(p) {
  const gallery = normalizeGallery(p?.gallery);
  if (gallery.length) return gallery;
  // جيل قديم: صورة الكرت أولاً موسومة، ثم صور الشغل بترتيبها.
  const card = cleanUrl(p?.card_photo_url);
  const work = (Array.isArray(p?.photos) ? p.photos : [])
    .map(cleanUrl).filter(Boolean);
  return normalizeGallery([
    ...(card ? [{ url: card, card: true }] : []),
    ...work.map(url => ({ url, card: false })),
  ]);
}

export const proCover = p => proGallery(p)[0] || null;
export const proCardPhoto = p =>
  proGallery(p).find(x => x.card)?.url || "";
export const proWorkPhotos = p =>
  proGallery(p).filter(x => !x.card).map(x => x.url);

// حمولة الحفظ الموحدة + التوافق القديم في كتابة واحدة. photos
// القديمة مقيدة بـ10 في قاعدة البيانات، فتُقص عند 10 هناك فقط —
// القائمة الكاملة في gallery، وقبل SQL صورة الكرت محفوظة دائماً
// في card_photo_url ولو خرجت عن العشر.
export function galleryPayload(items) {
  const gallery = normalizeGallery(items);
  return {
    gallery,
    photos: gallery.map(x => x.url).slice(0, MAX_PRO_PHOTOS),
    card_photo_url: gallery.find(x => x.card)?.url || null,
  };
}

// بلا عمود gallery بعد: نفس الحمولة ناقصة إياه، فتعمل القائمة
// الموحدة على العمودين القديمين وحدهما بلا فقدان.
export function galleryPayloadLegacy(items) {
  const { gallery: _drop, ...legacy } = galleryPayload(items);
  return legacy;
}
