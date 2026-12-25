-- طابو أخضر: دردشة الدعم الفني داخل الموقع
-- الصق هذا الملف كاملاً مرة واحدة في Supabase -> SQL Editor -> Run.
-- آمن لإعادة التشغيل: لا يحذف أي بيانات. بلا أي dollar-quoting
-- حتى لا ينكسر اللصق.
-- المحادثة منفصلة تماماً عن رسائل الزبون وصاحب الإعلان.
-- الزائر يملك رمزاً سرياً في متصفحه، ولا يُحفظ في القاعدة إلا
-- بصمته المشفرة. كل القراءة والكتابة خادمياً بمفتاح service_role.

create extension if not exists pgcrypto;

create table if not exists public.support_conversations (
  id uuid primary key default gen_random_uuid(),
  visitor_token_hash text not null unique
    check (char_length(visitor_token_hash) = 64),
  user_id uuid,
  visitor_name text check (visitor_name is null or char_length(visitor_name) <= 80),
  contact_phone text check (contact_phone is null or contact_phone ~ '^\+?[0-9]{7,15}$'),
  status text not null default 'open'
    check (status in ('open', 'closed')),
  last_message text check (last_message is null or char_length(last_message) <= 240),
  last_message_at timestamptz,
  last_sender_type text check (last_sender_type is null or last_sender_type in ('visitor', 'admin')),
  unread_for_admin integer not null default 0 check (unread_for_admin >= 0),
  unread_for_visitor integer not null default 0 check (unread_for_visitor >= 0),
  page_url text check (page_url is null or char_length(page_url) <= 500),
  visitor_ip_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- توسيع قيد رقم التواصل لقبول الأرقام غير السورية والدولية
-- (لمن شغّل نسخة سابقة من هذا الملف).
alter table public.support_conversations
  drop constraint if exists support_conversations_contact_phone_check;
alter table public.support_conversations
  add constraint support_conversations_contact_phone_check
  check (contact_phone is null or contact_phone ~ '^\+?[0-9]{7,15}$');

create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null
    references public.support_conversations(id) on delete cascade,
  sender_type text not null check (sender_type in ('visitor', 'admin')),
  sender_user_id uuid,
  body text not null check (char_length(body) between 1 and 2000),
  client_id text check (client_id is null or char_length(client_id) <= 100),
  is_read_by_admin boolean not null default false,
  is_read_by_visitor boolean not null default false,
  created_at timestamptz not null default now()
);

comment on table public.support_conversations is
  'محادثات الدعم الفني من نافذة الموقع العائمة، منفصلة عن محادثات الإعلانات';
comment on column public.support_conversations.visitor_token_hash is
  'بصمة SHA-256 لرمز الزائر السري، لا الرمز نفسه';
comment on column public.support_conversations.unread_for_admin is
  'رسائل الزائر غير المقروءة في لوحة التحكم';
comment on column public.support_conversations.unread_for_visitor is
  'ردود الإدارة غير المقروءة عند الزائر أو المستخدم';
comment on table public.support_messages is
  'رسائل الدعم الفني: visitor من الزائر أو المستخدم، admin من المدير الكامل';
comment on column public.support_messages.client_id is
  'معرف محاولة الإرسال من المتصفح لمنع تكرار الرسالة عند إعادة المحاولة';

create index if not exists support_conversations_status_idx
  on public.support_conversations (status, last_message_at desc);
create index if not exists support_conversations_unread_admin_idx
  on public.support_conversations (unread_for_admin, last_message_at desc)
  where unread_for_admin > 0;
create index if not exists support_conversations_user_idx
  on public.support_conversations (user_id, last_message_at desc)
  where user_id is not null;
create index if not exists support_conversations_ip_idx
  on public.support_conversations (visitor_ip_hash, created_at desc)
  where visitor_ip_hash is not null;
create index if not exists support_messages_conversation_idx
  on public.support_messages (conversation_id, created_at asc);
create unique index if not exists support_messages_client_id_idx
  on public.support_messages (conversation_id, client_id)
  where client_id is not null;

create or replace function public.support_conversations_touch_updated_at()
returns trigger
language plpgsql
as 'begin new.updated_at = now(); return new; end;';

drop trigger if exists support_conversations_touch_updated_at
  on public.support_conversations;
create trigger support_conversations_touch_updated_at
  before update on public.support_conversations
  for each row execute function public.support_conversations_touch_updated_at();

-- الخصوصية: لا وصول مباشر للزوار أو المستخدمين المسجلين إطلاقاً.
-- نافذة الدعم وصفحة الإدارة تعملان عبر واجهة خادمية تتحقق من
-- رمز الزائر أو من كون المدير كامل الصلاحية، ثم تستعمل service_role.
alter table public.support_conversations enable row level security;
alter table public.support_messages enable row level security;
revoke all on public.support_conversations from anon, authenticated;
revoke all on public.support_messages from anon, authenticated;
grant select, insert, update, delete on public.support_conversations to service_role;
grant select, insert, update, delete on public.support_messages to service_role;

-- للتحقق بعد التشغيل (اختياري):
-- select status, count(*) from public.support_conversations group by 1;
-- select sender_type, count(*) from public.support_messages group by 1;
