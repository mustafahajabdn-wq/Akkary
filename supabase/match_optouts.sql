-- طابو أخضر: جدول إيقاف/حذف أرقام رسائل التطابقات
-- الصق هذا الملف كاملاً مرة واحدة في Supabase -> SQL Editor -> Run.
-- آمن لإعادة التشغيل: لا يحذف أي بيانات، ويرحّل الحالات القديمة من
-- app_settings (المفتاح investment_match_optouts_v1) إلى الجدول الجديد.
-- ملاحظة: هذه النسخة بلا أي dollar-quoting حتى لا ينكسر اللصق.

create table if not exists public.match_optouts (
  id uuid primary key default gen_random_uuid(),
  phone text,
  action text not null check (action in ('stop_search', 'block_phone', 'more_request')),
  demand_listing_id bigint,
  source text not null default 'admin'
    check (source in ('user_link', 'admin', 'migration')),
  status text not null default 'active'
    check (status in ('active', 'revoked')),
  request_count integer not null default 1 check (request_count >= 1),
  created_by text,
  revoked_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  revoked_at timestamptz,
  check (phone is null or phone ~ '^9639[0-9]{8}$'),
  check (action <> 'block_phone' or phone is not null),
  check (action = 'block_phone' or demand_listing_id is not null),
  check (
    (status = 'active' and revoked_at is null)
    or (status = 'revoked' and revoked_at is not null)
  )
);

comment on table public.match_optouts is
  'إيقاف تطابقات بحث، حذف رقم نهائياً من رسائل التطابقات، وطلبات المزيد — صف لكل إجراء';
comment on column public.match_optouts.phone is 'الرقم بصيغة 9639xxxxxxxx بدون +';
comment on column public.match_optouts.action is 'stop_search / block_phone / more_request';
comment on column public.match_optouts.source is 'user_link / admin / migration';

-- منع التكرار: إجراء سارٍ واحد فقط لكل بحث، وحظر سارٍ واحد فقط لكل رقم.
create unique index if not exists match_optouts_one_active_per_search
  on public.match_optouts (action, demand_listing_id)
  where status = 'active' and action in ('stop_search', 'more_request');

create unique index if not exists match_optouts_one_active_block_per_phone
  on public.match_optouts (phone)
  where status = 'active' and action = 'block_phone';

create index if not exists match_optouts_phone_idx
  on public.match_optouts (phone) where phone is not null;
create index if not exists match_optouts_demand_idx
  on public.match_optouts (demand_listing_id) where demand_listing_id is not null;
create index if not exists match_optouts_action_status_idx
  on public.match_optouts (action, status);
create index if not exists match_optouts_created_at_idx
  on public.match_optouts (created_at desc);

-- تحديث updated_at تلقائياً.
create or replace function public.match_optouts_touch_updated_at()
returns trigger
language plpgsql
as 'begin new.updated_at = now(); return new; end;';

drop trigger if exists match_optouts_touch_updated_at on public.match_optouts;
create trigger match_optouts_touch_updated_at
  before update on public.match_optouts
  for each row execute function public.match_optouts_touch_updated_at();

-- الخصوصية: لا وصول للزوار أو المستخدمين المسجلين إطلاقاً.
-- القراءة والكتابة خادمياً فقط بمفتاح service_role.
alter table public.match_optouts enable row level security;
revoke all on public.match_optouts from anon, authenticated;
grant select, insert, update, delete on public.match_optouts to service_role;

-- ترحيل الحالات الحالية من المفتاح القديم investment_match_optouts_v1.
-- لا يحذف المفتاح القديم؛ الكود يقرأه احتياطاً ويفرّغه بعد أول كتابة ناجحة.
-- القيمة قد تكون كائن JSON أو نصاً يحمل JSON، لذا تُفكّ الحالتان.

with legacy as (
  select case
           when jsonb_typeof((value::text)::jsonb) = 'string'
             then ((value::text)::jsonb #>> '{}')::jsonb
           else (value::text)::jsonb
         end as doc
  from public.app_settings
  where key = 'investment_match_optouts_v1' and value is not null
  limit 1
)
insert into public.match_optouts
  (phone, action, demand_listing_id, source, created_by, created_at)
select
  null,
  'stop_search',
  e.entry_key::bigint,
  'migration',
  nullif(e.entry_value ->> 'stopped_by', ''),
  coalesce(nullif(e.entry_value ->> 'stopped_at', '')::timestamptz, now())
from legacy
cross join lateral jsonb_each(
  case when jsonb_typeof(legacy.doc -> 'stopped_searches') = 'object'
       then legacy.doc -> 'stopped_searches'
       else '{}'::jsonb end
) as e(entry_key, entry_value)
where e.entry_key ~ '^[0-9]+$'
on conflict (action, demand_listing_id)
  where status = 'active' and action in ('stop_search', 'more_request')
  do nothing;

with legacy as (
  select case
           when jsonb_typeof((value::text)::jsonb) = 'string'
             then ((value::text)::jsonb #>> '{}')::jsonb
           else (value::text)::jsonb
         end as doc
  from public.app_settings
  where key = 'investment_match_optouts_v1' and value is not null
  limit 1
)
insert into public.match_optouts
  (phone, action, demand_listing_id, source, created_by, created_at)
select
  e.entry_key,
  'block_phone',
  null,
  'migration',
  nullif(e.entry_value ->> 'blocked_by', ''),
  coalesce(nullif(e.entry_value ->> 'blocked_at', '')::timestamptz, now())
from legacy
cross join lateral jsonb_each(
  case when jsonb_typeof(legacy.doc -> 'blocked_phones') = 'object'
       then legacy.doc -> 'blocked_phones'
       else '{}'::jsonb end
) as e(entry_key, entry_value)
where e.entry_key ~ '^9639[0-9]{8}$'
on conflict (phone)
  where status = 'active' and action = 'block_phone'
  do nothing;

with legacy as (
  select case
           when jsonb_typeof((value::text)::jsonb) = 'string'
             then ((value::text)::jsonb #>> '{}')::jsonb
           else (value::text)::jsonb
         end as doc
  from public.app_settings
  where key = 'investment_match_optouts_v1' and value is not null
  limit 1
)
insert into public.match_optouts
  (phone, action, demand_listing_id, source, request_count, created_at)
select
  null,
  'more_request',
  e.entry_key::bigint,
  'migration',
  greatest(coalesce(nullif(e.entry_value ->> 'count', '')::integer, 1), 1),
  coalesce(nullif(e.entry_value ->> 'requested_at', '')::timestamptz, now())
from legacy
cross join lateral jsonb_each(
  case when jsonb_typeof(legacy.doc -> 'more_requests') = 'object'
       then legacy.doc -> 'more_requests'
       else '{}'::jsonb end
) as e(entry_key, entry_value)
where e.entry_key ~ '^[0-9]+$'
on conflict (action, demand_listing_id)
  where status = 'active' and action in ('stop_search', 'more_request')
  do nothing;

-- للتحقق بعد التشغيل (اختياري): يجب أن يعيد عدد الصفوف المرحّلة.
-- select action, status, count(*) from public.match_optouts group by 1, 2;
