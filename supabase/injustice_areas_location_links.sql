-- طابو أخضر — ربط صريح بمعرّف بين مناطق الظلم وجداول المواقع (2026-12-29)
-- الصق هذا الملف وحده في Supabase SQL Editor ونفّذه، ثم اضغط في لوحة
-- التحكم ← محرر SQL زر «ربط مناطق الظلم بالمواقع الآن» لتعبئة الروابط.
-- آمن لإعادة التشغيل.

alter table public.injustice_areas
  add column if not exists district_id bigint references public.districts(id) on delete set null,
  add column if not exists village_id bigint references public.villages(id) on delete set null,
  add column if not exists location_link_note text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'injustice_areas_single_location_link'
      and conrelid = 'public.injustice_areas'::regclass
  ) then
    alter table public.injustice_areas
      add constraint injustice_areas_single_location_link
      check (district_id is null or village_id is null);
  end if;
end $$;

create index if not exists injustice_areas_district_id_idx
  on public.injustice_areas (district_id);
create index if not exists injustice_areas_village_id_idx
  on public.injustice_areas (village_id);

comment on column public.injustice_areas.district_id is
  'رابط صريح بسجل المنطقة/الحي المطابق في districts، أو null للعناقيد الواسعة';
comment on column public.injustice_areas.village_id is
  'رابط صريح بسجل القرية/الحي المطابق في villages، أو null للعناقيد الواسعة';
comment on column public.injustice_areas.location_link_note is
  'سبب الربط أو سبب بقاء المنطقة بلا رابط';

select
  count(*) as total,
  count(district_id) as district_links,
  count(village_id) as village_links
from public.injustice_areas;
