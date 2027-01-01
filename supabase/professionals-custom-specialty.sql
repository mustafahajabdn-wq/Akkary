-- حِرفتي: حرفة مكتوبة عند «غير ذلك» (مصطفى 2027-01-01).
-- المهني يختار «غير ذلك» ويكتب حرفته، فتظهر على بطاقته وتفاصيله
-- بدل «غير ذلك». قبل تنفيذ هذا الملف يحفظها الكود داخل specialties
-- بصيغة «غير ذلك: حداد أبواب» توافقاً، وهذا الملف يرحّلها للعمود.
alter table public.professionals
  add column if not exists custom_specialty text;

do $$ begin
  alter table public.professionals
    add constraint professionals_custom_specialty_len
    check (custom_specialty is null
      or char_length(btrim(custom_specialty)) between 1 and 60);
exception when duplicate_object then null;
end $$;

-- ترحيل المرمّزة داخل specialties إلى العمود، وإرجاع «غير ذلك» صافية.
update public.professionals p
set custom_specialty = (
      select btrim(substring(s from char_length('غير ذلك:') + 1))
      from unnest(p.specialties) as s
      where s like 'غير ذلك:%'
      limit 1),
    specialties = (
      select coalesce(array_agg(
        case when s like 'غير ذلك:%' then 'غير ذلك' else s end), '{}')
      from unnest(p.specialties) as s)
where exists (
  select 1 from unnest(p.specialties) as s where s like 'غير ذلك:%');

grant select (custom_specialty) on public.professionals to anon, authenticated;
grant insert (custom_specialty) on public.professionals to authenticated;
grant update (custom_specialty, updated_at) on public.professionals to authenticated;

notify pgrst, 'reload schema';
