-- طابو أخضر: نظام الحالات (الستوري) — إشراف وصلاحيات
-- الصق هذا الملف كاملاً مرة واحدة في Supabase -> SQL Editor -> Run.
-- آمن لإعادة التشغيل: لا يحذف أي بيانات. بلا أي dollar-quoting
-- حتى لا ينكسر اللصق.
--
-- ماذا يفعل:
-- 1. يوثّق جدول stories ويضيف عمودي image_url وlisting_id
--    (صورة الحالة وربطها بإعلان).
-- 2. سياسات RLS صارمة: القراءة العامة للحالات غير المنتهية فقط،
--    والإنشاء والحذف لصاحب الحالة فقط، ولا تحديث مباشر من المتصفح.
--    تُحذف كل السياسات القديمة على الجدول أولاً حتى لا تبقى سياسة
--    متساهلة تسمح بحذف حالات الغير.
-- 3. مشغّل خادمي يفرض الانتهاء بعد 24 ساعة وتصفير المشاهدات
--    وحد 10 حالات خلال 24 ساعة، فلا يستطيع المتصفح جعل حالته
--    لا تنتهي أو تضخيم مشاهداتها.
-- 4. المشاهدات تزداد عبر دالة increment_story_views فقط.
-- 5. يسمح ببلاغات source = story في جدول reports.
--
-- ملاحظة: حذف الإدارة للحالات يتم خادمياً بمفتاح service_role
-- عبر صفحة «الحالات» في لوحة التحكم، فلا يحتاج سياسة حذف عامة.

create extension if not exists pgcrypto;

create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  type text not null default 'text',
  text text not null check (char_length(text) between 1 and 180),
  bg text not null default '1A4A2E',
  image_url text check (image_url is null or char_length(image_url) <= 1000),
  listing_id bigint,
  views integer not null default 0 check (views >= 0),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours'
);

-- أعمدة قد تغيب في جدول قائم أُنشئ يدوياً
alter table public.stories add column if not exists type text not null default 'text';
alter table public.stories add column if not exists bg text not null default '1A4A2E';
alter table public.stories add column if not exists image_url text;
alter table public.stories add column if not exists listing_id bigint;
alter table public.stories add column if not exists views integer not null default 0;
alter table public.stories add column if not exists created_at timestamptz not null default now();
alter table public.stories add column if not exists expires_at timestamptz not null default now() + interval '24 hours';

comment on table public.stories is
  'حالات المستخدمين (ستوري) تنتهي بعد 24 ساعة، إشرافها من صفحة الحالات في لوحة التحكم';
comment on column public.stories.image_url is
  'صورة الحالة اختيارية، مرفوعة إلى حاوية listing-images في مجلد المستخدم';
comment on column public.stories.listing_id is
  'إعلان مرتبط بالحالة اختيارياً، يفتحه النقر على زر عرض الإعلان في العارض';
comment on column public.stories.expires_at is
  'يفرضه مشغّل خادمي: created_at + 24 ساعة، لا يكتبه المتصفح';
comment on column public.stories.views is
  'يزداد عبر دالة increment_story_views فقط، لا تحديث مباشر من المتصفح';

create index if not exists stories_expires_at_idx
  on public.stories (expires_at desc);
create index if not exists stories_user_created_idx
  on public.stories (user_id, created_at desc);
create index if not exists stories_listing_idx
  on public.stories (listing_id);

-- مشغّل فرض الانتهاء والمشاهدات والحد اليومي
create or replace function public.stories_enforce_rules()
returns trigger
language plpgsql
security definer
set search_path = public
as '
begin
  if tg_op = ''INSERT'' then
    new.created_at := now();
    new.expires_at := now() + interval ''24 hours'';
    new.views := 0;
    if (
      select count(*) from public.stories
      where user_id = new.user_id
        and created_at > now() - interval ''24 hours''
    ) >= 10 then
      raise exception ''story daily limit reached'';
    end if;
  else
    new.created_at := old.created_at;
    new.expires_at := old.expires_at;
    new.user_id := old.user_id;
    if coalesce(current_setting(''app.story_views_rpc'', true), '''') <> ''1'' then
      new.views := old.views;
    end if;
  end if;
  return new;
end
';

drop trigger if exists stories_enforce_rules_trigger on public.stories;
create trigger stories_enforce_rules_trigger
  before insert or update on public.stories
  for each row execute function public.stories_enforce_rules();

-- زيادة المشاهدات عبر RPC فقط
create or replace function public.increment_story_views(story_id text)
returns void
language plpgsql
security definer
set search_path = public
as '
begin
  perform set_config(''app.story_views_rpc'', ''1'', true);
  update public.stories
  set views = coalesce(views, 0) + 1
  where id::text = story_id
    and expires_at > now();
end
';

revoke all on function public.increment_story_views(text) from public;
grant execute on function public.increment_story_views(text) to anon, authenticated;

-- حذف كل السياسات القديمة على stories ثم إنشاء السياسات الصارمة
do '
declare p record;
begin
  for p in
    select policyname from pg_policies
    where schemaname = ''public'' and tablename = ''stories''
  loop
    execute format(''drop policy if exists %I on public.stories'', p.policyname);
  end loop;
end
';

alter table public.stories enable row level security;

revoke all on table public.stories from anon, authenticated;
grant select on table public.stories to anon, authenticated;
grant insert, delete on table public.stories to authenticated;

-- القراءة: الحالات غير المنتهية للجميع (الزائر يرى الشريط)،
-- وصاحب الحالة يرى حالاته حتى بعد انتهائها.
create policy stories_select_public
  on public.stories
  for select
  to anon, authenticated
  using (expires_at > now() or auth.uid() = user_id);

-- الإنشاء: باسم صاحب الحساب نفسه فقط.
create policy stories_insert_own
  on public.stories
  for insert
  to authenticated
  with check (auth.uid() = user_id);

-- الحذف: صاحب الحالة فقط. حذف الإدارة خادمي بمفتاح service_role.
create policy stories_delete_own
  on public.stories
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- لا سياسة UPDATE: لا يستطيع المتصفح تعديل حالة أو مشاهداتها
-- أو تمديد انتهائها. المشاهدات عبر الدالة أعلاه فقط.

-- السماح ببلاغات الحالات في جدول reports:
-- إن وُجد قيد فحص على source لا يشمل story يُستبدل بقيد يشمل
-- الأنواع الأربعة المعروفة. NOT VALID حتى لا يفشل اللصق بسبب
-- بلاغات قديمة بقيم أخرى؛ يطبَّق على البلاغات الجديدة فقط.
do '
declare c record;
begin
  if to_regclass(''public.reports'') is not null then
    for c in
      select conname from pg_constraint
      where conrelid = ''public.reports''::regclass
        and contype = ''c''
        and pg_get_constraintdef(oid) ilike ''%source%''
        and pg_get_constraintdef(oid) not ilike ''%story%''
    loop
      execute format(''alter table public.reports drop constraint %I'', c.conname);
    end loop;
    if not exists (
      select 1 from pg_constraint
      where conrelid = ''public.reports''::regclass
        and conname = ''reports_source_check''
    ) then
      alter table public.reports
        add constraint reports_source_check
        check (source in (''listing'', ''profile'', ''chat'', ''story''))
        not valid;
    end if;
  end if;
end
';
