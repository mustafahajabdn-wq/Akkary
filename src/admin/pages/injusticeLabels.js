// تسميات مناطق الظلم المشتركة بين الخريطة وجدول التعديل — مصدر واحد
// حتى لا تختلف الصفحتان. الصيغ القصيرة لجدول التعديل الضيق.
export const CONFIDENCE_LABELS = { high: "ثقة عالية", medium: "ثقة متوسطة", low: "ثقة منخفضة" };

export const CATEGORY_LABELS = {
  regulation: "تنظيم ناقل للملكية (مرسوم 66 / قانون 10)",
  expropriation: "استملاك",
  seizure: "استيلاء / مصادرة",
  flooding: "غمر سدود",
  awqaf: "أوقاف",
  displacement: "تهجير / منع عودة",
  agrarian: "إصلاح زراعي / حزام",
  mixed: "مختلط / مراجعة",
};

export const CATEGORY_LABELS_SHORT = {
  ...CATEGORY_LABELS,
  regulation: "تنظيم ناقل للملكية",
};

export const RESTITUTION_LABELS = {
  restored: "✅ رُدت لأصحابها كاملة",
  partially_restored: "🟢 رُدت جزئياً",
  in_progress: "🔄 استرداد جارٍ/متنازع عليه",
  blocked: "⛔ الاسترداد معطّل",
  new_displacement: "🔴 تهجير جديد بعد السقوط",
  unknown: "❔ لا دليل خاص بعد السقوط",
};

export const RESTITUTION_LABELS_SHORT = {
  restored: "✅ رُدت كاملة",
  partially_restored: "🟢 رُدت جزئياً",
  in_progress: "🔄 استرداد جارٍ/متنازع",
  blocked: "⛔ الاسترداد معطّل",
  new_displacement: "🔴 تهجير جديد",
  unknown: "❔ لا دليل خاص",
};
