-- تحسينات خريطة الظلم 2026-12-30: ثقة، مضلعات، ربط بلاغات، حظر أدنى مستوى.
-- يُنفَّذ من صفحة /admin/sql (exec_sql) بلا begin/commit، آمن لإعادة التشغيل.
alter table public.injustice_areas add column if not exists confidence text check (confidence in ('high','medium','low'));
alter table public.injustice_areas add column if not exists polygon_geojson jsonb;
alter table public.injustice_areas add column if not exists boundary_source text;
alter table public.injustice_areas add column if not exists district_id bigint references public.districts(id) on delete set null;
alter table public.injustice_areas add column if not exists village_id bigint references public.villages(id) on delete set null;
alter table public.injustice_areas add column if not exists location_link_note text;
update public.injustice_areas set confidence = case
  when source_url is null or source_url = '' then 'low'
  when reason ilike '%غير مؤكد%' or reason ilike '%ضعيف%' then case when level='banned' then 'medium' else 'low' end
  when level = 'banned' then 'high' else 'medium' end
where confidence is null;
alter table public.ownership_reports add column if not exists injustice_area_slug text;
alter table public.ownership_reports add column if not exists injustice_area_name text;
alter table public.ownership_reports add column if not exists village text;
alter table public.ownership_reports add column if not exists lat double precision;
alter table public.ownership_reports add column if not exists lng double precision;
create index if not exists ownership_reports_area_idx on public.ownership_reports (injustice_area_slug, status);
create index if not exists injustice_areas_confidence_idx on public.injustice_areas (confidence, level);
-- الحظر على أدنى مستوى فقط: أي منطقة/حي محظور يصير مشبوهاً، ثم قيد يمنع عودته.
update public.districts set is_suspicious = true, is_restricted = false where is_restricted = true;
do $$ begin
  alter table public.districts add constraint districts_never_restricted check (is_restricted = false);
exception when duplicate_object then null; end $$;
select
  (select count(*) from public.injustice_areas) as areas_total,
  (select count(*) from public.injustice_areas where level='banned') as banned,
  (select count(*) from public.injustice_areas where level='review') as review,
  (select count(*) from public.injustice_areas where district_id is not null or village_id is not null) as linked,
  (select count(*) from public.injustice_areas where polygon_geojson is not null) as polygons,
  (select count(*) from public.districts where is_restricted) as districts_restricted,
  (select count(*) from public.villages where is_restricted) as villages_restricted;
