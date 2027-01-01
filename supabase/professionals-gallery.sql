-- حِرفتي: دمج صورة الكرت الورقي وصور الشغل في قائمة واحدة.
-- gallery = [{url, card}] مرتبة، الأولى الواجهة، والموسومة card
-- هي صورة الكرت الورقي. الكود يكتب photos/card_photo_url توافقاً
-- أيضاً، ويعمل قبل تنفيذ هذا الملف على العمودين القديمين وحدهما.
alter table public.professionals
  add column if not exists gallery jsonb not null default '[]'::jsonb;

do $$ begin
  alter table public.professionals
    add constraint professionals_gallery_shape
    check (jsonb_typeof(gallery) = 'array'
      and jsonb_array_length(gallery) <= 11);
exception when duplicate_object then null;
end $$;

-- ترحيل الصفوف الحالية: الكرت أولاً موسوماً، ثم صور الشغل بترتيبها
-- بلا تكرار. لا يمس صفاً عنده gallery أصلاً.
update public.professionals p
set gallery = coalesce((
  select jsonb_agg(item order by ord)
  from (
    select jsonb_build_object('url', p.card_photo_url, 'card', true) as item,
           0 as ord
    where p.card_photo_url is not null and p.card_photo_url <> ''
    union all
    select jsonb_build_object('url', u.url, 'card', false), u.ord
    from unnest(coalesce(p.photos, '{}'::text[]))
      with ordinality as u(url, ord)
    where u.url is not null and u.url <> ''
      and u.url is distinct from p.card_photo_url
  ) merged
), '[]'::jsonb)
where coalesce(jsonb_array_length(p.gallery), 0) = 0
  and (p.card_photo_url is not null
    or coalesce(array_length(p.photos, 1), 0) > 0);

grant select (gallery) on public.professionals to anon, authenticated;
grant insert (gallery) on public.professionals to authenticated;
grant update (gallery, updated_at) on public.professionals to authenticated;

drop policy if exists professionals_update_own_gallery on public.professionals;
create policy professionals_update_own_gallery
  on public.professionals for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
    and jsonb_typeof(gallery) = 'array'
    and jsonb_array_length(gallery) <= 11);

notify pgrst, 'reload schema';
