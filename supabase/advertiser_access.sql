-- طابو أخضر: تعديل المعلن إعلاناته برقم واتساب دون حساب
-- الصق هذا الملف كاملاً مرة واحدة في Supabase -> SQL Editor -> Run.
-- آمن لإعادة التشغيل: لا يحذف أي بيانات. بلا أي dollar-quoting
-- حتى لا ينكسر اللصق.
--
-- التدفق: «تسجيل الدخول بواتساب» ينشئ طلباً عند الإدارة فقط ولا
-- يرسل شيئاً. المدير الكامل يرسل يدوياً من واتسابه العادي رابطاً
-- سرياً قابلاً لإعادة الاستعمال طوال مدته المختارة إلى رقم الإعلان.
-- كل تأكيد للرابط ينشئ جلسة متصفح جديدة خاصة بهذا الرقم، فيعمل
-- الرابط نفسه بعد تسجيل الخروج. used_at آخر استعمال فقط ولا يبطله؛
-- يبطله انتهاؤه أو revoked_at بالحظر/التجاهل/حذف الطلب/رابط جديد.
-- لا تُحفظ الرموز مكشوفة أبداً،
-- بل بصمة SHA-256 فقط. كل الوصول عبر API خادمي بمفتاح service_role.

create extension if not exists pgcrypto;

create table if not exists public.advertiser_access_requests (
  id uuid primary key default gen_random_uuid(),
  phone text not null
    check (phone ~ '^[1-9][0-9]{6,14}$' and phone <> '963999999999'),
  source_listing_id bigint references public.listings(id) on delete set null,
  source_listing_title text
    check (source_listing_title is null or char_length(source_listing_title) <= 240),
  status text not null default 'pending'
    check (status in ('pending', 'link_ready', 'sent', 'linked', 'ignored', 'blocked', 'frozen', 'expired')),
  attempt_count integer not null default 1 check (attempt_count >= 0),
  first_requested_at timestamptz not null default now(),
  last_requested_at timestamptz not null default now(),
  link_generated_at timestamptz,
  sent_at timestamptz,
  cooldown_until timestamptz,
  linked_at timestamptz,
  ignored_at timestamptz,
  blocked_until timestamptz,
  frozen_at timestamptz,
  frozen_reason text check (frozen_reason is null or char_length(frozen_reason) <= 80),
  handled_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.advertiser_access_tokens (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null
    references public.advertiser_access_requests(id) on delete cascade,
  phone text not null
    check (phone ~ '^[1-9][0-9]{6,14}$' and phone <> '963999999999'),
  token_hash text not null unique check (char_length(token_hash) = 64),
  expires_at timestamptz not null,
  used_at timestamptz,
  revoked_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.advertiser_access_sessions (
  id uuid primary key default gen_random_uuid(),
  request_id uuid
    references public.advertiser_access_requests(id) on delete set null,
  phone text not null
    check (phone ~ '^[1-9][0-9]{6,14}$' and phone <> '963999999999'),
  token_hash text not null unique check (char_length(token_hash) = 64),
  device_hash text check (device_hash is null or char_length(device_hash) = 64),
  network_hash text check (network_hash is null or char_length(network_hash) = 64),
  expires_at timestamptz not null,
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.advertiser_access_attempts (
  id uuid primary key default gen_random_uuid(),
  phone text not null
    check (phone ~ '^[1-9][0-9]{6,14}$' and phone <> '963999999999'),
  listing_id bigint references public.listings(id) on delete set null,
  device_hash text check (device_hash is null or char_length(device_hash) = 64),
  network_hash text check (network_hash is null or char_length(network_hash) = 64),
  outcome text not null
    check (outcome in ('created', 'existing', 'cooldown', 'ignored', 'blocked', 'frozen', 'rate_limited')),
  created_at timestamptz not null default now()
);

create table if not exists public.advertiser_access_events (
  id uuid primary key default gen_random_uuid(),
  phone text
    check (phone is null or (phone ~ '^[1-9][0-9]{6,14}$' and phone <> '963999999999')),
  request_id uuid
    references public.advertiser_access_requests(id) on delete set null,
  listing_id bigint references public.listings(id) on delete set null,
  actor_type text not null check (actor_type in ('public', 'admin', 'advertiser', 'system')),
  actor_user_id uuid,
  action text not null check (char_length(action) between 1 and 80),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

comment on table public.advertiser_access_requests is
  'طلبات ربط رقم واتساب الإعلان بلوحة تعديل دون حساب؛ لا رسالة ترسل تلقائياً';
comment on column public.advertiser_access_requests.phone is
  'رقم واتساب الموحد بصيغة E.164 بلا + كما أدخله المعلن في تسجيل الدخول بواتساب';
comment on column public.advertiser_access_requests.cooldown_until is
  'نهاية قفل طلب رابط جديد بعد تأكيد المدير إرسال الرسالة، 30 يوماً';
comment on table public.advertiser_access_tokens is
  'بصمات روابط سرية قابلة لإعادة الاستعمال طوال مدتها المختارة، لا الرابط نفسه';
comment on table public.advertiser_access_sessions is
  'بصمات جلسات متصفح خاصة برقم المعلن، 90 يوماً وتتجدد عند الاستعمال';
comment on table public.advertiser_access_attempts is
  'محاولات طلب الدخول بواتساب لمكافحة الإزعاج، ببصمات جهاز وشبكة فقط';
comment on table public.advertiser_access_events is
  'سجل تدقيق لطلبات الربط وإجراءات المدير والمعلن';

-- طلب مفتوح أو مجمّد واحد فقط لكل رقم مهما تكرر طلب الدخول.
create unique index if not exists advertiser_access_one_open_request_idx
  on public.advertiser_access_requests (phone)
  where status in ('pending', 'link_ready', 'frozen');

create index if not exists advertiser_access_requests_status_idx
  on public.advertiser_access_requests (status, created_at desc);
create index if not exists advertiser_access_requests_phone_idx
  on public.advertiser_access_requests (phone, created_at desc);
create index if not exists advertiser_access_requests_source_idx
  on public.advertiser_access_requests (source_listing_id)
  where source_listing_id is not null;

-- رابط غير ملغى واحد فقط لكل طلب، مستعملاً كان أو لا. قاعدة قائمة
-- بفهرسها القديم where used_at is null لا تحتاج SQL جديداً لهذا
-- الإصلاح: الخادم يلغي السابق كله قبل توليد الجديد.
create unique index if not exists advertiser_access_one_active_token_idx
  on public.advertiser_access_tokens (request_id)
  where revoked_at is null;
create index if not exists advertiser_access_tokens_phone_idx
  on public.advertiser_access_tokens (phone, expires_at desc);

create index if not exists advertiser_access_sessions_phone_idx
  on public.advertiser_access_sessions (phone, expires_at desc)
  where revoked_at is null;
create index if not exists advertiser_access_sessions_expiry_idx
  on public.advertiser_access_sessions (expires_at)
  where revoked_at is null;

create index if not exists advertiser_access_attempts_device_idx
  on public.advertiser_access_attempts (device_hash, created_at desc)
  where device_hash is not null;
create index if not exists advertiser_access_attempts_network_idx
  on public.advertiser_access_attempts (network_hash, created_at desc)
  where network_hash is not null;
create index if not exists advertiser_access_attempts_phone_idx
  on public.advertiser_access_attempts (phone, created_at desc);

create index if not exists advertiser_access_events_phone_idx
  on public.advertiser_access_events (phone, created_at desc)
  where phone is not null;
create index if not exists advertiser_access_events_request_idx
  on public.advertiser_access_events (request_id, created_at desc)
  where request_id is not null;

create or replace function public.advertiser_access_touch_updated_at()
returns trigger
language plpgsql
as 'begin new.updated_at = now(); return new; end;';

drop trigger if exists advertiser_access_requests_touch_updated_at
  on public.advertiser_access_requests;
create trigger advertiser_access_requests_touch_updated_at
  before update on public.advertiser_access_requests
  for each row execute function public.advertiser_access_touch_updated_at();

-- الخصوصية: لا وصول مباشر للزوار أو المستخدمين المسجلين إطلاقاً.
-- طلب الدخول العام وصفحة الإدارة ولوحة المعلن تعمل عبر API خادمي يتحقق
-- من المدير الكامل أو من جلسة الرقم، ثم يستعمل service_role.
alter table public.advertiser_access_requests enable row level security;
alter table public.advertiser_access_tokens enable row level security;
alter table public.advertiser_access_sessions enable row level security;
alter table public.advertiser_access_attempts enable row level security;
alter table public.advertiser_access_events enable row level security;

revoke all on public.advertiser_access_requests from anon, authenticated;
revoke all on public.advertiser_access_tokens from anon, authenticated;
revoke all on public.advertiser_access_sessions from anon, authenticated;
revoke all on public.advertiser_access_attempts from anon, authenticated;
revoke all on public.advertiser_access_events from anon, authenticated;

grant select, insert, update, delete on public.advertiser_access_requests to service_role;
grant select, insert, update, delete on public.advertiser_access_tokens to service_role;
grant select, insert, update, delete on public.advertiser_access_sessions to service_role;
grant select, insert, update, delete on public.advertiser_access_attempts to service_role;
grant select, insert, update, delete on public.advertiser_access_events to service_role;

-- للتحقق بعد التشغيل (اختياري):
-- select status, count(*) from public.advertiser_access_requests group by 1;
-- select count(*) from public.advertiser_access_sessions
--   where revoked_at is null and expires_at > now();
