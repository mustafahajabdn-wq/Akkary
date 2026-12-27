-- طابو أخضر: بلد الزائر ومدينته التقريبية + بحث داخل الموقع بعدد نتائجه
-- الصق هذا الملف كاملاً مرة واحدة في Supabase -> SQL Editor -> Run.
-- آمن لإعادة التشغيل: لا يحذف أي بيانات. بلا dollar-quoting.
-- لا يُحفظ عنوان IP أبداً: البلد والمدينة فقط من ترويسات Vercel
-- الجغرافية، والمدينة تقريبية وقد تكون مدينة مزود الاتصال.

alter table public.visitor_sessions
  add column if not exists country text not null default '';
alter table public.visitor_sessions
  add column if not exists city text not null default '';

create table if not exists public.visitor_searches (
  id bigint generated always as identity primary key,
  session_id uuid not null references public.visitor_sessions(id) on delete cascade,
  search_text text not null default '',
  results_count int not null default -1,
  created_at timestamptz not null default now()
);

comment on table public.visitor_searches is
  'عمليات بحث الزائر داخل الموقع مع عدد النتائج، لمعرفة أهم البحث والبحث بلا نتائج';

create index if not exists visitor_searches_session_idx
  on public.visitor_searches (session_id, created_at desc);

alter table public.visitor_searches enable row level security;
revoke all on table public.visitor_searches from anon, authenticated;

-- بدء جلسة أو تحديثها، مع البلد والمدينة التقريبية إن وجدا.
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
    language, screen_width, screen_height, country, city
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
    least(greatest(coalesce((p_payload->>''screen_height'')::int, 0), 0), 10000),
    left(coalesce(p_payload->>''country'', ''''), 60),
    left(coalesce(p_payload->>''city'', ''''), 80)
  )
  on conflict (id) do update set
    user_id = coalesce(excluded.user_id, public.visitor_sessions.user_id),
    country = case
      when public.visitor_sessions.country = '''' then excluded.country
      else public.visitor_sessions.country
    end,
    city = case
      when public.visitor_sessions.city = '''' then excluded.city
      else public.visitor_sessions.city
    end,
    last_seen_at = now();

  return v_id;
end
';

-- بحث داخل الموقع مع عدد نتائجه: صف مستقل لكل عملية بحث،
-- ويُلحق النص أيضاً بآخر صفحة حتى يظهر في تسلسل صفحات الجلسة.
create or replace function public.record_visitor_search(
  p_session_id uuid,
  p_search_text text,
  p_results_count int
)
returns void
language plpgsql
security definer
set search_path = public
as '
begin
  if not exists (
    select 1 from public.visitor_sessions where id = p_session_id
  ) then
    return;
  end if;

  insert into public.visitor_searches (session_id, search_text, results_count)
  values (
    p_session_id,
    left(coalesce(p_search_text, ''''), 200),
    least(greatest(coalesce(p_results_count, -1), -1), 100000)
  );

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

revoke all on function public.start_visitor_session(jsonb) from public;
revoke all on function public.record_visitor_search(uuid, text, int) from public;

grant execute on function public.start_visitor_session(jsonb) to anon, authenticated;
grant execute on function public.record_visitor_search(uuid, text, int) to anon, authenticated;
