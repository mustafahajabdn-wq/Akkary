-- طابو أخضر: إظهار التطابق — خياران منفصلان، كل واحد ميزة (لكل حساب)
-- الصق في Supabase -> SQL Editor -> Run. آمن لإعادة التشغيل.
-- 1) show_supply_want_matches: إعلان العرض يعرض الطلبات المطابقة تحت الأسئلة.
-- 2) show_want_supply_matches: إعلان الطلب يعرض العروض المطابقة تحت الأسئلة.
-- الافتراضي غير مفعّل لكل الحسابات. إن كان الحقل القديم show_want_matches
-- مفعّلاً لحساب ولم يُضبط الجديدان بعد، تُنقل قيمته إليهما مرة واحدة.
-- صاحب الحساب لا يستطيع تغيير الحقول بنفسه؛ الإدارة فقط.

alter table public.profiles
  add column if not exists show_want_matches boolean not null default false,
  add column if not exists show_supply_want_matches boolean not null default false,
  add column if not exists show_supply_want_matches_at timestamptz,
  add column if not exists show_supply_want_matches_by uuid
    references public.profiles(id) on delete set null,
  add column if not exists show_want_supply_matches boolean not null default false,
  add column if not exists show_want_supply_matches_at timestamptz,
  add column if not exists show_want_supply_matches_by uuid
    references public.profiles(id) on delete set null;

update public.profiles
set show_supply_want_matches = true,
    show_want_supply_matches = true
where show_want_matches = true
  and show_supply_want_matches_at is null
  and show_want_supply_matches_at is null;

create index if not exists profiles_show_supply_want_matches_idx
  on public.profiles (id) where show_supply_want_matches = true;
create index if not exists profiles_show_want_supply_matches_idx
  on public.profiles (id) where show_want_supply_matches = true;

create or replace function public.enforce_show_want_matches_admin_only()
returns trigger
language plpgsql
security definer
set search_path = public
as $func$
begin
  if auth.uid() is not null and auth.uid() = old.id then
    if new.show_want_matches is distinct from old.show_want_matches
       or new.show_supply_want_matches is distinct from old.show_supply_want_matches
       or new.show_supply_want_matches_at is distinct from old.show_supply_want_matches_at
       or new.show_supply_want_matches_by is distinct from old.show_supply_want_matches_by
       or new.show_want_supply_matches is distinct from old.show_want_supply_matches
       or new.show_want_supply_matches_at is distinct from old.show_want_supply_matches_at
       or new.show_want_supply_matches_by is distinct from old.show_want_supply_matches_by then
      raise exception 'show match fields are admin only';
    end if;
  end if;
  return new;
end;
$func$;

drop trigger if exists profiles_enforce_show_want_matches on public.profiles;
create trigger profiles_enforce_show_want_matches
  before update on public.profiles
  for each row
  execute function public.enforce_show_want_matches_admin_only();

select
  count(*) filter (where show_supply_want_matches) as supply_enabled,
  count(*) filter (where show_want_supply_matches) as want_enabled
from public.profiles;
