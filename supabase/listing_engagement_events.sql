-- طابو أخضر: أجهزة فريدة لنقرات واتساب والهاتف والمشاهدات
-- الصق هذا الملف كاملاً مرة واحدة في Supabase -> SQL Editor -> Run.
-- آمن لإعادة التشغيل: لا يحذف أي بيانات. بلا أي dollar-quoting
-- حتى لا ينكسر اللصق.
--
-- ماذا يفعل:
-- 1. ينشئ جدول أحداث تفاعل: إعلان + نوع الحدث + معرّف جهاز
--    عشوائي مجهول محفوظ في متصفح الزائر. لا اسم ولا هاتف
--    ولا بصمة جهاز ولا عنوان IP.
-- 2. دالة record_listing_engagement تسجل الحدث وتزيد عدّاد
--    الإعلان (views / phone_clicks / whatsapp_clicks) في
--    عملية واحدة، فلا يتضاعف العدّ.
-- 3. الجدول مغلق على الزوار تماماً؛ القراءة للإدارة فقط
--    خادمياً، والكتابة عبر الدالة فقط.
-- 4. الأرقام القديمة قبل تشغيل هذا الملف تبقى بلا جهاز،
--    فالأجهزة الفريدة تبدأ من لحظة التفعيل.

create extension if not exists pgcrypto;

create table if not exists public.listing_engagement_events (
  id bigint generated always as identity primary key,
  listing_id bigint not null references public.listings(id) on delete cascade,
  event_type text not null check (event_type in ('view', 'phone', 'whatsapp')),
  device_id uuid not null,
  created_at timestamptz not null default now()
);

alter table public.listing_engagement_events
  add column if not exists created_at timestamptz not null default now();

comment on table public.listing_engagement_events is
  'أحداث مشاهدة ونقر هاتف وواتساب مع معرّف جهاز عشوائي مجهول، لعدّ الأجهزة الفريدة ومتوسط التكرار في الإدارة';
comment on column public.listing_engagement_events.device_id is
  'معرّف عشوائي يولّد في متصفح الزائر ويحفظ فيه، بلا أي بيانات شخصية';

create index if not exists listing_engagement_events_listing_idx
  on public.listing_engagement_events (listing_id, event_type, device_id);
create index if not exists listing_engagement_events_created_idx
  on public.listing_engagement_events (created_at desc);

alter table public.listing_engagement_events enable row level security;
revoke all on table public.listing_engagement_events from anon, authenticated;

create or replace function public.record_listing_engagement(
  p_listing_id bigint,
  p_event_type text,
  p_device_id uuid
)
returns bigint
language plpgsql
security definer
set search_path = public
as '
declare
  next_value bigint;
begin
  if p_event_type not in (''view'', ''phone'', ''whatsapp'') then
    raise exception ''invalid event type'';
  end if;
  if p_device_id is null then
    raise exception ''missing device id'';
  end if;

  insert into public.listing_engagement_events (listing_id, event_type, device_id)
  values (p_listing_id, p_event_type, p_device_id);

  if p_event_type = ''view'' then
    update public.listings
    set views = coalesce(views, 0) + 1
    where id = p_listing_id
    returning views into next_value;
  elsif p_event_type = ''phone'' then
    update public.listings
    set phone_clicks = coalesce(phone_clicks, 0) + 1
    where id = p_listing_id
    returning phone_clicks into next_value;
  else
    update public.listings
    set whatsapp_clicks = coalesce(whatsapp_clicks, 0) + 1
    where id = p_listing_id
    returning whatsapp_clicks into next_value;
  end if;

  if next_value is null then
    raise exception ''listing not found'';
  end if;
  return next_value;
end
';

revoke all on function public.record_listing_engagement(bigint, text, uuid) from public;
grant execute on function public.record_listing_engagement(bigint, text, uuid)
  to anon, authenticated;
