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

-- كرت العمل (2026-12-31): مواقع من جداول قاعدة البيانات + قالب الكرت.
alter table public.professionals add column if not exists city_id integer references public.cities(id) on delete set null;
alter table public.professionals add column if not exists district_id integer references public.districts(id) on delete set null;
alter table public.professionals add column if not exists village_id integer references public.villages(id) on delete set null;
alter table public.professionals add column if not exists tagline text;
alter table public.professionals add column if not exists experience_years integer check (experience_years is null or experience_years between 0 and 70);
alter table public.professionals add column if not exists card_theme text not null default 'emerald'
  check (card_theme in ('emerald','navy','burgundy','graphite','sand'));
create index if not exists professionals_city_id_idx on public.professionals (city_id, status);
-- الاسم نفسه عند الربط: اسم الكرت يتبع اسم الحساب دائماً.
create or replace function public.professionals_sync_account_name()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.user_id is not null then
    select name into new.name from public.profiles where id = new.user_id;
  end if;
  return new;
end $$;
drop trigger if exists professionals_sync_account_name on public.professionals;
create trigger professionals_sync_account_name
  before insert or update of user_id, name on public.professionals
  for each row execute function public.professionals_sync_account_name();

-- مولّد تصاميم الكرت (2026-12-31): بذرة واحدة = تصميم كامل، تركيبات لا نهائية.
alter table public.professionals add column if not exists card_seed bigint;
