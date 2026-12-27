-- طابو أخضر: صفحة الزوار — مصدر الدخول والجهاز والصفحات والمدة
-- الصق هذا الملف كاملاً مرة واحدة في Supabase -> SQL Editor -> Run.
-- آمن لإعادة التشغيل: لا يحذف أي بيانات. بلا أي dollar-quoting
-- حتى لا ينكسر اللصق.
--
-- ماذا يفعل:
-- 1. جدول جلسات زوار: مصدر الدخول وصفحة الدخول ونوع الجهاز
--    والمتصفح ونظام التشغيل والمتصفح الداخلي والتطبيق المثبت
--    واللغة ومقاس الشاشة، مع معرّف جهاز عشوائي مجهول.
--    لا عنوان IP ولا اسم ولا هاتف للزائر المجهول، والمسجل
--    يُربط بحسابه فقط.
-- 2. جدول صفحات الجلسة: كل صفحة زارها بالترتيب ومدة بقائه
--    فيها ونص بحثه داخل الموقع إن وجد.
-- 3. الجدولان مغلقان على الزوار تماماً؛ الكتابة عبر دوال
--    مخصصة فقط، والقراءة للإدارة خادمياً فقط.
-- 4. قبل تشغيل هذا الملف يتدهور التتبع بهدوء ولا يتأثر
--    الموقع، وصفحة الزوار في الإدارة تقول إن التفعيل ينتظر
--    لصق هذا الملف.

create extension if not exists pgcrypto;

create table if not exists public.visitor_sessions (
  id uuid primary key,
  device_id uuid not null,
  user_id uuid,
  source text not null default 'direct',
  referrer_host text not null default '',
  utm_source text not null default '',
  utm_medium text not null default '',
  utm_campaign text not null default '',
  landing_path text not null default '/',
  device_type text not null default '',
  browser text not null default '',
  os text not null default '',
  in_app_browser text not null default '',
  display_mode text not null default 'browser',
  language text not null default '',
  screen_width int not null default 0,
  screen_height int not null default 0,
  page_count int not null default 0,
  duration_seconds int not null default 0,
  phone_clicks int not null default 0,
  whatsapp_clicks int not null default 0,
  started_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create table if not exists public.visitor_page_views (
  id bigint generated always as identity primary key,
  session_id uuid not null references public.visitor_sessions(id) on delete cascade,
  seq int not null default 0,
  path text not null default '/',
  search_text text not null default '',
  duration_seconds int not null default 0,
  entered_at timestamptz not null default now()
);

comment on table public.visitor_sessions is
  'جلسات زوار الموقع: المصدر وصفحة الدخول والجهاز والمدة، بمعرّف جهاز عشوائي مجهول وبلا IP';
comment on table public.visitor_page_views is
  'صفحات كل جلسة زائر بالترتيب مع مدة البقاء ونص البحث داخل الموقع';

create index if not exists visitor_sessions_started_idx
  on public.visitor_sessions (started_at desc);
create index if not exists visitor_sessions_device_idx
  on public.visitor_sessions (device_id);
create index if not exists visitor_page_views_session_idx
  on public.visitor_page_views (session_id, seq);

alter table public.visitor_sessions enable row level security;
alter table public.visitor_page_views enable row level security;
revoke all on table public.visitor_sessions from anon, authenticated;
revoke all on table public.visitor_page_views from anon, authenticated;

-- بدء جلسة أو تحديثها. الحمولة JSON واحدة حتى لا تتكاثر الوسائط،
-- وكل نص يُقصّ لحد أقصى ولا يُحفظ إلا المصنّف في المتصفح.
create or replace function public.start_visitor_session(p_payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as '
declare
  v_id uuid;
  v_device uuid;
begin
  v_id := (p_payload->>''id'')::uuid;
  v_device := (p_payload->>''device_id'')::uuid;
  if v_id is null or v_device is null then
    raise exception ''missing session or device id'';
  end if;

  insert into public.visitor_sessions (
    id, device_id, user_id, source, referrer_host,
    utm_source, utm_medium, utm_campaign, landing_path,
    device_type, browser, os, in_app_browser, display_mode,
    language, screen_width, screen_height
  ) values (
    v_id,
    v_device,
    nullif(p_payload->>''user_id'', '''')::uuid,
    left(coalesce(nullif(p_payload->>''source'', ''''), ''direct''), 30),
    left(coalesce(p_payload->>''referrer_host'', ''''), 120),
    left(coalesce(p_payload->>''utm_source'', ''''), 80),
    left(coalesce(p_payload->>''utm_medium'', ''''), 80),
    left(coalesce(p_payload->>''utm_campaign'', ''''), 120),
    left(coalesce(nullif(p_payload->>''landing_path'', ''''), ''/''), 300),
    left(coalesce(p_payload->>''device_type'', ''''), 20),
    left(coalesce(p_payload->>''browser'', ''''), 40),
    left(coalesce(p_payload->>''os'', ''''), 40),
    left(coalesce(p_payload->>''in_app_browser'', ''''), 30),
    left(coalesce(nullif(p_payload->>''display_mode'', ''''), ''browser''), 20),
    left(coalesce(p_payload->>''language'', ''''), 20),
    least(greatest(coalesce((p_payload->>''screen_width'')::int, 0), 0), 10000),
    least(greatest(coalesce((p_payload->>''screen_height'')::int, 0), 0), 10000)
  )
  on conflict (id) do update set
    user_id = coalesce(excluded.user_id, public.visitor_sessions.user_id),
    last_seen_at = now();

  return v_id;
end
';

-- تسجيل صفحة زارها الزائر داخل جلسته، وإرجاع معرّفها لتحديث مدتها.
create or replace function public.record_visitor_page(
  p_session_id uuid,
  p_path text,
  p_search_text text,
  p_user_id uuid
)
returns bigint
language plpgsql
security definer
set search_path = public
as '
declare
  v_id bigint;
  v_seq int;
begin
  update public.visitor_sessions
  set page_count = page_count + 1,
      user_id = coalesce(p_user_id, user_id),
      last_seen_at = now()
  where id = p_session_id
  returning page_count into v_seq;

  if v_seq is null then
    return null;
  end if;

  insert into public.visitor_page_views (session_id, seq, path, search_text)
  values (
    p_session_id,
    v_seq,
    left(coalesce(nullif(p_path, ''''), ''/''), 300),
    left(coalesce(p_search_text, ''''), 200)
  )
  returning id into v_id;

  return v_id;
end
';

-- تحديث مدة صفحة ومدة الجلسة كلها عند مغادرة الصفحة أو إخفاء التبويب.
-- المدة لا تنقص أبداً ولا تتجاوز ست ساعات للصفحة الواحدة.
create or replace function public.finish_visitor_page(
  p_page_id bigint,
  p_session_id uuid,
  p_page_seconds int,
  p_session_seconds int
)
returns void
language plpgsql
security definer
set search_path = public
as '
begin
  if p_page_id is not null then
    update public.visitor_page_views
    set duration_seconds = greatest(
      duration_seconds,
      least(greatest(coalesce(p_page_seconds, 0), 0), 21600)
    )
    where id = p_page_id and session_id = p_session_id;
  end if;

  update public.visitor_sessions
  set duration_seconds = greatest(
        duration_seconds,
        least(greatest(coalesce(p_session_seconds, 0), 0), 86400)
      ),
      last_seen_at = now()
  where id = p_session_id;
end
';

-- نص بحث كتبه الزائر داخل الموقع، يُلحق بآخر صفحة في جلسته.
create or replace function public.record_visitor_search(
  p_session_id uuid,
  p_search_text text
)
returns void
language plpgsql
security definer
set search_path = public
as '
begin
  update public.visitor_page_views
  set search_text = left(coalesce(p_search_text, ''''), 200)
  where id = (
    select id from public.visitor_page_views
    where session_id = p_session_id
    order by seq desc
    limit 1
  );
end
';

-- نقرة هاتف أو واتساب داخل الجلسة، دون لمس عدّادات الإعلانات.
create or replace function public.record_visitor_contact(
  p_session_id uuid,
  p_kind text
)
returns void
language plpgsql
security definer
set search_path = public
as '
begin
  if p_kind = ''phone'' then
    update public.visitor_sessions
    set phone_clicks = phone_clicks + 1, last_seen_at = now()
    where id = p_session_id;
  elsif p_kind = ''whatsapp'' then
    update public.visitor_sessions
    set whatsapp_clicks = whatsapp_clicks + 1, last_seen_at = now()
    where id = p_session_id;
  end if;
end
';

revoke all on function public.start_visitor_session(jsonb) from public;
revoke all on function public.record_visitor_page(uuid, text, text, uuid) from public;
revoke all on function public.finish_visitor_page(bigint, uuid, int, int) from public;
revoke all on function public.record_visitor_search(uuid, text) from public;
revoke all on function public.record_visitor_contact(uuid, text) from public;

grant execute on function public.start_visitor_session(jsonb) to anon, authenticated;
grant execute on function public.record_visitor_page(uuid, text, text, uuid) to anon, authenticated;
grant execute on function public.finish_visitor_page(bigint, uuid, int, int) to anon, authenticated;
grant execute on function public.record_visitor_search(uuid, text) to anon, authenticated;
grant execute on function public.record_visitor_contact(uuid, text) to anon, authenticated;
