-- صور أعمال المهني في «حِرفتي» (مصطفى 2027-01-01): حتى 10 صور،
-- الأولى غلاف البطاقة، وكلها معرض في صفحة تفاصيله.
-- الملفات في حاوية listing-images نفسها كصور الإعلانات، بلا حاوية جديدة.
alter table public.professionals
  add column if not exists photos text[] not null default '{}';

do $$ begin
  alter table public.professionals
    add constraint professionals_photos_max10
    check (coalesce(array_length(photos, 1), 0) <= 10);
exception when duplicate_object then null;
end $$;

grant select (photos) on public.professionals to anon, authenticated;
grant insert (photos) on public.professionals to authenticated;

-- المهني يحدّث صور كرته فقط: صلاحية عمود لا الجدول كله.
grant update (photos, updated_at) on public.professionals to authenticated;
drop policy if exists professionals_update_own_photos on public.professionals;
create policy professionals_update_own_photos
  on public.professionals for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
    and coalesce(array_length(photos, 1), 0) <= 10);

notify pgrst, 'reload schema';
