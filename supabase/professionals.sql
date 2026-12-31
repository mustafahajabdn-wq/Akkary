-- المهنيون (مصطفى 2026-12-31): جدول مستقل، إدارة فقط للاختبار.
-- لا سياسة قراءة عامة: anon/authenticated بلا أي صلاحية، والوصول
-- عبر وسيط الإدارة (service role) للمدير الكامل فقط.
create table if not exists public.professionals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  name text not null,
  specialties text[] not null default '{}',
  city text not null,
  district text,
  phone text,
  whatsapp text,
  description text,
  photo_url text,
  status text not null default 'pending' check (status in ('pending','approved','hidden')),
  source text not null default 'admin' check (source in ('admin','self','import')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists professionals_user_id_unique
  on public.professionals (user_id) where user_id is not null;
create index if not exists professionals_city_status_idx
  on public.professionals (city, status);
create index if not exists professionals_specialties_idx
  on public.professionals using gin (specialties);
alter table public.professionals enable row level security;
revoke all on table public.professionals from anon, authenticated;
