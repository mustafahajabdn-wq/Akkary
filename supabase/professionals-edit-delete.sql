-- تعديل المهني كرته وحذفه بنفسه في «حِرفتي» (مصطفى 2027-01-01):
-- يحدّث حقول كرته فقط (لا الحالة ولا الاسم ولا المصدر)، أو يحذف صفّه.
grant update (specialties, city, district, city_id, district_id, village_id,
  phone, whatsapp, tagline, description, updated_at)
  on public.professionals to authenticated;
drop policy if exists professionals_update_own_card on public.professionals;
create policy professionals_update_own_card
  on public.professionals for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant delete on public.professionals to authenticated;
drop policy if exists professionals_delete_own on public.professionals;
create policy professionals_delete_own
  on public.professionals for delete to authenticated
  using (user_id = auth.uid());

notify pgrst, 'reload schema';
