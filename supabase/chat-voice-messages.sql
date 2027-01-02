-- الرسائل الصوتية في المحادثات: تُرفع إلى حاوية listing-images نفسها
-- (مجلد chat/{user_id}/voice-...) مثل صور المحادثة، ويُحفظ رابطها
-- ومدتها وتفريغها النصي في محتوى الرسالة. هذا الملف يضمن فقط أن
-- الحاوية تقبل أنواع الصوت إن كانت مقيدة بأنواع محددة؛ إن كانت بلا
-- قيد (allowed_mime_types فارغة) فلا يغيّر شيئاً. آمن لإعادة التشغيل.

update storage.buckets
set allowed_mime_types = (
  select array_agg(distinct mime)
  from unnest(
    coalesce(allowed_mime_types, array[]::text[])
    || array['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/mpeg', 'audio/x-m4a']
  ) as mime
)
where id = 'listing-images'
  and allowed_mime_types is not null;
