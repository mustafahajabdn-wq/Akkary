-- طابو أخضر — جدول مناطق الظلم الموحد public.injustice_areas (210 مناطق: 66 محظورة + 144 مشبوهة)
-- ملف مرجعي كامل — لا يُلصق كله من الهاتف؛ الصق الأجزاء injustice-1.sql ... injustice-21.sql بالترتيب
-- من مجلد your_files/tabu-akhdar-injustice-areas-parts (كل جزء ≤ 7.5KB ومعاملة مستقلة).
-- المصدر: src/shared/data/injusticeAreas.js + مرادفات injusticeAreaAliases من src/shared/utils/restrictedAreas.js
-- آمن لإعادة التشغيل: التعبئة upsert بالـslug ولا تمس is_published، والنشر في الجزء الأخير وحده بعد تحقق 210/66/144.

-- طابو أخضر — جدول مناطق الظلم الموحد: الجزء 1 من 21 (إنشاء الجدول)
-- الصق الأجزاء بالترتيب، كل جزء وحده. هذا الجزء آمن لإعادة التشغيل.
begin;

create table if not exists public.injustice_areas (
  id bigint generated always as identity primary key,
  slug text unique not null,
  name text not null,
  governorate text not null,
  level text not null check (level in ('banned', 'review')),
  lat double precision,
  lng double precision,
  radius_m integer,
  category text,
  reason text,
  source text,
  source_url text,
  aliases jsonb not null default '[]'::jsonb,
  district_id bigint references public.districts(id) on delete set null,
  village_id bigint references public.villages(id) on delete set null,
  location_link_note text,
  constraint injustice_areas_single_location_link
    check (district_id is null or village_id is null),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists injustice_areas_level_published_idx
  on public.injustice_areas (level, is_published);
create index if not exists injustice_areas_governorate_idx
  on public.injustice_areas (governorate);

alter table public.injustice_areas enable row level security;

-- قراءة عامة للمنشورة فقط، ولا أي سياسة كتابة للزوار/المسجلين.
drop policy if exists injustice_areas_select_published on public.injustice_areas;
create policy injustice_areas_select_published
  on public.injustice_areas
  for select
  to anon, authenticated
  using (is_published = true);

revoke insert, update, delete on table public.injustice_areas from anon, authenticated;
grant select on table public.injustice_areas to anon, authenticated;

commit;

-- عدّاد تحقق (المتوقع الآن: total=0 قبل التعبئة، أو العدد الحالي عند إعادة التشغيل)
select count(*) as total,
  count(*) filter (where level = 'banned') as banned,
  count(*) filter (where level = 'review') as review,
  count(*) filter (where is_published) as published
from public.injustice_areas;

-- طابو أخضر — مناطق الظلم: الجزء 2 من 21 (تعبئة 1–9 من 210)
begin;

insert into public.injustice_areas
  (slug, name, governorate, level, lat, lng, radius_m, category, reason, source, source_url, aliases, is_published)
values
('marota', 'ماروتا سيتي / بساتين الرازي وخلف الرازي', 'دمشق', 'banned', 33.495, 36.245, 900, 'regulation', 'مرسوم 66: إخلاء وتنظيم على بساتين المزة وكفرسوسة، أسهم بدل ملكية وسكن بديل متأخر', 'المبادرة السورية للحقوق الأساسية — حق الملكية في سوريا الانتقالية', 'https://thesifr.org/en/papers/the-right-to-property-in-transitional-syria-barriers-to-restoring-rights-and-a-proposal-for-a-national-program/', '["ماروتا سيتي / بساتين الرازي وخلف الرازي","ماروتا سيتي","بساتين الرازي وخلف الرازي","بساتين الرازي","خلف الرازي"]'::jsonb, false),
('basilia', 'باسيليا سيتي / اللوان والقدم والعسالي', 'دمشق وريفها', 'banned', 33.462, 36.272, 1500, 'regulation', 'مرسوم 66 المنطقة الثانية: مقاسم من المزة وكفرسوسة وقنوات بساتين وداريا والقدم', 'شام عقار — المناطق التنظيمية، المرسوم 66 والقانون 10', 'https://shamaqar.net/articles/المناطق-التنظيمية-في-سوريا-المرسوم-66-والقانون-10', '["باسيليا سيتي / اللوان والقدم والعسالي","باسيليا سيتي","اللوان والقدم والعسالي","اللوان","القدم","العسالي"]'::jsonb, false),
('mazzeh86', 'مزة 86', 'دمشق', 'banned', 33.515, 36.222, 700, 'seizure', 'نشأة عسكرية/عشوائية على أراض مختلطة الملكية لأهالي المزة ووزارات؛ محظورة عندنا احتياطاً لأكل الحقوق', 'كارنيغي — سياسة نزع الملكية', 'https://nube.ceip.org/middle-east/diwan/2018/05/the-politics-of-dispossession', '["مزة 86"]'::jsonb, false),
('ash-warwar', 'عش الورور / حي الحرية', 'دمشق', 'banned', 33.545, 36.335, 500, 'expropriation', 'استملاك أراض لمشروع سكني ومنشآت عسكرية وتوطين عائلات وحدة عسكرية، ملكية متنازع عليها', 'مجلة الفراتس — صراع الملكيات المسلوبة', 'https://alpheratzmag.com/reports/%d8%b5%d8%b1%d8%a7%d8%b9-%d8%a7%d9%84%d9%85%d9%84%d9%83%d9%8a%d8%a7%d8%aa-%d8%a7%d9%84%d9%85%d8%b3%d9%84%d9%88%d8%a8%d8%a9-%d9%81%d9%8a-%d8%b3%d9%88%d8%b1%d9%8a%d8%a7/', '["عش الورور / حي الحرية","عش الورور","حي الحرية"]'::jsonb, false),
('sumariya', 'السومرية والزهريات / أراضي المعضمية (العقار 3603)', 'ريف دمشق', 'banned', 33.5, 36.2, 1200, 'expropriation', 'العقار 3603 بنحو 993 دونماً من أهالي المعضمية: استملاكات متتالية منذ 1960 لم تُنفذ ولم يُدفع ثمنها، وبُنيت مساكن سرايا الدفاع والفرقة الرابعة', 'عنب بلدي عبر يلا سوريا نيوز', 'https://yallasyrianews.com/a/48314', '["السومرية والزهريات / أراضي المعضمية (العقار 3603)","السومرية والزهريات","السومرية","الزهريات","أراضي المعضمية"]'::jsonb, false),
('masaken-barzeh', 'مساكن برزة', 'دمشق', 'banned', 33.555, 36.32, 700, 'expropriation', 'قامت في السبعينيات على أراض زراعية لبرزة البلد استملكتها الدولة لمشروع سكني ومنشآت عسكرية؛ الأبنية نظامية والظلم في أصل الأرض', 'مجلة الفراتس — صراع الملكيات المسلوبة', 'https://alpheratzmag.com/reports/%d8%b5%d8%b1%d8%a7%d8%b9-%d8%a7%d9%84%d9%85%d9%84%d9%83%d9%8a%d8%a7%d8%aa-%d8%a7%d9%84%d9%85%d8%b3%d9%84%d9%88%d8%a8%d8%a9-%d9%81%d9%8a-%d8%b3%d9%88%d8%b1%d9%8a%d8%a7/', '["مساكن برزة"]'::jsonb, false),
('dahiyat-qudsaya', 'ضاحية قدسيا E3 / أبيات هيلز', 'ريف دمشق', 'banned', 33.545, 36.2, 900, 'expropriation', 'مشروع استثماري على أرض مستملكة منذ عقود بقانون 1983، واحتجاج الأهالي مطالبين بالإلغاء أو تعويض عادل', 'Levant24', 'https://levant24.com/ar/article/skan-qdsya-yatrdwn-ala-mshrway-kabyat-hylz-wsham-fyw', '["ضاحية قدسيا E3 / أبيات هيلز","ضاحية قدسيا E3","أبيات هيلز"]'::jsonb, false),
('qaboun-industrial', 'القابون الصناعية / مدخل دمشق الشمالي', 'دمشق', 'banned', 33.545, 36.358, 800, 'regulation', 'مرسوم 237 واستملاكات مدخل دمشق الشمالي بحسب قائمتنا المدروسة', 'Mercy Corps — انتهاكات السكن والأرض والملكية', 'https://ca-syr.org/report/housing-land-and-property-violations', '["القابون الصناعية / مدخل دمشق الشمالي","القابون الصناعية","القابون الصناعي","مدخل دمشق الشمالي"]'::jsonb, false),
('jobar-projects', 'مشاريع جوبر التنظيمية / مخطط 106', 'دمشق', 'banned', 33.525, 36.345, 800, 'regulation', 'مشاريع تنظيمية بعد تهجير وهدم، إعلان قانون 10 ومشاريع متنازع عليها', 'HLRN — إعلان مناطق إعادة التطوير', 'https://www.hlrn.org/activitydetails.php?id=pmllYw==', '["مشاريع جوبر التنظيمية / مخطط 106","مشاريع جوبر التنظيمية","مخطط 106"]'::jsonb, false)
on conflict (slug) do update set
  name = excluded.name,
  governorate = excluded.governorate,
  level = excluded.level,
  lat = excluded.lat,
  lng = excluded.lng,
  radius_m = excluded.radius_m,
  category = excluded.category,
  reason = excluded.reason,
  source = excluded.source,
  source_url = excluded.source_url,
  aliases = excluded.aliases,
  updated_at = now();
-- is_published لا يُمس عند التعارض: إعادة التشغيل لا تلغي النشر.
commit;

-- عدّاد تحقق تراكمي بعد هذا الجزء
select count(*) as total,
  count(*) filter (where level = 'banned') as banned,
  count(*) filter (where level = 'review') as review,
  count(*) filter (where is_published) as published
from public.injustice_areas;

-- طابو أخضر — مناطق الظلم: الجزء 3 من 21 (تعبئة 10–21 من 210)
begin;

insert into public.injustice_areas
  (slug, name, governorate, level, lat, lng, radius_m, category, reason, source, source_url, aliases, is_published)
values
('fijeh', 'عين الفيجة وبسيمة وعين الخضراء / حرم نبع الفيجة', 'ريف دمشق', 'banned', 33.61, 36.165, 2500, 'expropriation', 'منع عودة ونهب وهدم في وادي بردى، ثم قانون 1/2018 لاستملاك عقارات حرم نبع الفيجة بلا آلية تعويض واضحة', 'سوريون من أجل الحقيقة والعدالة STJ', 'https://stj-sy.org/ar/%D9%88%D8%A7%D8%AF%D9%8A-%D8%A8%D8%B1%D8%AF%D9%89-%D8%AA%D8%B1%D8%B3%D9%8A%D8%AE-%D9%85%D9%86%D8%B9-%D8%B9%D9%88%D8%AF%D8%A9-%D8%A7%D9%84%D8%B3%D9%83%D8%A7%D9%86-%D9%88%D9%85%D8%B5%D8%A7%D8%AF%D8%B1/', '["عين الفيجة وبسيمة وعين الخضراء / حرم نبع الفيجة","عين الفيجة وبسيمة وعين الخضراء","عين الفيجة","بسيمة","عين الخضراء","حرم نبع الفيجة"]'::jsonb, false),
('dahiyat-sham', 'ضاحية الشام بين التل وحرستا', 'ريف دمشق', 'banned', 33.56, 36.335, 1800, 'expropriation', 'نحو 250 هكتاراً استُملكت منذ الثمانينيات وبُنيت مساكن، ونزاع تعويض مستمر لأهالي التل وحرستا', 'Verify-Sy', 'https://www.verify-sy.com/ar/report/damascus-land-expropriation', '["ضاحية الشام بين التل وحرستا","ضاحية الشام بين التل"]'::jsonb, false),
('qura-asad', 'قرى الأسد ووادي المشاريع (احترازي)', 'ريف دمشق', 'banned', 33.618, 36.288, 900, 'seizure', 'قرى الأسد تجمع قصور حاشية الأسد وضباطه، ووادي المشاريع سكن عشوائي غير مرخص بجانب مشروع دمر؛ لا دليل محدد على استملاك أرض قرى الأسد بعينها، محظورة احترازياً', 'الشرق الأوسط عبر نبض؛ السفير', 'https://archive.assafir.com/ssr/10798598.html', '["قرى الأسد ووادي المشاريع (احترازي)","قرى الأسد ووادي المشاريع","قرى الأسد","وادي المشاريع"]'::jsonb, false),
('review-1', 'التضامن', 'دمشق وريفها', 'review', 33.48, 36.315, 700, 'displacement', 'حي عشوائي أصلاً، منع عودة وختم منازل بالشمع الأحمر بعد تهجير 2018 وهدم عقابي موثق بالأقمار 2012-2013', 'سوريون من أجل الحقيقة والعدالة STJ', 'https://stj-sy.org/ar/941/', '["التضامن"]'::jsonb, false),
('review-2', 'الحجر الأسود', 'دمشق وريفها', 'review', 33.455, 36.305, 700, 'displacement', 'بناء مخالف واسع ومنع عودة السكان بعد 2018 ضمن جنوب دمشق', 'سوريون من أجل الحقيقة والعدالة STJ', 'https://stj-sy.org/ar/941/', '["الحجر الأسود"]'::jsonb, false),
('review-3', 'مخيم اليرموك', 'دمشق وريفها', 'review', 33.475, 36.31, 700, 'regulation', 'تهجير كامل ومخطط تنظيمي 2020 كاد يجرّد السكان من حقوقهم العينية، وشروط عودة تعجيزية، والملكية أصلاً غير طابو غالباً', 'مركز العودة الفلسطيني', 'https://prc.org.uk/ar/news/3188/الشروط-التعجيزية-تعرقل-عودة-لاجئي-اليرموك-إلى-مخيمهم', '["مخيم اليرموك"]'::jsonb, false),
('review-4', 'داريا', 'دمشق وريفها', 'review', 33.455, 36.245, 700, 'displacement', 'تهجير 2016 ومنع عودة شامل وتخصيص أجزاء لإعادة الإعمار بقانون 10 ومرسوم 66', 'هيومن رايتس ووتش', 'https://www.hrw.org/ar/news/2018/10/16/323347', '["داريا"]'::jsonb, false),
('review-5', 'جوبر', 'دمشق وريفها', 'review', 33.525, 36.34, 700, 'regulation', 'تدمير شبه كامل ومنع إعادة بناء وخطط إعادة إعمار بتعويض جزئي نحو 50% تهدد بفقدان الملكية', 'يلا سوريا نيوز — تحقيق', 'https://yallasyrianews.com/a/111928', '["جوبر"]'::jsonb, false),
('review-6', 'القابون السكني', 'دمشق وريفها', 'review', 33.54, 36.35, 700, 'regulation', 'هدم واسع بعد انتهاء القتال 2017 موثق بصور أقمار، ومنع عودة، وتنظيم بقانون 10', 'هيومن رايتس ووتش', 'https://www.hrw.org/ar/news/2018/10/16/323347', '["القابون السكني"]'::jsonb, false),
('review-7', 'برزة البلد', 'دمشق وريفها', 'review', 33.55, 36.325, 700, 'expropriation', 'استملاك أكثر من نصف مساحتها العقارية تاريخياً ثم تهجير 2017 وبناء مخالف للعائدين يواجه الهدم؛ النواة القديمة ملكيات أهلية أصلية', 'سوريا اليوم 24', 'https://www.syria-today.org/%d8%ac%d8%b1%d8%a7%d9%81%d8%a7%d8%aa-%d8%a8%d8%b1%d8%b2%d8%a9-%d8%aa%d8%b4%d8%b9%d9%84-%d8%a7%d9%84%d8%a7%d8%ad%d8%aa%d8%ac%d8%a7%d8%ac%d8%a7%d8%aa-%d9%87%d9%84-%d9%8a%d9%83%d9%88%d9%86-%d8%a7%d9%84/', '["برزة البلد"]'::jsonb, false),
('review-8', 'حرستا', 'دمشق وريفها', 'review', 33.575, 36.37, 700, 'seizure', 'تهجير 2018 واستيلاء أمني على منازل وحجز احتياطي، وإخلاءات متنازع عليها في مساكن الشرطة/ضاحية الأسد', 'المرصد السوري عبر Eurasia', 'https://www.eurasia.ro/2021/02/21/cities-and-towns-of-eastern-ghouta-iranians-expand-their-influence-purchasing-real-estate-and-regime-confiscates-hundreds-of-properties-by-provisional-seizure-decision/', '["حرستا"]'::jsonb, false),
('review-9', 'عربين', 'دمشق وريفها', 'review', 33.52, 36.375, 700, 'seizure', 'تهجير 2018 واستيلاء ميليشيات على عقارات المهجرين وحجز احتياطي', 'أنباء سوريا نقلاً عن الشبكة السورية', 'https://syria-press.com/%d8%a8%d8%ab%d9%84%d8%a7%d8%ab%d8%a9-%d8%a3%d8%b3%d8%a7%d9%84%d9%8a%d8%a8-%d9%86%d8%b8%d8%a7%d9%85-%d8%a7%d9%84%d8%a3%d8%b3%d8%af-%d9%8a%d8%b3%d8%aa%d9%88%d9%84%d9%8a-%d8%b9%d9%84%d9%89-%d8%b9%d9%82/', '["عربين"]'::jsonb, false)
on conflict (slug) do update set
  name = excluded.name,
  governorate = excluded.governorate,
  level = excluded.level,
  lat = excluded.lat,
  lng = excluded.lng,
  radius_m = excluded.radius_m,
  category = excluded.category,
  reason = excluded.reason,
  source = excluded.source,
  source_url = excluded.source_url,
  aliases = excluded.aliases,
  updated_at = now();
-- is_published لا يُمس عند التعارض: إعادة التشغيل لا تلغي النشر.
commit;

-- عدّاد تحقق تراكمي بعد هذا الجزء
select count(*) as total,
  count(*) filter (where level = 'banned') as banned,
  count(*) filter (where level = 'review') as review,
  count(*) filter (where is_published) as published
from public.injustice_areas;

-- طابو أخضر — مناطق الظلم: الجزء 4 من 21 (تعبئة 22–36 من 210)
begin;

insert into public.injustice_areas
  (slug, name, governorate, level, lat, lng, radius_m, category, reason, source, source_url, aliases, is_published)
values
('review-10', 'زملكا', 'دمشق وريفها', 'review', 33.52, 36.36, 700, 'seizure', 'استيلاء أمني مكثف على منازل المهجرين لقربها من دمشق وحجز احتياطي', 'أنباء سوريا نقلاً عن الشبكة السورية', 'https://syria-press.com/%d8%a8%d8%ab%d9%84%d8%a7%d8%ab%d8%a9-%d8%a3%d8%b3%d8%a7%d9%84%d9%8a%d8%a8-%d9%86%d8%b8%d8%a7%d9%85-%d8%a7%d9%84%d8%a3%d8%b3%d8%af-%d9%8a%d8%b3%d8%aa%d9%88%d9%84%d9%8a-%d8%b9%d9%84%d9%89-%d8%b9%d9%82/', '["زملكا"]'::jsonb, false),
('review-11', 'عين ترما', 'دمشق وريفها', 'review', 33.515, 36.36, 700, 'seizure', 'استيلاء ضباط الحرس الجمهوري على منازل مهجرين وإخلاء عائلات وحجز احتياطي', 'أنباء سوريا نقلاً عن الشبكة السورية', 'https://syria-press.com/%d8%a8%d8%ab%d9%84%d8%a7%d8%ab%d8%a9-%d8%a3%d8%b3%d8%a7%d9%84%d9%8a%d8%a8-%d9%86%d8%b8%d8%a7%d9%85-%d8%a7%d9%84%d8%a3%d8%b3%d8%af-%d9%8a%d8%b3%d8%aa%d9%88%d9%84%d9%89-%d8%b9%d9%84%d9%89-%d8%b9%d9%82/', '["عين ترما"]'::jsonb, false),
('review-12', 'حزة', 'دمشق وريفها', 'review', 33.515, 36.39, 700, 'seizure', 'تهجير ضمن اتفاق 2018 وحجز/استملاك أمني لنحو 48 منزلاً ومحلاً وأراض زراعية مع عين ترما وزملكا وعربين', 'مركز عدل لحقوق الإنسان', 'https://adelhr.org/portal/date/2021/07/page/15', '["حزة"]'::jsonb, false),
('review-13', 'كفر بطنا', 'دمشق وريفها', 'review', 33.51, 36.38, 700, 'seizure', 'حجز احتياطي واستيلاء أمني على منازل ومحال 2020-2021 وتوطين ضباط في بيوت مهجرين', 'مركز عدل لحقوق الإنسان', 'https://adelhr.org/portal/date/2021/07/page/15', '["كفر بطنا"]'::jsonb, false),
('review-14', 'المليحة', 'دمشق وريفها', 'review', 33.495, 36.395, 700, 'seizure', 'حجز احتياطي على منازل ومحال وتوطين عائلات ضباط في عقارات مهجرين', 'المرصد السوري عبر Eurasia', 'https://www.eurasia.ro/2021/02/21/cities-and-towns-of-eastern-ghouta-iranians-expand-their-influence-purchasing-real-estate-and-regime-confiscates-hundreds-of-properties-by-provisional-seizure-decision/', '["المليحة"]'::jsonb, false),
('review-15', 'دوما', 'دمشق وريفها', 'review', 33.575, 36.405, 700, 'seizure', 'تهجير 2018 وحجز أكثر من 100 منزل ومزرعة ومحل بقرار حجز احتياطي', 'المرصد السوري عبر Eurasia', 'https://www.eurasia.ro/2021/02/21/cities-and-towns-of-eastern-ghouta-iranians-expand-their-influence-purchasing-real-estate-and-regime-confiscates-hundreds-of-properties-by-provisional-seizure-decision/', '["دوما"]'::jsonb, false),
('review-16', 'السيدة زينب', 'دمشق وريفها', 'review', 33.44, 36.335, 700, 'seizure', 'تهجير أصليين واستيلاء ميليشيات إيرانية على أملاكهم وبيع قسري وتغيير ديموغرافي واسع، ومنه حجيرة', 'الشرق الأوسط عبر نبض', 'https://nabdapp.com/t/166081622', '["السيدة زينب"]'::jsonb, false),
('review-17', 'ببيلا', 'دمشق وريفها', 'review', 33.47, 36.325, 700, 'seizure', 'استيلاء أمني على منازل مهجرين 2019 وحجز احتياطي نحو 50 عقاراً مع يلدا وبيت سحم؛ بقي أغلب الأصليين والدمار أقل', 'المرصد السوري', 'https://www.syriahr.com/en/136009/', '["ببيلا"]'::jsonb, false),
('review-18', 'يلدا', 'دمشق وريفها', 'review', 33.465, 36.32, 700, 'seizure', 'استيلاء أمني على منازل مهجرين وحجز احتياطي بعد تهجير 2018', 'المرصد السوري', 'https://www.syriahr.com/en/136009/', '["يلدا"]'::jsonb, false),
('review-19', 'بيت سحم', 'دمشق وريفها', 'review', 33.455, 36.33, 700, 'seizure', 'استيلاء أمني على منازل مهجرين وحجز احتياطي بعد تهجير 2018', 'المرصد السوري', 'https://www.syriahr.com/en/136009/', '["بيت سحم"]'::jsonb, false),
('review-20', 'سيدي مقداد', 'دمشق وريفها', 'review', 33.465, 36.345, 700, 'mixed', 'حي مدمر جزئياً بجنوب دمشق ضمن نطاق تهجير ببيلا؛ لا مصدر ملكية محدد وُجد، غير مؤكد', 'الاتحاد الأوروبي — ورشة عودة الأهالي 2018', 'https://www.eeas.europa.eu/sites/default/files/dm_wd_lhly_-_mhdr_lwrsh_lwl_-20_0.docx', '["سيدي مقداد"]'::jsonb, false),
('review-21', 'حي الزهور', 'دمشق وريفها', 'review', 33.49, 36.32, 700, 'mixed', 'منطقة عشوائية رسمياً تسعى المحافظة لتحويلها لمنطقة مخدّمة منظمة', 'صحيفة الحرية', 'https://alhurriyah.sy/%d8%ad%d9%8a-%d8%a7%d9%84%d8%b2%d9%87%d9%88%d8%b1/', '["حي الزهور"]'::jsonb, false),
('review-22', 'دف الشوك', 'دمشق وريفها', 'review', 33.485, 36.305, 700, 'mixed', 'سكن عشوائي نشأ على بساتين بيعت خوفاً من الاستملاك وبناء مخالف متعدد الطوابق', 'دراسة Sustainable Buildings 2024', 'https://www.sustainable-buildings-journal.org/articles/sbuild/full_html/2024/01/sbuild20230006/sbuild20230006.html', '["دف الشوك"]'::jsonb, false),
('review-23', 'الزاهرة', 'دمشق وريفها', 'review', 33.495, 36.305, 700, 'mixed', 'الزاهرة الجديدة مصنفة منطقة عشوائية ضمن مخططات تنظيم العشوائيات؛ القديمة أنظم منها', 'دراسة Sustainable Buildings 2024', 'https://www.sustainable-buildings-journal.org/articles/sbuild/full_html/2024/01/sbuild20230006/sbuild20230006.html', '["الزاهرة"]'::jsonb, false),
('review-24', 'الدويلعة', 'دمشق وريفها', 'review', 33.505, 36.325, 700, 'mixed', 'مصنفة منطقة عشوائية/مخالفات بانتظار التنظيم، وأجزاء منها منظمة نسبياً', 'دراسة Sustainable Buildings 2024', 'https://www.sustainable-buildings-journal.org/articles/sbuild/full_html/2024/01/sbuild20230006/sbuild20230006.html', '["الدويلعة"]'::jsonb, false)
on conflict (slug) do update set
  name = excluded.name,
  governorate = excluded.governorate,
  level = excluded.level,
  lat = excluded.lat,
  lng = excluded.lng,
  radius_m = excluded.radius_m,
  category = excluded.category,
  reason = excluded.reason,
  source = excluded.source,
  source_url = excluded.source_url,
  aliases = excluded.aliases,
  updated_at = now();
-- is_published لا يُمس عند التعارض: إعادة التشغيل لا تلغي النشر.
commit;

-- عدّاد تحقق تراكمي بعد هذا الجزء
select count(*) as total,
  count(*) filter (where level = 'banned') as banned,
  count(*) filter (where level = 'review') as review,
  count(*) filter (where is_published) as published
from public.injustice_areas;

-- طابو أخضر — مناطق الظلم: الجزء 5 من 21 (تعبئة 37–48 من 210)
begin;

insert into public.injustice_areas
  (slug, name, governorate, level, lat, lng, radius_m, category, reason, source, source_url, aliases, is_published)
values
('review-25', 'الحسينية', 'دمشق وريفها', 'review', 33.42, 36.335, 700, 'mixed', 'تجمع فلسطيني ونازحي جولان أُنشئ 1982 بعد هدم بيوت على طريق المطار، ملكيات غير طابو غالباً', 'موسوعة المخيمات الفلسطينية', 'https://mokhayyam.com/ar/article/222', '["الحسينية"]'::jsonb, false),
('review-26', 'نجها', 'دمشق وريفها', 'review', 33.4, 36.32, 700, 'mixed', 'مساكن ومعسكر أمن دولة، إسكان أمني على أرض دولة/مستملكة غالباً؛ لا مصدر عن أصل الأرض تحديداً، غير مؤكد', 'الذاكرة السورية', 'https://syrianmemory.org/archive/entities/5d5547f3d6e9dd000177e351', '["نجها"]'::jsonb, false),
('review-27', 'مشروع دمر', 'دمشق وريفها', 'review', 33.545, 36.215, 700, 'expropriation', 'ضاحية مخططة نظيفة عمرانياً عموماً، لكن أرضها استُملكت بمرسوم جمهوري بتعويض زهيد/غير موثق الوصول، وفيها إسكان عسكري', 'مذكرات مهندس مشروع ضاحية دمر؛ New Lines', 'https://archive.org/stream/150705_20150729/%D8%B9%D8%B1%D8%B6%20%D9%88%D9%85%D9%8F%D8%B0%D9%83%D8%B1%D8%A7%D8%AA%20%D8%A8%D9%86%D8%A7%D8%A1%20%D9%85%D8%B4%D8%B1%D9%88%D8%B9%20%D8%B6%D8%A7%D8%AD%D9%8A%D8%A9%20%D8%AF%D9%85%D8%B1_150705_djvu.txt', '["مشروع دمر"]'::jsonb, false),
('review-28', 'دمر البلد', 'دمشق وريفها', 'review', 33.535, 36.23, 700, 'mixed', 'بلدة قديمة على بردى بنسيج وبناء مختلفين عن المشروع؛ لا دليل ظلم محدد وُجد، غير مؤكدة ولا تُعمَّم عليها استملاكات المشروع', 'شام عقار — دليل مشروع دمر', 'https://shamaqar.net/articles/%D8%AF%D9%84%D9%8A%D9%84-%D9%85%D8%B4%D8%B1%D9%88%D8%B9-%D8%AF%D9%85%D8%B1-%D8%A7%D9%84%D8%B4%D8%A7%D9%85-%D8%A7%D9%84%D8%AC%D8%AF%D9%8A%D8%AF%D8%A9', '["دمر البلد"]'::jsonb, false),
('review-29', 'الهامة', 'دمشق وريفها', 'review', 33.555, 36.25, 700, 'displacement', 'حصار وقصف وتهجير نحو ألفي شخص 2016، وأراض زراعية مستملكة لمركز البحوث/الجيش بجوارها', 'المؤتمر الوطني السوري', 'https://syrian.host/2021/11/24/%d8%ac%d8%b1%d9%8a%d9%85%d8%a9-%d8%a7%d9%84%d8%aa%d9%87%d8%ac%d9%8a%d8%b1-%d8%a7%d9%84%d9%82%d8%b3%d8%b1%d9%8a-%d9%81%d9%8a-%d8%b3%d9%88%d8%b1%d9%8a%d8%a7-%d9%85%d9%86-%d9%88%d8%ab%d8%a7%d8%a6%d9%82/', '["الهامة"]'::jsonb, false),
('review-30', 'قدسيا البلد', 'دمشق وريفها', 'review', 33.535, 36.215, 700, 'expropriation', 'تهجير 2016 مع الهامة، وأراضي قدسيا المستملكة تُبنى عليها مشاريع شام فيو/أبيات هيلز وسط احتجاج المالكين؛ الاحتجاج على أرض الضاحية أساساً لا نواة البلد', 'سوريا الغد', 'https://www.souriaalghad.com/qudsaya-land-expropriation/', '["قدسيا البلد"]'::jsonb, false),
('review-31', 'التل', 'دمشق وريفها', 'review', 33.6, 36.31, 700, 'expropriation', 'استملاكات واسعة بضاحية الشام ومحيطها بلا تعويض عادل وتهجير 2016', 'تيار المستقبل السوري — دراسة', 'https://sfuturem.org/2025/10/the-crisis-of-expropriations-of-the-hills-to-real-estate-justice-in-syria/', '["التل"]'::jsonb, false),
('review-32', 'المعضمية', 'دمشق وريفها', 'review', 33.475, 36.195, 700, 'expropriation', 'استملاكات متتالية منذ 1960 (السومرية عقار 3603، 993 دونماً، بلا دفع) وتهجير 2016 ومشاريع على أرض مستملكة', 'عنب بلدي عبر يلا سوريا', 'https://yallasyrianews.com/a/48314', '["المعضمية"]'::jsonb, false),
('review-33', 'المزة النظامية', 'دمشق وريفها', 'review', 33.505, 36.25, 700, 'mixed', 'أحياء منظمة نظيفة عموماً إن فُصلت عن بساتين الرازي/ماروتا والمزة 86؛ الظلم محصور بتلك لا بها', 'eSyria — المزة', 'https://www.esyria.sy/2011/09/%D8%A7%D9%84%D9%85%D8%B2%D8%A9-%D8%A8%D8%B3%D8%A7%D8%AA%D9%8A%D9%86-%D8%A7%D9%84%D8%B5%D8%A8%D8%A7%D8%B1-%D8%AA%D8%AD%D8%AA%D8%B6%D9%86-%D8%AF%D9%85%D8%B4%D9%82-%D8%A7%D9%84%D8%AC%D8%AF%D9%8A%D8%AF%D8%A9', '["المزة النظامية"]'::jsonb, false),
('review-34', 'كفرسوسة البلد', 'دمشق وريفها', 'review', 33.5, 36.27, 700, 'regulation', 'أجزاء واسعة من كفرسوسة دخلت منطقتي مرسوم 66 (ماروتا/باسيليا) وهُدمت وحُوّلت الملكية لأسهم؛ نواة البلد خارج التنظيم أنظف', 'العربي الجديد', 'https://www.aajeg.com/opinion/%D8%A7%D9%84%D8%AA%D8%B7%D9%88%D9%8A%D8%B1-%D8%A7%D9%84%D8%B9%D9%82%D8%A7%D8%B1%D9%8A-%D9%81%D9%8A-%D8%B3%D9%88%D8%B1%D9%8A%D8%A7-%D8%A8%D9%84%D8%A7-%D9%85%D8%B4%D8%A7%D8%B1%D9%83%D8%A9-%D8%B4%D9%88%D8%B9%D8%A8%D9%8A%D8%A9', '["كفرسوسة البلد"]'::jsonb, false),
('review-35', 'الشاغور', 'دمشق وريفها', 'review', 33.5, 36.31, 700, 'mixed', 'حي قديم منظم قريب من النظيف؛ مخالفات أزالتها المحافظة بعد 2024 دون دليل ظلم تاريخي واسع', 'سانا عبر عربية نيوز', 'https://www.arabkhabar.com/tag/2/إزالة-مخالفات', '["الشاغور"]'::jsonb, false),
('review-36', 'ركن الدين', 'دمشق وريفها', 'review', 33.535, 36.295, 700, 'mixed', 'أجزاؤه العليا على سفوح قاسيون سكن عشوائي غير مرخص، وأسفله منظم', 'دراسة Sustainable Buildings 2024', 'https://www.sustainable-buildings-journal.org/articles/sbuild/full_html/2024/01/sbuild20230006/sbuild20230006.html', '["ركن الدين"]'::jsonb, false)
on conflict (slug) do update set
  name = excluded.name,
  governorate = excluded.governorate,
  level = excluded.level,
  lat = excluded.lat,
  lng = excluded.lng,
  radius_m = excluded.radius_m,
  category = excluded.category,
  reason = excluded.reason,
  source = excluded.source,
  source_url = excluded.source_url,
  aliases = excluded.aliases,
  updated_at = now();
-- is_published لا يُمس عند التعارض: إعادة التشغيل لا تلغي النشر.
commit;

-- عدّاد تحقق تراكمي بعد هذا الجزء
select count(*) as total,
  count(*) filter (where level = 'banned') as banned,
  count(*) filter (where level = 'review') as review,
  count(*) filter (where is_published) as published
from public.injustice_areas;

-- طابو أخضر — مناطق الظلم: الجزء 6 من 21 (تعبئة 49–59 من 210)
begin;

insert into public.injustice_areas
  (slug, name, governorate, level, lat, lng, radius_m, category, reason, source, source_url, aliases, is_published)
values
('review-37', 'يعفور', 'دمشق وريفها', 'review', 33.51, 36.145, 700, 'expropriation', 'نحو 15 ألف دونم استُملكت بمرسومي 2075/1975 و167/1976 في الصبورة ويعفور والمعضمية بتعويض زهيد، وفيلات حاشية الأسد', 'New Lines Magazine', 'https://drss.io/reader/npub10m35x906zjqeg2xgpj7a4q46g3wetkaj9glntw5wxegrt7w45djqhc9n2e/cc08afae3f38f3741fbf5626d5db07af9851de9a466ab217d90ed4a5256ee764', '["يعفور"]'::jsonb, false),
('review-38', 'الزبداني', 'دمشق وريفها', 'review', 33.725, 36.1, 700, 'seizure', 'حصار وتهجير باتفاق البلدات الأربع 2017 ومصادرة تعسفية لأملاك المعتقلين/المطلوبين، وشراء ميليشيات إيرانية أكثر من 600 قطعة أرض منذ 2021', 'STJ؛ المرصد السوري', 'https://stj-sy.org/en/syria-role-of-international-agreements-in-forced-displacement-2/', '["الزبداني"]'::jsonb, false),
('review-39', 'مضايا', 'دمشق وريفها', 'review', 33.69, 36.1, 700, 'displacement', 'حصار وتجويع وتهجير باتفاق البلدات الأربع ومصادرة أملاك', 'STJ', 'https://stj-sy.org/en/syria-role-of-international-agreements-in-forced-displacement-2/', '["مضايا"]'::jsonb, false),
('review-40', 'بلودان', 'دمشق وريفها', 'review', 33.735, 36.125, 700, 'seizure', 'مصادرة شقق وفيلات واستيطان ميليشيات إيرانية وشراء أراض لتغيير ديموغرافي؛ البلدة نفسها لم تُهجَّر كالزبداني', 'المرصد السوري عبر صحيفة العرب', 'https://alarab.co.uk/%D9%85%D9%8A%D9%84%D9%8A%D8%B4%D9%8A%D8%A7%D8%AA-%D8%A5%D9%8A%D8%B1%D8%A7%D9%86%D9%8A%D8%A9-%D8%B3%D8%B1%D8%B9-%D9%88%D8%AA%D9%8A%D8%B1%D8%A9-%D8%B4%D8%B1%D8%A7%D8%A1-%D8%A7%D9%84%D8%A3%D8%B1%D8%A7%D8%B6%D9%8A-%D8%B9%D9%84%D9%89-%D8%A7%D9%84%D8%AD%D8%AF%D9%88%D8%AF-%D8%A7%D9%84%D8%B3%D9%88%D8%B1%D9%8A%D8%A9-%D8%A7%D9%84%D9%84%D8%A8%D9%86%D8%A7%D9%86%D9%8A%D8%A9', '["بلودان"]'::jsonb, false),
('review-41', 'رنكوس', 'دمشق وريفها', 'review', 33.775, 36.36, 700, 'seizure', 'منع المزارعين من سهلهم 2014-2017 وتجريف/تحطيب 80% من المزارع وتفجير بيوت وردم آبار؛ الظلم زراعي ومنع وصول أكثر منه نقل ملكية', 'فوكس حلب', 'https://focusaleppo.com/2021/04/05/تحطيب-مستمر-لمزارع-رنكوس-برعاية-النظا/', '["رنكوس"]'::jsonb, false),
('review-42', 'جديدة الشيباني/الوادي', 'دمشق وريفها', 'review', 33.555, 36.17, 700, 'mixed', 'توسع عمراني على أراض زراعية وجرداء بقيت بيد النظام فلم تُهجَّر، وجوارها استملاكات جمرايا لمركز البحوث؛ لا دليل مصادرة محدد، غير مؤكدة', 'مجلة جامعة حمص 2021', 'https://journal.homs-univ.edu.sy/index.php/History/article/download/368/343/1078', '["جديدة الشيباني/الوادي","جديدة الشيباني"]'::jsonb, false),
('review-43', 'أشرفية الوادي', 'دمشق وريفها', 'review', 33.575, 36.185, 700, 'mixed', 'توسع عمراني على أراض زراعية، والاستملاك الموثق بجمرايا/الهامة المجاورتين لا بالأشرفية نفسها؛ غير مؤكدة', 'New Lines Magazine', 'https://drss.io/reader/npub10m35x906zjqeg2xgpj7a4q46g3wetkaj9glntw5wxegrt7w45djqhc9n2e/cc08afae3f38f3741fbf5626d5db07af9851de9a466ab217d90ed4a5256ee764', '["أشرفية الوادي"]'::jsonb, false),
('baba-amr', 'بابا عمرو', 'حمص', 'review', 34.715, 36.68, 1200, 'displacement', 'دراسة موثقة للتهجير القسري والاستيلاء على الملكيات بقوانين النظام، ثم هدم أبنية فارغة', 'الشبكة السورية لحقوق الإنسان 2023', 'https://snhr.org/arabic/2023/10/19/%d8%a2%d9%84%d9%8a%d8%a7%d8%aa-%d8%aa%d9%88%d8%b8%d9%8a%d9%81-%d8%a7%d9%84%d9%86%d8%b8%d8%a7%d9%85-%d8%a7%d9%84%d8%b3%d9%88%d8%b1%d9%8a-%d8%a7%d9%84%d9%82%d9%88%d8%a7%d9%86%d9%8a%d9%86-%d8%a7%d9%84/', '["بابا عمرو"]'::jsonb, false),
('qarabis', 'بساتين وحي القرابيص / بوليفارد النصر', 'حمص', 'banned', 34.735, 36.695, 1500, 'expropriation', 'أرض انتُزعت ثم استُملكت في عهد الأسد ويقام عليها مشروع استثماري، والأهالي يحتجون على التعويض والتهجير', 'عنب بلدي عبر يلا سوريا نيوز', 'https://yallasyrianews.com/a/42107', '["بساتين وحي القرابيص / بوليفارد النصر","بساتين وحي القرابيص","حي القرابيص","بوليفارد النصر"]'::jsonb, false),
('qusayr', 'القصير وغرب العاصي', 'حمص', 'banned', 34.512, 36.577, 8000, 'displacement', 'مُنع معظم الأهالي من العودة بعد 2013 مع استيلاء غير قانوني على الملكيات وتغيير ديمغرافي', 'معهد دمشق', 'https://damascusinstitute.org/researches/%d8%a7%d9%84%d8%a3%d8%b1%d8%b6-%d9%88%d8%a7%d9%84%d8%b3%d9%83%d9%86-%d9%88%d8%a7%d9%84%d8%a7%d8%ad%d8%aa%d9%84%d8%a7%d9%84-%d9%88%d8%a7%d9%84%d8%aa%d8%af%d9%85%d9%8a%d8%b1-%d9%81%d9%8a-%d9%85%d9%86/', '["القصير وغرب العاصي","القصير","غرب العاصي"]'::jsonb, false),
('waer', 'الوعر', 'حمص', 'review', 34.751, 36.657, 1800, 'displacement', 'حصار وتهجير نحو 20 ألفاً باتفاق 2017 بعد التجويع والقصف، بلا دليل على نقل ملكية الحي كله', 'منظمة العفو الدولية 2017', 'https://www.amnesty.de/sites/default/files/2017-11/Amnesty-Bericht-Syrien-November2017.pdf', '["الوعر"]'::jsonb, false)
on conflict (slug) do update set
  name = excluded.name,
  governorate = excluded.governorate,
  level = excluded.level,
  lat = excluded.lat,
  lng = excluded.lng,
  radius_m = excluded.radius_m,
  category = excluded.category,
  reason = excluded.reason,
  source = excluded.source,
  source_url = excluded.source_url,
  aliases = excluded.aliases,
  updated_at = now();
-- is_published لا يُمس عند التعارض: إعادة التشغيل لا تلغي النشر.
commit;

-- عدّاد تحقق تراكمي بعد هذا الجزء
select count(*) as total,
  count(*) filter (where level = 'banned') as banned,
  count(*) filter (where level = 'review') as review,
  count(*) filter (where is_published) as published
from public.injustice_areas;

-- طابو أخضر — مناطق الظلم: الجزء 7 من 21 (تعبئة 60–71 من 210)
begin;

insert into public.injustice_areas
  (slug, name, governorate, level, lat, lng, radius_m, category, reason, source, source_url, aliases, is_published)
values
('mazraa-homs', 'قرية المزرعة غرب حمص', 'حمص', 'banned', 34.73, 36.63, 1000, 'expropriation', 'إخلاء وهدم مساكن على أرض مستملكة للدولة/مؤسسة الإسكان، والسكان بلا وثائق ملكية', 'العربي الجديد', 'https://www.aajsa.com/society/%D8%A7%D8%B3%D8%AA%D9%85%D8%B1%D8%A7%D8%B1-%D9%87%D8%AF%D9%85-%D9%85%D9%86%D8%A7%D8%B2%D9%84-%D9%81%D9%8A-%D9%82%D8%B1%D9%8A%D8%A9-%D8%A7%D9%84%D9%85%D8%B2%D8%B1%D8%B9%D8%A9-%D8%A7%D9%84%D8%B3%D9%88%D8%B1%D9%8A%D8%A9-%D9%88%D8%B3%D8%B7-%D9%85%D8%BA%D8%A7%D8%AF%D8%B1%D8%A9-%D8%B3%D9%83%D8%A7%D9%86%D9%87%D8%A7', '["قرية المزرعة غرب حمص"]'::jsonb, false),
('wadi-jouz', 'وادي الجوز / مشروع الياسمين', 'حماة', 'banned', 35.125, 36.775, 900, 'expropriation', 'هدم عقابي 2013 موثق بالأقمار، ثم مشروع استثماري على أرض مستملكة ومطالب تعويض غير محسومة', 'PRESS365 / هيومن رايتس ووتش', 'https://press365.nl/hama-jasmine-project-wadi-al-jouz-property-claims/', '["وادي الجوز / مشروع الياسمين","وادي الجوز","مشروع الياسمين"]'::jsonb, false),
('mashaa-arbain', 'مشاع الأربعين', 'حماة', 'review', 35.145, 36.765, 1000, 'displacement', 'هدم غير قانوني واسع 2012 ضمن سبع حالات وثقتها هيومن رايتس ووتش بالأقمار والشهادات', 'هيومن رايتس ووتش 2014', 'https://www.hrw.org/node/256511/printable/print', '["مشاع الأربعين"]'::jsonb, false),
('hama-area55', 'المنطقة 55 بين دوار الصناعة وجسر المزارب', 'حماة', 'review', 35.1, 36.73, 1200, 'expropriation', 'اعتراض ملاك على استملاك 2010 للسكن الاقتصادي؛ المجلس يقول دُفع التعويض ونُقلت الملكية 2014', 'حوار عبر نبض', 'https://nabdapp.com/t/181679858-65a319', '["المنطقة 55 بين دوار الصناعة وجسر المزارب","المنطقة 55 بين دوار الصناعة","جسر المزارب"]'::jsonb, false),
('mufrata-daraa', 'حي المفطرة / ميسلون الجديدة', 'درعا', 'review', 32.65, 36.1, 1500, 'regulation', 'مخطط تنظيمي بـ231 اعتراضاً ونزاع اقتطاعات وشراكة إجبارية ومقاسم لجهات عامة', 'العين السورية', 'https://alainsyria.com/article/3600', '["حي المفطرة / ميسلون الجديدة","حي المفطرة","ميسلون الجديدة"]'::jsonb, false),
('daraa-camps', 'مخيم اللاجئين والنازحين وطريق السد', 'درعا', 'review', 32.605, 36.095, 1800, 'seizure', 'دراسات موثقة للتدمير والاستيلاء بقوانين النظام بما يمنع عودة اللاجئين والنازحين', 'الشبكة السورية لحقوق الإنسان 2025', 'https://snhr.org/arabic/2025/03/25/%d8%aa%d8%af%d8%a7%d8%b9%d9%8a%d8%a7%d8%aa-%d8%b9%d9%85%d9%84%d9%8a%d8%a7%d8%aa-%d8%a7%d9%84%d8%aa%d8%af%d9%85%d9%8a%d8%b1-%d9%88%d8%a7%d9%84%d8%a7%d8%b3%d8%aa%d9%8a%d9%84%d8%a7%d8%a1-%d8%a7%d9%84/', '["مخيم اللاجئين والنازحين وطريق السد","مخيم اللاجئين","النازحين","طريق السد"]'::jsonb, false),
('khirbet-ghazaleh', 'خربة غزالة', 'درعا', 'review', 32.73, 36.15, 2000, 'seizure', 'نموذج ريفي في تقرير الشبكة السورية عن انتهاكات الملكية والتهجير القسري', 'الشبكة السورية لحقوق الإنسان 2025', 'https://snhr.org/arabic/2025/03/25/%d8%aa%d8%af%d8%a7%d8%b9%d9%8a%d8%a7%d8%aa-%d8%b9%d9%85%d9%84%d9%8a%d8%a7%d8%aa-%d8%a7%d9%84%d8%aa%d8%af%d9%85%d9%8a%d8%b1-%d9%88%d8%a7%d9%84%d8%a7%d8%b3%d8%aa%d9%8a%d9%84%d8%a7%d8%a1-%d8%a7%d9%84/', '["خربة غزالة"]'::jsonb, false),
('nawa', 'نوى', 'درعا', 'review', 32.889, 36, 2500, 'seizure', 'نموذج ريفي في تقرير الشبكة السورية عن انتهاكات الملكية والتهجير القسري', 'الشبكة السورية لحقوق الإنسان 2025', 'https://snhr.org/arabic/2025/03/25/%d8%aa%d8%af%d8%a7%d8%b9%d9%8a%d8%a7%d8%aa-%d8%b9%d9%85%d9%84%d9%8a%d8%a7%d8%aa-%d8%a7%d9%84%d8%aa%d8%af%d9%85%d9%8a%d8%b1-%d9%88%d8%a7%d9%84%d8%a7%d8%b3%d8%aa%d9%8a%d9%84%d8%a7%d8%a1-%d8%a7%d9%84/', '["نوى"]'::jsonb, false),
('tafs-military', 'المساكن العسكرية في طفس', 'درعا', 'banned', 32.676, 36.069, 800, 'expropriation', 'نحو 280 دونماً استملكتها وزارة الدفاع في الثمانينيات بتعويض رمزي، وأُجّرت أجزاء لمستثمرين لاحقاً', 'تقرير عن أزمة الأراضي المستملكة في درعا', 'https://indexjo.com/article/13106', '["المساكن العسكرية في طفس"]'::jsonb, false),
('umm-tuyur', 'أم الطيور', 'اللاذقية', 'banned', 35.755, 35.847, 2000, 'expropriation', 'إشارة استملاك على 1291 من 1293 عقاراً بمراسيم 1975، وتعويض 20-50 ألف ليرة بتقييم 1975', 'عنب بلدي عبر وعي', 'https://waey.org/article/e3aef0128de8ddfbbdfd34f96aed4008', '["أم الطيور"]'::jsonb, false),
('ibn-hani', 'ابن هاني', 'اللاذقية', 'banned', 35.585, 35.746, 1200, 'expropriation', 'أرض مستملكة منذ 1975 بلا مشروع، ومنع بناء وترميم بشهادات الملاك المحليين', 'SyriaUntold', 'https://syriauntold.com/2026/11/23/communalism-and-expropriation-on-the-syrian-coast/', '["ابن هاني"]'::jsonb, false),
('bassa', 'البصة', 'اللاذقية', 'review', 35.44, 35.9, 1500, 'expropriation', 'مذكورة صراحة بين مناطق ساحلية استملكتها السياحة/الدفاع، بلا تفاصيل تعويض منشورة', 'SyriaUntold', 'https://syriauntold.com/2026/11/23/communalism-and-expropriation-on-the-syrian-coast/', '["البصة"]'::jsonb, false)
on conflict (slug) do update set
  name = excluded.name,
  governorate = excluded.governorate,
  level = excluded.level,
  lat = excluded.lat,
  lng = excluded.lng,
  radius_m = excluded.radius_m,
  category = excluded.category,
  reason = excluded.reason,
  source = excluded.source,
  source_url = excluded.source_url,
  aliases = excluded.aliases,
  updated_at = now();
-- is_published لا يُمس عند التعارض: إعادة التشغيل لا تلغي النشر.
commit;

-- عدّاد تحقق تراكمي بعد هذا الجزء
select count(*) as total,
  count(*) filter (where level = 'banned') as banned,
  count(*) filter (where level = 'review') as review,
  count(*) filter (where is_published) as published
from public.injustice_areas;

-- طابو أخضر — مناطق الظلم: الجزء 8 من 21 (تعبئة 72–83 من 210)
begin;

insert into public.injustice_areas
  (slug, name, governorate, level, lat, lng, radius_m, category, reason, source, source_url, aliases, is_published)
values
('jableh-coast', 'ساحل جبلة', 'اللاذقية', 'review', 35.36, 35.92, 4000, 'expropriation', 'مناطق ساحلية عدة في جبلة استُملكت للسياحة/الدفاع وحدودها الدقيقة غير منشورة', 'SyriaUntold', 'https://syriauntold.com/2026/11/23/communalism-and-expropriation-on-the-syrian-coast/', '["ساحل جبلة"]'::jsonb, false),
('amrit', 'عمريت وشرائح جنوب طرطوس السياحية', 'طرطوس', 'review', 34.84, 35.905, 3000, 'expropriation', 'مئات الهكتارات استُملكت منذ 1975 للاستثمار السياحي في عمريت وجنوب طرطوس', 'SyriaUntold', 'https://syriauntold.com/2026/11/23/communalism-and-expropriation-on-the-syrian-coast/', '["عمريت وشرائح جنوب طرطوس السياحية","عمريت","شرائح جنوب طرطوس السياحية"]'::jsonb, false),
('golan', 'الجولان المحتل / القرى المهجرة 1967', 'القنيطرة', 'banned', 33, 35.75, 20000, 'displacement', 'تهجير نحو 131 ألفاً وتدمير القرى ومنع العودة بأوامر عسكرية؛ الدائرة تقريبية', 'المرصد (Al-Marsad)', 'https://golan-marsad.org/wp-content/uploads/Al-Marsad-Syrian-Golan-Five-Decades-of-Occupation-1.pdf', '["الجولان المحتل / القرى المهجرة 1967","الجولان المحتل","القرى المهجرة 1967"]'::jsonb, false),
('quneitra-city', 'مدينة القنيطرة المدمرة', 'القنيطرة', 'banned', 33.125, 35.825, 2000, 'displacement', 'نُسفت قبل الانسحاب الإسرائيلي 1974 وبقيت مهجورة غير معاد بنائها', 'المرصد (Al-Marsad)', 'https://golan-marsad.org/wp-content/uploads/Al-Marsad-Syrian-Golan-Five-Decades-of-Occupation-1.pdf', '["مدينة القنيطرة المدمرة"]'::jsonb, false),
('hamidiya-quneitra', 'الحميدية', 'القنيطرة', 'banned', 33.17, 35.88, 1000, 'displacement', 'هدم 14 مبنى مدنياً 2024-2025 وإخلاء عائلات قرب قاعدة عسكرية إسرائيلية جديدة', 'منظمة العفو الدولية', 'https://www.amnesty.ie/syria_israels_deliberate_destruction_of_civilian_homes_in_quneitra_must_be_investigated_as_war_crimes/', '["الحميدية"]'::jsonb, false),
('rasm-rawadi', 'رسم الرواضي', 'القنيطرة', 'banned', 33.05, 35.87, 1000, 'displacement', 'أُخلي الأهالي ثم عادوا إلى بيوت مهدومة وأشجار مقتلعة بتوثيق العفو الدولية', 'منظمة العفو الدولية', 'https://www.amnesty.ie/syria_israels_deliberate_destruction_of_civilian_homes_in_quneitra_must_be_investigated_as_war_crimes/', '["رسم الرواضي"]'::jsonb, false),
('rafid', 'الرفيد', 'القنيطرة', 'banned', 32.98, 35.87, 1000, 'displacement', 'جُرفت بيوت عائلات في كانون الأول 2024 بتوثيق العفو الدولية', 'منظمة العفو الدولية', 'https://www.amnesty.ie/syria_israels_deliberate_destruction_of_civilian_homes_in_quneitra_must_be_investigated_as_war_crimes/', '["الرفيد"]'::jsonb, false),
('sham-view', 'شام فيو بين قدسيا ودمر', 'ريف دمشق', 'banned', 33.54, 36.215, 1500, 'expropriation', '178 هكتاراً بين قدسيا ومشروع دمر على أرض مستملكة متنازع على تعويضها؛ لا دليل لحظر ضاحية دمر كلها', 'Levant24', 'https://levant24.com/ar/article/skan-qdsya-yatrdwn-ala-mshrway-kabyat-hylz-wsham-fyw', '["شام فيو بين قدسيا ودمر","شام فيو بين قدسيا"]'::jsonb, false),
('bajaa-saboura', 'مزارع البجاع / الصبورة', 'ريف دمشق', 'review', 33.525, 36.17, 1500, 'expropriation', 'إنذارات إخلاء لمئات المزارعين لمشاريع استثمارية على أراضٍ وبساتين يملكونها منذ عقود', 'SyriaUntold', 'https://syriauntold.com/2026/09/29/%d8%b2%d8%b1%d8%a7%d8%b9%d8%a9-%d8%aa%d8%ae%d8%aa%d9%86%d9%82-%d9%85%d8%b4%d8%a7%d8%b1%d9%8a%d8%b9-%d8%a7%d8%b3%d8%aa%d8%ab%d9%85%d8%a7%d8%b1%d9%8a%d8%a9-%d8%aa%d9%82%d8%aa%d9%84%d8%b9-%d8%a7%d9%84/', '["مزارع البجاع / الصبورة","مزارع البجاع","الصبورة"]'::jsonb, false),
('kiwan', 'أرض كيوان', 'دمشق', 'banned', 33.515, 36.275, 700, 'expropriation', 'استُملكت أجزاء للسياحة في السبعينيات وهُدمت منشآت وتأخر المشروع عقوداً ويُقترح استثمار جديد', 'المبادرة السورية للحقوق الأساسية', 'https://thesifr.org/ar/papers/the-right-to-property-in-transitional-syria-barriers-to-restoring-rights-and-a-proposal-for-a-national-program/', '["أرض كيوان","كيوان"]'::jsonb, false),
('mezzeh-airport', 'مطار المزة العسكري / أراضي المعضمية', 'ريف دمشق', 'banned', 33.477, 36.222, 1800, 'expropriation', 'المطار على أراضٍ لمئات المواطنين من المعضمية، استملاكات بتعويض زهيد بلا مقاسم سكنية ومطالبات غير محسومة', 'الشبكة السورية لحقوق الإنسان', 'https://arabiansforum.net/archives/97006', '["مطار المزة العسكري / أراضي المعضمية","مطار المزة العسكري","أراضي المعضمية"]'::jsonb, false),
('suwayda-north', 'المتونة والسويمرة وعمرة / ريف السويداء الشمالي', 'السويداء', 'review', 33.03, 36.58, 6000, 'displacement', 'قرى محروقة ومهجرة 2025 ومخطط تنظيمي بمهلة اعتراض قصيرة يصعب على المهجرين الالتزام بها', 'صوت سوريا', 'http://www.sot-sy.com/article/2063', '["المتونة والسويمرة وعمرة / ريف السويداء الشمالي","المتونة والسويمرة وعمرة","المتونة","السويمرة","عمرة","ريف السويداء الشمالي"]'::jsonb, false)
on conflict (slug) do update set
  name = excluded.name,
  governorate = excluded.governorate,
  level = excluded.level,
  lat = excluded.lat,
  lng = excluded.lng,
  radius_m = excluded.radius_m,
  category = excluded.category,
  reason = excluded.reason,
  source = excluded.source,
  source_url = excluded.source_url,
  aliases = excluded.aliases,
  updated_at = now();
-- is_published لا يُمس عند التعارض: إعادة التشغيل لا تلغي النشر.
commit;

-- عدّاد تحقق تراكمي بعد هذا الجزء
select count(*) as total,
  count(*) filter (where level = 'banned') as banned,
  count(*) filter (where level = 'review') as review,
  count(*) filter (where is_published) as published
from public.injustice_areas;

-- طابو أخضر — مناطق الظلم: الجزء 9 من 21 (تعبئة 84–93 من 210)
begin;

insert into public.injustice_areas
  (slug, name, governorate, level, lat, lng, radius_m, category, reason, source, source_url, aliases, is_published)
values
('euphrates-lake', 'القرى المغمورة ببحيرة الفرات / الطبقة القديمة والجرنية', 'الرقة', 'review', 36, 38.167, 20000, 'flooding', 'تهجير قسري لنحو 4000 عائلة عند ملء البحيرة 1974، وتعويض جزئي موثق لبعضهم وآخرون بلا تعويض؛ تنبيه ضفاف فقط', 'دراسة أكاديمية عن المغمورين (Sajadian)', 'https://lebanesestudies.ojs.chass.ncsu.edu/index.php/mashriq/article/download/347/749/2732?inline=1', '["القرى المغمورة ببحيرة الفرات / الطبقة القديمة والجرنية","القرى المغمورة ببحيرة الفرات","الطبقة القديمة والجرنية","الطبقة القديمة","الجرنية"]'::jsonb, false),
('tishrin-villages', 'قرى سد تشرين المغمورة غرب كوباني', 'حلب', 'review', 36.772, 38.045, 8000, 'flooding', 'غمرت مياه سد تشرين 1999 أراضي وبيوت قرى منها شيوخ فوقاني وعواصي وتل العبر، ونزح أهلها ولم يثبت تعويض', 'مجلس سوريا الديمقراطية', 'https://m-syria-d.com/2017/07/05/%d8%b8%d9%87%d9%88%d8%b1-%d9%82%d8%b1%d9%89-%d8%ba%d9%85%d8%b1%d8%aa%d9%87%d8%a7-%d9%85%d9%8a%d8%a7%d9%87-%d8%a7%d9%84%d9%81%d8%b1%d8%a7%d8%aa-%d8%b9%d8%a7%d9%85-1999/', '["قرى سد تشرين المغمورة غرب كوباني"]'::jsonb, false),
('basil-canal', 'قناة تزويد سد الشهيد باسل / بيت أحمد ونوس والسيسنية', 'طرطوس', 'review', 34.764, 36.07, 3000, 'flooding', 'شكوى موثقة: استملاك بحدود لا تطابق مسار القناة وتطبيق الربع المجاني وتأخير التعويض سنوات', 'جريدة النور', 'https://alnnour.com/archives/51335', '["قناة تزويد سد الشهيد باسل / بيت أحمد ونوس والسيسنية","قناة تزويد سد الشهيد باسل","بيت أحمد ونوس والسيسنية","بيت أحمد","السيسنية"]'::jsonb, false),
('zayzoun', 'قرى انهيار سد زيزون / سهل الغاب', 'حماة', 'review', 35.727, 36.357, 8000, 'flooding', 'جرفها انهيار السد 2002 ثم أُعيد بناء زيزون؛ كارثة وإعادة إعمار لا استيلاء على أصل الأرض، فمراجعة فقط', 'ReliefWeb / IFRC', 'https://reliefweb.int/report/syrian-arab-republic/syria-hama-region-dam-collapseflooding-appeal-no-1502-operations-update', '["قرى انهيار سد زيزون / سهل الغاب","قرى انهيار سد زيزون","سهل الغاب"]'::jsonb, false),
('shams-al-din', 'شمس الدين / ريف الرقة وبحيرة الفرات', 'الرقة', 'review', 35.95, 38.35, 4000, 'flooding', 'قرية غُمرت بسد الفرات ونُقل أهلها قسراً بتعويض عقاري متنازع على عدالته', 'فوكس حلب', 'https://focusaleppo.com/2026/10/07/%d8%a7%d9%84%d9%85%d9%84%d9%83%d9%8a%d8%a7%d8%aa-%d9%81%d9%8a-%d8%a7%d9%84%d8%ac%d8%b2%d9%8a%d8%b1%d8%a9-%d8%a7%d9%84%d8%b3%d9%88%d8%b1%d9%8a%d8%a9/', '["شمس الدين / ريف الرقة وبحيرة الفرات","شمس الدين","ريف الرقة وبحيرة الفرات","بحيرة الفرات"]'::jsonb, false),
('yalbugha', 'مجمع يلبغا / البحصا والمرجة', 'دمشق', 'banned', 33.5134, 36.2982, 200, 'awqaf', 'أصل وقفي أقيم على موقع مسجد يلبغا المملوكي الذي هُدم 1973، وعقد استثمار 45 عاماً لمقرب من النظام السابق فُسخ 2025 لحماية الأملاك الوقفية', 'مساحات — تأهيل مجمع يلبغا الوقفي', 'https://masahat.news/news/1000019052', '["مجمع يلبغا / البحصا والمرجة","مجمع يلبغا","البحصا والمرجة","البحصا","المرجة"]'::jsonb, false),
('bab-musalla-669', 'العقار الوقفي 669 في باب مصلى', 'دمشق', 'banned', 33.5005, 36.3012, 250, 'awqaf', '745م² بموقع تجاري أُجّرت لأبناء عدنان الأسد بما لا يزيد عن 300 دولار سنوياً، وأُلغي العقد لمخالفات ونفوذ منع المزاد', 'تلفزيون سوريا عبر نبض', 'https://nabdapp.com/t/160841460', '["العقار الوقفي 669 في باب مصلى"]'::jsonb, false),
('arab-mulk-waqf', 'أرض وقفية ساحلية في عرب الملك / جبلة', 'اللاذقية', 'banned', 35.267, 35.926, 1000, 'awqaf', 'نحو 206 دونمات مؤجرة بنحو 1635 دولاراً سنوياً لأسماء من عائلة الأسد ومخلوف وغيرهم بوثيقة وزارة الأوقاف 2025', 'الذاكرة السورية (الوثيقة الأصلية)', 'https://syrianmemory.org/archive/documents/68f3c827310f044eaa282d31', '["أرض وقفية ساحلية في عرب الملك / جبلة","عرب الملك","أرض وقفية ساحلية في عرب الملك"]'::jsonb, false),
('umayyad-waqf', 'أرض وقفية قرب ساحة الأمويين', 'دمشق', 'review', 33.5139, 36.2764, 600, 'awqaf', 'نُقلت بمرسوم لمحافظة دمشق ثم وُضعت بتصرف شركة مرتبطة بأسماء الأسد بثمن أدنى بكثير من قيمة مزاد لاحقة؛ القطعة غير محددة', 'عنب بلدي عبر نبض', 'https://nabdapp.com/t/160830866', '["أرض وقفية قرب ساحة الأمويين"]'::jsonb, false),
('takiya', 'التكية السليمانية وأرض معرض دمشق الدولي القديمة', 'دمشق', 'review', 33.5125, 36.2914, 400, 'awqaf', 'نقل حق التصرف بأرض المعرض من الأوقاف للمحافظة ثم لشركة مرتبطة بأسماء الأسد، وإخلاء حرفيي التكية بحجة الترميم', 'الحرية', 'https://alhurriyah.sy/%d8%a7%d9%84%d8%aa%d9%83%d9%8a%d8%a9-%d8%a7%d9%84%d8%b3%d9%84%d9%8a%d9%85%d8%a7%d9%86%d9%8a%d8%a9/', '["التكية السليمانية وأرض معرض دمشق الدولي القديمة","التكية السليمانية","أرض معرض دمشق الدولي القديمة"]'::jsonb, false)
on conflict (slug) do update set
  name = excluded.name,
  governorate = excluded.governorate,
  level = excluded.level,
  lat = excluded.lat,
  lng = excluded.lng,
  radius_m = excluded.radius_m,
  category = excluded.category,
  reason = excluded.reason,
  source = excluded.source,
  source_url = excluded.source_url,
  aliases = excluded.aliases,
  updated_at = now();
-- is_published لا يُمس عند التعارض: إعادة التشغيل لا تلغي النشر.
commit;

-- عدّاد تحقق تراكمي بعد هذا الجزء
select count(*) as total,
  count(*) filter (where level = 'banned') as banned,
  count(*) filter (where level = 'review') as review,
  count(*) filter (where is_published) as published
from public.injustice_areas;

-- طابو أخضر — مناطق الظلم: الجزء 10 من 21 (تعبئة 94–101 من 210)
begin;

insert into public.injustice_areas
  (slug, name, governorate, level, lat, lng, radius_m, category, reason, source, source_url, aliases, is_published)
values
('old-souks-waqf', 'أسواق دمشق القديمة: الحميدية ومدحت باشا والبزورية', 'دمشق', 'review', 33.5108, 36.3008, 700, 'awqaf', 'ادعاء وقفية عثمانية قيد مراجعة الأرشيف العثماني بلا قرار رسمي محدد، والملكيات الحالية مختلطة', 'فريق فارق (تدقيق الادعاء)', 'https://fareq.net/%d8%a7%d9%84%d8%a7%d8%af%d8%b9%d8%a7%d8%a1-%d8%a8%d8%a3%d9%86-%d9%88%d8%b2%d8%a7%d8%b1%d8%a9-%d8%a7%d9%84%d8%a3%d9%88%d9%82%d8%a7%d9%81-%d8%a3%d8%b9%d9%84%d9%86%d8%aa-%d8%a3%d9%86-%d8%b3%d9%88%d9%82/', '["أسواق دمشق القديمة: الحميدية ومدحت باشا والبزورية","أسواق دمشق القديمة","الحميدية ومدحت باشا والبزورية","الحميدية","مدحت باشا","البزورية"]'::jsonb, false),
('jabri-waqf', 'ساحة سعد الله الجابري', 'حلب', 'review', 36.2069, 37.1475, 300, 'awqaf', 'ذُكرت ضمن ادعاء الوقفية العثمانية قيد مراجعة الأرشيف دون قرار رسمي أو بيع ظالم محدد', 'فريق فارق', 'https://fareq.net/%d8%a7%d9%84%d8%a7%d8%af%d8%b9%d8%a7%d8%a1-%d8%a8%d8%a3%d9%86-%d9%88%d8%b2%d8%a7%d8%b1%d8%a9-%d8%a7%d9%84%d8%a3%d9%88%d9%82%d8%a7%d9%81-%d8%a3%d8%b9%d9%84%d9%86%d8%aa-%d8%a3%d9%86-%d8%b3%d9%88%d9%82/', '["ساحة سعد الله الجابري"]'::jsonb, false),
('sibai-homs', 'منزول آل السباعي / حمص القديمة', 'حمص', 'review', 34.73, 36.718, 500, 'awqaf', 'نزاع قائم: الأوقاف تقول وقف عام 1933 والعائلة تقول وقف ذري رممته على نفقتها؛ لا يثبت استيلاء نظام', 'شمرا / سناك سوريا', 'https://shamra.sy/news/article/2fdecf1c7f3da26599f2c103a8072670', '["منزول آل السباعي / حمص القديمة","منزول آل السباعي","حمص القديمة"]'::jsonb, false),
('ghamr-qamishli', 'قرى الغمر / الحزام العربي – القامشلي والقحطانية', 'الحسكة', 'review', 37.028, 41.545, 12000, 'agrarian', 'قرى المناذرة والحرمون والقحطانية وحلوة والتنورية وأم الفرسان وهيمو والثورة والحاتمية وأم الربيع والبهيرة والجابرية: أُسكن مغمورو الفرات على أراضٍ صودرت من ملاك محليين؛ القائمة الاسمية هي المرجع لا الدائرة', 'المرصد السوري لحقوق الإنسان', 'https://www.syriahr.com/%D8%A8%D8%B9%D8%AF-%D8%B9%D9%82%D9%88%D8%AF-%D9%85%D9%86-%D8%A7%D9%84%D8%A7%D8%B3%D8%AA%D9%8A%D9%84%D8%A7%D8%A1-%D8%B9%D9%84%D9%8A%D9%87%D8%A7-%D9%85%D8%A7%D9%84%D9%83%D9%88-%D8%A3%D8%B1%D8%A7%D8%B6/', '["قرى الغمر / الحزام العربي – القامشلي والقحطانية","الحزام العربي – القامشلي والقحطانية","الحزام العربي – القامشلي","الحزام العربي","القامشلي والقحطانية"]'::jsonb, false),
('ghamr-malikiya', 'قرى الغمر / الحزام العربي – المالكية والجوادية', 'الحسكة', 'review', 36.987, 41.82, 15000, 'agrarian', 'قرى عين الخضراء وتل الصدق والصحية والمصطفاوية وتل أعور والحمراء والجوادية وشبك وتل علو وتوكل ومعشوق: توطين مغموري الفرات على أراضٍ منتزعة من أصحابها؛ القائمة الاسمية هي المرجع', 'مرصد نقلاً عن تلفزيون سوريا', 'https://marsad.app/news/6ad588e373c30a5b30073e24/', '["قرى الغمر / الحزام العربي – المالكية والجوادية","الحزام العربي – المالكية والجوادية","الحزام العربي – المالكية","الحزام العربي","المالكية والجوادية"]'::jsonb, false),
('ghamr-ras-ain', 'قرى الغمر / الحزام العربي – رأس العين', 'الحسكة', 'review', 36.85, 40.071, 12000, 'agrarian', 'قرى تل تشرين والقنيطرة والقيروان وظهر العرب والأسدية وبرقة وتل الحضارة وتل الأرقم والمتنبي وأم عظام والعنادية والزاوية والدهماء وهنادي على أراضٍ مصادرة؛ القائمة الاسمية هي المرجع', 'مرصد نقلاً عن تلفزيون سوريا', 'https://marsad.app/news/6ad588e373c30a5b30073e24/', '["قرى الغمر / الحزام العربي – رأس العين","الحزام العربي – رأس العين","الحزام العربي","رأس العين"]'::jsonb, false),
('ali-farro', 'علي فرو / ريف عامودا', 'الحسكة', 'review', 37.05, 40.95, 3500, 'agrarian', 'نزاع حالي موثق على أراضٍ تقول عائلة خلو إنها صودرت ضمن سياسات التغيير الديمغرافي', 'العربي الجديد', 'https://www.aajeg.com/politics/%D8%A3%D8%B1%D8%A7%D8%B6%D9%8A-%D8%A7%D9%84%D8%BA%D9%85%D8%B1-%D8%AA%D8%B9%D9%88%D8%AF-%D8%A5%D9%84%D9%89-%D9%88%D8%A7%D8%AC%D9%87%D8%A9-%D8%A7%D9%84%D8%AC%D8%B2%D9%8A%D8%B1%D8%A9-%D8%A7%D9%84%D8%B3%D9%88%D8%B1%D9%8A%D8%A9-%D9%85%D8%B9-%D8%A7%D9%86%D8%AF%D9%85%D8%A7%D8%AC-%D9%82%D8%B3%D8%AF', '["علي فرو / ريف عامودا","علي فرو"]'::jsonb, false),
('robaria', 'روباريا / ريف ديريك', 'الحسكة', 'review', 37.12, 42.02, 3500, 'agrarian', 'أهاليها يطالبون بوقف التصرف بأراضٍ يقولون إن ملكيتها غُيّرت ضمن الحزام العربي', 'العربي الجديد', 'https://www.aajeg.com/politics/%D8%A3%D8%B1%D8%A7%D8%B6%D9%8A-%D8%A7%D9%84%D8%BA%D9%85%D8%B1-%D8%AA%D8%B9%D9%88%D8%AF-%D8%A5%D9%84%D9%89-%D9%88%D8%A7%D8%AC%D9%87%D8%A9-%D8%A7%D9%84%D8%AC%D8%B2%D9%8A%D8%B1%D8%A9-%D8%A7%D9%84%D8%B3%D9%88%D8%B1%D9%8A%D8%A9-%D9%85%D8%B9-%D8%A7%D9%86%D8%AF%D9%85%D8%A7%D8%AC-%D9%82%D8%B3%D8%AF', '["روباريا / ريف ديريك","روباريا"]'::jsonb, false)
on conflict (slug) do update set
  name = excluded.name,
  governorate = excluded.governorate,
  level = excluded.level,
  lat = excluded.lat,
  lng = excluded.lng,
  radius_m = excluded.radius_m,
  category = excluded.category,
  reason = excluded.reason,
  source = excluded.source,
  source_url = excluded.source_url,
  aliases = excluded.aliases,
  updated_at = now();
-- is_published لا يُمس عند التعارض: إعادة التشغيل لا تلغي النشر.
commit;

-- عدّاد تحقق تراكمي بعد هذا الجزء
select count(*) as total,
  count(*) filter (where level = 'banned') as banned,
  count(*) filter (where level = 'review') as review,
  count(*) filter (where is_published) as published
from public.injustice_areas;

-- طابو أخضر — مناطق الظلم: الجزء 11 من 21 (تعبئة 102–116 من 210)
begin;

insert into public.injustice_areas
  (slug, name, governorate, level, lat, lng, radius_m, category, reason, source, source_url, aliases, is_published)
values
('khazna', 'خزنة الصغيرة والكبيرة / القحطانية', 'الحسكة', 'review', 37.03, 41.6, 4000, 'agrarian', 'مصادرة فائض الملكية وتحويله لمزارع دولة ثم توطين الغمر، بشهادة مالك ووثائق إصلاح زراعي', 'فوكس حلب', 'https://focusaleppo.com/2026/10/07/%d8%a7%d9%84%d9%85%d9%84%d9%83%d9%8a%d8%a7%d8%aa-%d9%81%d9%8a-%d8%a7%d9%84%d8%ac%d8%b2%d9%8a%d8%b1%d8%a9-%d8%a7%d9%84%d8%b3%d9%88%d8%b1%d9%8a%d8%a9/', '["خزنة الصغيرة والكبيرة / القحطانية","خزنة الصغيرة والكبيرة","خزنة الصغيرة"]'::jsonb, false),
('haram-hassan', 'هرم حسن / ريف القامشلي', 'الحسكة', 'review', 37, 41.3, 3000, 'agrarian', 'ملاك يطالبون بوقف التصرف بأراضٍ خضعت للاستيلاء بالإصلاح الزراعي في الستينيات', 'يلا سوريا نيوز', 'https://yallasyrianews.com/a/149744', '["هرم حسن / ريف القامشلي","هرم حسن"]'::jsonb, false),
('aliyan', 'منطقة عليان / ريف جل آغا', 'الحسكة', 'review', 36.98, 41.85, 12000, 'agrarian', 'مئات إلى أكثر من ألف هكتار مصادرة في قرى مسماة ومُنحت لعائلات الغمر', 'Kurd Online', 'https://english.kurd-online.com/aliyan-residents-demand-their-agricultural-lands-and-an-end-to-the-effects-of-the-arab-belt-project/', '["منطقة عليان / ريف جل آغا","منطقة عليان"]'::jsonb, false),
('dabsi-afnan', 'دبسي عفنان', 'الرقة', 'review', 35.88, 38.22, 5000, 'agrarian', 'قرية جديدة لأهالي غُمرت أراضيهم، ضمن خصخصة مزارع دولة متنازع على توزيعها وفسادها', 'Ababsa / EUI', 'http://www.foncier-developpement.fr/wp-content/uploads/Ababsa-Privatisation-in-Syria-Euphrates-Project.pdf', '["دبسي عفنان"]'::jsonb, false),
('pioneer-farms', 'مزارع المشروع الرائد / الطبقة والرقة', 'الرقة', 'review', 35.85, 38.55, 15000, 'agrarian', 'مزارع دولة واسعة بالفرات خُصخصت بالقرار 83 مع أولوية متنازع عليها للملاك السابقين والعمال', 'Ababsa / EUI', 'http://www.foncier-developpement.fr/wp-content/uploads/Ababsa-Privatisation-in-Syria-Euphrates-Project.pdf', '["مزارع المشروع الرائد / الطبقة والرقة","مزارع المشروع الرائد","الطبقة والرقة"]'::jsonb, false),
('afrin', 'عفرين المركز', 'حلب', 'banned', 36.51, 36.87, 8000, 'seizure', 'استيلاء منهجي على بيوت وأراضٍ ومحال المهجرين بعد 2018 وإسكان مقاتلين وعائلات فيها', 'هيومن رايتس ووتش / STJ', 'https://www.hrw.org/news/2018/06/14/syria-turkey-backed-groups-seizing-property', '["عفرين المركز"]'::jsonb, false),
('jindires', 'جنديرس', 'حلب', 'banned', 36.39, 36.68, 7000, 'seizure', 'ضمن نواحي عفرين السبع الموثقة فيها مصادرة البيوت والأراضي والابتزاز لاستعادتها', 'STJ', 'https://stj-sy.org/en/syria-afrin-communication-to-the-un-on-systematic-hlp-violations/', '["جنديرس"]'::jsonb, false),
('rajo', 'راجو', 'حلب', 'banned', 36.65, 36.65, 8000, 'seizure', 'ناحية موثقة ضمن نمط الاستيلاء المنهجي في عفرين منذ 2018', 'STJ', 'https://stj-sy.org/en/syria-afrin-communication-to-the-un-on-systematic-hlp-violations/', '["راجو"]'::jsonb, false),
('mabatli', 'معبطلي', 'حلب', 'banned', 36.57, 36.74, 7000, 'seizure', 'ناحية موثقة ضمن نمط الاستيلاء المنهجي في عفرين منذ 2018', 'STJ', 'https://stj-sy.org/en/syria-afrin-communication-to-the-un-on-systematic-hlp-violations/', '["معبطلي"]'::jsonb, false),
('sharran', 'شران', 'حلب', 'banned', 36.62, 36.9, 7000, 'seizure', 'ناحية موثقة ضمن نمط الاستيلاء المنهجي في عفرين منذ 2018', 'STJ', 'https://stj-sy.org/en/syria-afrin-communication-to-the-un-on-systematic-hlp-violations/', '["شران"]'::jsonb, false),
('bulbul', 'بلبل', 'حلب', 'banned', 36.72, 36.82, 7000, 'seizure', 'ناحية موثقة ضمن نمط الاستيلاء المنهجي في عفرين منذ 2018', 'STJ', 'https://stj-sy.org/en/syria-afrin-communication-to-the-un-on-systematic-hlp-violations/', '["بلبل"]'::jsonb, false),
('sheikh-hadid', 'شيخ الحديد', 'حلب', 'banned', 36.45, 36.6, 7000, 'seizure', 'ناحية موثقة ضمن نمط الاستيلاء المنهجي في عفرين منذ 2018', 'STJ', 'https://stj-sy.org/en/syria-afrin-communication-to-the-un-on-systematic-hlp-violations/', '["شيخ الحديد"]'::jsonb, false),
('ras-al-ain', 'رأس العين / سري كانيه وريفها', 'الحسكة', 'banned', 36.85, 40.07, 12000, 'seizure', 'نهب واستيلاء واسع ومنظم على البيوت والأراضي بعد عملية 2019 ومنع العودة', 'PÊL / هيومن رايتس ووتش 2024', 'https://pel-cw.org/16616/', '["رأس العين / سري كانيه وريفها","رأس العين","سري كانيه وريفها","سري كانيه"]'::jsonb, false),
('tal-abyad', 'تل أبيض / كري سبي وريفها', 'الرقة', 'banned', 36.69, 38.95, 12000, 'seizure', 'سلب بيوت وأراضٍ زراعية وتحويل عقارات لمقرات عسكرية بعد 2019', 'PÊL', 'https://pel-cw.org/en/?p=16648', '["تل أبيض / كري سبي وريفها","تل أبيض","كري سبي وريفها","كري سبي"]'::jsonb, false),
('jabal-badro', 'جبل بدرو', 'حلب', 'review', 36.21, 37.18, 1500, 'displacement', 'دراسة ميدانية وثقت منع عودة وهدماً واستيلاءً وبيع/تأجير ممتلكات مهجرين', 'HLRN / اليوم التالي', 'https://www.hlrn.org/activitydetails.php?id=qGhsZQ==&title=New-Reports-Reveal-Violations-of-HLP-Rights-in-Syria-and-the-Repercussions-of-Early-Recovery-Projects', '["جبل بدرو"]'::jsonb, false)
on conflict (slug) do update set
  name = excluded.name,
  governorate = excluded.governorate,
  level = excluded.level,
  lat = excluded.lat,
  lng = excluded.lng,
  radius_m = excluded.radius_m,
  category = excluded.category,
  reason = excluded.reason,
  source = excluded.source,
  source_url = excluded.source_url,
  aliases = excluded.aliases,
  updated_at = now();
-- is_published لا يُمس عند التعارض: إعادة التشغيل لا تلغي النشر.
commit;

-- عدّاد تحقق تراكمي بعد هذا الجزء
select count(*) as total,
  count(*) filter (where level = 'banned') as banned,
  count(*) filter (where level = 'review') as review,
  count(*) filter (where is_published) as published
from public.injustice_areas;

-- طابو أخضر — مناطق الظلم: الجزء 12 من 21 (تعبئة 117–129 من 210)
begin;

insert into public.injustice_areas
  (slug, name, governorate, level, lat, lng, radius_m, category, reason, source, source_url, aliases, is_published)
values
('haydariya', 'الحيدرية / جبل الحيدرية', 'حلب', 'review', 36.22, 37.2, 1800, 'seizure', 'أرض استولى عليها ضباط مخابرات وباعوها بالثمانينيات، وهدم 2018 لبيوت أكثر من 350 عائلة ومشروع تطوير 118 هكتاراً بإخلاء قسري', 'وكالة الصحافة السورية', 'https://syrianpressagency.org/874732364447543874-2/', '["الحيدرية / جبل الحيدرية","الحيدرية","جبل الحيدرية"]'::jsonb, false),
('marja-sakhour', 'المرجة والصاخور', 'حلب', 'review', 36.19, 37.18, 2500, 'seizure', 'توطين مقاتلين وعائلات مهجري كفريا والفوعة في بيوت مهجرين وبيع بيوت بلا سندات', 'فوكس حلب', 'https://focusaleppo.com/2022/05/27/%d8%a7%d8%b3%d8%aa%d8%b1%d8%a7%d8%aa%d9%8a%d8%ac%d9%8a%d8%a9-%d8%a5%d9%8a%d8%b1%d8%a7%d9%86-%d8%b3%d9%88%d8%b1%d9%8a%d8%a7-%d9%82%d8%b6%d9%85-%d8%aa%d8%af%d8%b1%d9%8a%d8%ac%d9%8a-%d8%ad%d9%84%d8%a8/', '["المرجة والصاخور","المرجة","الصاخور"]'::jsonb, false),
('east-aleppo-settle', 'الصالحين والمرجة وباب النيرب وكرم الطراب والميسر', 'حلب', 'review', 36.18, 37.16, 3000, 'seizure', 'استيلاء على بيوت مهجورة ومحال وإسكان شبيحة في بيوت مهجرين', 'Chatham House', 'https://kalam.chathamhouse.org/normalcy-looks-a-long-way-off-in-eastern-aleppo/', '["الصالحين والمرجة وباب النيرب وكرم الطراب والميسر","الصالحين","المرجة","باب النيرب","كرم الطراب","الميسر"]'::jsonb, false),
('masharqa', 'المشارقة', 'حلب', 'review', 36.205, 37.125, 800, 'expropriation', 'قرارات استملاك طالت بيوتاً وأراضٍ بطابو أخضر بعد 1980، تعويض أدنى بكثير من السوق لبعضهم ولا تعويض لآخرين', 'تقرير عن حي المشارقة', 'https://www.collector.com.tr/1034331570', '["المشارقة"]'::jsonb, false),
('liramoun', 'الليرمون وكفر حمرا / منطقة W3', 'حلب', 'review', 36.24, 37.1, 2500, 'expropriation', 'احتجاجات على استملاكات مجلس المدينة لتحويل ملكيات خاصة لمشاريع استثمارية وجمعيات سكنية بتعويض متنازع عليه', 'الميادين', 'https://almayadeentv.com/society/أراضي-السوريين-معروضة-للاستثمار-استملاك-قسري-وحقوق-معلقة', '["الليرمون وكفر حمرا / منطقة W3","الليرمون وكفر حمرا","الليرمون","كفر حمرا","منطقة W3"]'::jsonb, false),
('mir-hussein', 'مير الحصين / محيط مطار حلب الدولي', 'حلب', 'review', 36.18, 37.22, 3500, 'expropriation', 'استملاك عاجل موثق رسمياً لأجزاء عقارات لجهاز هبوط آلي؛ التعويض غير مثبت بالمصدر', 'مجلس مدينة حلب', 'https://alp-city.sy/dataBank/show/10/2119', '["مير الحصين / محيط مطار حلب الدولي","مير الحصين","محيط مطار حلب الدولي"]'::jsonb, false),
('morak', 'مورك', 'حماة', 'review', 35.37, 36.69, 6000, 'seizure', 'أراضٍ صودرت ووُضعت على قوائم مزاد، ومالك دفع لميليشيا لاستعادتها', 'هيومن رايتس ووتش 2021', 'https://fln.dk/media/cstmdl3o/syri1477.pdf', '["مورك"]'::jsonb, false),
('kafr-zita', 'كفرزيتا', 'حماة', 'review', 35.44, 36.61, 6000, 'seizure', 'ضمن بلدات منطقة محردة التي عُرضت أراضي مهجريها للمزاد والاستثمار', 'STJ', 'https://stj-sy.org/wp-content/uploads/2021/06/The-Syrian-Government-is-Seizing-Large-Swathes-of-IDPs-Lands.pdf', '["كفرزيتا"]'::jsonb, false),
('latamna', 'اللطامنة ولطمين', 'حماة', 'review', 35.41, 36.6, 6000, 'seizure', 'ضمن قائمة STJ لبلدات مزادات أراضي المهجرين في ريف حماة', 'STJ', 'https://stj-sy.org/wp-content/uploads/2021/06/The-Syrian-Government-is-Seizing-Large-Swathes-of-IDPs-Lands.pdf', '["اللطامنة ولطمين","اللطامنة","لطمين"]'::jsonb, false),
('souran-cluster', 'صوران وطيبة الإمام وعطشان وكوكب ومعان', 'حماة', 'review', 35.28, 36.73, 9000, 'seizure', 'مزادات منذ منتصف 2020 على أراضي مهجرين في منطقة صوران', 'STJ', 'https://stj-sy.org/wp-content/uploads/2021/06/The-Syrian-Government-is-Seizing-Large-Swathes-of-IDPs-Lands.pdf', '["صوران وطيبة الإمام وعطشان وكوكب ومعان","صوران","طيبة الإمام","عطشان","كوكب","معان"]'::jsonb, false),
('khan-shaykhun-cluster', 'خان شيخون وريفها', 'إدلب', 'review', 35.44, 36.65, 9000, 'seizure', 'مزادات جمعية فلاحي إدلب على أراضٍ مصادرة في التمانعة وموقا والطح وتحتايا وأم جلال وغيرها', 'STJ', 'https://stj-sy.org/wp-content/uploads/2021/06/The-Syrian-Government-is-Seizing-Large-Swathes-of-IDPs-Lands.pdf', '["خان شيخون وريفها","خان شيخون"]'::jsonb, false),
('maarat-cluster', 'معرة النعمان وريفها', 'إدلب', 'review', 35.64, 36.67, 10000, 'seizure', 'قرى مسماة ضمن مزادات تشرين الأول 2020 على أراضي مهجرين', 'STJ', 'https://stj-sy.org/wp-content/uploads/2021/06/The-Syrian-Government-is-Seizing-Large-Swathes-of-IDPs-Lands.pdf', '["معرة النعمان وريفها","معرة النعمان"]'::jsonb, false),
('abu-dhuhur-cluster', 'أبو الظهور وريفها', 'إدلب', 'review', 35.73, 36.99, 10000, 'seizure', 'قرى مسماة ضمن مزادات أراضي مهجرين؛ لا دليل منفصل على استملاك أرض المطار نفسه', 'STJ', 'https://stj-sy.org/wp-content/uploads/2021/06/The-Syrian-Government-is-Seizing-Large-Swathes-of-IDPs-Lands.pdf', '["أبو الظهور وريفها","أبو الظهور"]'::jsonb, false)
on conflict (slug) do update set
  name = excluded.name,
  governorate = excluded.governorate,
  level = excluded.level,
  lat = excluded.lat,
  lng = excluded.lng,
  radius_m = excluded.radius_m,
  category = excluded.category,
  reason = excluded.reason,
  source = excluded.source,
  source_url = excluded.source_url,
  aliases = excluded.aliases,
  updated_at = now();
-- is_published لا يُمس عند التعارض: إعادة التشغيل لا تلغي النشر.
commit;

-- عدّاد تحقق تراكمي بعد هذا الجزء
select count(*) as total,
  count(*) filter (where level = 'banned') as banned,
  count(*) filter (where level = 'review') as review,
  count(*) filter (where is_published) as published
from public.injustice_areas;

-- طابو أخضر — مناطق الظلم: الجزء 13 من 21 (تعبئة 130–142 من 210)
begin;

insert into public.injustice_areas
  (slug, name, governorate, level, lat, lng, radius_m, category, reason, source, source_url, aliases, is_published)
values
('maasran-cluster', 'معصران وسنجار وجرجناز وتل منس وخان السبل', 'إدلب', 'review', 35.8, 36.78, 12000, 'seizure', 'عرض آلاف الدونمات من أراضي مهجري جنوب وشرق إدلب للاستثمار بالمزاد', 'المرصد السوري', 'https://www.syriahr.com/en/224085/', '["معصران وسنجار وجرجناز وتل منس وخان السبل","معصران","سنجار","جرجناز","تل منس","خان السبل"]'::jsonb, false),
('south-aleppo-auction', 'قرى ريف حلب الجنوبي / مزاد الأراضي', 'حلب', 'review', 35.95, 37.05, 12000, 'seizure', 'مزاد رسمي لزراعة 3413 دونماً في 11 قرية مسماة منها جب كاس ورسم العيس وزيتان', 'المرصد السوري', 'https://www.syriahr.com/%d8%a7%d9%84%d9%84%d8%ac%d9%86%d8%a9-%d8%a7%d9%84%d8%a3%d9%85%d9%86%d9%8a%d8%a9-%d9%88%d8%a7%d9%84%d8%b9%d8%b3%d9%83%d8%b1%d9%8a%d8%a9-%d8%a8%d8%ad%d9%84%d8%a8-%d8%aa%d8%b9%d9%84%d9%86-%d8%b9%d9%86/', '["قرى ريف حلب الجنوبي / مزاد الأراضي","قرى ريف حلب الجنوبي"]'::jsonb, false),
('deir-hassan', 'دير حسان', 'إدلب', 'review', 36.25, 36.72, 4000, 'seizure', 'بيع قطع من أراضٍ عامة ومشاع لنازحين بعقود غير رسمية في منطقة المخيمات', 'المرصد السوري', 'https://www.syriahr.com/%d8%a8%d8%b9%d8%af-%d8%a7%d8%b1%d8%aa%d9%81%d8%a7%d8%b9-%d8%a5%d9%8a%d8%ac%d8%a7%d8%b1%d8%a7%d8%aa-%d8%a7%d9%84%d9%85%d9%86%d8%a7%d8%b2%d9%84-%d9%88%d8%a7%d9%84%d8%a3%d8%b1%d8%a7%d8%b6%d9%8a-%d8%a7/', '["دير حسان"]'::jsonb, false),
('kafr-takharim', 'كفرتخاريم', 'إدلب', 'review', 36.18, 36.65, 4000, 'seizure', 'شهادة محلية عن بيع أراضي أملاك عامة ومشاع لنازحين من غير مالكيها', 'المرصد السوري', 'https://www.syriahr.com/%d8%a8%d8%b9%d8%af-%d8%a7%d8%b1%d8%aa%d9%81%d8%a7%d8%b9-%d8%a5%d9%8a%d8%ac%d8%a7%d8%b1%d8%a7%d8%aa-%d8%a7%d9%84%d9%85%d9%86%d8%a7%d8%b2%d9%84-%d9%88%d8%a7%d9%84%d8%a3%d8%b1%d8%a7%d8%b6%d9%8a-%d8%a7/', '["كفرتخاريم"]'::jsonb, false),
('idlib-christians-city', 'عقارات مسيحيي مدينة إدلب المصادرة', 'إدلب', 'review', 35.93, 36.63, 3000, 'seizure', 'وثقت STJ مصادرة ما لا يقل عن 550 منزلاً ومنشأة لمسيحيين وأسواقاً وكنيسة؛ أُعيد كثير منها وبقي بعضها', 'STJ', 'https://stj-sy.org/wp-content/uploads/2022/12/Idlibs-Christians-Disenfranchised-Until-Their-Church-Bells-Ring-Again.pdf', '["عقارات مسيحيي مدينة إدلب المصادرة"]'::jsonb, false),
('jisr-christians', 'قرى مسيحيي ريف جسر الشغور', 'إدلب', 'review', 35.81, 36.32, 8000, 'seizure', 'وثقت STJ مصادرة ما لا يقل عن 750 منزلاً لمسيحيين بحجة الغياب؛ عاد كثيرون بعد 2024', 'STJ', 'https://stj-sy.org/wp-content/uploads/2022/12/Idlibs-Christians-Disenfranchised-Until-Their-Church-Bells-Ring-Again.pdf', '["قرى مسيحيي ريف جسر الشغور"]'::jsonb, false),
('foua-kafraya', 'الفوعة وكفريا', 'إدلب', 'review', 35.98, 36.7, 4000, 'displacement', 'تهجير باتفاق المدن الأربع 2017 ومنع عودة واستيلاء على بيوت وأراضٍ حتى الآن', 'المرصد السوري', 'https://www.syriahr.com/en/385688/', '["الفوعة وكفريا","الفوعة","كفريا"]'::jsonb, false),
('manbij-kurdish', 'بيوت كردية مصادرة في منبج', 'حلب', 'review', 36.53, 37.95, 3000, 'seizure', 'أكثر من 300 بيت كردي استُولي عليه ورُهنت/استُثمرت محال وأراضٍ وأصحابها مهجرون', 'المرصد السوري', 'https://www.syriahr.com/%d8%b9%d9%82%d8%a8-%d8%aa%d9%87%d8%ac%d9%8a%d8%b1-%d8%a3%d8%b5%d8%ad%d8%a7%d8%a8%d9%87%d8%a7-%d9%88%d8%a7%d8%b3%d8%aa%d8%ab%d9%85%d8%a7%d8%b1-%d9%85%d9%85%d8%aa%d9%84%d9%83%d8%a7%d8%aa%d9%87%d9%85/', '["بيوت كردية مصادرة في منبج"]'::jsonb, false),
('raqqa-agri-airport', 'المطار الزراعي في الرقة', 'الرقة', 'review', 35.98, 39.02, 2500, 'seizure', 'أرض مخصصة لمطار زراعي استُحوذ عليها بعد 2013 وبيعت كملكية خاصة', 'عنب بلدي عبر نبض', 'https://nabdapp.com/t/168107867', '["المطار الزراعي في الرقة"]'::jsonb, false),
('husainiya-tal-hamis', 'الحسينية / ريف تل حميس', 'الحسكة', 'banned', 36.62, 41.55, 3000, 'displacement', 'هدم شبه كامل: من 225 مبنى إلى 14، موثق بشهادات وصور أقمار اصطناعية', 'منظمة العفو الدولية', 'https://www.amnesty.org/ar/latest/news/2015/10/syria-us-allys-razing-of-villages-amounts-to-war-crimes/', '["الحسينية / ريف تل حميس","الحسينية"]'::jsonb, false),
('asaylim', 'الأسيلم / جنوب سلوك', 'الرقة', 'banned', 36.55, 38.9, 3000, 'displacement', 'هدم نحو 100 من 103 بيوت بعد إخلاء السكان ووعد بالعودة', 'TIMEP نقلاً عن العفو الدولية', 'https://timep.org/2021/04/02/part-2-violations-by-nongovernment-actors/', '["الأسيلم / جنوب سلوك","الأسيلم","جنوب سلوك"]'::jsonb, false),
('ghuwayran', 'غويران الشرقي والزهور / مدينة الحسكة', 'الحسكة', 'review', 36.48, 40.75, 2500, 'seizure', 'هدم وإضرار 140 مبنى على الأقل بجرافات أثناء مطاردة مهاجمي سجن الصناعة؛ التعويض متنازع عليه', 'هيومن رايتس ووتش', 'https://text.hrw.org/news/2022/11/01/syria-civilian-homes-demolished-security-operation', '["غويران الشرقي والزهور / مدينة الحسكة","غويران الشرقي والزهور","غويران الشرقي","الزهور"]'::jsonb, false),
('raqqa-police-housing', 'مساكن الشرطة في الرقة', 'الرقة', 'banned', 35.96, 39.02, 1500, 'seizure', 'استيلاء موثق على أكثر من 80 بيتاً لإسكان عائلات عناصر لواء', 'STJ', 'https://stj-sy.org/wp-content/uploads/2020/12/The-Northern-Democratic-Brigade-seizes-houses-in-Raqqa.pdf', '["مساكن الشرطة في الرقة"]'::jsonb, false)
on conflict (slug) do update set
  name = excluded.name,
  governorate = excluded.governorate,
  level = excluded.level,
  lat = excluded.lat,
  lng = excluded.lng,
  radius_m = excluded.radius_m,
  category = excluded.category,
  reason = excluded.reason,
  source = excluded.source,
  source_url = excluded.source_url,
  aliases = excluded.aliases,
  updated_at = now();
-- is_published لا يُمس عند التعارض: إعادة التشغيل لا تلغي النشر.
commit;

-- عدّاد تحقق تراكمي بعد هذا الجزء
select count(*) as total,
  count(*) filter (where level = 'banned') as banned,
  count(*) filter (where level = 'review') as review,
  count(*) filter (where is_published) as published
from public.injustice_areas;

-- طابو أخضر — مناطق الظلم: الجزء 14 من 21 (تعبئة 143–156 من 210)
begin;

insert into public.injustice_areas
  (slug, name, governorate, level, lat, lng, radius_m, category, reason, source, source_url, aliases, is_published)
values
('raqqa-youth-housing', 'السكن الشبابي والعمالي / الرميلة', 'الرقة', 'review', 35.95, 39.05, 2000, 'seizure', 'نحو 200 بيت لمهجرين وُضعت اليد عليها وأُسكن فيها عناصر ومهجرو عفرين', 'STJ', 'https://stj-sy.org/wp-content/uploads/2020/12/The-Northern-Democratic-Brigade-seizes-houses-in-Raqqa.pdf', '["السكن الشبابي والعمالي / الرميلة","السكن الشبابي والعمالي","السكن الشبابي","الرميلة"]'::jsonb, false),
('tabqa-districts', 'الحي الأول والثالث في الطبقة', 'الرقة', 'review', 35.85, 38.55, 3000, 'seizure', 'الاستيلاء على مبانٍ سكنية وتحويلها لسكن قوى أمنية، وملكية المباني غير مؤكدة بالمصدر', 'STJ', 'https://stj-sy.org/wp-content/uploads/2020/12/The-Northern-Democratic-Brigade-seizes-houses-in-Raqqa.pdf', '["الحي الأول والثالث في الطبقة","الحي الأول","الثالث في الطبقة"]'::jsonb, false),
('hazima', 'شمال السكة ودوار حزيمة / الرقة', 'الرقة', 'review', 35.98, 39, 3000, 'expropriation', 'احتجاج على قرار هدم نحو 3700 بيت شرقي وغربي دوار حزيمة', 'المرصد السوري', 'https://www.syriahr.com/en/382300/', '["شمال السكة ودوار حزيمة / الرقة","شمال السكة ودوار حزيمة","شمال السكة","دوار حزيمة"]'::jsonb, false),
('quriya', 'القورية', 'دير الزور', 'review', 35.02, 40.55, 4000, 'seizure', 'بيوت على ضفة الفرات حُوّلت لنقاط عسكرية ومنصات صواريخ بعد إخراج أصحابها', 'North Press عبر HIC-MENA', 'https://www.hic-mena.org/violation.php?id=p25maqk=', '["القورية"]'::jsonb, false),
('tayba-mayadin', 'حي الطيبة / أطراف الميادين', 'دير الزور', 'review', 35.02, 40.45, 3000, 'seizure', 'بيت حُوّل لمستودع سلاح بعد مضايقة صاحبه، ضمن أكثر من 150 بيتاً مستولى عليه شرقي دير الزور', 'North Press عبر HIC-MENA', 'https://www.hic-mena.org/violation.php?id=p25maqk=', '["حي الطيبة / أطراف الميادين","حي الطيبة","أطراف الميادين"]'::jsonb, false),
('tayyana-shannan', 'الطيانة والشنان / ناحية ذيبان', 'دير الزور', 'review', 35.12, 40.48, 6000, 'seizure', 'توثيق الاستيلاء على بيوت ومدارس وتحويلها لمقرات أمنية وعسكرية ومراكز احتجاز', 'Justice for Life', 'https://jfl.ngo/wp-content/uploads/2018/10/Download-PDF.pdf', '["الطيانة والشنان / ناحية ذيبان","الطيانة والشنان","الطيانة","الشنان","ناحية ذيبان"]'::jsonb, false),
('qusour-deir', 'حي القصور / مدينة دير الزور', 'دير الزور', 'review', 35.33, 40.14, 1500, 'seizure', 'الاستيلاء على خمس فلل ورفض إعادتها لأصحابها', 'المرصد السوري', 'https://www.syriahr.com/en/358586/', '["حي القصور / مدينة دير الزور","حي القصور"]'::jsonb, false),
('harran-awamid', 'حران العواميد', 'ريف دمشق', 'banned', 33.38, 36.48, 1200, 'displacement', 'هدم نحو 14.3 هكتاراً/500 منزل مطلع 2013 بلا تعويض موثق', 'هيومن رايتس ووتش', 'https://www.hrw.org/node/256511/printable/print', '["حران العواميد"]'::jsonb, false),
('muadamiya-military-lands', 'أراضي معضمية الشام العسكرية', 'ريف دمشق', 'banned', 33.475, 36.19, 2000, 'expropriation', 'أكثر من 14 ألف دونم ملكية خاصة بلا إشارة استملاك ممنوع دخول أصحابها لوجود منشآت عسكرية، بوثيقة مصالح عقارية 2026', 'الجمهورية.نت', 'https://aljumhuriya.net/ar/2026/10/07/%D8%A3%D8%B1%D8%A7%D8%B6%D9%8A-%D9%85%D8%B9%D8%B6%D9%85%D9%8A%D8%A9-%D8%A7%D9%84%D8%B4%D8%A7%D9%85-%D9%88%D9%85%D8%B7%D8%A7%D9%84%D8%A8%D9%8F-%D8%A3%D9%87%D9%84%D9%87%D8%A7/', '["أراضي معضمية الشام العسكرية"]'::jsonb, false),
('harasta-west-strip', 'شريط حرستا غرب الأوتوستراد (بوابة دمشق)', 'ريف دمشق', 'review', 33.575, 36.37, 1000, 'regulation', 'مشروع إعادة إعمار جديد بنسب تعويض متنازع عليها وخوف تهجير اقتصادي', 'أحوال ميديا', 'https://ahwal.media/archives/136811', '["شريط حرستا غرب الأوتوستراد (بوابة دمشق)","شريط حرستا غرب الأوتوستراد"]'::jsonb, false),
('marj-sultan', 'مرج السلطان', 'ريف دمشق', 'banned', 33.45, 36.55, 2000, 'expropriation', 'آلاف الدونمات استُملكت منذ السبعينيات لوزارة الدفاع وبُني مطارا حوامات ورادار', 'القدس العربي — ملف الاستملاكات', 'https://www.alqudsalarabi.co.uk/%d9%85%d9%84%d9%81-%d8%a7%d9%84%d8%a7%d8%b3%d8%aa%d9%85%d9%84%d8%a7%d9%83%d8%a7%d8%aa-%d9%81%d9%8a-%d8%b3%d9%88%d8%b1%d9%8a%d8%a7-%d9%8a%d8%b9%d9%88%d8%af-%d9%84%d9%84%d9%88%d8%a7%d8%ac%d9%87%d8%a9/', '["مرج السلطان"]'::jsonb, false),
('khalidiya-homs', 'الخالدية', 'حمص', 'review', 34.735, 36.705, 900, 'displacement', 'تدمير شبه كامل وموافقات أمنية للعودة والترميم وحملة منع عودة، دون إثبات نقل ملكية جماعي', 'المرصد السوري', 'https://www.syriahr.com/en/267964/', '["الخالدية"]'::jsonb, false),
('qusour-homs', 'القصور', 'حمص', 'review', 34.745, 36.72, 800, 'displacement', 'تدمير واسع وقيود عودة مشابهة للخالدية', 'المرصد السوري', 'https://www.syriahr.com/en/267964/', '["القصور"]'::jsonb, false),
('karm-zeitoun', 'كرم الزيتون', 'حمص', 'review', 34.715, 36.725, 800, 'displacement', 'مجازر وهدم منازل بعد التهجير ونهب حديدها من الدفاع الوطني، والعودة جارية الآن', 'العربي الجديد عبر نبض', 'https://nabdapp.com/t/182823375-570c5a', '["كرم الزيتون"]'::jsonb, false)
on conflict (slug) do update set
  name = excluded.name,
  governorate = excluded.governorate,
  level = excluded.level,
  lat = excluded.lat,
  lng = excluded.lng,
  radius_m = excluded.radius_m,
  category = excluded.category,
  reason = excluded.reason,
  source = excluded.source,
  source_url = excluded.source_url,
  aliases = excluded.aliases,
  updated_at = now();
-- is_published لا يُمس عند التعارض: إعادة التشغيل لا تلغي النشر.
commit;

-- عدّاد تحقق تراكمي بعد هذا الجزء
select count(*) as total,
  count(*) filter (where level = 'banned') as banned,
  count(*) filter (where level = 'review') as review,
  count(*) filter (where is_published) as published
from public.injustice_areas;

-- طابو أخضر — مناطق الظلم: الجزء 15 من 21 (تعبئة 157–165 من 210)
begin;

insert into public.injustice_areas
  (slug, name, governorate, level, lat, lng, radius_m, category, reason, source, source_url, aliases, is_published)
values
('smailil', 'السمعليل (غرب حمص)', 'حمص', 'banned', 34.82, 36.55, 1000, 'seizure', 'وضع الأمن القومي يده على أراضي تركمان مهجرين وتأجيرها ثم بيع 50 دونماً ببصمات مزورة ونقلها بالطابو', 'الاقتصادية', 'https://aliqtisadiya.com/reconstruction-investment/housing-urban-development/rent-and-forgery-what-returnees-found-after-liberation/', '["السمعليل (غرب حمص)","السمعليل"]'::jsonb, false),
('barhaniya', 'البرهانية وغرب العاصي (ريف القصير)', 'حمص', 'banned', 34.52, 36.42, 2500, 'seizure', 'منع عودة أهل البرهانية واستثمار أراضيهم ومنازلهم من أنصار حزب الله ووافدين', 'العربية عبر الشرق العربي', 'https://www.asharqalarabi.org.uk/%D8%AA%D8%B1%D8%A7%D9%86%D8%B3%D9%81%D9%8A%D8%B1-%D9%88%D8%AA%D8%BA%D9%8A%D9%8A%D8%B1-%D8%AF%D9%8A%D9%85%D8%BA%D8%B1%D8%A7%D9%81%D9%8A-%D8%A8%D8%B5%D9%85%D8%A7%D8%AA-%D8%AD%D8%B2%D8%A8-%D8%A7%D9%84%D9%84%D9%87-%D8%81%D9%8A-%D8%A7%D9%84%D9%82%D8%B5%D9%8A%D8%B1_ad-id!432345.ks', '["البرهانية وغرب العاصي (ريف القصير)","البرهانية وغرب العاصي","البرهانية","غرب العاصي"]'::jsonb, false),
('hama-old-quarters-1982', 'الكيلانية وبين الحيرين والزنبقي والشرقية والبارودية', 'حماة', 'banned', 35.135, 36.755, 900, 'expropriation', 'سُوّيت بالأرض 1982 ومنعت الدولة إعادة البناء ثم استملكت بقرار 2462 عام 1986 وأقامت مؤسسات حزبية وعامة وفندق أفاميا', 'مركز حرمون/SYACD', 'https://syacd.org/ar/%d9%87%d8%af%d9%85-%d8%a7%d9%84%d9%85%d8%b3%d8%a7%d9%83%d9%86-%d8%a7%d9%84%d8%b9%d8%b4%d9%88%d8%a7%d8%a6%d9%8a%d8%a9-%d9%81%d9%8a-%d8%ad%d9%85%d8%a7%d8%a9-%d9%83%d9%85%d8%ab%d8%a7%d9%84-%d8%a2%d8%ae/', '["الكيلانية وبين الحيرين والزنبقي والشرقية والبارودية","الكيلانية","بين الحيرين","الزنبقي","الشرقية","البارودية"]'::jsonb, false),
('naqarneh', 'النقارنة / حي السلام', 'حماة', 'banned', 35.1, 36.73, 900, 'expropriation', 'استملاك 1983 بالمرسوم 880 بتعويض زهيد ثم هدم الحي المنظم كاملاً 2018 بحجة المخالفات', 'الجمهورية.نت', 'https://aljumhuriya.net/ar/2018/10/16/%d9%85%d8%b4%d8%a7%d8%b9%d8%a7%d8%aa-%d8%ad%d9%85%d8%a7%d8%a9-%d9%85%d8%b3%d9%84%d8%b3%d9%84-%d8%a7%d9%84%d9%87%d8%af%d9%85-%d9%85%d8%b3%d8%aa%d9%85%d8%b1-%d8%aa%d8%ad%d8%aa-%d8%ad%d8%ac%d8%a9-%d8%a7/', '["النقارنة / حي السلام","النقارنة","حي السلام"]'::jsonb, false),
('maan-hama', 'معان ومحيطها (ريف حماة الشرقي)', 'حماة', 'banned', 35.28, 36.86, 3000, 'seizure', 'مصادرة اللجنة الاقتصادية/شركة اكتفاء أراضي فستق وزيتون مهجرين في معان والشهيب والطليسية وأم قلق بعقود مفروضة', 'جسور بوست/المرصد عبر نبض', 'https://nabdapp.com/t/157660761', '["معان ومحيطها (ريف حماة الشرقي)","معان ومحيطها","معان"]'::jsonb, false),
('salamiya-east-auctions', 'قرى سلمية الشرقية (أم حارتين وما حولها)', 'حماة', 'review', 35.05, 37.05, 5000, 'seizure', 'أدرجت في مزادات أراضي مهجرين 2020، والتحديد الفردي لكل قرية أضعف من شمال حماة', 'STJ', 'https://stj-sy.org/en/the-syrian-government-is-seizing-large-swathes-of-idps-lands-in-hama-and-idlib-suburbs/', '["قرى سلمية الشرقية (أم حارتين وما حولها)","قرى سلمية الشرقية"]'::jsonb, false),
('hama-auctions-villages', 'أراضي مهجري ريف حماة المطروحة بالمزادات 2020-2024', 'حماة', 'banned', 35.45, 36.65, 8000, 'seizure', 'مصادرة ومزادات أراض بلا إشعار أو تعويض في 134 قرية وبلدة بحماة: صوران وطيبة الإمام ومورك وعطشان وكوكب ومعان، اللطامنة ولطمين وكفرزيتا والزكاة والجبين والحماميات وتل ملح والجلمة والأربعين والمغير وكرناز، وقرى سلمية والغاب؛ الظلم على الأراضي الزراعية أساساً', 'STJ؛ الشبكة السورية؛ هيومن رايتس ووتش عبر ReliefWeb', 'https://stj-sy.org/ar/الحكومة-السورية-تصادر-مساحات-واسعة-من/', '["أراضي مهجري ريف حماة المطروحة بالمزادات 2020-2024","أراضي مهجري ريف حماة المطروحة بالمزادات 2020","2024"]'::jsonb, false),
('hama-awqaf', 'أوقاف حماة المستولى عليها بمراسيم', 'حماة', 'review', 35.13, 36.76, 1500, 'awqaf', 'مدير الأوقاف يقول إن مؤسسات حكومية استولت على عقارات وقفية بمراسيم وزارية ورئاسية وسُلمت للوزارات، بلا عقار مسمى بعد', 'الفداء — الوحدة', 'https://fedaa.alwehda.gov.sy/?p=120728', '["أوقاف حماة المستولى عليها بمراسيم"]'::jsonb, false),
('ghab-plain', 'سهل الغاب (أراضي الإصلاح الزراعي 1969)', 'حماة', 'review', 35.55, 36.35, 12000, 'agrarian', 'جُفف المستنقع 1956-1968 ووُزعت أراضيه 1969 بقانون الإصلاح الزراعي على 16250 فلاحاً بعد مصادرة الفائض من كبار الملاك؛ أصل الأرض مختلط بين مستصلح وملكيات مصادرة', 'العربي الجديد', 'https://www.aajsa.com/politics/%D8%A7%D9%84%D8%B3%D9%82%D9%8A%D9%84%D8%A8%D9%8A%D8%A9-%D8%A7%D9%84%D8%A7%D8%B3%D8%AA%D8%AB%D9%85%D8%A7%D8%B1-%D8%A8%D8%A7%D9%84%D8%A7%D8%B3%D8%AA%D9%82%D8%B1%D8%A7%D8%B1-%D9%84%D9%85%D9%88%D8%A7%D8%AC%D9%87%D8%A9-%D9%87%D8%AC%D8%B1%D8%A9-%D8%A7%D9%84%D8%B4%D8%A8%D8%A7%D8%A8', '["سهل الغاب (أراضي الإصلاح الزراعي 1969)","سهل الغاب"]'::jsonb, false)
on conflict (slug) do update set
  name = excluded.name,
  governorate = excluded.governorate,
  level = excluded.level,
  lat = excluded.lat,
  lng = excluded.lng,
  radius_m = excluded.radius_m,
  category = excluded.category,
  reason = excluded.reason,
  source = excluded.source,
  source_url = excluded.source_url,
  aliases = excluded.aliases,
  updated_at = now();
-- is_published لا يُمس عند التعارض: إعادة التشغيل لا تلغي النشر.
commit;

-- عدّاد تحقق تراكمي بعد هذا الجزء
select count(*) as total,
  count(*) filter (where level = 'banned') as banned,
  count(*) filter (where level = 'review') as review,
  count(*) filter (where is_published) as published
from public.injustice_areas;

-- طابو أخضر — مناطق الظلم: الجزء 16 من 21 (تعبئة 166–176 من 210)
begin;

insert into public.injustice_areas
  (slug, name, governorate, level, lat, lng, radius_m, category, reason, source, source_url, aliases, is_published)
values
('yarmouk-basin', 'حوض اليرموك: كويا وجملة وعابدين ومعرية', 'درعا', 'review', 32.75, 35.85, 4000, 'seizure', 'سيطرة إسرائيلية على ثكنة الجزيرة ومنع مزارعين من أراضيهم وتجريف وتوغلات 2025-2026 دون نقل ملكية رسمي', 'عنب بلدي عبر واعي نيوز', 'https://sy.waeynews.com/article/7adbe12730e70a04f92e6fcf4db63e33', '["حوض اليرموك: كويا وجملة وعابدين ومعرية","حوض اليرموك","كويا وجملة وعابدين ومعرية","كويا","جملة","عابدين","معرية"]'::jsonb, false),
('khalakhla-surroundings', 'محيط مطار خلخلة / قرى اللجاة', 'السويداء', 'review', 32.98, 36.55, 4000, 'displacement', 'نُقل عشرات من سكان اللجاة من قراهم 2018 بحجة جعل محيط المطار منطقة عسكرية؛ التهجير حول المطار لا أصل أرضه', 'بحث المستبعدات — مصادر متعددة', 'https://www.alqudsalarabi.co.uk/%d9%85%d9%84%d9%81-%d8%a7%d9%84%d8%a7%d8%b3%d8%aa%d9%85%d9%84%d8%a7%d9%83%d8%a7%d8%aa-%d9%81%d9%8a-%d8%b3%d9%88%d8%b1%d9%8a%d8%a7-%d9%8a%d8%b9%d9%88%d8%af-%d9%84%d9%84%d9%88%d8%a7%d8%ac%d9%87%d8%a9/', '["محيط مطار خلخلة / قرى اللجاة","محيط مطار خلخلة","قرى اللجاة"]'::jsonb, false),
('coastal-strip-1975', 'الشريط الساحلي المستملك سياحياً 1975 (جنوب اللاذقية–رأس البسيط)', 'اللاذقية', 'banned', 35.75, 35.85, 18000, 'expropriation', 'المرسومان 2196 و2198 استملكا شريطاً طوله أكثر من 35 كم وعمقه 1.5-3 كم بنحو 6000 هكتار ببدلات زهيدة رفض كثيرون قبضها وبلا مشاريع لخمسين عاماً؛ في أم الطيور قيدت إشارة الاستملاك على 1291 عقاراً من 1303', 'صوت سوري؛ واعي؛ Syria Steps', 'http://www.sot-sy.com/article/1540', '["الشريط الساحلي المستملك سياحياً 1975 (جنوب اللاذقية–رأس البسيط)","الشريط الساحلي المستملك سياحياً 1975"]'::jsonb, false),
('wadi-qandil', 'وادي قنديل', 'اللاذقية', 'review', 35.77, 35.95, 2000, 'expropriation', 'قرية مسماة في استملاك 1975 السياحي ومخطط فنادق لاحق على أراضي شاغليها', 'المشهد أونلاين', 'http://almashhadonline.net/article/5c9f6d2a5b054', '["وادي قنديل"]'::jsonb, false),
('ras-basit', 'رأس البسيط', 'اللاذقية', 'review', 35.85, 35.92, 2500, 'expropriation', '3 كم استملاك سياحي منذ 1975 يمنع الترخيص والبناء على الأملاك الشخصية', 'الوحدة', 'https://alwehda-news.sy/%d8%b1%d8%a3%d8%b3-%d8%a7%d9%84%d8%a8%d8%b3%d9%8a%d8%b7-%d8%a7%d9%84%d8%b4%d8%b1%d9%8a%d8%b7-%d8%a7%d9%84%d8%b3%d8%a7%d8%ad%d9%84%d9%8a-%d9%88%d8%a7%d9%82%d8%b9-%d8%a7%d9%84%d8%ae%d8%af%d9%85%d8%a7/', '["رأس البسيط"]'::jsonb, false),
('coastal-villages-north', 'البدروسية والشبطلية وصليب التركمان وبرج إسلام والصنوبر', 'اللاذقية', 'review', 35.64, 35.9, 4000, 'expropriation', 'قرى مسماة صراحة في مرسومي الاستملاك السياحي 1975، وفي الصنوبر خُمّنت 4 دونمات مشجرة مع بناء بـ100 ليرة عام 2006', 'Syria Steps؛ المشهد أونلاين', 'https://www.syriasteps.com/index.php?d=132&id=207426', '["البدروسية والشبطلية وصليب التركمان وبرج إسلام والصنوبر","البدروسية","الشبطلية","صليب التركمان","برج إسلام","الصنوبر"]'::jsonb, false),
('damsarkho-fadio', 'دمسرخو وفديو', 'اللاذقية', 'review', 35.54, 35.81, 2000, 'expropriation', 'من قرى مرسومي 1975 المسماة صراحة', 'صوت سوري', 'http://www.sot-sy.com/article/1540', '["دمسرخو وفديو","دمسرخو","فديو"]'::jsonb, false),
('sheikh-hassan-cluster', 'عنقود الشيخ حسن–الدفلة–العيسوية–الحراجية–شيخ الحمى', 'اللاذقية', 'review', 35.68, 35.93, 3000, 'expropriation', 'قرى صغيرة مسماة مجتمعة في قائمة الاستملاك السياحي 1975', 'المشهد أونلاين', 'http://almashhadonline.net/article/5c9f6d2a5b054', '["عنقود الشيخ حسن–الدفلة–العيسوية–الحراجية–شيخ الحمى","عنقود الشيخ حسن","الدفلة","العيسوية","الحراجية","شيخ الحمى"]'::jsonb, false),
('ras-shamra-coast', 'رأس شمرا (الواجهة البحرية)', 'اللاذقية', 'review', 35.6, 35.78, 1000, 'expropriation', 'أهال مقابل البحر حُجب عنهم بسور مشروع خمس نجوم على الشريط المستملك', 'بزنس2بزنس', 'https://b2b-sy.com/syria/sub-229/43354/', '["رأس شمرا (الواجهة البحرية)","رأس شمرا"]'::jsonb, false),
('corniche-south-latakia', 'الكورنيش الجنوبي–جول جمال/الكرنك', 'اللاذقية', 'review', 35.51, 35.77, 1200, 'expropriation', 'هُدمت منشآت شعبية (90 شاليهاً ومسبح المعلمين) ومُنحت الواجهة لمستثمرين خمس نجوم', 'بزنس2بزنس', 'https://b2b-sy.com/syria/sub-229/43354/', '["الكورنيش الجنوبي–جول جمال/الكرنك","الكورنيش الجنوبي–جول جمال","الكورنيش الجنوبي","جول جمال","الكرنك"]'::jsonb, false),
('mashqita-lake', 'بحيرة مشقيتا (16 تشرين) ووطا الشير', 'اللاذقية', 'review', 35.655, 35.948, 4000, 'flooding', 'قرية وطا الشير صارت جزيرة معزولة بارتفاع منسوب البحيرة وغُمر طريقها الوحيد؛ لا مصدر عن استملاك أو تعويض أراضي البحيرة', 'كل يوم؛ مجلة جامعة اللاذقية', 'https://www.klyoum.com/u/HD45RX', '["بحيرة مشقيتا (16 تشرين) ووطا الشير","بحيرة مشقيتا   ووطا الشير","بحيرة مشقيتا","وطا الشير"]'::jsonb, false)
on conflict (slug) do update set
  name = excluded.name,
  governorate = excluded.governorate,
  level = excluded.level,
  lat = excluded.lat,
  lng = excluded.lng,
  radius_m = excluded.radius_m,
  category = excluded.category,
  reason = excluded.reason,
  source = excluded.source,
  source_url = excluded.source_url,
  aliases = excluded.aliases,
  updated_at = now();
-- is_published لا يُمس عند التعارض: إعادة التشغيل لا تلغي النشر.
commit;

-- عدّاد تحقق تراكمي بعد هذا الجزء
select count(*) as total,
  count(*) filter (where level = 'banned') as banned,
  count(*) filter (where level = 'review') as review,
  count(*) filter (where is_published) as published
from public.injustice_areas;

-- طابو أخضر — مناطق الظلم: الجزء 17 من 21 (تعبئة 177–186 من 210)
begin;

insert into public.injustice_areas
  (slug, name, governorate, level, lat, lng, radius_m, category, reason, source, source_url, aliases, is_published)
values
('ramila-jableh-waqf', 'الرميلة – جبلة (وقفية)', 'اللاذقية', 'banned', 35.35, 35.92, 1200, 'awqaf', 'تنازلت وزارة الأوقاف رسمياً عن 341 ألف م² وقفية لأنصار النظام ليُسجل الطابو بأسمائهم', 'المرصد السوري', 'https://www.syriahr.com/%d8%a7%d9%84%d8%a3%d8%b3%d8%af-%d9%8a%d9%85%d9%84%d9%91%d9%83-%d8%a3%d9%86%d8%b5%d8%a7%d8%b1%d9%87-%d8%b9%d9%82%d8%a7%d8%b1%d8%a7%d8%aa-%d9%88%d9%84%d9%88%d8%b2%d8%a7%d8%b1%d8%a9-%d8%a7%d9%84%d8%a3%d9%88/', '["الرميلة – جبلة (وقفية)","الرميلة – جبلة","الرميلة"]'::jsonb, false),
('mintar-tartus', 'المنطار (رواد السياحة)', 'طرطوس', 'banned', 34.73, 35.95, 1500, 'expropriation', 'استولت الدولة أواخر السبعينيات على أراضي زراعة وصيد القرية وأقامت منشأة رواد السياحة، ونزاع إخلاء قائم اليوم', 'Substack', 'https://stuccosfi.substack.com/p/7e9', '["المنطار (رواد السياحة)","المنطار"]'::jsonb, false),
('south-tartus-strips', 'شرائح جنوب طرطوس المستملكة (شاطئ طرطوس الجنوبي)', 'طرطوس', 'review', 34.85, 35.87, 3000, 'expropriation', 'مئات الهكتارات مستملكة منذ 1975 للاستثمار السياحي بست شرائح، وشاليهات مهددة بالإخلاء؛ امتداد مرسوم 1975 لطرطوس أقل توثيقاً من اللاذقية', 'قرارات لجنة السياحة 2004', 'https://malachi.meccahosting.com/~a0008e4d/Tourism/TourSb1.htm', '["شرائح جنوب طرطوس المستملكة (شاطئ طرطوس الجنوبي)","شرائح جنوب طرطوس المستملكة"]'::jsonb, false),
('zabdiya-waqf', 'مشروع مساكن أوقاف الزبدية', 'حلب', 'review', 36.18, 37.13, 800, 'awqaf', 'نحو 800 عائلة اشترت حق انتفاع 99 عاماً ثم فُرضت عقود جديدة 35 عاماً بلا توريث وزيادات 20%', 'نبض', 'https://nabdapp.com/t/182384773-1f6145', '["مشروع مساكن أوقاف الزبدية"]'::jsonb, false),
('aleppo-old-souks-waqf', 'أسواق حلب القديمة الوقفية (المدينة القديمة)', 'حلب', 'review', 36.2, 37.16, 1000, 'awqaf', 'تقدير 18 ألف عقار وقفي بحلب وبيع أملاك وقف منذ الستينيات بأسعار زهيدة لمتنفذين مع تلاعب بالسجلات', 'العين السورية', 'https://www.alainsyria.com/article/1471', '["أسواق حلب القديمة الوقفية (المدينة القديمة)","أسواق حلب القديمة الوقفية"]'::jsonb, false),
('zahraa-aleppo-mall', 'جمعية الزهراء وحي المعلمين – موقع سرايا مول', 'حلب', 'banned', 36.21, 37.09, 1000, 'expropriation', 'استُملك 11 هكتاراً بتعويض زهيد لمساكن مسؤولين ثم أُقيم مشروع استثماري (مول) لا منفعة عامة', 'صفحات سورية', 'https://www.alsafahat.net/2026/10/19/%d9%82%d9%88%d8%a7%d9%86%d9%8a%d9%86-%d8%a7%d9%84%d8%a7%d8%b3%d8%aa%d9%85%d9%84%d8%a7%d9%83-%d9%81%d9%8a-%d8%b3%d9%88%d8%b1%d9%8a%d8%a7-%d8%ad%d9%82%d9%88%d9%82-%d9%85%d8%b9%d9%84%d9%91%d9%82%d8%a9/', '["جمعية الزهراء وحي المعلمين – موقع سرايا مول","سرايا مول","موقع سرايا مول","حي المعلمين – موقع سرايا مول"]'::jsonb, false),
('qadi-askar', 'قاضي عسكر (أحياء شرقي حلب العشوائية)', 'حلب', 'review', 36.2, 37.18, 2000, 'displacement', 'هدم مئات الأبنية العشوائية كإجراء عقابي للمعارضة ورفض تراخيص الترميم بعد 2016', 'وكالة الأخبار الدولية', 'https://www.innlb.com/news/article/978077', '["قاضي عسكر (أحياء شرقي حلب العشوائية)","قاضي عسكر"]'::jsonb, false),
('salahuddin-aleppo', 'صلاح الدين', 'حلب', 'review', 36.18, 37.11, 1200, 'mixed', 'أبنية على أراض دولة/زراعية/خاصة غير مخصصة للبناء وطوابق مخالفة لا يحق إعادة بنائها، وملكيات مفقودة الوثائق', 'فوكس حلب', 'https://focusaleppo.com/2026/12/25/%d8%ad%d9%8a%d9%91-%d8%b5%d9%84%d8%a7%d8%ad-%d8%a7%d9%84%d8%af%d9%8a%d9%86-%d8%a8%d8%ad%d9%84%d8%a8/', '["صلاح الدين"]'::jsonb, false),
('tishrin-west-villages', 'قرى سد تشرين الغربية: شاش البوبنا ويوسف باشا وخربة خالد والسعيدين والحج حسين وحويجة الذرة وخربة تويني', 'حلب', 'review', 36.38, 38.18, 4000, 'displacement', 'طردت قسد مئات العائلات ومنعت عودتها ثم تحولت القرى لحزام أمني حول السد وهُجّرت مجدداً بالقصف 2024-2025', 'المرصد السوري', 'https://www.syriahr.com/en/49785/', '["قرى سد تشرين الغربية: شاش البوبنا ويوسف باشا وخربة خالد والسعيدين والحج حسين وحويجة الذرة وخربة تويني","قرى سد تشرين الغربية","شاش البوبنا ويوسف باشا وخربة خالد والسعيدين والحج حسين وحويجة الذرة وخربة تويني","شاش البوبنا","يوسف باشا","خربة خالد","السعيدين","الحج حسين","حويجة الذرة","خربة تويني"]'::jsonb, false),
('qara-qozak-cluster', 'قره قوزاق–الشيوخ–القبة–تل أحمر–بوراز (ضفاف بحيرة تشرين)', 'حلب', 'review', 36.75, 38.05, 5000, 'flooding', 'غمرت مياه بحيرة تشرين أراضي ومنازل بعد إغلاق العنفات إثر سيطرة قسد على السد 2015', 'الغربال', 'https://www.algherbal.com/archives/3210', '["قره قوزاق–الشيوخ–القبة–تل أحمر–بوراز (ضفاف بحيرة تشرين)","قره قوزاق–الشيوخ–القبة–تل أحمر–بوراز","قره قوزاق","الشيوخ","القبة","تل أحمر","بوراز"]'::jsonb, false)
on conflict (slug) do update set
  name = excluded.name,
  governorate = excluded.governorate,
  level = excluded.level,
  lat = excluded.lat,
  lng = excluded.lng,
  radius_m = excluded.radius_m,
  category = excluded.category,
  reason = excluded.reason,
  source = excluded.source,
  source_url = excluded.source_url,
  aliases = excluded.aliases,
  updated_at = now();
-- is_published لا يُمس عند التعارض: إعادة التشغيل لا تلغي النشر.
commit;

-- عدّاد تحقق تراكمي بعد هذا الجزء
select count(*) as total,
  count(*) filter (where level = 'banned') as banned,
  count(*) filter (where level = 'review') as review,
  count(*) filter (where is_published) as published
from public.injustice_areas;

-- طابو أخضر — مناطق الظلم: الجزء 18 من 21 (تعبئة 187–197 من 210)
begin;

insert into public.injustice_areas
  (slug, name, governorate, level, lat, lng, radius_m, category, reason, source, source_url, aliases, is_published)
values
('maizila-ghazala', 'معيزيلة وغزالة شرقية (أصل مغمور)', 'الرقة', 'banned', 35.95, 38.55, 1500, 'flooding', 'قريتان غمرتهما بحيرة الأسد وانتقل سكانهما إلى شعيب الذكر', 'eSyria', 'https://www.esyria.sy/2009/07/%D9%82%D8%B1%D9%8A%D8%A9-%D8%B4%D8%B9%D9%8A%D8%A8-%D8%A7%D9%84%D8%B0%D9%83%D8%B1-%D8%A7%D8%A8%D9%86%D8%A9-%D8%A7%D9%84%D9%81%D8%B1%D8%A7%D8%AA', '["معيزيلة وغزالة شرقية (أصل مغمور)","معيزيلة وغزالة شرقية","معيزيلة","غزالة شرقية"]'::jsonb, false),
('jarniya-origin', 'الجرنية (أصل المغمورين)', 'الرقة', 'review', 36.05, 38.45, 3000, 'flooding', 'أراض غمرتها بحيرة سد الفرات ونُقل أهلها قسراً إلى الحسكة بتعويضات منقوصة جداً', 'تلفزيون سوريا/مرصد', 'https://marsad.app/news/6ad588e373c30a5b30073e24/', '["الجرنية (أصل المغمورين)","الجرنية"]'::jsonb, false),
('bayn-jisrayn', 'بين الجسرين – الكورنيش الجنوبي', 'الرقة', 'review', 35.94, 39.01, 1200, 'expropriation', 'أراض مستملكة بقرارات 1983-1984 بقيت خالية عقوداً وأزالت البلدية أشجار أصحابها لتوسعة الكورنيش بلا تعويض', 'Syria TV أرشيف', 'https://archive.org/details/SYRIATV_20260925_140000', '["بين الجسرين – الكورنيش الجنوبي","بين الجسرين","الكورنيش الجنوبي"]'::jsonb, false),
('mabrouka', 'المبروكة', 'الحسكة', 'review', 36.85, 40.75, 2000, 'agrarian', 'أراض مصادرة بالإصلاح الزراعي وُزعت على المغمورين ضمن هندسة ديموغرافية', 'سوريا الطازجة', 'https://freshsyria.net/archives/143736', '["المبروكة"]'::jsonb, false),
('basil-khabur-lake', 'بحيرة سد الباسل (الخابور) جنوب الحسكة', 'الحسكة', 'review', 36.3, 40.75, 6000, 'flooding', 'مصدر مهني 1998: الخزان سيغمر نحو 8200 هكتار وسيُرحَّل نحو 30 ألف شخص مع وعد تعويض؛ ما نُفذ فعلاً غير موثق', 'Water Power Magazine', 'https://www.waterpowermagazine.com/analysis/full-of-eastern-promise/', '["بحيرة سد الباسل (الخابور) جنوب الحسكة","بحيرة سد الباسل   جنوب الحسكة","بحيرة سد الباسل جنوب الحسكة"]'::jsonb, false),
('qamishli-convent', 'دير راهبات الأرمن الكاثوليك ومدرسة راهبات الحكمة (القامشلي)', 'الحسكة', 'review', 37.05, 41.22, 300, 'awqaf', 'صادر البعث العقار 1967 وحوله لمدرسة حكومية، واستعادته الكنيسة قضائياً مؤخراً', 'نبض/هاوار', 'https://nabdapp.com/t/182680236-f72f75', '["دير راهبات الأرمن الكاثوليك ومدرسة راهبات الحكمة (القامشلي)","دير راهبات الأرمن الكاثوليك ومدرسة راهبات الحكمة","دير راهبات الأرمن الكاثوليك","مدرسة راهبات الحكمة"]'::jsonb, false),
('qamishli-khalij-masarif', 'حي الخليج وحي المصارف (القامشلي)', 'الحسكة', 'banned', 37.05, 41.23, 800, 'seizure', 'استولت قسد على بيوت فارغة بعد مغادرة أصحابها ومنحتها لقادة تابعين لها', 'AINA/عنب بلدي', 'http://www.aina.org/news/20250114130213.htm', '["حي الخليج وحي المصارف (القامشلي)","حي الخليج وحي المصارف","حي الخليج","حي المصارف"]'::jsonb, false),
('qamishli-wusta-gharbi', 'الحي الوسطى والحي الغربي (القامشلي)', 'الحسكة', 'banned', 37.05, 41.21, 800, 'seizure', 'كُسرت أقفال بيوت مسيحيين وفُتحت قسراً نهاية 2024', 'AINA', 'http://www.aina.org/news/20250114130213.htm', '["الحي الوسطى والحي الغربي (القامشلي)","الحي الوسطى والحي الغربي","الحي الوسطى","الحي الغربي"]'::jsonb, false),
('hasakah-shahada-mahatta', 'مساكن الشهداء ومساكن المحطة وتل عزا', 'الحسكة', 'banned', 36.5, 40.75, 1500, 'seizure', 'بيوت مسيحيين كُسرت أقفالها وأُسكن فيها مهجرون من عفرين وحلب', 'AINA', 'http://www.aina.org/news/20250114130213.htm', '["مساكن الشهداء ومساكن المحطة وتل عزا","مساكن الشهداء","مساكن المحطة","تل عزا"]'::jsonb, false),
('qamishli-security-square', 'المربع الأمني – غربي كنيسة مار يعقوب النصيبيني (القامشلي)', 'الحسكة', 'review', 37.05, 41.22, 500, 'seizure', 'بيع عقار سرياني بتزوير بيانات وتواقيع أصحابه بتغطية متنفذين في النظام والإدارة الذاتية', 'AINA', 'http://Aina.org/news/20220711154003.htm', '["المربع الأمني – غربي كنيسة مار يعقوب النصيبيني (القامشلي)","المربع الأمني – غربي كنيسة مار يعقوب النصيبيني","المربع الأمني","غربي كنيسة مار يعقوب النصيبيني"]'::jsonb, false),
('khabur-assyrian-villages', 'تل جزيرة وتل باز وتل نصري (الخابور)', 'الحسكة', 'review', 36.65, 40.55, 3000, 'seizure', 'احتلت قوات كردية قريتين آشوريتين وأُسكن أكثر من 150 لاجئاً كردياً من عفرين في تل نصري', 'AINA', 'http://www.aina.org/news/20180706120829.htm', '["تل جزيرة وتل باز وتل نصري (الخابور)","تل جزيرة وتل باز وتل نصري","تل جزيرة","تل باز","تل نصري"]'::jsonb, false)
on conflict (slug) do update set
  name = excluded.name,
  governorate = excluded.governorate,
  level = excluded.level,
  lat = excluded.lat,
  lng = excluded.lng,
  radius_m = excluded.radius_m,
  category = excluded.category,
  reason = excluded.reason,
  source = excluded.source,
  source_url = excluded.source_url,
  aliases = excluded.aliases,
  updated_at = now();
-- is_published لا يُمس عند التعارض: إعادة التشغيل لا تلغي النشر.
commit;

-- عدّاد تحقق تراكمي بعد هذا الجزء
select count(*) as total,
  count(*) filter (where level = 'banned') as banned,
  count(*) filter (where level = 'review') as review,
  count(*) filter (where is_published) as published
from public.injustice_areas;

-- طابو أخضر — مناطق الظلم: الجزء 19 من 21 (تعبئة 198–207 من 210)
begin;

insert into public.injustice_areas
  (slug, name, governorate, level, lat, lng, radius_m, category, reason, source, source_url, aliases, is_published)
values
('tal-tamr-khabur', 'تل تمر وقرى الخابور الآشورية', 'الحسكة', 'review', 36.67, 40.37, 6000, 'displacement', 'اجتاح داعش القرى 2015 وخطف مئات وهجّر آلافاً وبقيت شبه خالية مع اتهامات استيلاء لاحقة', 'المركز الثقافي القبطي', 'https://copticocc.org/%d8%af%d8%a7%d8%b9%d8%b4-%d8%aa%d9%82%d8%ad%d8%aa%d9%85-%d8%a7%d9%84%d9%82%d8%b1%d9%89-%d8%a7%d9%84%d8%a2%d8%b4%d9%88%d8%b1%d9%8a%d8%a9-%d9%81%d9%8a-%d8%a7%d9%84%d8%ad%d8%b3%d9%83%d8%a9-%d9%88%d8%aa/', '["تل تمر وقرى الخابور الآشورية","تل تمر","قرى الخابور الآشورية"]'::jsonb, false),
('ariha-ghanaim', 'أريحا (مكاتب الغنائم)', 'إدلب', 'review', 35.82, 36.6, 1500, 'seizure', 'صودرت بيوت غائبين بمكاتب الغنائم منذ 2015 وأُسكنت مهجرين، والتسليم للملاك جار ببطء مع رفض إخلاء', 'المدن عبر نبض', 'https://nabdapp.com/t/181731114-b27575', '["أريحا (مكاتب الغنائم)","أريحا"]'::jsonb, false),
('maarat-misrin-ghanaim', 'معرة مصرين (مكاتب الغنائم)', 'إدلب', 'review', 36.02, 36.68, 1200, 'seizure', 'ضمن مناطق تسليم العقارات المصادرة بمكاتب الغنائم لملاكها الأصليين', 'المدن عبر نبض', 'https://nabdapp.com/t/181731114-b27575', '["معرة مصرين (مكاتب الغنائم)","معرة مصرين"]'::jsonb, false),
('rashdiya-deir', 'حي الرشدية – شارع النهر (دير الزور)', 'دير الزور', 'banned', 35.33, 40.14, 800, 'seizure', 'استولى الحرس الثوري على عقارات خاصة للمدنيين قرب المشفى الوطني ومشفى الساعي', 'نون بوست/الشرق العربي', 'http://www.asharqalarabi.org.uk/جهاد-البناء-ي-دير-الزور--كي-تستولي-إيران-على-ممتلكات-السوريين_ad-id!513645.ks', '["حي الرشدية – شارع النهر (دير الزور)","حي الرشدية – شارع النهر","حي الرشدية","شارع النهر"]'::jsonb, false),
('villas-deir', 'حي الفيلات (فيلات البلدية)', 'دير الزور', 'review', 35.32, 40.13, 700, 'seizure', 'استخدمت الميليشيات الإيرانية فيلات مدنيين مقار اتصالات وآليات مخبأة بين المنازل', 'الشرق العربي', 'http://www.asharqalarabi.org.uk/دير-الزور--السوريون-يرضون-تأجير-بيوتهم-للإيرانيين-خوًا-من-القص-الإسرائيلي_ad-id!525423.ks', '["حي الفيلات (فيلات البلدية)","حي الفيلات"]'::jsonb, false),
('hamidiya-jubaila-deir', 'الحميدية والجبيلة (دير الزور)', 'دير الزور', 'review', 35.34, 40.13, 1000, 'seizure', 'اختارت الفصائل الإيرانية منازل في الحيين المدمرين قليلي السكان للتمويه', 'الشرق العربي', 'http://www.asharqalarabi.org.uk/دير-الزور--السوريون-يرضون-تأجير-بيوتهم-للإيرانيين-خوًا-من-القص-الإسرائيلي_ad-id!525423.ks', '["الحميدية والجبيلة (دير الزور)","الحميدية والجبيلة","الحميدية","الجبيلة"]'::jsonb, false),
('mayadin-tammu', 'حي التمو وحاوي/المجري (الميادين)', 'دير الزور', 'banned', 35.02, 40.45, 1500, 'seizure', 'استولى الحرس الثوري والميليشيات على كامل منازل حي التمو منذ 2017 ومنعوا الأهالي من العودة وأحرقوا المنازل عند الانسحاب، وصودرت أراض زراعية في حاوي والمجري', 'المرصد السوري؛ 963 ميديا', 'https://www.syriahr.com/en/214502/', '["حي التمو وحاوي/المجري (الميادين)","حي التمو وحاوي","حي التمو","حاوي","المجري"]'::jsonb, false),
('bukamal-jamiyat', 'حي الجمعيات والبيوع القسرية (البوكمال)', 'دير الزور', 'banned', 34.45, 40.92, 1000, 'seizure', 'ضغطت جهاد البناء بالتهديد لبيع الفيلات ومن رفض أُدرج عقاره في مخططات الهدم، وإنذار نحو 50 منزلاً بالإخلاء بطلب مكتب الأصدقاء وبيوع قسرية بربع القيمة', 'نون بوست/الشرق العربي؛ المرصد', 'http://www.asharqalarabi.org.uk/جهاد-البناء-ي-دير-الزور--كي-تستولي-إيران-على-ممتلكات-السوريين_ad-id!513645.ks', '["حي الجمعيات والبيوع القسرية (البوكمال)","حي الجمعيات والبيوع القسرية","حي الجمعيات"]'::jsonb, false),
('hari-bukamal', 'الهري (ريف البوكمال)', 'دير الزور', 'banned', 34.4, 40.95, 1000, 'seizure', 'استولى الحرس الثوري على بيوت وحولها مقار تصنيع ألغام ومخازن سلاح ورفض إخلاءها بحجة منطقة عسكرية', 'IFMAT', 'https://www.ifmat.org/07/19/irgc-refuse-to-evacuate-civilian-houses-in-al-bokamal-countryside/', '["الهري (ريف البوكمال)","الهري"]'::jsonb, false),
('ashara-cluster', 'العشارة وموحسن والبوليل والمريعية وبقرص والسبيخان ودبلان', 'دير الزور', 'review', 35.1, 40.45, 8000, 'seizure', 'ضمن مناطق توثيق استيلاء الميليشيات الإيرانية والنظام على 1097 وحدة (1001 أرض زراعية و50 محلاً و46 منزلاً) منذ 2021', 'المرصد السوري', 'https://www.syriahr.com/en/228223/', '["العشارة وموحسن والبوليل والمريعية وبقرص والسبيخان ودبلان","العشارة","موحسن","البوليل","المريعية","بقرص","السبيخان","دبلان"]'::jsonb, false)
on conflict (slug) do update set
  name = excluded.name,
  governorate = excluded.governorate,
  level = excluded.level,
  lat = excluded.lat,
  lng = excluded.lng,
  radius_m = excluded.radius_m,
  category = excluded.category,
  reason = excluded.reason,
  source = excluded.source,
  source_url = excluded.source_url,
  aliases = excluded.aliases,
  updated_at = now();
-- is_published لا يُمس عند التعارض: إعادة التشغيل لا تلغي النشر.
commit;

-- عدّاد تحقق تراكمي بعد هذا الجزء
select count(*) as total,
  count(*) filter (where level = 'banned') as banned,
  count(*) filter (where level = 'review') as review,
  count(*) filter (where is_published) as published
from public.injustice_areas;

-- طابو أخضر — مناطق الظلم: الجزء 20 من 21 (تعبئة 208–210 من 210)
begin;

insert into public.injustice_areas
  (slug, name, governorate, level, lat, lng, radius_m, category, reason, source, source_url, aliases, is_published)
values
('suwayda-bedouin-maqwas', 'حي المقوس والحروبي والمشورب / مدينة السويداء', 'السويداء', 'banned', 32.715, 36.555, 2500, 'displacement', 'هُجّر بدو المقوس وتجمعات العشائر قسراً في تموز 2025 بعد هجمات فصائل درزية، واستُولي على بيوت وسُرقت أو حُرقت، والعودة مرفوضة/غير آمنة حتى أواخر 2026', 'لجنة التحقيق الأممية 2026؛ رويترز؛ صفحات سورية', 'https://news.un.org/en/story/2026/03/1167210', '["حي المقوس والحروبي والمشورب / مدينة السويداء","حي المقوس والحروبي والمشورب","حي المقوس","الحروبي","المشورب"]'::jsonb, false),
('suwayda-bedouin-shahba', 'حي البدو في شهبا وتل لحف وميامس وعفينة', 'السويداء', 'banned', 32.853, 36.631, 4000, 'displacement', 'طُردت عائلات بدوية من شهبا ومحيطها في تموز 2025، واحتُجز أفرادها، وبقيت العودة ممنوعة عملياً مع شهادات استيلاء على منازل وبيع أثاثها', 'لجنة التحقيق الأممية 2026؛ الأناضول؛ صفحات سورية', 'https://news.un.org/en/story/2026/03/1167210', '["حي البدو في شهبا وتل لحف وميامس وعفينة","حي البدو في شهبا","تل لحف","ميامس","عفينة"]'::jsonb, false),
('suwayda-bedouin-villages', 'قرى البدو: الثعلة والكفر وسهوة بلاطة والرحى ولوزة ورجم الزيتون والمنصورة', 'السويداء', 'banned', 32.72, 36.47, 9000, 'displacement', 'نحو 25 قرية بدوية هُجّرت بالكامل بعد حرق وتخريب في تموز 2025، وطُرد تقريباً كل بدو المحافظة من مناطق سيطرة الفصائل الدرزية، والعودة مرفوضة حتى أواخر 2026', 'لجنة التحقيق الأممية 2026؛ رويترز؛ ممثلو العشائر', 'https://news.un.org/en/story/2026/03/1167210', '["قرى البدو: الثعلة والكفر وسهوة بلاطة والرحى ولوزة ورجم الزيتون والمنصورة","الثعلة والكفر وسهوة بلاطة والرحى ولوزة ورجم الزيتون والمنصورة","الثعلة","الكفر","سهوة بلاطة","الرحى","لوزة","رجم الزيتون","المنصورة"]'::jsonb, false)
on conflict (slug) do update set
  name = excluded.name,
  governorate = excluded.governorate,
  level = excluded.level,
  lat = excluded.lat,
  lng = excluded.lng,
  radius_m = excluded.radius_m,
  category = excluded.category,
  reason = excluded.reason,
  source = excluded.source,
  source_url = excluded.source_url,
  aliases = excluded.aliases,
  updated_at = now();
-- is_published لا يُمس عند التعارض: إعادة التشغيل لا تلغي النشر.
commit;

-- عدّاد تحقق تراكمي بعد هذا الجزء
select count(*) as total,
  count(*) filter (where level = 'banned') as banned,
  count(*) filter (where level = 'review') as review,
  count(*) filter (where is_published) as published
from public.injustice_areas;

-- طابو أخضر — مناطق الظلم: الجزء 21 من 21 (النشر — الأخير وحده)
-- لا ينشر شيئاً إن لم يكن العدد 210 بالضبط (66 محظورة + 144 مشبوهة).
begin;

do $$
declare
  v_total integer;
  v_banned integer;
  v_review integer;
begin
  select count(*),
         count(*) filter (where level = 'banned'),
         count(*) filter (where level = 'review')
    into v_total, v_banned, v_review
    from public.injustice_areas;

  if v_total <> 210 or v_banned <> 66 or v_review <> 144 then
    raise exception 'لم يُنشر شيء: العدد الحالي total=% banned=% review=% والمتوقع 210/66/144 — أكمل أجزاء التعبئة أولاً',
      v_total, v_banned, v_review;
  end if;

  update public.injustice_areas
     set is_published = true, updated_at = now()
   where is_published = false;
end $$;

commit;

-- عدّادات نهائية (المتوقع: total=210 banned=66 review=144 published=210)
select count(*) as total,
  count(*) filter (where level = 'banned') as banned,
  count(*) filter (where level = 'review') as review,
  count(*) filter (where is_published) as published
from public.injustice_areas;
