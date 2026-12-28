-- طابو أخضر: حرمان مستخدم/مكتب من صور الملف — الجزء 2 من 2
-- الصق هذا الملف بعد الجزء الأول في Supabase -> SQL Editor -> Run.
-- آمن لإعادة التشغيل.
-- المنع الخادمي:
-- 1) المحروم لا يستطيع بنفسه تغيير avatar_url/cover_url ولا
--    تغيير حقول الحرمان؛ الإدارة (مفتاح الخدمة) لا تتأثر،
--    وباقي تحديثات ملفه تعمل كالمعتاد.
-- 2) سياسات تخزين مقيدة تمنع المحروم من رفع صورة ملف جديدة إلى
--    مساره profiles/{id}/ في حاوية listing-images، دون المساس
--    بصور الإعلانات أو حسابات أخرى.

create or replace function public.enforce_profile_image_ban()
returns trigger
language plpgsql
security definer
set search_path = public
as $func$
begin
  -- تحديث المستخدم لنفسه فقط؛ الإدارة بمفتاح الخدمة auth.uid() فارغ.
  if auth.uid() is not null and auth.uid() = old.id then
    if new.image_banned is distinct from old.image_banned
       or new.image_ban_reason is distinct from old.image_ban_reason
       or new.image_banned_at is distinct from old.image_banned_at
       or new.image_banned_by is distinct from old.image_banned_by then
      raise exception 'profile image ban fields are admin only';
    end if;
    if old.image_banned
       and (new.avatar_url is distinct from old.avatar_url
            or new.cover_url is distinct from old.cover_url) then
      raise exception 'profile images are banned for this account';
    end if;
  end if;
  return new;
end;
$func$;

drop trigger if exists profiles_enforce_image_ban on public.profiles;

create trigger profiles_enforce_image_ban
  before update on public.profiles
  for each row
  execute function public.enforce_profile_image_ban();

drop policy if exists "profile image ban blocks upload" on storage.objects;
create policy "profile image ban blocks upload"
  on storage.objects
  as restrictive
  for insert
  to authenticated
  with check (
    not (
      bucket_id = 'listing-images'
      and name like 'profiles/' || auth.uid()::text || '/%'
      and exists (
        select 1 from public.profiles p
        where p.id = auth.uid() and p.image_banned = true
      )
    )
  );

drop policy if exists "profile image ban blocks replace" on storage.objects;
create policy "profile image ban blocks replace"
  on storage.objects
  as restrictive
  for update
  to authenticated
  using (true)
  with check (
    not (
      bucket_id = 'listing-images'
      and name like 'profiles/' || auth.uid()::text || '/%'
      and exists (
        select 1 from public.profiles p
        where p.id = auth.uid() and p.image_banned = true
      )
    )
  );
