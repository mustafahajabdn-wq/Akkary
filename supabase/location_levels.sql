-- الجزء 1: عمودا المستوى والأب في جدول districts
-- المنطقة أكبر من الحي: المدينة ← المنطقة ← الحي ← القرية
alter table public.districts add column if not exists parent_id bigint references public.districts(id) on delete set null;
alter table public.districts add column if not exists level_type text;
alter table public.districts drop constraint if exists districts_level_type_check;
alter table public.districts add constraint districts_level_type_check check (level_type in ('region','neighborhood'));
create index if not exists districts_parent_id_idx on public.districts(parent_id);
select count(*) as districts_total from public.districts;
-- الجزء 2: تصنيف أولي قابل للمراجعة من صفحة إدارة المواقع
-- دمشق كلها أحياء، ريف دمشق والمحافظات الصغيرة كلها مناطق،
-- وفي حلب وحمص وحماة المناطق الإدارية بالاسم والباقي أحياء.
update public.districts d set level_type = 'neighborhood'
from public.cities c where c.id = d.city_id and d.level_type is null;

update public.districts d set level_type = 'region'
from public.cities c
where c.id = d.city_id
  and c.name in ('ريف دمشق','اللاذقية','طرطوس','درعا','السويداء','القنيطرة','دير الزور','الرقة','إدلب','الحسكة');

update public.districts d set level_type = 'region'
from public.cities c
where c.id = d.city_id and (
  (c.name = 'حلب' and d.name in ('اعزاز','الباب','السفيرة','جبل سمعان','عين العرب (كوباني)','منبج','عفرين'))
  or (c.name = 'حمص' and d.name in ('الرستن','تدمر','تلدو','تلكلخ','المخرم','القصير'))
  or (c.name = 'حماة' and d.name in ('صوران','طيبة الإمام','السقيلبية','السلمية','اللطامنة','قمحانة','كفرزيتا','محردة','مصياف','مورك'))
);

select
  count(*) filter (where level_type = 'region') as regions,
  count(*) filter (where level_type = 'neighborhood') as neighborhoods,
  count(*) filter (where level_type is null) as unclassified
from public.districts;
