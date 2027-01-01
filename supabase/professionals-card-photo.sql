-- صورة الكرت الورقي في «حِرفتي» (مصطفى 2027-01-01): المهني يصوّر
-- كرته بكاميرا حية بإطار 85×55 ومزامنة حواف وتصحيح منظور، وتصير
-- صورة كرته واجهة بطاقته. الملفات في حاوية listing-images نفسها.
alter table public.professionals
  add column if not exists card_photo_url text;

grant select (card_photo_url) on public.professionals to anon, authenticated;
grant insert (card_photo_url) on public.professionals to authenticated;
grant update (card_photo_url, updated_at) on public.professionals to authenticated;
drop policy if exists professionals_update_own_card_photo on public.professionals;
create policy professionals_update_own_card_photo
  on public.professionals for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

notify pgrst, 'reload schema';
