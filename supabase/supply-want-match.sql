-- طابو أخضر: إظهار تطابق في الإعلان مع المطلوب (لكل حساب)
-- الصق هذا الملف في Supabase -> SQL Editor -> Run. آمن لإعادة التشغيل.
-- الافتراضي غير مفعّل لكل الحسابات الحالية والجديدة.
-- عند تفعيله لحساب من لوحة الإدارة (بجانب حرمان صور الملف) تظهر في
-- إعلان العرض (بيع/إيجار) الطلبات المطابقة تحت الأسئلة.
-- صاحب الحساب لا يستطيع تغيير الحقل بنفسه؛ الإدارة فقط.

alter table public.profiles
  add column if not exists show_want_matches boolean not null default false;

alter table public.profiles
  add column if not exists show_want_matches_at timestamptz;

alter table public.profiles
  add column if not exists show_want_matches_by uuid
    references public.profiles(id) on delete set null;

create index if not exists profiles_show_want_matches_idx
  on public.profiles (id)
  where show_want_matches = true;

create or replace function public.enforce_show_want_matches_admin_only()
returns trigger
language plpgsql
security definer
set search_path = public
as $func$
begin
  if auth.uid() is not null and auth.uid() = old.id then
    if new.show_want_matches is distinct from old.show_want_matches
       or new.show_want_matches_at is distinct from old.show_want_matches_at
       or new.show_want_matches_by is distinct from old.show_want_matches_by then
      raise exception 'show want matches fields are admin only';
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

select count(*) as accounts_enabled
from public.profiles
where show_want_matches = true;
