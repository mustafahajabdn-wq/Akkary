-- طابو أخضر: حرمان مستخدم/مكتب من صور الملف — الجزء 1 من 2
-- الصق هذا الملف في Supabase -> SQL Editor -> Run، ثم الجزء الثاني.
-- آمن لإعادة التشغيل: لا يحذف أي بيانات.
-- حقول في حساب المستخدم نفسه (profiles):
--   image_banned      هل هو محروم من صور الملف؟
--   image_ban_reason  سبب الحرمان (اختياري، للإدارة)
--   image_banned_at   تاريخ الحرمان
--   image_banned_by   من حرمه من الإدارة

alter table public.profiles
  add column if not exists image_banned boolean not null default false;

alter table public.profiles
  add column if not exists image_ban_reason text;

alter table public.profiles
  add column if not exists image_banned_at timestamptz;

alter table public.profiles
  add column if not exists image_banned_by uuid
    references public.profiles(id) on delete set null;

create index if not exists profiles_image_banned_idx
  on public.profiles (id)
  where image_banned = true;
