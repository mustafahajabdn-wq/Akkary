-- خدمات الخريطة (مدارس، رياض أطفال، مشافٍ/عيادات، صيدليات، متاجر،
-- مساجد، مطاعم/مقاهٍ، حدائق) من مصادر مفتوحة فقط: OpenStreetMap +
-- HOTOSM/HDX، مع مصدر وتاريخ مجموعة لكل سجل. الجمع الشهري:
--   node scripts/collect-poi-syria.mjs
-- ثم زر «تحديث خدمات الخريطة» في صفحة المدن والمناطق وخريطة الظلم،
-- أو الرفع المباشر: node scripts/collect-poi-syria.mjs --push
-- يُنفَّذ مرة واحدة في محرر SQL بالإدارة. بلا begin/commit.

create table if not exists public.poi_places (
  id bigint generated always as identity primary key,
  category text not null check (category in
    ('school','kindergarten','hospital','pharmacy','market','mosque','restaurant','park')),
  subtype text not null default '',
  name text not null default '',
  name_ar text not null default '',
  name_en text not null default '',
  lat double precision not null check (lat between 32.0 and 37.4),
  lng double precision not null check (lng between 35.5 and 42.5),
  source text not null,
  source_id text not null default '',
  source_url text not null default '',
  source_dataset_date date,
  collected_at timestamptz not null,
  governorate text not null default '',
  district_adm2 text not null default '',
  subdistrict_adm3 text not null default '',
  dedupe_key text not null unique,
  updated_at timestamptz not null default now()
);

create index if not exists poi_places_category_lat_lng_idx
  on public.poi_places (category, lat, lng);
create index if not exists poi_places_collected_at_idx
  on public.poi_places (collected_at);

alter table public.poi_places enable row level security;

drop policy if exists poi_places_public_read on public.poi_places;
create policy poi_places_public_read
  on public.poi_places for select
  to anon, authenticated
  using (true);

-- الكتابة للمدير الكامل فقط عبر وكيل الإدارة (service role يتجاوز RLS)،
-- فلا سياسات insert/update/delete للعموم.

select count(*) as poi_places_rows from public.poi_places;
