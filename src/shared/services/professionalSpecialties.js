// حِرفتي — مصدر واحد لقائمة الحرف وأيقوناتها، يستورده الكل:
// نموذج الانضمام والتعديل والبطاقات والتفاصيل والإدارة.
export const SPECIALTIES = ["الإكساء والتعهدات","التمديدات الصحية","تمديد كهرباء","بلاط","سيراميك","بناء وعمار","طاقة شمسية وبطاريات","طاقة شمسية لتسخين الماء","نجارة أبواب وشبابيك خشب","أبواب وشبابيك ألمنيوم","دهان","تكييف","غير ذلك"];
export const SPEC_ICON = { "الإكساء والتعهدات":"🏠","التمديدات الصحية":"🔧","تمديد كهرباء":"⚡","بلاط":"🧱","سيراميك":"🔲","بناء وعمار":"🏗️","طاقة شمسية وبطاريات":"🔋","طاقة شمسية لتسخين الماء":"☀️","نجارة أبواب وشبابيك خشب":"🪚","أبواب وشبابيك ألمنيوم":"🪟","دهان":"🎨","تكييف":"❄️","غير ذلك":"🔨" };
// حرف المهني كما تُعرض: من القائمة الحالية فقط، بلا تكرار.
export const cleanSpecialties = list =>
  [...new Set(Array.isArray(list) ? list : [])].filter(s => SPECIALTIES.includes(s));

// «غير ذلك»: يكتب المهني حرفته بنفسه في custom_specialty، وتظهر
// على بطاقته بدل «غير ذلك» بأيقونة 🔨. قبل تنفيذ SQL العمود تُحفظ
// داخل specialties بصيغة «غير ذلك: حداد أبواب» توافقاً فلا تضيع،
// والقراءة تفهم الصيغتين، وSQL يرحّل المرمّزة للعمود.
export const OTHER_SPECIALTY = "غير ذلك";
export const CUSTOM_SPECIALTY_MAX = 60;
export const cleanCustomSpecialty = v =>
  String(v ?? "").replace(/\s+/g, " ").trim().slice(0, CUSTOM_SPECIALTY_MAX);
const OTHER_PREFIX = OTHER_SPECIALTY + ":";
const encodedCustom = list => {
  for (const s of Array.isArray(list) ? list : [])
    if (typeof s === "string" && s.startsWith(OTHER_PREFIX))
      return cleanCustomSpecialty(s.slice(OTHER_PREFIX.length));
  return "";
};
export const customSpecialtyOf = p =>
  cleanCustomSpecialty(p?.custom_specialty) || encodedCustom(p?.specialties);
// حرف المهني كما تُعرض للزبائن والإدارة: «غير ذلك» تصير حرفته
// المكتوبة إن وجدت، وبقية الحرف من القائمة الحالية فقط بلا تكرار.
export const proSpecialties = p => {
  const custom = customSpecialtyOf(p);
  const list = Array.isArray(p) ? p : p?.specialties;
  return [...new Set((Array.isArray(list) ? list : []).map(s =>
    s === OTHER_SPECIALTY || (typeof s === "string" && s.startsWith(OTHER_PREFIX))
      ? (custom || OTHER_SPECIALTY) : s)
    .filter(s => SPECIALTIES.includes(s) || (custom && s === custom)))];
};
export const specIcon = s => SPEC_ICON[s] || "🔨";
// حرف النموذج: القائمة الحالية، و«غير ذلك» مختارة إن عنده حرفة مكتوبة.
export const specialtiesForForm = p => {
  const list = cleanSpecialties(p?.specialties);
  if (customSpecialtyOf(p) && !list.includes(OTHER_SPECIALTY))
    list.push(OTHER_SPECIALTY);
  return list;
};
// توافق ما قبل SQL العمود: الحرفة المكتوبة داخل specialties نفسها.
export const encodeCustomInSpecialties = (list, custom) => {
  const c = cleanCustomSpecialty(custom);
  return (Array.isArray(list) ? list : []).map(s =>
    s === OTHER_SPECIALTY && c ? `${OTHER_PREFIX} ${c}` : s);
};
