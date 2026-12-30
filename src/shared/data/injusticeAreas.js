// مناطق الظلم العقاري عند طابو أخضر — بيانات منظمة قابلة للدمج لاحقاً مع
// زر «إبلاغ عن إشكال ملكية» ونظام تبليغ مفتوح المصدر.
// level: banned = محظور موثق/مدروس، review = مشبوه يحتاج مراجعة حالة بحالة.
// قاعدة مصطفى 2026-12-30: الحرق والتهجير والهدم وحدها لا تغيّر الملكية؛
// بيع المالك بيته المحروق مشروع. الحظر فقط لاستيلاء/احتلال/بيع قسري/نقل ملكية بغير حق.
// category: نوع الظلم (تنظيم/استملاك/استيلاء/غمر/أوقاف/تهجير/إصلاح زراعي-حزام/مختلط).
// status_after_fall/restitution_status: حالة ما بعد سقوط النظام (كانون الأول 2024)
// restored=رُدت كاملة، partially_restored=جزئياً، in_progress=جارية/متنازع عليها،
// blocked=معطلة، new_displacement=تهجير جديد بعد السقوط، unknown=لا دليل خاص.
// قاعدة المصدر (2026-12-30 بأمر مصطفى): المرصد السوري (syriahr/Rami Abdulrahman) لا يُعتمد وحده أبداً
// للحظر؛ مصدره الوحيد = ثقة منخفضة ومشبوهة ★ فقط حتى تأكيد مستقل. المشاع ليست ملكاً لأحد:
// بيعها من غير مالك باطل، وبيع المالك طابوه في البلدة نفسها مشروع.
// المواقع دوائر تقريبية على مستوى الحي/البلدة/عنقود القرى، ليست حدوداً قانونية
// دقيقة ولا حكماً نهائياً؛ القائمة الاسمية في السبب هي المرجع في العناقيد الكبيرة.
export const INJUSTICE_AREAS = [
  {
    "id": "marota",
    "name": "ماروتا سيتي / بساتين الرازي وخلف الرازي",
    "governorate": "دمشق",
    "category": "regulation",
    "level": "banned",
    "lat": 33.495,
    "lng": 36.245,
    "radius": 900,
    "reason": "مرسوم 66: إخلاء وتنظيم على بساتين المزة وكفرسوسة، أسهم بدل ملكية وسكن بديل متأخر",
    "source": "المبادرة السورية للحقوق الأساسية — حق الملكية في سوريا الانتقالية",
    "sourceUrl": "https://thesifr.org/en/papers/the-right-to-property-in-transitional-syria-barriers-to-restoring-rights-and-a-proposal-for-a-national-program/",
    "polygon_geojson": {
      "type": "Polygon",
      "coordinates": [
        [
          [
            36.247398,
            33.4903024
          ],
          [
            36.2721189,
            33.4920628
          ],
          [
            36.2728388,
            33.4941403
          ],
          [
            36.2711158,
            33.4936956
          ],
          [
            36.2709318,
            33.4942506
          ],
          [
            36.2709936,
            33.5010484
          ],
          [
            36.2639426,
            33.5018711
          ],
          [
            36.2627736,
            33.5031443
          ],
          [
            36.2633814,
            33.5040572
          ],
          [
            36.2625394,
            33.5042335
          ],
          [
            36.2543514,
            33.4991696
          ],
          [
            36.2529569,
            33.4973666
          ],
          [
            36.2538899,
            33.4967622
          ],
          [
            36.2531309,
            33.4960545
          ],
          [
            36.2522339,
            33.4966362
          ],
          [
            36.247398,
            33.4903024
          ]
        ]
      ]
    },
    "boundary_source": "OpenStreetMap way/1074906549",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: تنفيذ المرسوم 66 عُلّق بدمشق تشرين الأول 2025 للمراجعة ولجنة رئاسية كانون الأول 2025 وقرارات تعويض أيار 2026، لكن المرسوم لم يُلغَ والبناء/التسويق مستمر والحقوق غير محسومة — يبقى محظوراً.",
    "status_source": "هيومن رايتس ووتش — إعادة الإعمار وحقوق الملكية 2026",
    "status_source_url": "https://www.hrw.org/node/394277/printable/print",
    "status_date": "2026-09-27"
  },
  {
    "id": "basilia",
    "name": "باسيليا سيتي / اللوان والقدم والعسالي",
    "governorate": "دمشق وريفها",
    "category": "regulation",
    "level": "banned",
    "lat": 33.462,
    "lng": 36.272,
    "radius": 1500,
    "reason": "مرسوم 66 المنطقة الثانية: مقاسم من المزة وكفرسوسة وقنوات بساتين وداريا والقدم",
    "source": "شام عقار — المناطق التنظيمية، المرسوم 66 والقانون 10",
    "sourceUrl": "https://shamaqar.net/articles/المناطق-التنظيمية-في-سوريا-المرسوم-66-والقانون-10",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: قيل لن يُطبق المرسوم 66 فيها حتى المراجعة، ثم «خطوات مدروسة» 2026 بلا موعد تسليم ولا إلغاء — يبقى محظوراً.",
    "status_source": "هيومن رايتس ووتش — إعادة الإعمار وحقوق الملكية 2026",
    "status_source_url": "https://www.hrw.org/node/394277/printable/print",
    "status_date": "2026-09-27"
  },
  {
    "id": "mazzeh86",
    "name": "مزة 86",
    "governorate": "دمشق",
    "category": "seizure",
    "level": "banned",
    "lat": 33.515,
    "lng": 36.222,
    "radius": 700,
    "reason": "نشأة عسكرية/عشوائية على أراض مختلطة الملكية لأهالي المزة ووزارات؛ محظورة عندنا احتياطاً لأكل الحقوق",
    "source": "كارنيغي — سياسة نزع الملكية",
    "sourceUrl": "https://nube.ceip.org/middle-east/diwan/2018/05/the-politics-of-dispossession",
    "polygon_geojson": {
      "type": "Polygon",
      "coordinates": [
        [
          [
            36.2293302,
            33.5048552
          ],
          [
            36.2332971,
            33.5047352
          ],
          [
            36.2367125,
            33.5025863
          ],
          [
            36.2402298,
            33.502387
          ],
          [
            36.2416703,
            33.5014789
          ],
          [
            36.2443532,
            33.50252
          ],
          [
            36.2435765,
            33.5014824
          ],
          [
            36.2453017,
            33.5014752
          ],
          [
            36.247602,
            33.502504
          ],
          [
            36.246263,
            33.5033074
          ],
          [
            36.2478548,
            33.5033287
          ],
          [
            36.2518478,
            33.5078807
          ],
          [
            36.2531772,
            33.5078127
          ],
          [
            36.2552925,
            33.5109952
          ],
          [
            36.2533417,
            33.5123165
          ],
          [
            36.2506124,
            33.5107702
          ],
          [
            36.2472597,
            33.5113005
          ],
          [
            36.244757,
            33.5095831
          ],
          [
            36.2432917,
            33.5095633
          ],
          [
            36.2421831,
            33.5111394
          ],
          [
            36.2436989,
            33.5136201
          ],
          [
            36.2438683,
            33.5155902
          ],
          [
            36.2391989,
            33.5163187
          ],
          [
            36.2362874,
            33.5138134
          ],
          [
            36.2370478,
            33.5106239
          ],
          [
            36.2364932,
            33.5089524
          ],
          [
            36.2293302,
            33.5048552
          ]
        ]
      ]
    },
    "boundary_source": "OpenStreetMap relation/13360458",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "ash-warwar",
    "name": "عش الورور / حي الحرية",
    "governorate": "دمشق",
    "category": "expropriation",
    "level": "banned",
    "lat": 33.545,
    "lng": 36.335,
    "radius": 500,
    "reason": "استملاك أراض لمشروع سكني ومنشآت عسكرية وتوطين عائلات وحدة عسكرية، ملكية متنازع عليها",
    "source": "مجلة الفراتس — صراع الملكيات المسلوبة",
    "sourceUrl": "https://alpheratzmag.com/reports/%d8%b5%d8%b1%d8%a7%d8%b9-%d8%a7%d9%84%d9%85%d9%84%d9%83%d9%8a%d8%a7%d8%aa-%d8%a7%d9%84%d9%85%d8%b3%d9%84%d9%88%d8%a8%d8%a9-%d9%81%d9%8a-%d8%b3%d9%88%d8%b1%d9%8a%d8%a7/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "sumariya",
    "name": "السومرية والزهريات / أراضي المعضمية (العقار 3603)",
    "governorate": "ريف دمشق",
    "category": "expropriation",
    "level": "banned",
    "lat": 33.5,
    "lng": 36.2,
    "radius": 1200,
    "reason": "العقار 3603 بنحو 993 دونماً من أهالي المعضمية: استملاكات متتالية منذ 1960 لم تُنفذ ولم يُدفع ثمنها، وبُنيت مساكن سرايا الدفاع والفرقة الرابعة",
    "source": "عنب بلدي عبر يلا سوريا نيوز",
    "sourceUrl": "https://yallasyrianews.com/a/48314",
    "restitution_status": "new_displacement",
    "status_after_fall": "بعد السقوط: إخلاءات جديدة موثقة صيف 2025 لسكان قالوا إنهم يحملون أوراق ملكية — يبقى محظوراً.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "masaken-barzeh",
    "name": "مساكن برزة",
    "governorate": "دمشق",
    "category": "expropriation",
    "level": "banned",
    "lat": 33.555,
    "lng": 36.32,
    "radius": 700,
    "reason": "قامت في السبعينيات على أراض زراعية لبرزة البلد استملكتها الدولة لمشروع سكني ومنشآت عسكرية؛ الأبنية نظامية والظلم في أصل الأرض",
    "source": "مجلة الفراتس — صراع الملكيات المسلوبة",
    "sourceUrl": "https://alpheratzmag.com/reports/%d8%b5%d8%b1%d8%a7%d8%b9-%d8%a7%d9%84%d9%85%d9%84%d9%83%d9%8a%d8%a7%d8%aa-%d8%a7%d9%84%d9%85%d8%b3%d9%84%d9%88%d8%a8%d8%a9-%d9%81%d9%8a-%d8%b3%d9%88%d8%b1%d9%8a%d8%a7/",
    "polygon_geojson": {
      "type": "Polygon",
      "coordinates": [
        [
          [
            36.3067668,
            33.5442904
          ],
          [
            36.3138713,
            33.545137
          ],
          [
            36.3182559,
            33.5424732
          ],
          [
            36.3219415,
            33.5427977
          ],
          [
            36.3237093,
            33.5421908
          ],
          [
            36.3257172,
            33.5423683
          ],
          [
            36.3259506,
            33.5458935
          ],
          [
            36.3092853,
            33.5465309
          ],
          [
            36.3070479,
            33.5455711
          ],
          [
            36.3067668,
            33.5442904
          ]
        ]
      ]
    },
    "boundary_source": "OpenStreetMap relation/13329939",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "dahiyat-qudsaya",
    "name": "ضاحية قدسيا E3 / أبيات هيلز",
    "governorate": "ريف دمشق",
    "category": "expropriation",
    "level": "banned",
    "lat": 33.545,
    "lng": 36.2,
    "radius": 900,
    "reason": "مشروع استثماري على أرض مستملكة منذ عقود بقانون 1983، واحتجاج الأهالي مطالبين بالإلغاء أو تعويض عادل",
    "source": "Levant24",
    "sourceUrl": "https://levant24.com/ar/article/skan-qdsya-yatrdwn-ala-mshrway-kabyat-hylz-wsham-fyw",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "qaboun-industrial",
    "name": "القابون الصناعية / مدخل دمشق الشمالي",
    "governorate": "دمشق",
    "category": "regulation",
    "level": "banned",
    "lat": 33.545,
    "lng": 36.358,
    "radius": 800,
    "reason": "مرسوم 237 واستملاكات مدخل دمشق الشمالي بحسب قائمتنا المدروسة",
    "source": "Mercy Corps — انتهاكات السكن والأرض والملكية",
    "sourceUrl": "https://ca-syr.org/report/housing-land-and-property-violations",
    "restitution_status": "in_progress",
    "status_after_fall": "بعد السقوط: عرض «بوابة دمشق» كانون الأول 2026 متنازع عليه واعتراضات مالكين، بلا عقد ولا موافقة نهائية — الحقوق غير مستردة.",
    "status_source": "الجمهورية — بوابة دمشق جوبر والقابون",
    "status_source_url": "https://aljumhuriya.net/en/2026/12/29/damascus-gate-after-a-year-of-negotiations-with-unknown-parties/",
    "status_date": "2026-12-29"
  },
  {
    "id": "jobar-projects",
    "name": "مشاريع جوبر التنظيمية / مخطط 106",
    "governorate": "دمشق",
    "category": "regulation",
    "level": "banned",
    "lat": 33.525,
    "lng": 36.345,
    "radius": 800,
    "reason": "مشاريع تنظيمية بعد تهجير وهدم، إعلان قانون 10 ومشاريع متنازع عليها",
    "source": "HLRN — إعلان مناطق إعادة التطوير",
    "sourceUrl": "https://www.hlrn.org/activitydetails.php?id=pmllYw==",
    "restitution_status": "in_progress",
    "status_after_fall": "بعد السقوط: عرض «بوابة دمشق» كانون الأول 2026 متنازع عليه واعتراضات مالكين، بلا عقد ولا موافقة نهائية — الحقوق غير مستردة.",
    "status_source": "الجمهورية — بوابة دمشق جوبر والقابون",
    "status_source_url": "https://aljumhuriya.net/en/2026/12/29/damascus-gate-after-a-year-of-negotiations-with-unknown-parties/",
    "status_date": "2026-12-29"
  },
  {
    "id": "fijeh",
    "name": "عين الفيجة وبسيمة وعين الخضراء / حرم نبع الفيجة",
    "governorate": "ريف دمشق",
    "category": "expropriation",
    "level": "banned",
    "lat": 33.61,
    "lng": 36.165,
    "radius": 2500,
    "reason": "منع عودة ونهب وهدم في وادي بردى، ثم قانون 1/2018 لاستملاك عقارات حرم نبع الفيجة بلا آلية تعويض واضحة",
    "source": "سوريون من أجل الحقيقة والعدالة STJ",
    "sourceUrl": "https://stj-sy.org/ar/%D9%88%D8%A7%D8%AF%D9%8A-%D8%A8%D8%B1%D8%AF%D9%89-%D8%AA%D8%B1%D8%B3%D9%8A%D8%AE-%D9%85%D9%86%D8%B9-%D8%B9%D9%88%D8%AF%D8%A9-%D8%A7%D9%84%D8%B3%D9%83%D8%A7%D9%86-%D9%88%D9%85%D8%B5%D8%A7%D8%AF%D8%B1/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "dahiyat-sham",
    "name": "ضاحية الشام بين التل وحرستا",
    "governorate": "ريف دمشق",
    "category": "expropriation",
    "level": "banned",
    "lat": 33.56,
    "lng": 36.335,
    "radius": 1800,
    "reason": "نحو 250 هكتاراً استُملكت منذ الثمانينيات وبُنيت مساكن، ونزاع تعويض مستمر لأهالي التل وحرستا",
    "source": "Verify-Sy",
    "sourceUrl": "https://www.verify-sy.com/ar/report/damascus-land-expropriation",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "qura-asad",
    "name": "قرى الأسد ووادي المشاريع (احترازي)",
    "governorate": "ريف دمشق",
    "category": "seizure",
    "level": "banned",
    "lat": 33.618,
    "lng": 36.288,
    "radius": 900,
    "reason": "قرى الأسد تجمع قصور حاشية الأسد وضباطه، ووادي المشاريع سكن عشوائي غير مرخص بجانب مشروع دمر؛ لا دليل محدد على استملاك أرض قرى الأسد بعينها، محظورة احترازياً",
    "source": "الشرق الأوسط عبر نبض؛ السفير",
    "sourceUrl": "https://archive.assafir.com/ssr/10798598.html",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "review-1",
    "name": "التضامن",
    "governorate": "دمشق وريفها",
    "category": "displacement",
    "level": "review",
    "lat": 33.48,
    "lng": 36.315,
    "radius": 700,
    "reason": "حي عشوائي أصلاً، منع عودة وختم منازل بالشمع الأحمر بعد تهجير 2018 وهدم عقابي موثق بالأقمار 2012-2013",
    "source": "سوريون من أجل الحقيقة والعدالة STJ",
    "sourceUrl": "https://stj-sy.org/ar/941/",
    "restitution_status": "partially_restored",
    "status_after_fall": "بعد السقوط: عودة وترميم ذاتي و27 أسرة عادت لمنازل مرممة بالتضامن/الحجر الأسود 2026، لكن تراخيص ومشاريع كبرى بلا شروط تعويض منشورة — يبقى مشبوهاً بقرار مصطفى.",
    "status_source": "هيومن رايتس ووتش — إعادة الإعمار وحقوق الملكية 2026",
    "status_source_url": "https://www.hrw.org/node/394277/printable/print",
    "status_date": "2026-09-27"
  },
  {
    "id": "review-2",
    "name": "الحجر الأسود",
    "governorate": "دمشق وريفها",
    "category": "displacement",
    "level": "review",
    "lat": 33.455,
    "lng": 36.305,
    "radius": 700,
    "reason": "بناء مخالف واسع ومنع عودة السكان بعد 2018 ضمن جنوب دمشق",
    "source": "سوريون من أجل الحقيقة والعدالة STJ",
    "sourceUrl": "https://stj-sy.org/ar/941/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: عودة عامة متفاوتة في سوريا، لكن لا دليل خاصاً موثقاً باسترداد حقوق هذه المنطقة كاملة؛ يبقى التحقق حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "review-3",
    "name": "مخيم اليرموك",
    "governorate": "دمشق وريفها",
    "category": "regulation",
    "level": "review",
    "lat": 33.475,
    "lng": 36.31,
    "radius": 700,
    "reason": "تهجير كامل ومخطط تنظيمي 2020 كاد يجرّد السكان من حقوقهم العينية، وشروط عودة تعجيزية، والملكية أصلاً غير طابو غالباً",
    "source": "مركز العودة الفلسطيني",
    "sourceUrl": "https://prc.org.uk/ar/news/3188/الشروط-التعجيزية-تعرقل-عودة-لاجئي-اليرموك-إلى-مخيمهم",
    "restitution_status": "partially_restored",
    "status_after_fall": "بعد السقوط: عودة واسعة لليَرمُوك (نحو 45 ألفاً 2025-26) مع دمار وخدمات منهارة؛ العودة لا تعني تسوية كل الملكيات.",
    "status_source": "الأونروا — مخيم اليرموك 2025",
    "status_source_url": "https://www.unrwa.org/sites/default/files/yarmouk_camp_profile_2025.pdf",
    "status_date": "2025-04"
  },
  {
    "id": "review-4",
    "name": "داريا",
    "governorate": "دمشق وريفها",
    "category": "displacement",
    "level": "review",
    "lat": 33.455,
    "lng": 36.245,
    "radius": 700,
    "reason": "تهجير 2016 ومنع عودة شامل وتخصيص أجزاء لإعادة الإعمار بقانون 10 ومرسوم 66",
    "source": "هيومن رايتس ووتش",
    "sourceUrl": "https://www.hrw.org/ar/news/2018/10/16/323347",
    "restitution_status": "partially_restored",
    "status_after_fall": "بعد السقوط: عودة جزئية موثقة ومشروع خليج داريا مقترح 2026 بحصص متنازع عليها وموافقة مالكين غير محسومة — تبقى مشبوهة بقرار مصطفى.",
    "status_source": "هيومن رايتس ووتش — إعادة الإعمار وحقوق الملكية 2026",
    "status_source_url": "https://www.hrw.org/node/394277/printable/print",
    "status_date": "2026-09-27"
  },
  {
    "id": "review-5",
    "name": "جوبر",
    "governorate": "دمشق وريفها",
    "category": "regulation",
    "level": "review",
    "lat": 33.525,
    "lng": 36.34,
    "radius": 700,
    "reason": "تدمير شبه كامل ومنع إعادة بناء وخطط إعادة إعمار بتعويض جزئي نحو 50% تهدد بفقدان الملكية",
    "source": "يلا سوريا نيوز — تحقيق",
    "sourceUrl": "https://yallasyrianews.com/a/111928",
    "restitution_status": "in_progress",
    "status_after_fall": "بعد السقوط: عودة وإزالة أنقاض ذاتية وعرض بوابة دمشق 2026 متنازع عليه؛ لا تسوية حقوق نهائية.",
    "status_source": "الجمهورية — بوابة دمشق جوبر والقابون",
    "status_source_url": "https://aljumhuriya.net/en/2026/12/29/damascus-gate-after-a-year-of-negotiations-with-unknown-parties/",
    "status_date": "2026-12-29"
  },
  {
    "id": "review-6",
    "name": "القابون السكني",
    "governorate": "دمشق وريفها",
    "category": "regulation",
    "level": "review",
    "lat": 33.54,
    "lng": 36.35,
    "radius": 700,
    "reason": "هدم واسع بعد انتهاء القتال 2017 موثق بصور أقمار، ومنع عودة، وتنظيم بقانون 10",
    "source": "هيومن رايتس ووتش",
    "sourceUrl": "https://www.hrw.org/ar/news/2018/10/16/323347",
    "restitution_status": "in_progress",
    "status_after_fall": "بعد السقوط: عودة وإزالة أنقاض ذاتية وعرض بوابة دمشق 2026 متنازع عليه؛ لا تسوية حقوق نهائية.",
    "status_source": "الجمهورية — بوابة دمشق جوبر والقابون",
    "status_source_url": "https://aljumhuriya.net/en/2026/12/29/damascus-gate-after-a-year-of-negotiations-with-unknown-parties/",
    "status_date": "2026-12-29"
  },
  {
    "id": "review-7",
    "name": "برزة البلد",
    "governorate": "دمشق وريفها",
    "category": "expropriation",
    "level": "review",
    "lat": 33.55,
    "lng": 36.325,
    "radius": 700,
    "reason": "استملاك أكثر من نصف مساحتها العقارية تاريخياً ثم تهجير 2017 وبناء مخالف للعائدين يواجه الهدم؛ النواة القديمة ملكيات أهلية أصلية",
    "source": "سوريا اليوم 24",
    "sourceUrl": "https://www.syria-today.org/%d8%ac%d8%b1%d8%a7%d9%81%d8%a7%d8%aa-%d8%a8%d8%b1%d8%b2%d8%a9-%d8%aa%d8%b4%d8%b9%d9%84-%d8%a7%d9%84%d8%a7%d8%ad%d8%aa%d8%ac%d8%a7%d8%ac%d8%a7%d8%aa-%d9%87%d9%84-%d9%8a%d9%83%d9%88%d9%86-%d8%a7%d9%84/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "review-8",
    "name": "حرستا",
    "governorate": "دمشق وريفها",
    "category": "seizure",
    "level": "review",
    "lat": 33.575,
    "lng": 36.37,
    "radius": 700,
    "reason": "تهجير 2018 واستيلاء أمني على منازل وحجز احتياطي، وإخلاءات متنازع عليها في مساكن الشرطة/ضاحية الأسد؛ المرصد السوري مصدر وحيد/أساسي بلا تأكيد مستقل — ثقة منخفضة، لا يُعتمد وحده للحظر",
    "source": "المرصد السوري عبر Eurasia",
    "sourceUrl": "https://www.eurasia.ro/2021/02/21/cities-and-towns-of-eastern-ghouta-iranians-expand-their-influence-purchasing-real-estate-and-regime-confiscates-hundreds-of-properties-by-provisional-seizure-decision/",
    "confidence": "low",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "review-9",
    "name": "عربين",
    "governorate": "دمشق وريفها",
    "category": "seizure",
    "level": "review",
    "lat": 33.52,
    "lng": 36.375,
    "radius": 700,
    "reason": "تهجير 2018 واستيلاء ميليشيات على عقارات المهجرين وحجز احتياطي",
    "source": "أنباء سوريا نقلاً عن الشبكة السورية",
    "sourceUrl": "https://syria-press.com/%d8%a8%d8%ab%d9%84%d8%a7%d8%ab%d8%a9-%d8%a3%d8%b3%d8%a7%d9%84%d9%8a%d8%a8-%d9%86%d8%b8%d8%a7%d9%85-%d8%a7%d9%84%d8%a3%d8%b3%d8%af-%d9%8a%d8%b3%d8%aa%d9%88%d9%84%d9%8a-%d8%b9%d9%84%d9%89-%d8%b9%d9%82/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "review-10",
    "name": "زملكا",
    "governorate": "دمشق وريفها",
    "category": "seizure",
    "level": "review",
    "lat": 33.52,
    "lng": 36.36,
    "radius": 700,
    "reason": "استيلاء أمني مكثف على منازل المهجرين لقربها من دمشق وحجز احتياطي",
    "source": "أنباء سوريا نقلاً عن الشبكة السورية",
    "sourceUrl": "https://syria-press.com/%d8%a8%d8%ab%d9%84%d8%a7%d8%ab%d8%a9-%d8%a3%d8%b3%d8%a7%d9%84%d9%8a%d8%a8-%d9%86%d8%b8%d8%a7%d9%85-%d8%a7%d9%84%d8%a3%d8%b3%d8%af-%d9%8a%d8%b3%d8%aa%d9%88%d9%84%d9%8a-%d8%b9%d9%84%d9%89-%d8%b9%d9%82/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "review-11",
    "name": "عين ترما",
    "governorate": "دمشق وريفها",
    "category": "seizure",
    "level": "review",
    "lat": 33.515,
    "lng": 36.36,
    "radius": 700,
    "reason": "استيلاء ضباط الحرس الجمهوري على منازل مهجرين وإخلاء عائلات وحجز احتياطي",
    "source": "أنباء سوريا نقلاً عن الشبكة السورية",
    "sourceUrl": "https://syria-press.com/%d8%a8%d8%ab%d9%84%d8%a7%d8%ab%d8%a9-%d8%a3%d8%b3%d8%a7%d9%84%d9%8a%d8%a8-%d9%86%d8%b8%d8%a7%d9%85-%d8%a7%d9%84%d8%a3%d8%b3%d8%af-%d9%8a%d8%b3%d8%aa%d9%88%d9%84%d9%89-%d8%b9%d9%84%d9%89-%d8%b9%d9%82/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "review-12",
    "name": "حزة",
    "governorate": "دمشق وريفها",
    "category": "seizure",
    "level": "review",
    "lat": 33.515,
    "lng": 36.39,
    "radius": 700,
    "reason": "تهجير ضمن اتفاق 2018 وحجز/استملاك أمني لنحو 48 منزلاً ومحلاً وأراض زراعية مع عين ترما وزملكا وعربين",
    "source": "مركز عدل لحقوق الإنسان",
    "sourceUrl": "https://adelhr.org/portal/date/2021/07/page/15",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "review-13",
    "name": "كفر بطنا",
    "governorate": "دمشق وريفها",
    "category": "seizure",
    "level": "review",
    "lat": 33.51,
    "lng": 36.38,
    "radius": 700,
    "reason": "حجز احتياطي واستيلاء أمني على منازل ومحال 2020-2021 وتوطين ضباط في بيوت مهجرين",
    "source": "مركز عدل لحقوق الإنسان",
    "sourceUrl": "https://adelhr.org/portal/date/2021/07/page/15",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "review-14",
    "name": "المليحة",
    "governorate": "دمشق وريفها",
    "category": "seizure",
    "level": "review",
    "lat": 33.495,
    "lng": 36.395,
    "radius": 700,
    "reason": "حجز احتياطي على منازل ومحال وتوطين عائلات ضباط في عقارات مهجرين؛ المرصد السوري مصدر وحيد/أساسي بلا تأكيد مستقل — ثقة منخفضة، لا يُعتمد وحده للحظر",
    "source": "المرصد السوري عبر Eurasia",
    "sourceUrl": "https://www.eurasia.ro/2021/02/21/cities-and-towns-of-eastern-ghouta-iranians-expand-their-influence-purchasing-real-estate-and-regime-confiscates-hundreds-of-properties-by-provisional-seizure-decision/",
    "confidence": "low",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "review-15",
    "name": "دوما",
    "governorate": "دمشق وريفها",
    "category": "seizure",
    "level": "review",
    "lat": 33.575,
    "lng": 36.405,
    "radius": 700,
    "reason": "تهجير 2018 وحجز أكثر من 100 منزل ومزرعة ومحل بقرار حجز احتياطي؛ المرصد السوري مصدر وحيد/أساسي بلا تأكيد مستقل — ثقة منخفضة، لا يُعتمد وحده للحظر",
    "source": "المرصد السوري عبر Eurasia",
    "sourceUrl": "https://www.eurasia.ro/2021/02/21/cities-and-towns-of-eastern-ghouta-iranians-expand-their-influence-purchasing-real-estate-and-regime-confiscates-hundreds-of-properties-by-provisional-seizure-decision/",
    "confidence": "low",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "review-16",
    "name": "السيدة زينب",
    "governorate": "دمشق وريفها",
    "category": "seizure",
    "level": "review",
    "lat": 33.44,
    "lng": 36.335,
    "radius": 700,
    "reason": "تهجير أصليين واستيلاء ميليشيات إيرانية على أملاكهم وبيع قسري وتغيير ديموغرافي واسع، ومنه حجيرة",
    "source": "الشرق الأوسط عبر نبض",
    "sourceUrl": "https://nabdapp.com/t/166081622",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "review-17",
    "name": "ببيلا",
    "governorate": "دمشق وريفها",
    "category": "seizure",
    "level": "review",
    "lat": 33.47,
    "lng": 36.325,
    "radius": 700,
    "reason": "استيلاء أمني على منازل مهجرين 2019 وحجز احتياطي نحو 50 عقاراً مع يلدا وبيت سحم؛ بقي أغلب الأصليين والدمار أقل؛ المرصد السوري مصدر وحيد/أساسي بلا تأكيد مستقل — ثقة منخفضة، لا يُعتمد وحده للحظر",
    "source": "المرصد السوري",
    "sourceUrl": "https://www.syriahr.com/en/136009/",
    "confidence": "low",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "review-18",
    "name": "يلدا",
    "governorate": "دمشق وريفها",
    "category": "seizure",
    "level": "review",
    "lat": 33.465,
    "lng": 36.32,
    "radius": 700,
    "reason": "استيلاء أمني على منازل مهجرين وحجز احتياطي بعد تهجير 2018؛ المرصد السوري مصدر وحيد/أساسي بلا تأكيد مستقل — ثقة منخفضة، لا يُعتمد وحده للحظر",
    "source": "المرصد السوري",
    "sourceUrl": "https://www.syriahr.com/en/136009/",
    "confidence": "low",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "review-19",
    "name": "بيت سحم",
    "governorate": "دمشق وريفها",
    "category": "seizure",
    "level": "review",
    "lat": 33.455,
    "lng": 36.33,
    "radius": 700,
    "reason": "استيلاء أمني على منازل مهجرين وحجز احتياطي بعد تهجير 2018؛ المرصد السوري مصدر وحيد/أساسي بلا تأكيد مستقل — ثقة منخفضة، لا يُعتمد وحده للحظر",
    "source": "المرصد السوري",
    "sourceUrl": "https://www.syriahr.com/en/136009/",
    "confidence": "low",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "review-20",
    "name": "سيدي مقداد",
    "governorate": "دمشق وريفها",
    "category": "mixed",
    "level": "review",
    "lat": 33.465,
    "lng": 36.345,
    "radius": 700,
    "reason": "حي مدمر جزئياً بجنوب دمشق ضمن نطاق تهجير ببيلا؛ لا مصدر ملكية محدد وُجد، غير مؤكد",
    "source": "الاتحاد الأوروبي — ورشة عودة الأهالي 2018",
    "sourceUrl": "https://www.eeas.europa.eu/sites/default/files/dm_wd_lhly_-_mhdr_lwrsh_lwl_-20_0.docx",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا دليل خاصاً موثقاً بتسوية شاملة؛ تبقى مراجعة أصل الملكية حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "review-21",
    "name": "حي الزهور",
    "governorate": "دمشق وريفها",
    "category": "mixed",
    "level": "review",
    "lat": 33.49,
    "lng": 36.32,
    "radius": 700,
    "reason": "منطقة عشوائية رسمياً تسعى المحافظة لتحويلها لمنطقة مخدّمة منظمة",
    "source": "صحيفة الحرية",
    "sourceUrl": "https://alhurriyah.sy/%d8%ad%d9%8a-%d8%a7%d9%84%d8%b2%d9%87%d9%88%d8%b1/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا دليل خاصاً موثقاً بتسوية شاملة؛ تبقى مراجعة أصل الملكية حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "review-22",
    "name": "دف الشوك",
    "governorate": "دمشق وريفها",
    "category": "mixed",
    "level": "review",
    "lat": 33.485,
    "lng": 36.305,
    "radius": 700,
    "reason": "سكن عشوائي نشأ على بساتين بيعت خوفاً من الاستملاك وبناء مخالف متعدد الطوابق",
    "source": "دراسة Sustainable Buildings 2024",
    "sourceUrl": "https://www.sustainable-buildings-journal.org/articles/sbuild/full_html/2024/01/sbuild20230006/sbuild20230006.html",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا دليل خاصاً موثقاً بتسوية شاملة؛ تبقى مراجعة أصل الملكية حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "review-23",
    "name": "الزاهرة",
    "governorate": "دمشق وريفها",
    "category": "mixed",
    "level": "review",
    "lat": 33.495,
    "lng": 36.305,
    "radius": 700,
    "reason": "الزاهرة الجديدة مصنفة منطقة عشوائية ضمن مخططات تنظيم العشوائيات؛ القديمة أنظم منها",
    "source": "دراسة Sustainable Buildings 2024",
    "sourceUrl": "https://www.sustainable-buildings-journal.org/articles/sbuild/full_html/2024/01/sbuild20230006/sbuild20230006.html",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا دليل خاصاً موثقاً بتسوية شاملة؛ تبقى مراجعة أصل الملكية حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "review-24",
    "name": "الدويلعة",
    "governorate": "دمشق وريفها",
    "category": "mixed",
    "level": "review",
    "lat": 33.505,
    "lng": 36.325,
    "radius": 700,
    "reason": "مصنفة منطقة عشوائية/مخالفات بانتظار التنظيم، وأجزاء منها منظمة نسبياً",
    "source": "دراسة Sustainable Buildings 2024",
    "sourceUrl": "https://www.sustainable-buildings-journal.org/articles/sbuild/full_html/2024/01/sbuild20230006/sbuild20230006.html",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا دليل خاصاً موثقاً بتسوية شاملة؛ تبقى مراجعة أصل الملكية حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "review-25",
    "name": "الحسينية",
    "governorate": "دمشق وريفها",
    "category": "mixed",
    "level": "review",
    "lat": 33.42,
    "lng": 36.335,
    "radius": 700,
    "reason": "تجمع فلسطيني ونازحي جولان أُنشئ 1982 بعد هدم بيوت على طريق المطار، ملكيات غير طابو غالباً",
    "source": "موسوعة المخيمات الفلسطينية",
    "sourceUrl": "https://mokhayyam.com/ar/article/222",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا دليل خاصاً موثقاً بتسوية شاملة؛ تبقى مراجعة أصل الملكية حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "review-26",
    "name": "نجها",
    "governorate": "دمشق وريفها",
    "category": "mixed",
    "level": "review",
    "lat": 33.4,
    "lng": 36.32,
    "radius": 700,
    "reason": "مساكن ومعسكر أمن دولة، إسكان أمني على أرض دولة/مستملكة غالباً؛ لا مصدر عن أصل الأرض تحديداً، غير مؤكد",
    "source": "الذاكرة السورية",
    "sourceUrl": "https://syrianmemory.org/archive/entities/5d5547f3d6e9dd000177e351",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا دليل خاصاً موثقاً بتسوية شاملة؛ تبقى مراجعة أصل الملكية حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "review-27",
    "name": "مشروع دمر",
    "governorate": "دمشق وريفها",
    "category": "expropriation",
    "level": "review",
    "lat": 33.545,
    "lng": 36.215,
    "radius": 700,
    "reason": "ضاحية مخططة نظيفة عمرانياً عموماً، لكن أرضها استُملكت بمرسوم جمهوري بتعويض زهيد/غير موثق الوصول، وفيها إسكان عسكري",
    "source": "مذكرات مهندس مشروع ضاحية دمر؛ New Lines",
    "sourceUrl": "https://archive.org/stream/150705_20150729/%D8%B9%D8%B1%D8%B6%20%D9%88%D9%85%D9%8F%D8%B0%D9%83%D8%B1%D8%A7%D8%AA%20%D8%A8%D9%86%D8%A7%D8%A1%20%D9%85%D8%B4%D8%B1%D9%88%D8%B9%20%D8%B6%D8%A7%D8%AD%D9%8A%D8%A9%20%D8%AF%D9%85%D8%B1_150705_djvu.txt",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "review-28",
    "name": "دمر البلد",
    "governorate": "دمشق وريفها",
    "category": "mixed",
    "level": "review",
    "lat": 33.535,
    "lng": 36.23,
    "radius": 700,
    "reason": "بلدة قديمة على بردى بنسيج وبناء مختلفين عن المشروع؛ لا دليل ظلم محدد وُجد، غير مؤكدة ولا تُعمَّم عليها استملاكات المشروع",
    "source": "شام عقار — دليل مشروع دمر",
    "sourceUrl": "https://shamaqar.net/articles/%D8%AF%D9%84%D9%8A%D9%84-%D9%85%D8%B4%D8%B1%D9%88%D8%B9-%D8%AF%D9%85%D8%B1-%D8%A7%D9%84%D8%B4%D8%A7%D9%85-%D8%A7%D9%84%D8%AC%D8%AF%D9%8A%D8%AF%D8%A9",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا دليل خاصاً موثقاً بتسوية شاملة؛ تبقى مراجعة أصل الملكية حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "review-29",
    "name": "الهامة",
    "governorate": "دمشق وريفها",
    "category": "displacement",
    "level": "review",
    "lat": 33.555,
    "lng": 36.25,
    "radius": 700,
    "reason": "حصار وقصف وتهجير نحو ألفي شخص 2016، وأراض زراعية مستملكة لمركز البحوث/الجيش بجوارها",
    "source": "المؤتمر الوطني السوري",
    "sourceUrl": "https://syrian.host/2021/11/24/%d8%ac%d8%b1%d9%8a%d9%85%d8%a9-%d8%a7%d9%84%d8%aa%d9%87%d8%ac%d9%8a%d8%b1-%d8%a7%d9%84%d9%82%d8%b3%d8%b1%d9%8a-%d9%81%d9%8a-%d8%b3%d9%88%d8%b1%d9%8a%d8%a7-%d9%85%d9%86-%d9%88%d8%ab%d8%a7%d8%a6%d9%82/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: عودة عامة متفاوتة في سوريا، لكن لا دليل خاصاً موثقاً باسترداد حقوق هذه المنطقة كاملة؛ يبقى التحقق حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "review-30",
    "name": "قدسيا البلد",
    "governorate": "دمشق وريفها",
    "category": "expropriation",
    "level": "review",
    "lat": 33.535,
    "lng": 36.215,
    "radius": 700,
    "reason": "تهجير 2016 مع الهامة، وأراضي قدسيا المستملكة تُبنى عليها مشاريع شام فيو/أبيات هيلز وسط احتجاج المالكين؛ الاحتجاج على أرض الضاحية أساساً لا نواة البلد",
    "source": "سوريا الغد",
    "sourceUrl": "https://www.souriaalghad.com/qudsaya-land-expropriation/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "review-31",
    "name": "التل",
    "governorate": "دمشق وريفها",
    "category": "expropriation",
    "level": "review",
    "lat": 33.6,
    "lng": 36.31,
    "radius": 700,
    "reason": "استملاكات واسعة بضاحية الشام ومحيطها بلا تعويض عادل وتهجير 2016",
    "source": "تيار المستقبل السوري — دراسة",
    "sourceUrl": "https://sfuturem.org/2025/10/the-crisis-of-expropriations-of-the-hills-to-real-estate-justice-in-syria/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "review-32",
    "name": "المعضمية",
    "governorate": "دمشق وريفها",
    "category": "expropriation",
    "level": "review",
    "lat": 33.475,
    "lng": 36.195,
    "radius": 700,
    "reason": "استملاكات متتالية منذ 1960 (السومرية عقار 3603، 993 دونماً، بلا دفع) وتهجير 2016 ومشاريع على أرض مستملكة",
    "source": "عنب بلدي عبر يلا سوريا",
    "sourceUrl": "https://yallasyrianews.com/a/48314",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "review-33",
    "name": "المزة النظامية",
    "governorate": "دمشق وريفها",
    "category": "mixed",
    "level": "review",
    "lat": 33.505,
    "lng": 36.25,
    "radius": 700,
    "reason": "أحياء منظمة نظيفة عموماً إن فُصلت عن بساتين الرازي/ماروتا والمزة 86؛ الظلم محصور بتلك لا بها",
    "source": "eSyria — المزة",
    "sourceUrl": "https://www.esyria.sy/2011/09/%D8%A7%D9%84%D9%85%D8%B2%D8%A9-%D8%A8%D8%B3%D8%A7%D8%AA%D9%8A%D9%86-%D8%A7%D9%84%D8%B5%D8%A8%D8%A7%D8%B1-%D8%AA%D8%AD%D8%AA%D8%B6%D9%86-%D8%AF%D9%85%D8%B4%D9%82-%D8%A7%D9%84%D8%AC%D8%AF%D9%8A%D8%AF%D8%A9",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا دليل خاصاً موثقاً بتسوية شاملة؛ تبقى مراجعة أصل الملكية حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "review-34",
    "name": "كفرسوسة البلد",
    "governorate": "دمشق وريفها",
    "category": "regulation",
    "level": "review",
    "lat": 33.5,
    "lng": 36.27,
    "radius": 700,
    "reason": "أجزاء واسعة من كفرسوسة دخلت منطقتي مرسوم 66 (ماروتا/باسيليا) وهُدمت وحُوّلت الملكية لأسهم؛ نواة البلد خارج التنظيم أنظف",
    "source": "العربي الجديد",
    "sourceUrl": "https://www.aajeg.com/opinion/%D8%A7%D9%84%D8%AA%D8%B7%D9%88%D9%8A%D8%B1-%D8%A7%D9%84%D8%B9%D9%82%D8%A7%D8%B1%D9%8A-%D9%81%D9%8A-%D8%B3%D9%88%D8%B1%D9%8A%D8%A7-%D8%A8%D9%84%D8%A7-%D9%85%D8%B4%D8%A7%D8%B1%D9%83%D8%A9-%D8%B4%D9%88%D8%B9%D8%A8%D9%8A%D8%A9",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: المرسوم 66 والقانون 10 لم يُلغيا؛ تعليق/مراجعة جزئية بلا تسوية حقوق نهائية، فالحقوق غير مستردة.",
    "status_source": "هيومن رايتس ووتش — إعادة الإعمار وحقوق الملكية 2026",
    "status_source_url": "https://www.hrw.org/node/394277/printable/print",
    "status_date": "2026-09-27"
  },
  {
    "id": "review-35",
    "name": "الشاغور",
    "governorate": "دمشق وريفها",
    "category": "mixed",
    "level": "review",
    "lat": 33.5,
    "lng": 36.31,
    "radius": 700,
    "reason": "حي قديم منظم قريب من النظيف؛ مخالفات أزالتها المحافظة بعد 2024 دون دليل ظلم تاريخي واسع",
    "source": "سانا عبر عربية نيوز",
    "sourceUrl": "https://www.arabkhabar.com/tag/2/إزالة-مخالفات",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا دليل خاصاً موثقاً بتسوية شاملة؛ تبقى مراجعة أصل الملكية حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "review-36",
    "name": "ركن الدين",
    "governorate": "دمشق وريفها",
    "category": "mixed",
    "level": "review",
    "lat": 33.535,
    "lng": 36.295,
    "radius": 700,
    "reason": "أجزاؤه العليا على سفوح قاسيون سكن عشوائي غير مرخص، وأسفله منظم",
    "source": "دراسة Sustainable Buildings 2024",
    "sourceUrl": "https://www.sustainable-buildings-journal.org/articles/sbuild/full_html/2024/01/sbuild20230006/sbuild20230006.html",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا دليل خاصاً موثقاً بتسوية شاملة؛ تبقى مراجعة أصل الملكية حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "review-37",
    "name": "يعفور",
    "governorate": "دمشق وريفها",
    "category": "expropriation",
    "level": "review",
    "lat": 33.51,
    "lng": 36.145,
    "radius": 700,
    "reason": "نحو 15 ألف دونم استُملكت بمرسومي 2075/1975 و167/1976 في الصبورة ويعفور والمعضمية بتعويض زهيد، وفيلات حاشية الأسد",
    "source": "New Lines Magazine",
    "sourceUrl": "https://drss.io/reader/npub10m35x906zjqeg2xgpj7a4q46g3wetkaj9glntw5wxegrt7w45djqhc9n2e/cc08afae3f38f3741fbf5626d5db07af9851de9a466ab217d90ed4a5256ee764",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "review-38",
    "name": "الزبداني",
    "governorate": "دمشق وريفها",
    "category": "seizure",
    "level": "review",
    "lat": 33.725,
    "lng": 36.1,
    "radius": 700,
    "reason": "حصار وتهجير باتفاق البلدات الأربع 2017 ومصادرة تعسفية لأملاك المعتقلين/المطلوبين، وشراء ميليشيات إيرانية أكثر من 600 قطعة أرض منذ 2021",
    "source": "STJ؛ المرصد السوري",
    "sourceUrl": "https://stj-sy.org/en/syria-role-of-international-agreements-in-forced-displacement-2/",
    "confidence": "medium",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "review-39",
    "name": "مضايا",
    "governorate": "دمشق وريفها",
    "category": "displacement",
    "level": "review",
    "lat": 33.69,
    "lng": 36.1,
    "radius": 700,
    "reason": "حصار وتجويع وتهجير باتفاق البلدات الأربع ومصادرة أملاك",
    "source": "STJ",
    "sourceUrl": "https://stj-sy.org/en/syria-role-of-international-agreements-in-forced-displacement-2/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: عودة عامة متفاوتة في سوريا، لكن لا دليل خاصاً موثقاً باسترداد حقوق هذه المنطقة كاملة؛ يبقى التحقق حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "review-40",
    "name": "بلودان",
    "governorate": "دمشق وريفها",
    "category": "seizure",
    "level": "review",
    "lat": 33.735,
    "lng": 36.125,
    "radius": 700,
    "reason": "مصادرة شقق وفيلات واستيطان ميليشيات إيرانية وشراء أراض لتغيير ديموغرافي؛ البلدة نفسها لم تُهجَّر كالزبداني؛ المرصد السوري مصدر وحيد/أساسي بلا تأكيد مستقل — ثقة منخفضة، لا يُعتمد وحده للحظر",
    "source": "المرصد السوري عبر صحيفة العرب",
    "sourceUrl": "https://alarab.co.uk/%D9%85%D9%8A%D9%84%D9%8A%D8%B4%D9%8A%D8%A7%D8%AA-%D8%A5%D9%8A%D8%B1%D8%A7%D9%86%D9%8A%D8%A9-%D8%B3%D8%B1%D8%B9-%D9%88%D8%AA%D9%8A%D8%B1%D8%A9-%D8%B4%D8%B1%D8%A7%D8%A1-%D8%A7%D9%84%D8%A3%D8%B1%D8%A7%D8%B6%D9%8A-%D8%B9%D9%84%D9%89-%D8%A7%D9%84%D8%AD%D8%AF%D9%88%D8%AF-%D8%A7%D9%84%D8%B3%D9%88%D8%B1%D9%8A%D8%A9-%D8%A7%D9%84%D9%84%D8%A8%D9%86%D8%A7%D9%86%D9%8A%D8%A9",
    "confidence": "low",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "review-41",
    "name": "رنكوس",
    "governorate": "دمشق وريفها",
    "category": "seizure",
    "level": "review",
    "lat": 33.775,
    "lng": 36.36,
    "radius": 700,
    "reason": "منع المزارعين من سهلهم 2014-2017 وتجريف/تحطيب 80% من المزارع وتفجير بيوت وردم آبار؛ الظلم زراعي ومنع وصول أكثر منه نقل ملكية",
    "source": "فوكس حلب",
    "sourceUrl": "https://focusaleppo.com/2021/04/05/تحطيب-مستمر-لمزارع-رنكوس-برعاية-النظا/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "review-42",
    "name": "جديدة الشيباني/الوادي",
    "governorate": "دمشق وريفها",
    "category": "mixed",
    "level": "review",
    "lat": 33.555,
    "lng": 36.17,
    "radius": 700,
    "reason": "توسع عمراني على أراض زراعية وجرداء بقيت بيد النظام فلم تُهجَّر، وجوارها استملاكات جمرايا لمركز البحوث؛ لا دليل مصادرة محدد، غير مؤكدة",
    "source": "مجلة جامعة حمص 2021",
    "sourceUrl": "https://journal.homs-univ.edu.sy/index.php/History/article/download/368/343/1078",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا دليل خاصاً موثقاً بتسوية شاملة؛ تبقى مراجعة أصل الملكية حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "review-43",
    "name": "أشرفية الوادي",
    "governorate": "دمشق وريفها",
    "category": "mixed",
    "level": "review",
    "lat": 33.575,
    "lng": 36.185,
    "radius": 700,
    "reason": "توسع عمراني على أراض زراعية، والاستملاك الموثق بجمرايا/الهامة المجاورتين لا بالأشرفية نفسها؛ غير مؤكدة",
    "source": "New Lines Magazine",
    "sourceUrl": "https://drss.io/reader/npub10m35x906zjqeg2xgpj7a4q46g3wetkaj9glntw5wxegrt7w45djqhc9n2e/cc08afae3f38f3741fbf5626d5db07af9851de9a466ab217d90ed4a5256ee764",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا دليل خاصاً موثقاً بتسوية شاملة؛ تبقى مراجعة أصل الملكية حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "baba-amr",
    "name": "بابا عمرو",
    "governorate": "حمص",
    "category": "displacement",
    "level": "review",
    "lat": 34.715,
    "lng": 36.68,
    "radius": 1200,
    "reason": "دراسة موثقة للتهجير القسري والاستيلاء على الملكيات بقوانين النظام، ثم هدم أبنية فارغة",
    "source": "الشبكة السورية لحقوق الإنسان 2023",
    "sourceUrl": "https://snhr.org/arabic/2023/10/19/%d8%a2%d9%84%d9%8a%d8%a7%d8%aa-%d8%aa%d9%88%d8%b8%d9%8a%d9%81-%d8%a7%d9%84%d9%86%d8%b8%d8%a7%d9%85-%d8%a7%d9%84%d8%b3%d9%88%d8%b1%d9%8a-%d8%a7%d9%84%d9%82%d9%88%d8%a7%d9%86%d9%8a%d9%86-%d8%a7%d9%84/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: عودة عامة متفاوتة في سوريا، لكن لا دليل خاصاً موثقاً باسترداد حقوق هذه المنطقة كاملة؛ يبقى التحقق حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "qarabis",
    "name": "بساتين وحي القرابيص / بوليفارد النصر",
    "governorate": "حمص",
    "category": "expropriation",
    "level": "banned",
    "lat": 34.735,
    "lng": 36.695,
    "radius": 1500,
    "reason": "أرض انتُزعت ثم استُملكت في عهد الأسد ويقام عليها مشروع استثماري، والأهالي يحتجون على التعويض والتهجير",
    "source": "عنب بلدي عبر يلا سوريا نيوز",
    "sourceUrl": "https://yallasyrianews.com/a/42107",
    "restitution_status": "in_progress",
    "status_after_fall": "بعد السقوط: محافظ حمص تعهد 2025 ألا إعادة بناء بلا اتفاق أغلبية الأهالي على تعويض عادل، واحتجاجات مستمرة — الحقوق غير مستردة، يبقى محظوراً.",
    "status_source": "هيومن رايتس ووتش — إعادة الإعمار وحقوق الملكية 2026",
    "status_source_url": "https://www.hrw.org/node/394277/printable/print",
    "status_date": "2026-09-27"
  },
  {
    "id": "qusayr",
    "name": "القصير وغرب العاصي",
    "governorate": "حمص",
    "category": "displacement",
    "level": "banned",
    "lat": 34.512,
    "lng": 36.577,
    "radius": 8000,
    "reason": "مُنع معظم الأهالي من العودة بعد 2013 مع استيلاء غير قانوني على الملكيات وتغيير ديمغرافي",
    "source": "معهد دمشق",
    "sourceUrl": "https://damascusinstitute.org/researches/%d8%a7%d9%84%d8%a3%d8%b1%d8%b6-%d9%88%d8%a7%d9%84%d8%b3%d9%83%d9%86-%d9%88%d8%a7%d9%84%d8%a7%d8%ad%d8%aa%d9%84%d8%a7%d9%84-%d9%88%d8%a7%d9%84%d8%aa%d8%af%d9%85%d9%8a%d8%b1-%d9%81%d9%8a-%d9%85%d9%86/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: عودة عامة متفاوتة في سوريا، لكن لا دليل خاصاً موثقاً باسترداد حقوق هذه المنطقة كاملة؛ يبقى التحقق حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "waer",
    "name": "الوعر",
    "governorate": "حمص",
    "category": "displacement",
    "level": "review",
    "lat": 34.751,
    "lng": 36.657,
    "radius": 1800,
    "reason": "حصار وتهجير نحو 20 ألفاً باتفاق 2017 بعد التجويع والقصف، بلا دليل على نقل ملكية الحي كله",
    "source": "منظمة العفو الدولية 2017",
    "sourceUrl": "https://www.amnesty.de/sites/default/files/2017-11/Amnesty-Bericht-Syrien-November2017.pdf",
    "polygon_geojson": {
      "type": "Polygon",
      "coordinates": [
        [
          [
            36.6549369,
            34.7364282
          ],
          [
            36.6619002,
            34.7282408
          ],
          [
            36.6647721,
            34.7314662
          ],
          [
            36.6714558,
            34.7361921
          ],
          [
            36.6781153,
            34.7391411
          ],
          [
            36.6715192,
            34.7478376
          ],
          [
            36.6632689,
            34.7435869
          ],
          [
            36.6563467,
            34.7385076
          ],
          [
            36.6549369,
            34.7364282
          ]
        ]
      ]
    },
    "boundary_source": "OpenStreetMap relation/15951710",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: عودة عامة متفاوتة في سوريا، لكن لا دليل خاصاً موثقاً باسترداد حقوق هذه المنطقة كاملة؛ يبقى التحقق حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "mazraa-homs",
    "name": "قرية المزرعة غرب حمص",
    "governorate": "حمص",
    "category": "expropriation",
    "level": "banned",
    "lat": 34.73,
    "lng": 36.63,
    "radius": 1000,
    "reason": "إخلاء وهدم مساكن على أرض مستملكة للدولة/مؤسسة الإسكان، والسكان بلا وثائق ملكية",
    "source": "العربي الجديد",
    "sourceUrl": "https://www.aajsa.com/society/%D8%A7%D8%B3%D8%AA%D9%85%D8%B1%D8%A7%D8%B1-%D9%87%D8%AF%D9%85-%D9%85%D9%86%D8%A7%D8%B2%D9%84-%D9%81%D9%8A-%D9%82%D8%B1%D9%8A%D8%A9-%D8%A7%D9%84%D9%85%D8%B2%D8%B1%D8%B9%D8%A9-%D8%A7%D9%84%D8%B3%D9%88%D8%B1%D9%8A%D8%A9-%D9%88%D8%B3%D8%B7-%D9%85%D8%BA%D8%A7%D8%AF%D8%B1%D8%A9-%D8%B3%D9%83%D8%A7%D9%86%D9%87%D8%A7",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "wadi-jouz",
    "name": "وادي الجوز / مشروع الياسمين",
    "governorate": "حماة",
    "category": "expropriation",
    "level": "banned",
    "lat": 35.125,
    "lng": 36.775,
    "radius": 900,
    "reason": "هدم عقابي 2013 موثق بالأقمار، ثم مشروع استثماري على أرض مستملكة ومطالب تعويض غير محسومة",
    "source": "PRESS365 / هيومن رايتس ووتش",
    "sourceUrl": "https://press365.nl/hama-jasmine-project-wadi-al-jouz-property-claims/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "mashaa-arbain",
    "name": "مشاع الأربعين",
    "governorate": "حماة",
    "category": "displacement",
    "level": "review",
    "lat": 35.145,
    "lng": 36.765,
    "radius": 1000,
    "reason": "هدم غير قانوني واسع 2012 ضمن سبع حالات وثقتها هيومن رايتس ووتش بالأقمار والشهادات",
    "source": "هيومن رايتس ووتش 2014",
    "sourceUrl": "https://www.hrw.org/node/256511/printable/print",
    "polygon_geojson": {
      "type": "Polygon",
      "coordinates": [
        [
          [
            36.7562901,
            35.1549063
          ],
          [
            36.7576495,
            35.1539929
          ],
          [
            36.7641985,
            35.1535479
          ],
          [
            36.7726413,
            35.1553015
          ],
          [
            36.7763798,
            35.1533744
          ],
          [
            36.7774008,
            35.1539751
          ],
          [
            36.7731285,
            35.1563721
          ],
          [
            36.7606513,
            35.1608685
          ],
          [
            36.7586026,
            35.160478
          ],
          [
            36.7574482,
            35.1593227
          ],
          [
            36.7562901,
            35.1549063
          ]
        ]
      ]
    },
    "boundary_source": "OpenStreetMap way/1455768720",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: عودة عامة متفاوتة في سوريا، لكن لا دليل خاصاً موثقاً باسترداد حقوق هذه المنطقة كاملة؛ يبقى التحقق حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "hama-area55",
    "name": "المنطقة 55 بين دوار الصناعة وجسر المزارب",
    "governorate": "حماة",
    "category": "expropriation",
    "level": "review",
    "lat": 35.1,
    "lng": 36.73,
    "radius": 1200,
    "reason": "اعتراض ملاك على استملاك 2010 للسكن الاقتصادي؛ المجلس يقول دُفع التعويض ونُقلت الملكية 2014",
    "source": "حوار عبر نبض",
    "sourceUrl": "https://nabdapp.com/t/181679858-65a319",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "mufrata-daraa",
    "name": "حي المفطرة / ميسلون الجديدة",
    "governorate": "درعا",
    "category": "regulation",
    "level": "review",
    "lat": 32.65,
    "lng": 36.1,
    "radius": 1500,
    "reason": "مخطط تنظيمي بـ231 اعتراضاً ونزاع اقتطاعات وشراكة إجبارية ومقاسم لجهات عامة",
    "source": "العين السورية",
    "sourceUrl": "https://alainsyria.com/article/3600",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: المرسوم 66 والقانون 10 لم يُلغيا؛ تعليق/مراجعة جزئية بلا تسوية حقوق نهائية، فالحقوق غير مستردة.",
    "status_source": "هيومن رايتس ووتش — إعادة الإعمار وحقوق الملكية 2026",
    "status_source_url": "https://www.hrw.org/node/394277/printable/print",
    "status_date": "2026-09-27"
  },
  {
    "id": "daraa-camps",
    "name": "مخيم اللاجئين والنازحين وطريق السد",
    "governorate": "درعا",
    "category": "seizure",
    "level": "review",
    "lat": 32.605,
    "lng": 36.095,
    "radius": 1800,
    "reason": "دراسات موثقة للتدمير والاستيلاء بقوانين النظام بما يمنع عودة اللاجئين والنازحين",
    "source": "الشبكة السورية لحقوق الإنسان 2025",
    "sourceUrl": "https://snhr.org/arabic/2025/03/25/%d8%aa%d8%af%d8%a7%d8%b9%d9%8a%d8%a7%d8%aa-%d8%b9%d9%85%d9%84%d9%8a%d8%a7%d8%aa-%d8%a7%d9%84%d8%aa%d8%af%d9%85%d9%8a%d8%b1-%d9%88%d8%a7%d9%84%d8%a7%d8%b3%d8%aa%d9%8a%d9%84%d8%a7%d8%a1-%d8%a7%d9%84/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "khirbet-ghazaleh",
    "name": "خربة غزالة",
    "governorate": "درعا",
    "category": "seizure",
    "level": "review",
    "lat": 32.73,
    "lng": 36.15,
    "radius": 2000,
    "reason": "نموذج ريفي في تقرير الشبكة السورية عن انتهاكات الملكية والتهجير القسري",
    "source": "الشبكة السورية لحقوق الإنسان 2025",
    "sourceUrl": "https://snhr.org/arabic/2025/03/25/%d8%aa%d8%af%d8%a7%d8%b9%d9%8a%d8%a7%d8%aa-%d8%b9%d9%85%d9%84%d9%8a%d8%a7%d8%aa-%d8%a7%d9%84%d8%aa%d8%af%d9%85%d9%8a%d8%b1-%d9%88%d8%a7%d9%84%d8%a7%d8%b3%d8%aa%d9%8a%d9%84%d8%a7%d8%a1-%d8%a7%d9%84/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "nawa",
    "name": "نوى",
    "governorate": "درعا",
    "category": "seizure",
    "level": "review",
    "lat": 32.889,
    "lng": 36.0,
    "radius": 2500,
    "reason": "نموذج ريفي في تقرير الشبكة السورية عن انتهاكات الملكية والتهجير القسري",
    "source": "الشبكة السورية لحقوق الإنسان 2025",
    "sourceUrl": "https://snhr.org/arabic/2025/03/25/%d8%aa%d8%af%d8%a7%d8%b9%d9%8a%d8%a7%d8%aa-%d8%b9%d9%85%d9%84%d9%8a%d8%a7%d8%aa-%d8%a7%d9%84%d8%aa%d8%af%d9%85%d9%8a%d8%b1-%d9%88%d8%a7%d9%84%d8%a7%d8%b3%d8%aa%d9%8a%d9%84%d8%a7%d8%a1-%d8%a7%d9%84/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "tafs-military",
    "name": "المساكن العسكرية في طفس",
    "governorate": "درعا",
    "category": "expropriation",
    "level": "banned",
    "lat": 32.676,
    "lng": 36.069,
    "radius": 800,
    "reason": "نحو 280 دونماً استملكتها وزارة الدفاع في الثمانينيات بتعويض رمزي، وأُجّرت أجزاء لمستثمرين لاحقاً",
    "source": "تقرير عن أزمة الأراضي المستملكة في درعا",
    "sourceUrl": "https://indexjo.com/article/13106",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "umm-tuyur",
    "name": "أم الطيور",
    "governorate": "اللاذقية",
    "category": "expropriation",
    "level": "banned",
    "lat": 35.755,
    "lng": 35.847,
    "radius": 2000,
    "reason": "إشارة استملاك على 1291 من 1293 عقاراً بمراسيم 1975، وتعويض 20-50 ألف ليرة بتقييم 1975",
    "source": "عنب بلدي عبر وعي",
    "sourceUrl": "https://waey.org/article/e3aef0128de8ddfbbdfd34f96aed4008",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "ibn-hani",
    "name": "ابن هاني",
    "governorate": "اللاذقية",
    "category": "expropriation",
    "level": "banned",
    "lat": 35.585,
    "lng": 35.746,
    "radius": 1200,
    "reason": "أرض مستملكة منذ 1975 بلا مشروع، ومنع بناء وترميم بشهادات الملاك المحليين",
    "source": "SyriaUntold",
    "sourceUrl": "https://syriauntold.com/2026/11/23/communalism-and-expropriation-on-the-syrian-coast/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "bassa",
    "name": "البصة",
    "governorate": "اللاذقية",
    "category": "expropriation",
    "level": "review",
    "lat": 35.44,
    "lng": 35.9,
    "radius": 1500,
    "reason": "مذكورة صراحة بين مناطق ساحلية استملكتها السياحة/الدفاع، بلا تفاصيل تعويض منشورة",
    "source": "SyriaUntold",
    "sourceUrl": "https://syriauntold.com/2026/11/23/communalism-and-expropriation-on-the-syrian-coast/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "jableh-coast",
    "name": "ساحل جبلة",
    "governorate": "اللاذقية",
    "category": "expropriation",
    "level": "review",
    "lat": 35.36,
    "lng": 35.92,
    "radius": 4000,
    "reason": "مناطق ساحلية عدة في جبلة استُملكت للسياحة/الدفاع وحدودها الدقيقة غير منشورة",
    "source": "SyriaUntold",
    "sourceUrl": "https://syriauntold.com/2026/11/23/communalism-and-expropriation-on-the-syrian-coast/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "amrit",
    "name": "عمريت وشرائح جنوب طرطوس السياحية",
    "governorate": "طرطوس",
    "category": "expropriation",
    "level": "review",
    "lat": 34.84,
    "lng": 35.905,
    "radius": 3000,
    "reason": "مئات الهكتارات استُملكت منذ 1975 للاستثمار السياحي في عمريت وجنوب طرطوس",
    "source": "SyriaUntold",
    "sourceUrl": "https://syriauntold.com/2026/11/23/communalism-and-expropriation-on-the-syrian-coast/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "golan",
    "name": "الجولان المحتل / القرى المهجرة 1967",
    "governorate": "القنيطرة",
    "category": "displacement",
    "level": "banned",
    "lat": 33.0,
    "lng": 35.75,
    "radius": 20000,
    "reason": "تهجير نحو 131 ألفاً وتدمير القرى ومنع العودة بأوامر عسكرية؛ الدائرة تقريبية",
    "source": "المرصد (Al-Marsad)",
    "sourceUrl": "https://golan-marsad.org/wp-content/uploads/Al-Marsad-Syrian-Golan-Five-Decades-of-Occupation-1.pdf",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: الاحتلال قائم وتوسع إسرائيلي بالمنطقة العازلة منذ كانون الأول 2024 — لا استرداد.",
    "status_source": "العفو الدولية عبر Radio Free Syria — هدم القنيطرة",
    "status_source_url": "https://radiofreesyria.com/amnesty-calls-for-war-crimes-investigation-into-israeli-demolitions-in-southern-syria/",
    "status_date": "2026"
  },
  {
    "id": "quneitra-city",
    "name": "مدينة القنيطرة المدمرة",
    "governorate": "القنيطرة",
    "category": "displacement",
    "level": "banned",
    "lat": 33.125,
    "lng": 35.825,
    "radius": 2000,
    "reason": "نُسفت قبل الانسحاب الإسرائيلي 1974 وبقيت مهجورة غير معاد بنائها",
    "source": "المرصد (Al-Marsad)",
    "sourceUrl": "https://golan-marsad.org/wp-content/uploads/Al-Marsad-Syrian-Golan-Five-Decades-of-Occupation-1.pdf",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: الاحتلال قائم وتوسع إسرائيلي بالمنطقة العازلة منذ كانون الأول 2024 — لا استرداد.",
    "status_source": "العفو الدولية عبر Radio Free Syria — هدم القنيطرة",
    "status_source_url": "https://radiofreesyria.com/amnesty-calls-for-war-crimes-investigation-into-israeli-demolitions-in-southern-syria/",
    "status_date": "2026"
  },
  {
    "id": "hamidiya-quneitra",
    "name": "الحميدية",
    "governorate": "القنيطرة",
    "category": "displacement",
    "level": "review",
    "lat": 33.17,
    "lng": 35.88,
    "radius": 1000,
    "reason": "هدم 14 مبنى مدنياً 2024-2025 وإخلاء عائلات قرب قاعدة عسكرية إسرائيلية جديدة",
    "source": "منظمة العفو الدولية",
    "sourceUrl": "https://www.amnesty.ie/syria_israels_deliberate_destruction_of_civilian_homes_in_quneitra_must_be_investigated_as_war_crimes/",
    "restitution_status": "new_displacement",
    "status_after_fall": "تهجير/هدم جديد بعد السقوط: قوات إسرائيلية أخلت وهدمت بيوتاً هنا كانون الأول 2024–2025 ووثقت العفو الدولية ذلك — مراجعة: الهدم/الإخلاء لا ينقل الملكية، يُتحقق من الشاغل والبائع.",
    "status_source": "العفو الدولية عبر Radio Free Syria — هدم القنيطرة",
    "status_source_url": "https://radiofreesyria.com/amnesty-calls-for-war-crimes-investigation-into-israeli-demolitions-in-southern-syria/",
    "status_date": "2026"
  },
  {
    "id": "rasm-rawadi",
    "name": "رسم الرواضي",
    "governorate": "القنيطرة",
    "category": "displacement",
    "level": "review",
    "lat": 33.05,
    "lng": 35.87,
    "radius": 1000,
    "reason": "أُخلي الأهالي ثم عادوا إلى بيوت مهدومة وأشجار مقتلعة بتوثيق العفو الدولية",
    "source": "منظمة العفو الدولية",
    "sourceUrl": "https://www.amnesty.ie/syria_israels_deliberate_destruction_of_civilian_homes_in_quneitra_must_be_investigated_as_war_crimes/",
    "restitution_status": "new_displacement",
    "status_after_fall": "تهجير/هدم جديد بعد السقوط: قوات إسرائيلية أخلت وهدمت بيوتاً هنا كانون الأول 2024–2025 ووثقت العفو الدولية ذلك — مراجعة: الهدم/الإخلاء لا ينقل الملكية، يُتحقق من الشاغل والبائع.",
    "status_source": "العفو الدولية عبر Radio Free Syria — هدم القنيطرة",
    "status_source_url": "https://radiofreesyria.com/amnesty-calls-for-war-crimes-investigation-into-israeli-demolitions-in-southern-syria/",
    "status_date": "2026"
  },
  {
    "id": "rafid",
    "name": "الرفيد",
    "governorate": "القنيطرة",
    "category": "displacement",
    "level": "review",
    "lat": 32.98,
    "lng": 35.87,
    "radius": 1000,
    "reason": "جُرفت بيوت عائلات في كانون الأول 2024 بتوثيق العفو الدولية",
    "source": "منظمة العفو الدولية",
    "sourceUrl": "https://www.amnesty.ie/syria_israels_deliberate_destruction_of_civilian_homes_in_quneitra_must_be_investigated_as_war_crimes/",
    "restitution_status": "new_displacement",
    "status_after_fall": "تهجير/هدم جديد بعد السقوط: قوات إسرائيلية أخلت وهدمت بيوتاً هنا كانون الأول 2024–2025 ووثقت العفو الدولية ذلك — مراجعة: الهدم/الإخلاء لا ينقل الملكية، يُتحقق من الشاغل والبائع.",
    "status_source": "العفو الدولية عبر Radio Free Syria — هدم القنيطرة",
    "status_source_url": "https://radiofreesyria.com/amnesty-calls-for-war-crimes-investigation-into-israeli-demolitions-in-southern-syria/",
    "status_date": "2026"
  },
  {
    "id": "sham-view",
    "name": "شام فيو بين قدسيا ودمر",
    "governorate": "ريف دمشق",
    "category": "expropriation",
    "level": "banned",
    "lat": 33.54,
    "lng": 36.215,
    "radius": 1500,
    "reason": "178 هكتاراً بين قدسيا ومشروع دمر على أرض مستملكة متنازع على تعويضها؛ لا دليل لحظر ضاحية دمر كلها",
    "source": "Levant24",
    "sourceUrl": "https://levant24.com/ar/article/skan-qdsya-yatrdwn-ala-mshrway-kabyat-hylz-wsham-fyw",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "bajaa-saboura",
    "name": "مزارع البجاع / الصبورة",
    "governorate": "ريف دمشق",
    "category": "expropriation",
    "level": "review",
    "lat": 33.525,
    "lng": 36.17,
    "radius": 1500,
    "reason": "إنذارات إخلاء لمئات المزارعين لمشاريع استثمارية على أراضٍ وبساتين يملكونها منذ عقود",
    "source": "SyriaUntold",
    "sourceUrl": "https://syriauntold.com/2026/09/29/%d8%b2%d8%b1%d8%a7%d8%b9%d8%a9-%d8%aa%d8%ae%d8%aa%d9%86%d9%82-%d9%85%d8%b4%d8%a7%d8%b1%d9%8a%d8%b9-%d8%a7%d8%b3%d8%aa%d8%ab%d9%85%d8%a7%d8%b1%d9%8a%d8%a9-%d8%aa%d9%82%d8%aa%d9%84%d8%b9-%d8%a7%d9%84/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "kiwan",
    "name": "أرض كيوان",
    "governorate": "دمشق",
    "category": "expropriation",
    "level": "banned",
    "lat": 33.515,
    "lng": 36.275,
    "radius": 700,
    "reason": "استُملكت أجزاء للسياحة في السبعينيات وهُدمت منشآت وتأخر المشروع عقوداً ويُقترح استثمار جديد",
    "source": "المبادرة السورية للحقوق الأساسية",
    "sourceUrl": "https://thesifr.org/ar/papers/the-right-to-property-in-transitional-syria-barriers-to-restoring-rights-and-a-proposal-for-a-national-program/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "mezzeh-airport",
    "name": "مطار المزة العسكري / أراضي المعضمية",
    "governorate": "ريف دمشق",
    "category": "expropriation",
    "level": "banned",
    "lat": 33.477,
    "lng": 36.222,
    "radius": 1800,
    "reason": "المطار على أراضٍ لمئات المواطنين من المعضمية، استملاكات بتعويض زهيد بلا مقاسم سكنية ومطالبات غير محسومة",
    "source": "الشبكة السورية لحقوق الإنسان",
    "sourceUrl": "https://arabiansforum.net/archives/97006",
    "polygon_geojson": {
      "type": "Polygon",
      "coordinates": [
        [
          [
            36.2088569,
            33.4711441
          ],
          [
            36.2094679,
            33.4700015
          ],
          [
            36.2143661,
            33.4703638
          ],
          [
            36.2188659,
            33.4724637
          ],
          [
            36.2223966,
            33.4683769
          ],
          [
            36.2258704,
            33.4701736
          ],
          [
            36.2246098,
            33.4719232
          ],
          [
            36.2284654,
            33.4731905
          ],
          [
            36.2290582,
            33.4741512
          ],
          [
            36.2352862,
            33.4758381
          ],
          [
            36.2412712,
            33.480654
          ],
          [
            36.2403037,
            33.4831663
          ],
          [
            36.2415879,
            33.4838724
          ],
          [
            36.2407568,
            33.4849836
          ],
          [
            36.2424534,
            33.4863538
          ],
          [
            36.2381749,
            33.4888438
          ],
          [
            36.2339189,
            33.4856598
          ],
          [
            36.2315745,
            33.4849701
          ],
          [
            36.2300976,
            33.4855478
          ],
          [
            36.2272722,
            33.4843634
          ],
          [
            36.2095638,
            33.4745181
          ],
          [
            36.2113374,
            33.4732578
          ],
          [
            36.2088569,
            33.4711441
          ]
        ]
      ]
    },
    "boundary_source": "OpenStreetMap way/204050440",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "suwayda-north",
    "name": "المتونة والسويمرة وعمرة / ريف السويداء الشمالي",
    "governorate": "السويداء",
    "category": "displacement",
    "level": "review",
    "lat": 33.03,
    "lng": 36.58,
    "radius": 6000,
    "reason": "قرى محروقة ومهجرة 2025 ومخطط تنظيمي بمهلة اعتراض قصيرة يصعب على المهجرين الالتزام بها",
    "source": "صوت سوريا",
    "sourceUrl": "http://www.sot-sy.com/article/2063",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: عودة عامة متفاوتة في سوريا، لكن لا دليل خاصاً موثقاً باسترداد حقوق هذه المنطقة كاملة؛ يبقى التحقق حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "euphrates-lake",
    "name": "القرى المغمورة ببحيرة الفرات / الطبقة القديمة والجرنية",
    "governorate": "الرقة",
    "category": "flooding",
    "level": "review",
    "lat": 36.0,
    "lng": 38.167,
    "radius": 20000,
    "reason": "تهجير قسري لنحو 4000 عائلة عند ملء البحيرة 1974، وتعويض جزئي موثق لبعضهم وآخرون بلا تعويض؛ تنبيه ضفاف فقط",
    "source": "دراسة أكاديمية عن المغمورين (Sajadian)",
    "sourceUrl": "https://lebanesestudies.ojs.chass.ncsu.edu/index.php/mashriq/article/download/347/749/2732?inline=1",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: الغمر قائم والأرض تحت الماء/البحيرة؛ لا عودة ولا استرداد موثق.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "tishrin-villages",
    "name": "قرى سد تشرين المغمورة غرب كوباني",
    "governorate": "حلب",
    "category": "flooding",
    "level": "review",
    "lat": 36.772,
    "lng": 38.045,
    "radius": 8000,
    "reason": "غمرت مياه سد تشرين 1999 أراضي وبيوت قرى منها شيوخ فوقاني وعواصي وتل العبر، ونزح أهلها ولم يثبت تعويض",
    "source": "مجلس سوريا الديمقراطية",
    "sourceUrl": "https://m-syria-d.com/2017/07/05/%d8%b8%d9%87%d9%88%d8%b1-%d9%82%d8%b1%d9%89-%d8%ba%d9%85%d8%b1%d8%aa%d9%87%d8%a7-%d9%85%d9%8a%d8%a7%d9%87-%d8%a7%d9%84%d9%81%d8%b1%d8%a7%d8%aa-%d8%b9%d8%a7%d9%85-1999/",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: الغمر قائم والأرض تحت الماء/البحيرة؛ لا عودة ولا استرداد موثق.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "basil-canal",
    "name": "قناة تزويد سد الشهيد باسل / بيت أحمد ونوس والسيسنية",
    "governorate": "طرطوس",
    "category": "flooding",
    "level": "review",
    "lat": 34.764,
    "lng": 36.07,
    "radius": 3000,
    "reason": "شكوى موثقة: استملاك بحدود لا تطابق مسار القناة وتطبيق الربع المجاني وتأخير التعويض سنوات",
    "source": "جريدة النور",
    "sourceUrl": "https://alnnour.com/archives/51335",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: الغمر قائم والأرض تحت الماء/البحيرة؛ لا عودة ولا استرداد موثق.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "zayzoun",
    "name": "قرى انهيار سد زيزون / سهل الغاب",
    "governorate": "حماة",
    "category": "flooding",
    "level": "review",
    "lat": 35.727,
    "lng": 36.357,
    "radius": 8000,
    "reason": "جرفها انهيار السد 2002 ثم أُعيد بناء زيزون؛ كارثة وإعادة إعمار لا استيلاء على أصل الأرض، فمراجعة فقط",
    "source": "ReliefWeb / IFRC",
    "sourceUrl": "https://reliefweb.int/report/syrian-arab-republic/syria-hama-region-dam-collapseflooding-appeal-no-1502-operations-update",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: الغمر قائم والأرض تحت الماء/البحيرة؛ لا عودة ولا استرداد موثق.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "shams-al-din",
    "name": "شمس الدين / ريف الرقة وبحيرة الفرات",
    "governorate": "الرقة",
    "category": "flooding",
    "level": "review",
    "lat": 35.95,
    "lng": 38.35,
    "radius": 4000,
    "reason": "قرية غُمرت بسد الفرات ونُقل أهلها قسراً بتعويض عقاري متنازع على عدالته",
    "source": "فوكس حلب",
    "sourceUrl": "https://focusaleppo.com/2026/10/07/%d8%a7%d9%84%d9%85%d9%84%d9%83%d9%8a%d8%a7%d8%aa-%d9%81%d9%8a-%d8%a7%d9%84%d8%ac%d8%b2%d9%8a%d8%b1%d8%a9-%d8%a7%d9%84%d8%b3%d9%88%d8%b1%d9%8a%d8%a9/",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: الغمر قائم والأرض تحت الماء/البحيرة؛ لا عودة ولا استرداد موثق.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "yalbugha",
    "name": "مجمع يلبغا / البحصا والمرجة",
    "governorate": "دمشق",
    "category": "awqaf",
    "level": "banned",
    "lat": 33.5134,
    "lng": 36.2982,
    "radius": 200,
    "reason": "أصل وقفي أقيم على موقع مسجد يلبغا المملوكي الذي هُدم 1973، وعقد استثمار 45 عاماً لمقرب من النظام السابق فُسخ 2025 لحماية الأملاك الوقفية",
    "source": "مساحات — تأهيل مجمع يلبغا الوقفي",
    "sourceUrl": "https://masahat.news/news/1000019052",
    "polygon_geojson": {
      "type": "Polygon",
      "coordinates": [
        [
          [
            36.2979972,
            33.5142042
          ],
          [
            36.2980568,
            33.513542
          ],
          [
            36.2988781,
            33.5137868
          ],
          [
            36.2987774,
            33.5143115
          ],
          [
            36.2979972,
            33.5142042
          ]
        ],
        [
          [
            36.298098,
            33.5138768
          ],
          [
            36.2984953,
            33.5140015
          ],
          [
            36.2985085,
            33.5139275
          ],
          [
            36.298098,
            33.5138768
          ]
        ]
      ]
    },
    "boundary_source": "OpenStreetMap relation/2071877",
    "restitution_status": "in_progress",
    "status_after_fall": "بعد السقوط: جرد الأوقاف واسترداد المعتدى عليه جارٍ بلا سجل كامل منشور؛ لم تثبت إعادة شاملة لهذه المنطقة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "bab-musalla-669",
    "name": "العقار الوقفي 669 في باب مصلى",
    "governorate": "دمشق",
    "category": "awqaf",
    "level": "banned",
    "lat": 33.5005,
    "lng": 36.3012,
    "radius": 250,
    "reason": "745م² بموقع تجاري أُجّرت لأبناء عدنان الأسد بما لا يزيد عن 300 دولار سنوياً، وأُلغي العقد لمخالفات ونفوذ منع المزاد",
    "source": "تلفزيون سوريا عبر نبض",
    "sourceUrl": "https://nabdapp.com/t/160841460",
    "restitution_status": "in_progress",
    "status_after_fall": "بعد السقوط: جرد الأوقاف واسترداد المعتدى عليه جارٍ بلا سجل كامل منشور؛ لم تثبت إعادة شاملة لهذه المنطقة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "arab-mulk-waqf",
    "name": "أرض وقفية ساحلية في عرب الملك / جبلة",
    "governorate": "اللاذقية",
    "category": "awqaf",
    "level": "banned",
    "lat": 35.267,
    "lng": 35.926,
    "radius": 1000,
    "reason": "نحو 206 دونمات مؤجرة بنحو 1635 دولاراً سنوياً لأسماء من عائلة الأسد ومخلوف وغيرهم بوثيقة وزارة الأوقاف 2025",
    "source": "الذاكرة السورية (الوثيقة الأصلية)",
    "sourceUrl": "https://syrianmemory.org/archive/documents/68f3c827310f044eaa282d31",
    "restitution_status": "in_progress",
    "status_after_fall": "بعد السقوط: جرد الأوقاف واسترداد المعتدى عليه جارٍ بلا سجل كامل منشور؛ لم تثبت إعادة شاملة لهذه المنطقة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "umayyad-waqf",
    "name": "أرض وقفية قرب ساحة الأمويين",
    "governorate": "دمشق",
    "category": "awqaf",
    "level": "review",
    "lat": 33.5139,
    "lng": 36.2764,
    "radius": 600,
    "reason": "نُقلت بمرسوم لمحافظة دمشق ثم وُضعت بتصرف شركة مرتبطة بأسماء الأسد بثمن أدنى بكثير من قيمة مزاد لاحقة؛ القطعة غير محددة",
    "source": "عنب بلدي عبر نبض",
    "sourceUrl": "https://nabdapp.com/t/160830866",
    "restitution_status": "in_progress",
    "status_after_fall": "بعد السقوط: جرد الأوقاف واسترداد المعتدى عليه جارٍ بلا سجل كامل منشور؛ لم تثبت إعادة شاملة لهذه المنطقة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "takiya",
    "name": "التكية السليمانية وأرض معرض دمشق الدولي القديمة",
    "governorate": "دمشق",
    "category": "awqaf",
    "level": "review",
    "lat": 33.5125,
    "lng": 36.2914,
    "radius": 400,
    "reason": "نقل حق التصرف بأرض المعرض من الأوقاف للمحافظة ثم لشركة مرتبطة بأسماء الأسد، وإخلاء حرفيي التكية بحجة الترميم",
    "source": "الحرية",
    "sourceUrl": "https://alhurriyah.sy/%d8%a7%d9%84%d8%aa%d9%83%d9%8a%d8%a9-%d8%a7%d9%84%d8%b3%d9%84%d9%8a%d9%85%d8%a7%d9%86%d9%8a%d8%a9/",
    "restitution_status": "in_progress",
    "status_after_fall": "بعد السقوط: جرد الأوقاف واسترداد المعتدى عليه جارٍ بلا سجل كامل منشور؛ لم تثبت إعادة شاملة لهذه المنطقة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "old-souks-waqf",
    "name": "أسواق دمشق القديمة: الحميدية ومدحت باشا والبزورية",
    "governorate": "دمشق",
    "category": "awqaf",
    "level": "review",
    "lat": 33.5108,
    "lng": 36.3008,
    "radius": 700,
    "reason": "ادعاء وقفية عثمانية قيد مراجعة الأرشيف العثماني بلا قرار رسمي محدد، والملكيات الحالية مختلطة",
    "source": "فريق فارق (تدقيق الادعاء)",
    "sourceUrl": "https://fareq.net/%d8%a7%d9%84%d8%a7%d8%af%d8%b9%d8%a7%d8%a1-%d8%a8%d8%a3%d9%86-%d9%88%d8%b2%d8%a7%d8%b1%d8%a9-%d8%a7%d9%84%d8%a3%d9%88%d9%82%d8%a7%d9%81-%d8%a3%d8%b9%d9%84%d9%86%d8%aa-%d8%a3%d9%86-%d8%b3%d9%88%d9%82/",
    "restitution_status": "in_progress",
    "status_after_fall": "بعد السقوط: لا قرار رسمي بإعلان الحميدية/مدحت باشا وقفاً للاسترداد (تحقق نيسان 2026) وجرد الأوقاف جارٍ — تبقى مراجعة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "jabri-waqf",
    "name": "ساحة سعد الله الجابري",
    "governorate": "حلب",
    "category": "awqaf",
    "level": "review",
    "lat": 36.2069,
    "lng": 37.1475,
    "radius": 300,
    "reason": "ذُكرت ضمن ادعاء الوقفية العثمانية قيد مراجعة الأرشيف دون قرار رسمي أو بيع ظالم محدد",
    "source": "فريق فارق",
    "sourceUrl": "https://fareq.net/%d8%a7%d9%84%d8%a7%d8%af%d8%b9%d8%a7%d8%a1-%d8%a8%d8%a3%d9%86-%d9%88%d8%b2%d8%a7%d8%b1%d8%a9-%d8%a7%d9%84%d8%a3%d9%88%d9%82%d8%a7%d9%81-%d8%a3%d8%b9%d9%84%d9%86%d8%aa-%d8%a3%d9%86-%d8%b3%d9%88%d9%82/",
    "polygon_geojson": {
      "type": "Polygon",
      "coordinates": [
        [
          [
            37.1469862,
            36.2067705
          ],
          [
            37.1478369,
            36.2063623
          ],
          [
            37.148155,
            36.2071658
          ],
          [
            37.1472891,
            36.2073938
          ],
          [
            37.1469862,
            36.2067705
          ]
        ]
      ]
    },
    "boundary_source": "OpenStreetMap way/43152142",
    "restitution_status": "in_progress",
    "status_after_fall": "بعد السقوط: جرد الأوقاف واسترداد المعتدى عليه جارٍ بلا سجل كامل منشور؛ لم تثبت إعادة شاملة لهذه المنطقة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "sibai-homs",
    "name": "منزول آل السباعي / حمص القديمة",
    "governorate": "حمص",
    "category": "awqaf",
    "level": "review",
    "lat": 34.73,
    "lng": 36.718,
    "radius": 500,
    "reason": "نزاع قائم: الأوقاف تقول وقف عام 1933 والعائلة تقول وقف ذري رممته على نفقتها؛ لا يثبت استيلاء نظام",
    "source": "شمرا / سناك سوريا",
    "sourceUrl": "https://shamra.sy/news/article/2fdecf1c7f3da26599f2c103a8072670",
    "restitution_status": "in_progress",
    "status_after_fall": "بعد السقوط: جرد الأوقاف واسترداد المعتدى عليه جارٍ بلا سجل كامل منشور؛ لم تثبت إعادة شاملة لهذه المنطقة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "ghamr-qamishli",
    "name": "قرى الغمر / الحزام العربي – القامشلي والقحطانية",
    "governorate": "الحسكة",
    "category": "agrarian",
    "level": "review",
    "lat": 37.028,
    "lng": 41.545,
    "radius": 12000,
    "reason": "قرى المناذرة والحرمون والقحطانية وحلوة والتنورية وأم الفرسان وهيمو والثورة والحاتمية وأم الربيع والبهيرة والجابرية: أُسكن مغمورو الفرات على أراضٍ صودرت من ملاك محليين؛ القائمة الاسمية هي المرجع لا الدائرة؛ المرصد السوري مصدر وحيد/أساسي بلا تأكيد مستقل — ثقة منخفضة، لا يُعتمد وحده للحظر",
    "source": "المرصد السوري لحقوق الإنسان",
    "sourceUrl": "https://www.syriahr.com/%D8%A8%D8%B9%D8%AF-%D8%B9%D9%82%D9%88%D8%AF-%D9%85%D9%86-%D8%A7%D9%84%D8%A7%D8%B3%D8%AA%D9%8A%D9%84%D8%A7%D8%A1-%D8%B9%D9%84%D9%8A%D9%87%D8%A7-%D9%85%D8%A7%D9%84%D9%83%D9%88-%D8%A3%D8%B1%D8%A7%D8%B6/",
    "confidence": "low",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: الحزام العربي بلا آلية استرداد منفذة؛ لجان اندماج 2026 ناقشت إزالة آثاره وبيوع أراضٍ مستولى عليها موثقة — يبقى بلا تسوية. (حالة ما بعد السقوط من المرصد السوري وحده — غير مؤكدة بمصدر مستقل)",
    "status_source": "المرصد السوري — لجان الاندماج والحزام العربي",
    "status_source_url": "https://www.syriahr.com/en/382228/",
    "status_date": "2026"
  },
  {
    "id": "ghamr-malikiya",
    "name": "قرى الغمر / الحزام العربي – المالكية والجوادية",
    "governorate": "الحسكة",
    "category": "agrarian",
    "level": "review",
    "lat": 36.987,
    "lng": 41.82,
    "radius": 15000,
    "reason": "قرى عين الخضراء وتل الصدق والصحية والمصطفاوية وتل أعور والحمراء والجوادية وشبك وتل علو وتوكل ومعشوق: توطين مغموري الفرات على أراضٍ منتزعة من أصحابها؛ القائمة الاسمية هي المرجع",
    "source": "مرصد نقلاً عن تلفزيون سوريا",
    "sourceUrl": "https://marsad.app/news/6ad588e373c30a5b30073e24/",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: الحزام العربي بلا آلية استرداد منفذة؛ لجان اندماج 2026 ناقشت إزالة آثاره وبيوع أراضٍ مستولى عليها موثقة — يبقى بلا تسوية. (حالة ما بعد السقوط من المرصد السوري وحده — غير مؤكدة بمصدر مستقل)",
    "status_source": "المرصد السوري — لجان الاندماج والحزام العربي",
    "status_source_url": "https://www.syriahr.com/en/382228/",
    "status_date": "2026"
  },
  {
    "id": "ghamr-ras-ain",
    "name": "قرى الغمر / الحزام العربي – رأس العين",
    "governorate": "الحسكة",
    "category": "agrarian",
    "level": "review",
    "lat": 36.85,
    "lng": 40.071,
    "radius": 12000,
    "reason": "قرى تل تشرين والقنيطرة والقيروان وظهر العرب والأسدية وبرقة وتل الحضارة وتل الأرقم والمتنبي وأم عظام والعنادية والزاوية والدهماء وهنادي على أراضٍ مصادرة؛ القائمة الاسمية هي المرجع",
    "source": "مرصد نقلاً عن تلفزيون سوريا",
    "sourceUrl": "https://marsad.app/news/6ad588e373c30a5b30073e24/",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: الحزام العربي بلا آلية استرداد منفذة؛ لجان اندماج 2026 ناقشت إزالة آثاره وبيوع أراضٍ مستولى عليها موثقة — يبقى بلا تسوية. (حالة ما بعد السقوط من المرصد السوري وحده — غير مؤكدة بمصدر مستقل)",
    "status_source": "المرصد السوري — لجان الاندماج والحزام العربي",
    "status_source_url": "https://www.syriahr.com/en/382228/",
    "status_date": "2026"
  },
  {
    "id": "ali-farro",
    "name": "علي فرو / ريف عامودا",
    "governorate": "الحسكة",
    "category": "agrarian",
    "level": "review",
    "lat": 37.05,
    "lng": 40.95,
    "radius": 3500,
    "reason": "نزاع حالي موثق على أراضٍ تقول عائلة خلو إنها صودرت ضمن سياسات التغيير الديمغرافي",
    "source": "العربي الجديد",
    "sourceUrl": "https://www.aajeg.com/politics/%D8%A3%D8%B1%D8%A7%D8%B6%D9%8A-%D8%A7%D9%84%D8%BA%D9%85%D8%B1-%D8%AA%D8%B9%D9%88%D8%AF-%D8%A5%D9%84%D9%89-%D9%88%D8%A7%D8%AC%D9%87%D8%A9-%D8%A7%D9%84%D8%AC%D8%B2%D9%8A%D8%B1%D8%A9-%D8%A7%D9%84%D8%B3%D9%88%D8%B1%D9%8A%D8%A9-%D9%85%D8%B9-%D8%A7%D9%86%D8%AF%D9%85%D8%A7%D8%AC-%D9%82%D8%B3%D8%AF",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: ملف الإصلاح الزراعي/الحزام العربي بلا تسوية وطنية ولا إعادة موثقة لأصحاب الأرض الأصليين.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "robaria",
    "name": "روباريا / ريف ديريك",
    "governorate": "الحسكة",
    "category": "agrarian",
    "level": "review",
    "lat": 37.12,
    "lng": 42.02,
    "radius": 3500,
    "reason": "أهاليها يطالبون بوقف التصرف بأراضٍ يقولون إن ملكيتها غُيّرت ضمن الحزام العربي",
    "source": "العربي الجديد",
    "sourceUrl": "https://www.aajeg.com/politics/%D8%A3%D8%B1%D8%A7%D8%B6%D9%8A-%D8%A7%D9%84%D8%BA%D9%85%D8%B1-%D8%AA%D8%B9%D9%88%D8%AF-%D8%A5%D9%84%D9%89-%D9%88%D8%A7%D8%AC%D9%87%D8%A9-%D8%A7%D9%84%D8%AC%D8%B2%D9%8A%D8%B1%D8%A9-%D8%A7%D9%84%D8%B3%D9%88%D8%B1%D9%8A%D8%A9-%D9%85%D8%B9-%D8%A7%D9%86%D8%AF%D9%85%D8%A7%D8%AC-%D9%82%D8%B3%D8%AF",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: ملف الإصلاح الزراعي/الحزام العربي بلا تسوية وطنية ولا إعادة موثقة لأصحاب الأرض الأصليين.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "khazna",
    "name": "خزنة الصغيرة والكبيرة / القحطانية",
    "governorate": "الحسكة",
    "category": "agrarian",
    "level": "review",
    "lat": 37.03,
    "lng": 41.6,
    "radius": 4000,
    "reason": "مصادرة فائض الملكية وتحويله لمزارع دولة ثم توطين الغمر، بشهادة مالك ووثائق إصلاح زراعي",
    "source": "فوكس حلب",
    "sourceUrl": "https://focusaleppo.com/2026/10/07/%d8%a7%d9%84%d9%85%d9%84%d9%83%d9%8a%d8%a7%d8%aa-%d9%81%d9%8a-%d8%a7%d9%84%d8%ac%d8%b2%d9%8a%d8%b1%d8%a9-%d8%a7%d9%84%d8%b3%d9%88%d8%b1%d9%8a%d8%a9/",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: ملف الإصلاح الزراعي/الحزام العربي بلا تسوية وطنية ولا إعادة موثقة لأصحاب الأرض الأصليين.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "haram-hassan",
    "name": "هرم حسن / ريف القامشلي",
    "governorate": "الحسكة",
    "category": "agrarian",
    "level": "review",
    "lat": 37.0,
    "lng": 41.3,
    "radius": 3000,
    "reason": "ملاك يطالبون بوقف التصرف بأراضٍ خضعت للاستيلاء بالإصلاح الزراعي في الستينيات",
    "source": "يلا سوريا نيوز",
    "sourceUrl": "https://yallasyrianews.com/a/149744",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: ملف الإصلاح الزراعي/الحزام العربي بلا تسوية وطنية ولا إعادة موثقة لأصحاب الأرض الأصليين.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "aliyan",
    "name": "منطقة عليان / ريف جل آغا",
    "governorate": "الحسكة",
    "category": "agrarian",
    "level": "review",
    "lat": 36.98,
    "lng": 41.85,
    "radius": 12000,
    "reason": "مئات إلى أكثر من ألف هكتار مصادرة في قرى مسماة ومُنحت لعائلات الغمر",
    "source": "Kurd Online",
    "sourceUrl": "https://english.kurd-online.com/aliyan-residents-demand-their-agricultural-lands-and-an-end-to-the-effects-of-the-arab-belt-project/",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: ملف الإصلاح الزراعي/الحزام العربي بلا تسوية وطنية ولا إعادة موثقة لأصحاب الأرض الأصليين.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "dabsi-afnan",
    "name": "دبسي عفنان",
    "governorate": "الرقة",
    "category": "agrarian",
    "level": "review",
    "lat": 35.88,
    "lng": 38.22,
    "radius": 5000,
    "reason": "قرية جديدة لأهالي غُمرت أراضيهم، ضمن خصخصة مزارع دولة متنازع على توزيعها وفسادها",
    "source": "Ababsa / EUI",
    "sourceUrl": "http://www.foncier-developpement.fr/wp-content/uploads/Ababsa-Privatisation-in-Syria-Euphrates-Project.pdf",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: ملف الإصلاح الزراعي/الحزام العربي بلا تسوية وطنية ولا إعادة موثقة لأصحاب الأرض الأصليين.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "pioneer-farms",
    "name": "مزارع المشروع الرائد / الطبقة والرقة",
    "governorate": "الرقة",
    "category": "agrarian",
    "level": "review",
    "lat": 35.85,
    "lng": 38.55,
    "radius": 15000,
    "reason": "مزارع دولة واسعة بالفرات خُصخصت بالقرار 83 مع أولوية متنازع عليها للملاك السابقين والعمال",
    "source": "Ababsa / EUI",
    "sourceUrl": "http://www.foncier-developpement.fr/wp-content/uploads/Ababsa-Privatisation-in-Syria-Euphrates-Project.pdf",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: ملف الإصلاح الزراعي/الحزام العربي بلا تسوية وطنية ولا إعادة موثقة لأصحاب الأرض الأصليين.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "afrin",
    "name": "عفرين المركز",
    "governorate": "حلب",
    "category": "seizure",
    "level": "banned",
    "lat": 36.51,
    "lng": 36.87,
    "radius": 8000,
    "reason": "استيلاء منهجي على بيوت وأراضٍ ومحال المهجرين بعد 2018 وإسكان مقاتلين وعائلات فيها",
    "source": "هيومن رايتس ووتش / STJ",
    "sourceUrl": "https://www.hrw.org/news/2018/06/14/syria-turkey-backed-groups-seizing-property",
    "restitution_status": "partially_restored",
    "status_after_fall": "بعد السقوط: عودة كردية واسعة 2025-26 وبعض البيوت رُدت عبر لجان اقتصادية، لكن نحو ألفي بيت بعفرين لم تُسلَّم ومطالب مال ونهب محاصيل موثقة — استرداد جزئي، يبقى محظوراً.",
    "status_source": "وكالة اللجوء الأوروبية — الأكراد وعفرين",
    "status_source_url": "https://www.euaa.europa.eu/syria-country-focus/271-kurds",
    "status_date": "2026"
  },
  {
    "id": "jindires",
    "name": "جنديرس",
    "governorate": "حلب",
    "category": "seizure",
    "level": "banned",
    "lat": 36.39,
    "lng": 36.68,
    "radius": 7000,
    "reason": "ضمن نواحي عفرين السبع الموثقة فيها مصادرة البيوت والأراضي والابتزاز لاستعادتها",
    "source": "STJ",
    "sourceUrl": "https://stj-sy.org/en/syria-afrin-communication-to-the-un-on-systematic-hlp-violations/",
    "restitution_status": "partially_restored",
    "status_after_fall": "بعد السقوط: عودة كردية واسعة 2025-26 وبعض البيوت رُدت عبر لجان اقتصادية، لكن نحو ألفي بيت بعفرين لم تُسلَّم ومطالب مال ونهب محاصيل موثقة — استرداد جزئي، يبقى محظوراً.",
    "status_source": "وكالة اللجوء الأوروبية — الأكراد وعفرين",
    "status_source_url": "https://www.euaa.europa.eu/syria-country-focus/271-kurds",
    "status_date": "2026"
  },
  {
    "id": "rajo",
    "name": "راجو",
    "governorate": "حلب",
    "category": "seizure",
    "level": "banned",
    "lat": 36.65,
    "lng": 36.65,
    "radius": 8000,
    "reason": "ناحية موثقة ضمن نمط الاستيلاء المنهجي في عفرين منذ 2018",
    "source": "STJ",
    "sourceUrl": "https://stj-sy.org/en/syria-afrin-communication-to-the-un-on-systematic-hlp-violations/",
    "restitution_status": "partially_restored",
    "status_after_fall": "بعد السقوط: عودة كردية واسعة 2025-26 وبعض البيوت رُدت عبر لجان اقتصادية، لكن نحو ألفي بيت بعفرين لم تُسلَّم ومطالب مال ونهب محاصيل موثقة — استرداد جزئي، يبقى محظوراً.",
    "status_source": "وكالة اللجوء الأوروبية — الأكراد وعفرين",
    "status_source_url": "https://www.euaa.europa.eu/syria-country-focus/271-kurds",
    "status_date": "2026"
  },
  {
    "id": "mabatli",
    "name": "معبطلي",
    "governorate": "حلب",
    "category": "seizure",
    "level": "banned",
    "lat": 36.57,
    "lng": 36.74,
    "radius": 7000,
    "reason": "ناحية موثقة ضمن نمط الاستيلاء المنهجي في عفرين منذ 2018",
    "source": "STJ",
    "sourceUrl": "https://stj-sy.org/en/syria-afrin-communication-to-the-un-on-systematic-hlp-violations/",
    "polygon_geojson": {
      "type": "Polygon",
      "coordinates": [
        [
          [
            36.6543996,
            36.5087465
          ],
          [
            36.6573648,
            36.5040261
          ],
          [
            36.6606176,
            36.5020185
          ],
          [
            36.664131,
            36.5011759
          ],
          [
            36.6720703,
            36.4974445
          ],
          [
            36.6799517,
            36.4953113
          ],
          [
            36.6824623,
            36.4952595
          ],
          [
            36.6890069,
            36.4986232
          ],
          [
            36.6936632,
            36.5068679
          ],
          [
            36.7024394,
            36.5094894
          ],
          [
            36.7061515,
            36.5052638
          ],
          [
            36.7126318,
            36.5033493
          ],
          [
            36.7214723,
            36.5052811
          ],
          [
            36.7240043,
            36.5065229
          ],
          [
            36.7314287,
            36.5019005
          ],
          [
            36.7473503,
            36.4997444
          ],
          [
            36.7526718,
            36.5018487
          ],
          [
            36.7553714,
            36.5040781
          ],
          [
            36.7558089,
            36.5130525
          ],
          [
            36.758813,
            36.5152082
          ],
          [
            36.7677823,
            36.5185366
          ],
          [
            36.7807642,
            36.5217613
          ],
          [
            36.786193,
            36.5246582
          ],
          [
            36.7875019,
            36.5281585
          ],
          [
            36.7858496,
            36.5363483
          ],
          [
            36.7870298,
            36.5412446
          ],
          [
            36.7904845,
            36.5470024
          ],
          [
            36.7980805,
            36.5511223
          ],
          [
            36.8101612,
            36.5531391
          ],
          [
            36.8159118,
            36.553277
          ],
          [
            36.8212977,
            36.5556212
          ],
          [
            36.8311897,
            36.5648421
          ],
          [
            36.8420902,
            36.5685647
          ],
          [
            36.8524542,
            36.5683923
          ],
          [
            36.8579045,
            36.5713737
          ],
          [
            36.8572811,
            36.5738362
          ],
          [
            36.8538479,
            36.578506
          ],
          [
            36.8549208,
            36.5811251
          ],
          [
            36.8557147,
            36.5906532
          ],
          [
            36.850243,
            36.5964418
          ],
          [
            36.8484835,
            36.5999389
          ],
          [
            36.8489984,
            36.6017304
          ],
          [
            36.8541483,
            36.6040732
          ],
          [
            36.8535475,
            36.6082244
          ],
          [
            36.8567447,
            36.608345
          ],
          [
            36.8605856,
            36.6121171
          ],
          [
            36.8603281,
            36.6187308
          ],
          [
            36.8682889,
            36.6223474
          ],
          [
            36.8667869,
            36.6267561
          ],
          [
            36.8660144,
            36.6351076
          ],
          [
            36.8551353,
            36.6480894
          ],
          [
            36.8437628,
            36.6521178
          ],
          [
            36.8360809,
            36.6559567
          ],
          [
            36.8305878,
            36.6551476
          ],
          [
            36.8232922,
            36.6618093
          ],
          [
            36.8200735,
            36.6640985
          ],
          [
            36.8176702,
            36.6644428
          ],
          [
            36.8051832,
            36.6628793
          ],
          [
            36.8067282,
            36.6547546
          ],
          [
            36.8046682,
            36.6510362
          ],
          [
            36.8042902,
            36.6437447
          ],
          [
            36.7973861,
            36.6404373
          ],
          [
            36.785795,
            36.6411598
          ],
          [
            36.739909,
            36.6410507
          ],
          [
            36.7351239,
            36.640121
          ],
          [
            36.7332142,
            36.6387091
          ],
          [
            36.728987,
            36.632717
          ],
          [
            36.7247813,
            36.6310123
          ],
          [
            36.7189877,
            36.6272928
          ],
          [
            36.7167347,
            36.6212826
          ],
          [
            36.7127435,
            36.6156164
          ],
          [
            36.6968863,
            36.6126712
          ],
          [
            36.6931098,
            36.6104493
          ],
          [
            36.688711,
            36.6057814
          ],
          [
            36.6886037,
            36.6027496
          ],
          [
            36.6862004,
            36.6002691
          ],
          [
            36.6695707,
            36.6002691
          ],
          [
            36.6688197,
            36.5999073
          ],
          [
            36.6672104,
            36.5938261
          ],
          [
            36.6651933,
            36.5916209
          ],
          [
            36.6544226,
            36.5891353
          ],
          [
            36.6618469,
            36.5523254
          ],
          [
            36.6613105,
            36.5494122
          ],
          [
            36.6633919,
            36.5440338
          ],
          [
            36.6658381,
            36.5409307
          ],
          [
            36.668885,
            36.5275687
          ],
          [
            36.6543996,
            36.5087465
          ]
        ]
      ]
    },
    "boundary_source": "OpenStreetMap relation/11039280",
    "restitution_status": "partially_restored",
    "status_after_fall": "بعد السقوط: عودة كردية واسعة 2025-26 وبعض البيوت رُدت عبر لجان اقتصادية، لكن نحو ألفي بيت بعفرين لم تُسلَّم ومطالب مال ونهب محاصيل موثقة — استرداد جزئي، يبقى محظوراً.",
    "status_source": "وكالة اللجوء الأوروبية — الأكراد وعفرين",
    "status_source_url": "https://www.euaa.europa.eu/syria-country-focus/271-kurds",
    "status_date": "2026"
  },
  {
    "id": "sharran",
    "name": "شران",
    "governorate": "حلب",
    "category": "seizure",
    "level": "banned",
    "lat": 36.62,
    "lng": 36.9,
    "radius": 7000,
    "reason": "ناحية موثقة ضمن نمط الاستيلاء المنهجي في عفرين منذ 2018",
    "source": "STJ",
    "sourceUrl": "https://stj-sy.org/en/syria-afrin-communication-to-the-un-on-systematic-hlp-violations/",
    "polygon_geojson": {
      "type": "Polygon",
      "coordinates": [
        [
          [
            36.8484835,
            36.5999389
          ],
          [
            36.850243,
            36.5964418
          ],
          [
            36.8557147,
            36.5906532
          ],
          [
            36.8549208,
            36.5811251
          ],
          [
            36.8538479,
            36.578506
          ],
          [
            36.8572811,
            36.5738362
          ],
          [
            36.8579045,
            36.5713737
          ],
          [
            36.8643996,
            36.5664227
          ],
          [
            36.8716308,
            36.5493935
          ],
          [
            36.874077,
            36.5464113
          ],
          [
            36.8785402,
            36.5440323
          ],
          [
            36.9177648,
            36.5446874
          ],
          [
            36.9254466,
            36.5516689
          ],
          [
            36.9339439,
            36.5633205
          ],
          [
            36.9446727,
            36.5722476
          ],
          [
            36.9468399,
            36.5714721
          ],
          [
            36.9492647,
            36.5692662
          ],
          [
            36.9518181,
            36.5694386
          ],
          [
            36.9580194,
            36.5737123
          ],
          [
            36.9614526,
            36.5741776
          ],
          [
            36.9649502,
            36.5723337
          ],
          [
            36.9679757,
            36.568732
          ],
          [
            36.9807912,
            36.5751803
          ],
          [
            36.9841386,
            36.5784888
          ],
          [
            36.990533,
            36.5825208
          ],
          [
            36.9959618,
            36.5924277
          ],
          [
            37.0003391,
            36.5966313
          ],
          [
            37.0188142,
            36.5973721
          ],
          [
            37.0219685,
            36.601696
          ],
          [
            37.0216037,
            36.6063297
          ],
          [
            37.0195652,
            36.610188
          ],
          [
            37.0193506,
            36.613495
          ],
          [
            37.0276977,
            36.6208491
          ],
          [
            37.0297147,
            36.6272554
          ],
          [
            37.040465,
            36.6416676
          ],
          [
            37.0499922,
            36.6458169
          ],
          [
            37.0520521,
            36.6459546
          ],
          [
            37.053125,
            36.6476074
          ],
          [
            37.0521165,
            36.6527376
          ],
          [
            37.0529028,
            36.6561725
          ],
          [
            37.04957,
            36.6569731
          ],
          [
            37.0349265,
            36.6647179
          ],
          [
            37.0204881,
            36.6651034
          ],
          [
            37.0198356,
            36.6675807
          ],
          [
            37.0206236,
            36.6713412
          ],
          [
            37.0195851,
            36.6820537
          ],
          [
            37.01439,
            36.6854227
          ],
          [
            37.0138449,
            36.6864897
          ],
          [
            37.0144002,
            36.6894183
          ],
          [
            37.0171685,
            36.6932559
          ],
          [
            37.0173457,
            36.6954046
          ],
          [
            37.0204117,
            36.6985291
          ],
          [
            37.0313905,
            36.6989768
          ],
          [
            37.0399917,
            36.7034966
          ],
          [
            37.0415809,
            36.7082091
          ],
          [
            37.0412255,
            36.7103739
          ],
          [
            37.043328,
            36.7113599
          ],
          [
            37.0437449,
            36.7143289
          ],
          [
            37.0466662,
            36.715539
          ],
          [
            37.0463397,
            36.7173175
          ],
          [
            37.0478435,
            36.7202799
          ],
          [
            37.0463288,
            36.7241768
          ],
          [
            37.0412604,
            36.7277331
          ],
          [
            37.0410736,
            36.7299944
          ],
          [
            37.0362276,
            36.7360526
          ],
          [
            37.0220775,
            36.7368781
          ],
          [
            37.0153009,
            36.7358569
          ],
          [
            37.0018969,
            36.7368816
          ],
          [
            36.9961734,
            36.7385402
          ],
          [
            36.9957141,
            36.7412489
          ],
          [
            36.9928458,
            36.7423236
          ],
          [
            36.9930509,
            36.7435289
          ],
          [
            36.998747,
            36.7474393
          ],
          [
            37.0000717,
            36.7507761
          ],
          [
            36.9967491,
            36.754673
          ],
          [
            36.9959798,
            36.7585178
          ],
          [
            36.9985453,
            36.7622739
          ],
          [
            36.9962695,
            36.764745
          ],
          [
            36.9851195,
            36.7618119
          ],
          [
            36.9767037,
            36.7621966
          ],
          [
            36.9704533,
            36.7632378
          ],
          [
            36.9617225,
            36.7677795
          ],
          [
            36.955478,
            36.7698438
          ],
          [
            36.9463495,
            36.7757267
          ],
          [
            36.9414544,
            36.773348
          ],
          [
            36.9386745,
            36.7754019
          ],
          [
            36.9358764,
            36.7739549
          ],
          [
            36.9337389,
            36.7703234
          ],
          [
            36.9335243,
            36.7617286
          ],
          [
            36.9356486,
            36.7505025
          ],
          [
            36.9341036,
            36.7474765
          ],
          [
            36.9230529,
            36.7441408
          ],
          [
            36.9170448,
            36.7382773
          ],
          [
            36.9015738,
            36.7313987
          ],
          [
            36.8971106,
            36.7266694
          ],
          [
            36.8967673,
            36.7091423
          ],
          [
            36.8985483,
            36.7028461
          ],
          [
            36.9056722,
            36.6913876
          ],
          [
            36.9039985,
            36.6851931
          ],
          [
            36.8958232,
            36.678654
          ],
          [
            36.8753488,
            36.6695327
          ],
          [
            36.8694908,
            36.6640594
          ],
          [
            36.8680532,
            36.6607545
          ],
          [
            36.8679244,
            36.6575184
          ],
          [
            36.8699844,
            36.6539207
          ],
          [
            36.8691904,
            36.6458983
          ],
          [
            36.8632463,
            36.6376387
          ],
          [
            36.8660144,
            36.6351076
          ],
          [
            36.8667869,
            36.6267561
          ],
          [
            36.8682889,
            36.6223474
          ],
          [
            36.8603281,
            36.6187308
          ],
          [
            36.8605856,
            36.6121171
          ],
          [
            36.8567447,
            36.608345
          ],
          [
            36.8535475,
            36.6082244
          ],
          [
            36.8541483,
            36.6040732
          ],
          [
            36.8489984,
            36.6017304
          ],
          [
            36.8484835,
            36.5999389
          ]
        ]
      ]
    },
    "boundary_source": "OpenStreetMap relation/11039284",
    "restitution_status": "partially_restored",
    "status_after_fall": "بعد السقوط: عودة كردية واسعة 2025-26 وبعض البيوت رُدت عبر لجان اقتصادية، لكن نحو ألفي بيت بعفرين لم تُسلَّم ومطالب مال ونهب محاصيل موثقة — استرداد جزئي، يبقى محظوراً.",
    "status_source": "وكالة اللجوء الأوروبية — الأكراد وعفرين",
    "status_source_url": "https://www.euaa.europa.eu/syria-country-focus/271-kurds",
    "status_date": "2026"
  },
  {
    "id": "bulbul",
    "name": "بلبل",
    "governorate": "حلب",
    "category": "seizure",
    "level": "banned",
    "lat": 36.72,
    "lng": 36.82,
    "radius": 7000,
    "reason": "ناحية موثقة ضمن نمط الاستيلاء المنهجي في عفرين منذ 2018",
    "source": "STJ",
    "sourceUrl": "https://stj-sy.org/en/syria-afrin-communication-to-the-un-on-systematic-hlp-violations/",
    "restitution_status": "partially_restored",
    "status_after_fall": "بعد السقوط: عودة كردية واسعة 2025-26 وبعض البيوت رُدت عبر لجان اقتصادية، لكن نحو ألفي بيت بعفرين لم تُسلَّم ومطالب مال ونهب محاصيل موثقة — استرداد جزئي، يبقى محظوراً.",
    "status_source": "وكالة اللجوء الأوروبية — الأكراد وعفرين",
    "status_source_url": "https://www.euaa.europa.eu/syria-country-focus/271-kurds",
    "status_date": "2026"
  },
  {
    "id": "sheikh-hadid",
    "name": "شيخ الحديد",
    "governorate": "حلب",
    "category": "seizure",
    "level": "banned",
    "lat": 36.45,
    "lng": 36.6,
    "radius": 7000,
    "reason": "ناحية موثقة ضمن نمط الاستيلاء المنهجي في عفرين منذ 2018",
    "source": "STJ",
    "sourceUrl": "https://stj-sy.org/en/syria-afrin-communication-to-the-un-on-systematic-hlp-violations/",
    "restitution_status": "partially_restored",
    "status_after_fall": "بعد السقوط: عودة كردية واسعة 2025-26 وبعض البيوت رُدت عبر لجان اقتصادية، لكن نحو ألفي بيت بعفرين لم تُسلَّم ومطالب مال ونهب محاصيل موثقة — استرداد جزئي، يبقى محظوراً.",
    "status_source": "وكالة اللجوء الأوروبية — الأكراد وعفرين",
    "status_source_url": "https://www.euaa.europa.eu/syria-country-focus/271-kurds",
    "status_date": "2026"
  },
  {
    "id": "ras-al-ain",
    "name": "رأس العين / سري كانيه وريفها",
    "governorate": "الحسكة",
    "category": "seizure",
    "level": "banned",
    "lat": 36.85,
    "lng": 40.07,
    "radius": 12000,
    "reason": "نهب واستيلاء واسع ومنظم على البيوت والأراضي بعد عملية 2019 ومنع العودة",
    "source": "PÊL / هيومن رايتس ووتش 2024",
    "sourceUrl": "https://pel-cw.org/16616/",
    "restitution_status": "partially_restored",
    "status_after_fall": "بعد السقوط: عودة منظمة بدأت آب 2026 للريف غالباً (4776 أسرة حتى كانون الأول 2026) وعودة المدينة متعثرة وبيوت محتلة ومطالب مال — استرداد جزئي، يبقى محظوراً.",
    "status_source": "Syria Now/SANA — القافلة التاسعة",
    "status_source_url": "https://www.syrianow.net/en/posts/2026/12/09/ras-al-ain-ninth-return-convoy/",
    "status_date": "2026-12-09"
  },
  {
    "id": "tal-abyad",
    "name": "تل أبيض / كري سبي وريفها",
    "governorate": "الرقة",
    "category": "seizure",
    "level": "banned",
    "lat": 36.69,
    "lng": 38.95,
    "radius": 12000,
    "reason": "سلب بيوت وأراضٍ زراعية وتحويل عقارات لمقرات عسكرية بعد 2019",
    "source": "PÊL",
    "sourceUrl": "https://pel-cw.org/en/?p=16648",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: لا عودة منظمة موثقة حتى 2026 والمفاوضات جارية — يبقى محظوراً.",
    "status_source": "وكالة اللجوء الأوروبية — الأكراد وعفرين",
    "status_source_url": "https://www.euaa.europa.eu/syria-country-focus/271-kurds",
    "status_date": "2026"
  },
  {
    "id": "jabal-badro",
    "name": "جبل بدرو",
    "governorate": "حلب",
    "category": "displacement",
    "level": "review",
    "lat": 36.21,
    "lng": 37.18,
    "radius": 1500,
    "reason": "دراسة ميدانية وثقت منع عودة وهدماً واستيلاءً وبيع/تأجير ممتلكات مهجرين",
    "source": "HLRN / اليوم التالي",
    "sourceUrl": "https://www.hlrn.org/activitydetails.php?id=qGhsZQ==&title=New-Reports-Reveal-Violations-of-HLP-Rights-in-Syria-and-the-Repercussions-of-Early-Recovery-Projects",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: عودة عامة متفاوتة في سوريا، لكن لا دليل خاصاً موثقاً باسترداد حقوق هذه المنطقة كاملة؛ يبقى التحقق حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "haydariya",
    "name": "الحيدرية / جبل الحيدرية",
    "governorate": "حلب",
    "category": "seizure",
    "level": "review",
    "lat": 36.22,
    "lng": 37.2,
    "radius": 1800,
    "reason": "أرض استولى عليها ضباط مخابرات وباعوها بالثمانينيات، وهدم 2018 لبيوت أكثر من 350 عائلة ومشروع تطوير 118 هكتاراً بإخلاء قسري",
    "source": "وكالة الصحافة السورية",
    "sourceUrl": "https://syrianpressagency.org/874732364447543874-2/",
    "polygon_geojson": {
      "type": "Polygon",
      "coordinates": [
        [
          [
            37.1815967,
            36.229947
          ],
          [
            37.187482,
            36.2294074
          ],
          [
            37.1872937,
            36.2258405
          ],
          [
            37.1891292,
            36.2260472
          ],
          [
            37.200391,
            36.2369698
          ],
          [
            37.203196,
            36.2437929
          ],
          [
            37.1897557,
            36.2454756
          ],
          [
            37.189171,
            36.2432648
          ],
          [
            37.1851244,
            36.2421515
          ],
          [
            37.1824103,
            36.2397676
          ],
          [
            37.1878589,
            36.2359995
          ],
          [
            37.1828251,
            36.2321105
          ],
          [
            37.1815967,
            36.229947
          ]
        ]
      ]
    },
    "boundary_source": "OpenStreetMap way/234829667",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "marja-sakhour",
    "name": "المرجة والصاخور",
    "governorate": "حلب",
    "category": "seizure",
    "level": "review",
    "lat": 36.19,
    "lng": 37.18,
    "radius": 2500,
    "reason": "توطين مقاتلين وعائلات مهجري كفريا والفوعة في بيوت مهجرين وبيع بيوت بلا سندات",
    "source": "فوكس حلب",
    "sourceUrl": "https://focusaleppo.com/2022/05/27/%d8%a7%d8%b3%d8%aa%d8%b1%d8%a7%d8%aa%d9%8a%d8%ac%d9%8a%d8%a9-%d8%a5%d9%8a%d8%b1%d8%a7%d9%86-%d8%b3%d9%88%d8%b1%d9%8a%d8%a7-%d9%82%d8%b6%d9%85-%d8%aa%d8%af%d8%b1%d9%8a%d8%ac%d9%8a-%d8%ad%d9%84%d8%a8/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "east-aleppo-settle",
    "name": "الصالحين والمرجة وباب النيرب وكرم الطراب والميسر",
    "governorate": "حلب",
    "category": "seizure",
    "level": "review",
    "lat": 36.18,
    "lng": 37.16,
    "radius": 3000,
    "reason": "استيلاء على بيوت مهجورة ومحال وإسكان شبيحة في بيوت مهجرين",
    "source": "Chatham House",
    "sourceUrl": "https://kalam.chathamhouse.org/normalcy-looks-a-long-way-off-in-eastern-aleppo/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "masharqa",
    "name": "المشارقة",
    "governorate": "حلب",
    "category": "expropriation",
    "level": "review",
    "lat": 36.205,
    "lng": 37.125,
    "radius": 800,
    "reason": "قرارات استملاك طالت بيوتاً وأراضٍ بطابو أخضر بعد 1980، تعويض أدنى بكثير من السوق لبعضهم ولا تعويض لآخرين",
    "source": "تقرير عن حي المشارقة",
    "sourceUrl": "https://www.collector.com.tr/1034331570",
    "polygon_geojson": {
      "type": "Polygon",
      "coordinates": [
        [
          [
            37.1389715,
            36.2005994
          ],
          [
            37.141686,
            36.1985306
          ],
          [
            37.1470069,
            36.19918
          ],
          [
            37.1473141,
            36.202366
          ],
          [
            37.1419332,
            36.2022922
          ],
          [
            37.1389715,
            36.2005994
          ]
        ]
      ]
    },
    "boundary_source": "OpenStreetMap way/234946267",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "liramoun",
    "name": "الليرمون وكفر حمرا / منطقة W3",
    "governorate": "حلب",
    "category": "expropriation",
    "level": "review",
    "lat": 36.24,
    "lng": 37.1,
    "radius": 2500,
    "reason": "احتجاجات على استملاكات مجلس المدينة لتحويل ملكيات خاصة لمشاريع استثمارية وجمعيات سكنية بتعويض متنازع عليه",
    "source": "الميادين",
    "sourceUrl": "https://almayadeentv.com/society/أراضي-السوريين-معروضة-للاستثمار-استملاك-قسري-وحقوق-معلقة",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "mir-hussein",
    "name": "مير الحصين / محيط مطار حلب الدولي",
    "governorate": "حلب",
    "category": "expropriation",
    "level": "review",
    "lat": 36.18,
    "lng": 37.22,
    "radius": 3500,
    "reason": "استملاك عاجل موثق رسمياً لأجزاء عقارات لجهاز هبوط آلي؛ التعويض غير مثبت بالمصدر",
    "source": "مجلس مدينة حلب",
    "sourceUrl": "https://alp-city.sy/dataBank/show/10/2119",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "morak",
    "name": "مورك",
    "governorate": "حماة",
    "category": "seizure",
    "level": "review",
    "lat": 35.37,
    "lng": 36.69,
    "radius": 6000,
    "reason": "أراضٍ صودرت ووُضعت على قوائم مزاد، ومالك دفع لميليشيا لاستعادتها",
    "source": "هيومن رايتس ووتش 2021",
    "sourceUrl": "https://fln.dk/media/cstmdl3o/syri1477.pdf",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "kafr-zita",
    "name": "كفرزيتا",
    "governorate": "حماة",
    "category": "seizure",
    "level": "review",
    "lat": 35.44,
    "lng": 36.61,
    "radius": 6000,
    "reason": "ضمن بلدات منطقة محردة التي عُرضت أراضي مهجريها للمزاد والاستثمار",
    "source": "STJ",
    "sourceUrl": "https://stj-sy.org/wp-content/uploads/2021/06/The-Syrian-Government-is-Seizing-Large-Swathes-of-IDPs-Lands.pdf",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "latamna",
    "name": "اللطامنة ولطمين",
    "governorate": "حماة",
    "category": "seizure",
    "level": "review",
    "lat": 35.41,
    "lng": 36.6,
    "radius": 6000,
    "reason": "ضمن قائمة STJ لبلدات مزادات أراضي المهجرين في ريف حماة",
    "source": "STJ",
    "sourceUrl": "https://stj-sy.org/wp-content/uploads/2021/06/The-Syrian-Government-is-Seizing-Large-Swathes-of-IDPs-Lands.pdf",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "souran-cluster",
    "name": "صوران وطيبة الإمام وعطشان وكوكب ومعان",
    "governorate": "حماة",
    "category": "seizure",
    "level": "review",
    "lat": 35.28,
    "lng": 36.73,
    "radius": 9000,
    "reason": "مزادات منذ منتصف 2020 على أراضي مهجرين في منطقة صوران",
    "source": "STJ",
    "sourceUrl": "https://stj-sy.org/wp-content/uploads/2021/06/The-Syrian-Government-is-Seizing-Large-Swathes-of-IDPs-Lands.pdf",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "khan-shaykhun-cluster",
    "name": "خان شيخون وريفها",
    "governorate": "إدلب",
    "category": "seizure",
    "level": "review",
    "lat": 35.44,
    "lng": 36.65,
    "radius": 9000,
    "reason": "مزادات جمعية فلاحي إدلب على أراضٍ مصادرة في التمانعة وموقا والطح وتحتايا وأم جلال وغيرها",
    "source": "STJ",
    "sourceUrl": "https://stj-sy.org/wp-content/uploads/2021/06/The-Syrian-Government-is-Seizing-Large-Swathes-of-IDPs-Lands.pdf",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "maarat-cluster",
    "name": "معرة النعمان وريفها",
    "governorate": "إدلب",
    "category": "seizure",
    "level": "review",
    "lat": 35.64,
    "lng": 36.67,
    "radius": 10000,
    "reason": "قرى مسماة ضمن مزادات تشرين الأول 2020 على أراضي مهجرين",
    "source": "STJ",
    "sourceUrl": "https://stj-sy.org/wp-content/uploads/2021/06/The-Syrian-Government-is-Seizing-Large-Swathes-of-IDPs-Lands.pdf",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "abu-dhuhur-cluster",
    "name": "أبو الظهور وريفها",
    "governorate": "إدلب",
    "category": "seizure",
    "level": "review",
    "lat": 35.73,
    "lng": 36.99,
    "radius": 10000,
    "reason": "قرى مسماة ضمن مزادات أراضي مهجرين؛ لا دليل منفصل على استملاك أرض المطار نفسه",
    "source": "STJ",
    "sourceUrl": "https://stj-sy.org/wp-content/uploads/2021/06/The-Syrian-Government-is-Seizing-Large-Swathes-of-IDPs-Lands.pdf",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "maasran-cluster",
    "name": "معصران وسنجار وجرجناز وتل منس وخان السبل",
    "governorate": "إدلب",
    "category": "seizure",
    "level": "review",
    "lat": 35.8,
    "lng": 36.78,
    "radius": 12000,
    "reason": "عرض آلاف الدونمات من أراضي مهجري جنوب وشرق إدلب للاستثمار بالمزاد؛ المرصد السوري مصدر وحيد/أساسي بلا تأكيد مستقل — ثقة منخفضة، لا يُعتمد وحده للحظر",
    "source": "المرصد السوري",
    "sourceUrl": "https://www.syriahr.com/en/224085/",
    "confidence": "low",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "south-aleppo-auction",
    "name": "قرى ريف حلب الجنوبي / مزاد الأراضي",
    "governorate": "حلب",
    "category": "seizure",
    "level": "review",
    "lat": 35.95,
    "lng": 37.05,
    "radius": 12000,
    "reason": "مزاد رسمي لزراعة 3413 دونماً في 11 قرية مسماة منها جب كاس ورسم العيس وزيتان؛ المرصد السوري مصدر وحيد/أساسي بلا تأكيد مستقل — ثقة منخفضة، لا يُعتمد وحده للحظر",
    "source": "المرصد السوري",
    "sourceUrl": "https://www.syriahr.com/%d8%a7%d9%84%d9%84%d8%ac%d9%86%d8%a9-%d8%a7%d9%84%d8%a3%d9%85%d9%86%d9%8a%d8%a9-%d9%88%d8%a7%d9%84%d8%b9%d8%b3%d9%83%d8%b1%d9%8a%d8%a9-%d8%a8%d8%ad%d9%84%d8%a8-%d8%aa%d8%b9%d9%84%d9%86-%d8%b9%d9%86/",
    "confidence": "low",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "deir-hassan",
    "name": "دير حسان",
    "governorate": "إدلب",
    "category": "mixed",
    "level": "review",
    "lat": 36.25,
    "lng": 36.72,
    "radius": 4000,
    "reason": "أراضٍ مشاع/عامة حول دير حسان: المشاع ليست ملكاً لأحد، فبيع قطع منها من غير مالك باطل لا ينقل ملكية؛ الخطر بيعها لنازحين بعقود غير رسمية في منطقة المخيمات، لا استيلاء على ملكية خاصة. بيع المالك طابوه مشروع؛ يلزم التحقق أن القطعة ليست مشاعاً. المرصد السوري مصدر وحيد/أساسي بلا تأكيد مستقل — ثقة منخفضة، لا يُعتمد وحده للحظر",
    "source": "المرصد السوري",
    "sourceUrl": "https://www.syriahr.com/%d8%a8%d8%b9%d8%af-%d8%a7%d8%b1%d8%aa%d9%81%d8%a7%d8%b9-%d8%a5%d9%8a%d8%ac%d8%a7%d8%b1%d8%a7%d8%aa-%d8%a7%d9%84%d9%85%d9%86%d8%a7%d8%b2%d9%84-%d9%88%d8%a7%d9%84%d8%a3%d8%b1%d8%a7%d8%b6%d9%8a-%d8%a7/",
    "confidence": "low",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "kafr-takharim",
    "name": "كفرتخاريم",
    "governorate": "إدلب",
    "category": "mixed",
    "level": "review",
    "lat": 36.18,
    "lng": 36.65,
    "radius": 4000,
    "reason": "أراضٍ مشاع حول كفرتخاريم: المشاع ليست ملكاً لأحد بل لجميع أهل البلدة، فبيع قطعة منها من فرد غير مالك بيعٌ باطل لا ينقل ملكية؛ الخطر بيع المشاع/أملاك عامة لنازحين بعقود غير رسمية، لا استيلاء على ملكية خاصة. بيع المالك طابوه الأخضر في البلدة مشروع؛ يلزم التحقق أن القطعة ليست مشاعاً. المرصد السوري مصدر وحيد/أساسي بلا تأكيد مستقل — ثقة منخفضة، لا يُعتمد وحده للحظر",
    "source": "المرصد السوري",
    "sourceUrl": "https://www.syriahr.com/%d8%a8%d8%b9%d8%af-%d8%a7%d8%b1%d8%aa%d9%81%d8%a7%d8%b9-%d8%a5%d9%8a%d8%ac%d8%a7%d8%b1%d8%a7%d8%aa-%d8%a7%d9%84%d9%85%d9%86%d8%a7%d8%b2%d9%84-%d9%88%d8%a7%d9%84%d8%a3%d8%b1%d8%a7%d8%b6%d9%8a-%d8%a7/",
    "confidence": "low",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "idlib-christians-city",
    "name": "عقارات مسيحيي مدينة إدلب المصادرة",
    "governorate": "إدلب",
    "category": "seizure",
    "level": "review",
    "lat": 35.93,
    "lng": 36.63,
    "radius": 3000,
    "reason": "وثقت STJ مصادرة ما لا يقل عن 550 منزلاً ومنشأة لمسيحيين وأسواقاً وكنيسة؛ أُعيد كثير منها وبقي بعضها",
    "source": "STJ",
    "sourceUrl": "https://stj-sy.org/wp-content/uploads/2022/12/Idlibs-Christians-Disenfranchised-Until-Their-Church-Bells-Ring-Again.pdf",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: مسيحيو مدينة إدلب لم يعودوا وكنيستها مغلقة حتى كانون الأول 2026 رغم رد معظم عقارات الريف — تبقى مراجعة.",
    "status_source": "أسوشيتد برس عبر Religion News — القنية وإدلب",
    "status_source_url": "https://religionnews.com/2026/12/28/in-syrias-idlib-a-christmas-mass-signals-a-villages-comeback-after-years-of-dispossession/",
    "status_date": "2026-12-28"
  },
  {
    "id": "jisr-christians",
    "name": "قرى مسيحيي ريف جسر الشغور",
    "governorate": "إدلب",
    "category": "seizure",
    "level": "review",
    "lat": 35.81,
    "lng": 36.32,
    "radius": 8000,
    "reason": "وثقت STJ مصادرة ما لا يقل عن 750 منزلاً لمسيحيين بحجة الغياب؛ عاد كثيرون بعد 2024",
    "source": "STJ",
    "sourceUrl": "https://stj-sy.org/wp-content/uploads/2022/12/Idlibs-Christians-Disenfranchised-Until-Their-Church-Bells-Ring-Again.pdf",
    "restitution_status": "partially_restored",
    "status_after_fall": "بعد السقوط: معظم بيوت وأراضي مسيحيي إدلب رُدت لأصحابها عبر لجان محلية والقنية عاد نحو 90% من سكانها، ونسبة صغيرة ما تزال مصادرة — استرداد جزئي كبير، تبقى مراجعة.",
    "status_source": "أسوشيتد برس عبر Religion News — القنية وإدلب",
    "status_source_url": "https://religionnews.com/2026/12/28/in-syrias-idlib-a-christmas-mass-signals-a-villages-comeback-after-years-of-dispossession/",
    "status_date": "2026-12-28"
  },
  {
    "id": "foua-kafraya",
    "name": "الفوعة وكفريا",
    "governorate": "إدلب",
    "category": "displacement",
    "level": "review",
    "lat": 35.98,
    "lng": 36.7,
    "radius": 4000,
    "reason": "تهجير باتفاق المدن الأربع 2017 ومنع عودة واستيلاء على بيوت وأراضٍ حتى الآن؛ المرصد السوري مصدر وحيد/أساسي بلا تأكيد مستقل — ثقة منخفضة، لا يُعتمد وحده للحظر",
    "source": "المرصد السوري",
    "sourceUrl": "https://www.syriahr.com/en/385688/",
    "confidence": "low",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: عودة الفوعة وكفريا معطلة بتهديدات وفشل مصالحة حتى آب 2026 وملكيات مستولى عليها — تبقى مراجعة. (حالة ما بعد السقوط من المرصد السوري وحده — غير مؤكدة بمصدر مستقل)",
    "status_source": "المرصد السوري — الفوعة وكفريا",
    "status_source_url": "https://www.syriahr.com/en/385688/",
    "status_date": "2026-08-19"
  },
  {
    "id": "manbij-kurdish",
    "name": "بيوت كردية مصادرة في منبج",
    "governorate": "حلب",
    "category": "seizure",
    "level": "review",
    "lat": 36.53,
    "lng": 37.95,
    "radius": 3000,
    "reason": "أكثر من 300 بيت كردي استُولي عليه ورُهنت/استُثمرت محال وأراضٍ وأصحابها مهجرون؛ المرصد السوري مصدر وحيد/أساسي بلا تأكيد مستقل — ثقة منخفضة، لا يُعتمد وحده للحظر",
    "source": "المرصد السوري",
    "sourceUrl": "https://www.syriahr.com/%d8%b9%d9%82%d8%a8-%d8%aa%d9%87%d8%ac%d9%8a%d8%b1-%d8%a3%d8%b5%d8%ad%d8%a7%d8%a8%d9%87%d8%a7-%d9%88%d8%a7%d8%b3%d8%aa%d8%ab%d9%85%d8%a7%d8%b1-%d9%85%d9%85%d8%aa%d9%84%d9%83%d8%a7%d8%aa%d9%87%d9%85/",
    "confidence": "low",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "raqqa-agri-airport",
    "name": "المطار الزراعي في الرقة",
    "governorate": "الرقة",
    "category": "seizure",
    "level": "review",
    "lat": 35.98,
    "lng": 39.02,
    "radius": 2500,
    "reason": "أرض مخصصة لمطار زراعي استُحوذ عليها بعد 2013 وبيعت كملكية خاصة",
    "source": "عنب بلدي عبر نبض",
    "sourceUrl": "https://nabdapp.com/t/168107867",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "husainiya-tal-hamis",
    "name": "الحسينية / ريف تل حميس",
    "governorate": "الحسكة",
    "category": "displacement",
    "level": "banned",
    "lat": 36.62,
    "lng": 41.55,
    "radius": 3000,
    "reason": "هدم شبه كامل: من 225 مبنى إلى 14، موثق بشهادات وصور أقمار اصطناعية",
    "source": "منظمة العفو الدولية",
    "sourceUrl": "https://www.amnesty.org/ar/latest/news/2015/10/syria-us-allys-razing-of-villages-amounts-to-war-crimes/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: عودة عامة متفاوتة في سوريا، لكن لا دليل خاصاً موثقاً باسترداد حقوق هذه المنطقة كاملة؛ يبقى التحقق حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "asaylim",
    "name": "الأسيلم / جنوب سلوك",
    "governorate": "الرقة",
    "category": "displacement",
    "level": "banned",
    "lat": 36.55,
    "lng": 38.9,
    "radius": 3000,
    "reason": "هدم نحو 100 من 103 بيوت بعد إخلاء السكان ووعد بالعودة",
    "source": "TIMEP نقلاً عن العفو الدولية",
    "sourceUrl": "https://timep.org/2021/04/02/part-2-violations-by-nongovernment-actors/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: عودة عامة متفاوتة في سوريا، لكن لا دليل خاصاً موثقاً باسترداد حقوق هذه المنطقة كاملة؛ يبقى التحقق حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "ghuwayran",
    "name": "غويران الشرقي والزهور / مدينة الحسكة",
    "governorate": "الحسكة",
    "category": "seizure",
    "level": "review",
    "lat": 36.48,
    "lng": 40.75,
    "radius": 2500,
    "reason": "هدم وإضرار 140 مبنى على الأقل بجرافات أثناء مطاردة مهاجمي سجن الصناعة؛ التعويض متنازع عليه",
    "source": "هيومن رايتس ووتش",
    "sourceUrl": "https://text.hrw.org/news/2022/11/01/syria-civilian-homes-demolished-security-operation",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "raqqa-police-housing",
    "name": "مساكن الشرطة في الرقة",
    "governorate": "الرقة",
    "category": "seizure",
    "level": "banned",
    "lat": 35.96,
    "lng": 39.02,
    "radius": 1500,
    "reason": "استيلاء موثق على أكثر من 80 بيتاً لإسكان عائلات عناصر لواء",
    "source": "STJ",
    "sourceUrl": "https://stj-sy.org/wp-content/uploads/2020/12/The-Northern-Democratic-Brigade-seizes-houses-in-Raqqa.pdf",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "raqqa-youth-housing",
    "name": "السكن الشبابي والعمالي / الرميلة",
    "governorate": "الرقة",
    "category": "seizure",
    "level": "review",
    "lat": 35.95,
    "lng": 39.05,
    "radius": 2000,
    "reason": "نحو 200 بيت لمهجرين وُضعت اليد عليها وأُسكن فيها عناصر ومهجرو عفرين",
    "source": "STJ",
    "sourceUrl": "https://stj-sy.org/wp-content/uploads/2020/12/The-Northern-Democratic-Brigade-seizes-houses-in-Raqqa.pdf",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "tabqa-districts",
    "name": "الحي الأول والثالث في الطبقة",
    "governorate": "الرقة",
    "category": "seizure",
    "level": "review",
    "lat": 35.85,
    "lng": 38.55,
    "radius": 3000,
    "reason": "الاستيلاء على مبانٍ سكنية وتحويلها لسكن قوى أمنية، وملكية المباني غير مؤكدة بالمصدر",
    "source": "STJ",
    "sourceUrl": "https://stj-sy.org/wp-content/uploads/2020/12/The-Northern-Democratic-Brigade-seizes-houses-in-Raqqa.pdf",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "hazima",
    "name": "شمال السكة ودوار حزيمة / الرقة",
    "governorate": "الرقة",
    "category": "expropriation",
    "level": "review",
    "lat": 35.98,
    "lng": 39.0,
    "radius": 3000,
    "reason": "احتجاج على قرار هدم نحو 3700 بيت شرقي وغربي دوار حزيمة؛ المرصد السوري مصدر وحيد/أساسي بلا تأكيد مستقل — ثقة منخفضة، لا يُعتمد وحده للحظر",
    "source": "المرصد السوري",
    "sourceUrl": "https://www.syriahr.com/en/382300/",
    "confidence": "low",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "quriya",
    "name": "القورية",
    "governorate": "دير الزور",
    "category": "seizure",
    "level": "review",
    "lat": 35.02,
    "lng": 40.55,
    "radius": 4000,
    "reason": "بيوت على ضفة الفرات حُوّلت لنقاط عسكرية ومنصات صواريخ بعد إخراج أصحابها",
    "source": "North Press عبر HIC-MENA",
    "sourceUrl": "https://www.hic-mena.org/violation.php?id=p25maqk=",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "tayba-mayadin",
    "name": "حي الطيبة / أطراف الميادين",
    "governorate": "دير الزور",
    "category": "seizure",
    "level": "review",
    "lat": 35.02,
    "lng": 40.45,
    "radius": 3000,
    "reason": "بيت حُوّل لمستودع سلاح بعد مضايقة صاحبه، ضمن أكثر من 150 بيتاً مستولى عليه شرقي دير الزور",
    "source": "North Press عبر HIC-MENA",
    "sourceUrl": "https://www.hic-mena.org/violation.php?id=p25maqk=",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "tayyana-shannan",
    "name": "الطيانة والشنان / ناحية ذيبان",
    "governorate": "دير الزور",
    "category": "seizure",
    "level": "review",
    "lat": 35.12,
    "lng": 40.48,
    "radius": 6000,
    "reason": "توثيق الاستيلاء على بيوت ومدارس وتحويلها لمقرات أمنية وعسكرية ومراكز احتجاز",
    "source": "Justice for Life",
    "sourceUrl": "https://jfl.ngo/wp-content/uploads/2018/10/Download-PDF.pdf",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "qusour-deir",
    "name": "حي القصور / مدينة دير الزور",
    "governorate": "دير الزور",
    "category": "seizure",
    "level": "review",
    "lat": 35.33,
    "lng": 40.14,
    "radius": 1500,
    "reason": "الاستيلاء على خمس فلل ورفض إعادتها لأصحابها؛ المرصد السوري مصدر وحيد/أساسي بلا تأكيد مستقل — ثقة منخفضة، لا يُعتمد وحده للحظر",
    "source": "المرصد السوري",
    "sourceUrl": "https://www.syriahr.com/en/358586/",
    "confidence": "low",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "harran-awamid",
    "name": "حران العواميد",
    "governorate": "ريف دمشق",
    "category": "displacement",
    "level": "banned",
    "lat": 33.38,
    "lng": 36.48,
    "radius": 1200,
    "reason": "هدم نحو 14.3 هكتاراً/500 منزل مطلع 2013 بلا تعويض موثق",
    "source": "هيومن رايتس ووتش",
    "sourceUrl": "https://www.hrw.org/node/256511/printable/print",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: عودة عامة متفاوتة في سوريا، لكن لا دليل خاصاً موثقاً باسترداد حقوق هذه المنطقة كاملة؛ يبقى التحقق حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "muadamiya-military-lands",
    "name": "أراضي معضمية الشام العسكرية",
    "governorate": "ريف دمشق",
    "category": "expropriation",
    "level": "banned",
    "lat": 33.475,
    "lng": 36.19,
    "radius": 2000,
    "reason": "أكثر من 14 ألف دونم ملكية خاصة بلا إشارة استملاك ممنوع دخول أصحابها لوجود منشآت عسكرية، بوثيقة مصالح عقارية 2026",
    "source": "الجمهورية.نت",
    "sourceUrl": "https://aljumhuriya.net/ar/2026/10/07/%D8%A3%D8%B1%D8%A7%D8%B6%D9%8A-%D9%85%D8%B9%D8%B6%D9%85%D9%8A%D8%A9-%D8%A7%D9%84%D8%B4%D8%A7%D9%85-%D9%88%D9%85%D8%B7%D8%A7%D9%84%D8%A8%D9%8F-%D8%A3%D9%87%D9%84%D9%87%D8%A7/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "harasta-west-strip",
    "name": "شريط حرستا غرب الأوتوستراد (بوابة دمشق)",
    "governorate": "ريف دمشق",
    "category": "regulation",
    "level": "review",
    "lat": 33.575,
    "lng": 36.37,
    "radius": 1000,
    "reason": "مشروع إعادة إعمار جديد بنسب تعويض متنازع عليها وخوف تهجير اقتصادي",
    "source": "أحوال ميديا",
    "sourceUrl": "https://ahwal.media/archives/136811",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: المرسوم 66 والقانون 10 لم يُلغيا؛ تعليق/مراجعة جزئية بلا تسوية حقوق نهائية، فالحقوق غير مستردة.",
    "status_source": "هيومن رايتس ووتش — إعادة الإعمار وحقوق الملكية 2026",
    "status_source_url": "https://www.hrw.org/node/394277/printable/print",
    "status_date": "2026-09-27"
  },
  {
    "id": "marj-sultan",
    "name": "مرج السلطان",
    "governorate": "ريف دمشق",
    "category": "expropriation",
    "level": "banned",
    "lat": 33.45,
    "lng": 36.55,
    "radius": 2000,
    "reason": "آلاف الدونمات استُملكت منذ السبعينيات لوزارة الدفاع وبُني مطارا حوامات ورادار",
    "source": "القدس العربي — ملف الاستملاكات",
    "sourceUrl": "https://www.alqudsalarabi.co.uk/%d9%85%d9%84%d9%81-%d8%a7%d9%84%d8%a7%d8%b3%d8%aa%d9%85%d9%84%d8%a7%d9%83%d8%a7%d8%aa-%d9%81%d9%8a-%d8%b3%d9%88%d8%b1%d9%8a%d8%a7-%d9%8a%d8%b9%d9%88%d8%af-%d9%84%d9%84%d9%88%d8%a7%d8%ac%d9%87%d8%a9/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "khalidiya-homs",
    "name": "الخالدية",
    "governorate": "حمص",
    "category": "displacement",
    "level": "review",
    "lat": 34.735,
    "lng": 36.705,
    "radius": 900,
    "reason": "تدمير شبه كامل وموافقات أمنية للعودة والترميم وحملة منع عودة، دون إثبات نقل ملكية جماعي؛ المرصد السوري مصدر وحيد/أساسي بلا تأكيد مستقل — ثقة منخفضة، لا يُعتمد وحده للحظر",
    "source": "المرصد السوري",
    "sourceUrl": "https://www.syriahr.com/en/267964/",
    "confidence": "low",
    "restitution_status": "partially_restored",
    "status_after_fall": "بعد السقوط: عودة تدريجية وإزالة أنقاض وخدمات وترميم ذاتي؛ لا تسوية شاملة موثقة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "qusour-homs",
    "name": "القصور",
    "governorate": "حمص",
    "category": "displacement",
    "level": "review",
    "lat": 34.745,
    "lng": 36.72,
    "radius": 800,
    "reason": "تدمير واسع وقيود عودة مشابهة للخالدية؛ المرصد السوري مصدر وحيد/أساسي بلا تأكيد مستقل — ثقة منخفضة، لا يُعتمد وحده للحظر",
    "source": "المرصد السوري",
    "sourceUrl": "https://www.syriahr.com/en/267964/",
    "confidence": "low",
    "polygon_geojson": {
      "type": "Polygon",
      "coordinates": [
        [
          [
            36.69964,
            34.7480913
          ],
          [
            36.7061704,
            34.7439161
          ],
          [
            36.7073561,
            34.7409648
          ],
          [
            36.7090647,
            34.7417439
          ],
          [
            36.7139522,
            34.7384814
          ],
          [
            36.7155449,
            34.7494655
          ],
          [
            36.7050639,
            34.7491789
          ],
          [
            36.69964,
            34.7480913
          ]
        ]
      ]
    },
    "boundary_source": "OpenStreetMap relation/15951707",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: عودة عامة متفاوتة في سوريا، لكن لا دليل خاصاً موثقاً باسترداد حقوق هذه المنطقة كاملة؛ يبقى التحقق حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "karm-zeitoun",
    "name": "كرم الزيتون",
    "governorate": "حمص",
    "category": "displacement",
    "level": "review",
    "lat": 34.715,
    "lng": 36.725,
    "radius": 800,
    "reason": "مجازر وهدم منازل بعد التهجير ونهب حديدها من الدفاع الوطني، والعودة جارية الآن",
    "source": "العربي الجديد عبر نبض",
    "sourceUrl": "https://nabdapp.com/t/182823375-570c5a",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: عودة عامة متفاوتة في سوريا، لكن لا دليل خاصاً موثقاً باسترداد حقوق هذه المنطقة كاملة؛ يبقى التحقق حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "smailil",
    "name": "السمعليل (غرب حمص)",
    "governorate": "حمص",
    "category": "seizure",
    "level": "banned",
    "lat": 34.82,
    "lng": 36.55,
    "radius": 1000,
    "reason": "وضع الأمن القومي يده على أراضي تركمان مهجرين وتأجيرها ثم بيع 50 دونماً ببصمات مزورة ونقلها بالطابو",
    "source": "الاقتصادية",
    "sourceUrl": "https://aliqtisadiya.com/reconstruction-investment/housing-urban-development/rent-and-forgery-what-returnees-found-after-liberation/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "barhaniya",
    "name": "البرهانية وغرب العاصي (ريف القصير)",
    "governorate": "حمص",
    "category": "seizure",
    "level": "banned",
    "lat": 34.52,
    "lng": 36.42,
    "radius": 2500,
    "reason": "منع عودة أهل البرهانية واستثمار أراضيهم ومنازلهم من أنصار حزب الله ووافدين",
    "source": "العربية عبر الشرق العربي",
    "sourceUrl": "https://www.asharqalarabi.org.uk/%D8%AA%D8%B1%D8%A7%D9%86%D8%B3%D9%81%D9%8A%D8%B1-%D9%88%D8%AA%D8%BA%D9%8A%D9%8A%D8%B1-%D8%AF%D9%8A%D9%85%D8%BA%D8%B1%D8%A7%D9%81%D9%8A-%D8%A8%D8%B5%D9%85%D8%A7%D8%AA-%D8%AD%D8%B2%D8%A8-%D8%A7%D9%84%D9%84%D9%87-%D8%81%D9%8A-%D8%A7%D9%84%D9%82%D8%B5%D9%8A%D8%B1_ad-id!432345.ks",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "hama-old-quarters-1982",
    "name": "الكيلانية وبين الحيرين والزنبقي والشرقية والبارودية",
    "governorate": "حماة",
    "category": "expropriation",
    "level": "banned",
    "lat": 35.135,
    "lng": 36.755,
    "radius": 900,
    "reason": "سُوّيت بالأرض 1982 ومنعت الدولة إعادة البناء ثم استملكت بقرار 2462 عام 1986 وأقامت مؤسسات حزبية وعامة وفندق أفاميا",
    "source": "مركز حرمون/SYACD",
    "sourceUrl": "https://syacd.org/ar/%d9%87%d8%af%d9%85-%d8%a7%d9%84%d9%85%d8%b3%d8%a7%d9%83%d9%86-%d8%a7%d9%84%d8%b9%d8%b4%d9%88%d8%a7%d8%a6%d9%8a%d8%a9-%d9%81%d9%8a-%d8%ad%d9%85%d8%a7%d8%a9-%d9%83%d9%85%d8%ab%d8%a7%d9%84-%d8%a2%d8%ae/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "naqarneh",
    "name": "النقارنة / حي السلام",
    "governorate": "حماة",
    "category": "expropriation",
    "level": "banned",
    "lat": 35.1,
    "lng": 36.73,
    "radius": 900,
    "reason": "استملاك 1983 بالمرسوم 880 بتعويض زهيد ثم هدم الحي المنظم كاملاً 2018 بحجة المخالفات",
    "source": "الجمهورية.نت",
    "sourceUrl": "https://aljumhuriya.net/ar/2018/10/16/%d9%85%d8%b4%d8%a7%d8%b9%d8%a7%d8%aa-%d8%ad%d9%85%d8%a7%d8%a9-%d9%85%d8%b3%d9%84%d8%b3%d9%84-%d8%a7%d9%84%d9%87%d8%af%d9%85-%d9%85%d8%b3%d8%aa%d9%85%d8%b1-%d8%aa%d8%ad%d8%aa-%d8%ad%d8%ac%d8%a9-%d8%a7/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "maan-hama",
    "name": "معان ومحيطها (ريف حماة الشرقي)",
    "governorate": "حماة",
    "category": "seizure",
    "level": "banned",
    "lat": 35.28,
    "lng": 36.86,
    "radius": 3000,
    "reason": "مصادرة اللجنة الاقتصادية/شركة اكتفاء أراضي فستق وزيتون مهجرين في معان والشهيب والطليسية وأم قلق بعقود مفروضة",
    "source": "جسور بوست/المرصد عبر نبض",
    "sourceUrl": "https://nabdapp.com/t/157660761",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "salamiya-east-auctions",
    "name": "قرى سلمية الشرقية (أم حارتين وما حولها)",
    "governorate": "حماة",
    "category": "seizure",
    "level": "review",
    "lat": 35.05,
    "lng": 37.05,
    "radius": 5000,
    "reason": "أدرجت في مزادات أراضي مهجرين 2020، والتحديد الفردي لكل قرية أضعف من شمال حماة",
    "source": "STJ",
    "sourceUrl": "https://stj-sy.org/en/the-syrian-government-is-seizing-large-swathes-of-idps-lands-in-hama-and-idlib-suburbs/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "hama-auctions-villages",
    "name": "أراضي مهجري ريف حماة المطروحة بالمزادات 2020-2024",
    "governorate": "حماة",
    "category": "seizure",
    "level": "banned",
    "lat": 35.45,
    "lng": 36.65,
    "radius": 8000,
    "reason": "مصادرة ومزادات أراض بلا إشعار أو تعويض في 134 قرية وبلدة بحماة: صوران وطيبة الإمام ومورك وعطشان وكوكب ومعان، اللطامنة ولطمين وكفرزيتا والزكاة والجبين والحماميات وتل ملح والجلمة والأربعين والمغير وكرناز، وقرى سلمية والغاب؛ الظلم على الأراضي الزراعية أساساً",
    "source": "STJ؛ الشبكة السورية؛ هيومن رايتس ووتش عبر ReliefWeb",
    "sourceUrl": "https://stj-sy.org/ar/الحكومة-السورية-تصادر-مساحات-واسعة-من/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "hama-awqaf",
    "name": "أوقاف حماة المستولى عليها بمراسيم",
    "governorate": "حماة",
    "category": "awqaf",
    "level": "review",
    "lat": 35.13,
    "lng": 36.76,
    "radius": 1500,
    "reason": "مدير الأوقاف يقول إن مؤسسات حكومية استولت على عقارات وقفية بمراسيم وزارية ورئاسية وسُلمت للوزارات، بلا عقار مسمى بعد",
    "source": "الفداء — الوحدة",
    "sourceUrl": "https://fedaa.alwehda.gov.sy/?p=120728",
    "restitution_status": "in_progress",
    "status_after_fall": "بعد السقوط: جرد الأوقاف واسترداد المعتدى عليه جارٍ بلا سجل كامل منشور؛ لم تثبت إعادة شاملة لهذه المنطقة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "ghab-plain",
    "name": "سهل الغاب (أراضي الإصلاح الزراعي 1969)",
    "governorate": "حماة",
    "category": "agrarian",
    "level": "review",
    "lat": 35.55,
    "lng": 36.35,
    "radius": 12000,
    "reason": "جُفف المستنقع 1956-1968 ووُزعت أراضيه 1969 بقانون الإصلاح الزراعي على 16250 فلاحاً بعد مصادرة الفائض من كبار الملاك؛ أصل الأرض مختلط بين مستصلح وملكيات مصادرة",
    "source": "العربي الجديد",
    "sourceUrl": "https://www.aajsa.com/politics/%D8%A7%D9%84%D8%B3%D9%82%D9%8A%D9%84%D8%A8%D9%8A%D8%A9-%D8%A7%D9%84%D8%A7%D8%B3%D8%AA%D8%AB%D9%85%D8%A7%D8%B1-%D8%A8%D8%A7%D9%84%D8%A7%D8%B3%D8%AA%D9%82%D8%B1%D8%A7%D8%B1-%D9%84%D9%85%D9%88%D8%A7%D8%AC%D9%87%D8%A9-%D9%87%D8%AC%D8%B1%D8%A9-%D8%A7%D9%84%D8%B4%D8%A8%D8%A7%D8%A8",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: ملف الإصلاح الزراعي/الحزام العربي بلا تسوية وطنية ولا إعادة موثقة لأصحاب الأرض الأصليين.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "yarmouk-basin",
    "name": "حوض اليرموك: كويا وجملة وعابدين ومعرية",
    "governorate": "درعا",
    "category": "seizure",
    "level": "review",
    "lat": 32.75,
    "lng": 35.85,
    "radius": 4000,
    "reason": "سيطرة إسرائيلية على ثكنة الجزيرة ومنع مزارعين من أراضيهم وتجريف وتوغلات 2025-2026 دون نقل ملكية رسمي",
    "source": "عنب بلدي عبر واعي نيوز",
    "sourceUrl": "https://sy.waeynews.com/article/7adbe12730e70a04f92e6fcf4db63e33",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "khalakhla-surroundings",
    "name": "محيط مطار خلخلة / قرى اللجاة",
    "governorate": "السويداء",
    "category": "displacement",
    "level": "review",
    "lat": 32.98,
    "lng": 36.55,
    "radius": 4000,
    "reason": "نُقل عشرات من سكان اللجاة من قراهم 2018 بحجة جعل محيط المطار منطقة عسكرية؛ التهجير حول المطار لا أصل أرضه",
    "source": "بحث المستبعدات — مصادر متعددة",
    "sourceUrl": "https://www.alqudsalarabi.co.uk/%d9%85%d9%84%d9%81-%d8%a7%d9%84%d8%a7%d8%b3%d8%aa%d9%85%d9%84%d8%a7%d9%83%d8%a7%d8%aa-%d9%81%d9%8a-%d8%b3%d9%88%d8%b1%d9%8a%d8%a7-%d9%8a%d8%b9%d9%88%d8%af-%d9%84%d9%84%d9%88%d8%a7%d8%ac%d9%87%d8%a9/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: عودة عامة متفاوتة في سوريا، لكن لا دليل خاصاً موثقاً باسترداد حقوق هذه المنطقة كاملة؛ يبقى التحقق حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "coastal-strip-1975",
    "name": "الشريط الساحلي المستملك سياحياً 1975 (جنوب اللاذقية–رأس البسيط)",
    "governorate": "اللاذقية",
    "category": "expropriation",
    "level": "banned",
    "lat": 35.75,
    "lng": 35.85,
    "radius": 18000,
    "reason": "المرسومان 2196 و2198 استملكا شريطاً طوله أكثر من 35 كم وعمقه 1.5-3 كم بنحو 6000 هكتار ببدلات زهيدة رفض كثيرون قبضها وبلا مشاريع لخمسين عاماً؛ في أم الطيور قيدت إشارة الاستملاك على 1291 عقاراً من 1303",
    "source": "صوت سوري؛ واعي؛ Syria Steps",
    "sourceUrl": "http://www.sot-sy.com/article/1540",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "wadi-qandil",
    "name": "وادي قنديل",
    "governorate": "اللاذقية",
    "category": "expropriation",
    "level": "review",
    "lat": 35.77,
    "lng": 35.95,
    "radius": 2000,
    "reason": "قرية مسماة في استملاك 1975 السياحي ومخطط فنادق لاحق على أراضي شاغليها",
    "source": "المشهد أونلاين",
    "sourceUrl": "http://almashhadonline.net/article/5c9f6d2a5b054",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "ras-basit",
    "name": "رأس البسيط",
    "governorate": "اللاذقية",
    "category": "expropriation",
    "level": "review",
    "lat": 35.85,
    "lng": 35.92,
    "radius": 2500,
    "reason": "3 كم استملاك سياحي منذ 1975 يمنع الترخيص والبناء على الأملاك الشخصية",
    "source": "الوحدة",
    "sourceUrl": "https://alwehda-news.sy/%d8%b1%d8%a3%d8%b3-%d8%a7%d9%84%d8%a8%d8%b3%d9%8a%d8%b7-%d8%a7%d9%84%d8%b4%d8%b1%d9%8a%d8%b7-%d8%a7%d9%84%d8%b3%d8%a7%d8%ad%d9%84%d9%8a-%d9%88%d8%a7%d9%82%d8%b9-%d8%a7%d9%84%d8%ae%d8%af%d9%85%d8%a7/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "coastal-villages-north",
    "name": "البدروسية والشبطلية وصليب التركمان وبرج إسلام والصنوبر",
    "governorate": "اللاذقية",
    "category": "expropriation",
    "level": "review",
    "lat": 35.64,
    "lng": 35.9,
    "radius": 4000,
    "reason": "قرى مسماة صراحة في مرسومي الاستملاك السياحي 1975، وفي الصنوبر خُمّنت 4 دونمات مشجرة مع بناء بـ100 ليرة عام 2006",
    "source": "Syria Steps؛ المشهد أونلاين",
    "sourceUrl": "https://www.syriasteps.com/index.php?d=132&id=207426",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "damsarkho-fadio",
    "name": "دمسرخو وفديو",
    "governorate": "اللاذقية",
    "category": "expropriation",
    "level": "review",
    "lat": 35.54,
    "lng": 35.81,
    "radius": 2000,
    "reason": "من قرى مرسومي 1975 المسماة صراحة",
    "source": "صوت سوري",
    "sourceUrl": "http://www.sot-sy.com/article/1540",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "sheikh-hassan-cluster",
    "name": "عنقود الشيخ حسن–الدفلة–العيسوية–الحراجية–شيخ الحمى",
    "governorate": "اللاذقية",
    "category": "expropriation",
    "level": "review",
    "lat": 35.68,
    "lng": 35.93,
    "radius": 3000,
    "reason": "قرى صغيرة مسماة مجتمعة في قائمة الاستملاك السياحي 1975",
    "source": "المشهد أونلاين",
    "sourceUrl": "http://almashhadonline.net/article/5c9f6d2a5b054",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "ras-shamra-coast",
    "name": "رأس شمرا (الواجهة البحرية)",
    "governorate": "اللاذقية",
    "category": "expropriation",
    "level": "review",
    "lat": 35.6,
    "lng": 35.78,
    "radius": 1000,
    "reason": "أهال مقابل البحر حُجب عنهم بسور مشروع خمس نجوم على الشريط المستملك",
    "source": "بزنس2بزنس",
    "sourceUrl": "https://b2b-sy.com/syria/sub-229/43354/",
    "polygon_geojson": {
      "type": "Polygon",
      "coordinates": [
        [
          [
            35.781902,
            35.6018255
          ],
          [
            35.7825565,
            35.6006391
          ],
          [
            35.785979,
            35.6001505
          ],
          [
            35.7882288,
            35.6008454
          ],
          [
            35.7883179,
            35.6026629
          ],
          [
            35.7876741,
            35.6043029
          ],
          [
            35.786376,
            35.604425
          ],
          [
            35.781902,
            35.6018255
          ]
        ]
      ]
    },
    "boundary_source": "OpenStreetMap way/145167629",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "corniche-south-latakia",
    "name": "الكورنيش الجنوبي–جول جمال/الكرنك",
    "governorate": "اللاذقية",
    "category": "expropriation",
    "level": "review",
    "lat": 35.51,
    "lng": 35.77,
    "radius": 1200,
    "reason": "هُدمت منشآت شعبية (90 شاليهاً ومسبح المعلمين) ومُنحت الواجهة لمستثمرين خمس نجوم",
    "source": "بزنس2بزنس",
    "sourceUrl": "https://b2b-sy.com/syria/sub-229/43354/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "mashqita-lake",
    "name": "بحيرة مشقيتا (16 تشرين) ووطا الشير",
    "governorate": "اللاذقية",
    "category": "flooding",
    "level": "review",
    "lat": 35.655,
    "lng": 35.948,
    "radius": 4000,
    "reason": "قرية وطا الشير صارت جزيرة معزولة بارتفاع منسوب البحيرة وغُمر طريقها الوحيد؛ لا مصدر عن استملاك أو تعويض أراضي البحيرة",
    "source": "كل يوم؛ مجلة جامعة اللاذقية",
    "sourceUrl": "https://www.klyoum.com/u/HD45RX",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: الغمر قائم والأرض تحت الماء/البحيرة؛ لا عودة ولا استرداد موثق.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "ramila-jableh-waqf",
    "name": "الرميلة – جبلة (وقفية)",
    "governorate": "اللاذقية",
    "category": "awqaf",
    "level": "banned",
    "lat": 35.35,
    "lng": 35.92,
    "radius": 1200,
    "reason": "تنازلت وزارة الأوقاف رسمياً 2017 عن 341 ألف م² وقفية في الرميلة/جبلة للإدارة المحلية لتمليك قاطنيها، بلا مقابل موثق للوقف؛ أصل الأرض وقفي فالحظر لملكية الوقف لا لخبر المرصد",
    "source": "الشرق الأوسط نقلاً عن سانا الرسمية؛ زمان الوصل",
    "sourceUrl": "https://www.syria-sdpp.org/%d8%a7%d9%84%d8%a3%d8%b3%d8%af-%d9%8a%d8%aa%d8%a8%d8%b1%d8%b9-%d8%a8%d8%b9%d9%82%d8%a7%d8%b1%d8%a7%d8%aa-%d9%88%d9%81%d9%82-%d8%a5%d8%b3%d9%84%d8%a7%d9%85%d9%8a-%d9%81%d9%8a-%d8%ac%d8%a8%d9%84/",
    "confidence": "high",
    "restitution_status": "in_progress",
    "status_after_fall": "بعد السقوط: جرد الأوقاف واسترداد المعتدى عليه جارٍ بلا سجل كامل منشور؛ لم تثبت إعادة شاملة لهذه المنطقة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "mintar-tartus",
    "name": "المنطار (رواد السياحة)",
    "governorate": "طرطوس",
    "category": "expropriation",
    "level": "banned",
    "lat": 34.73,
    "lng": 35.95,
    "radius": 1500,
    "reason": "استولت الدولة أواخر السبعينيات على أراضي زراعة وصيد القرية وأقامت منشأة رواد السياحة، ونزاع إخلاء قائم اليوم",
    "source": "Substack",
    "sourceUrl": "https://stuccosfi.substack.com/p/7e9",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "south-tartus-strips",
    "name": "شرائح جنوب طرطوس المستملكة (شاطئ طرطوس الجنوبي)",
    "governorate": "طرطوس",
    "category": "expropriation",
    "level": "review",
    "lat": 34.85,
    "lng": 35.87,
    "radius": 3000,
    "reason": "مئات الهكتارات مستملكة منذ 1975 للاستثمار السياحي بست شرائح، وشاليهات مهددة بالإخلاء؛ امتداد مرسوم 1975 لطرطوس أقل توثيقاً من اللاذقية",
    "source": "قرارات لجنة السياحة 2004",
    "sourceUrl": "https://malachi.meccahosting.com/~a0008e4d/Tourism/TourSb1.htm",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "zabdiya-waqf",
    "name": "مشروع مساكن أوقاف الزبدية",
    "governorate": "حلب",
    "category": "awqaf",
    "level": "review",
    "lat": 36.18,
    "lng": 37.13,
    "radius": 800,
    "reason": "نحو 800 عائلة اشترت حق انتفاع 99 عاماً ثم فُرضت عقود جديدة 35 عاماً بلا توريث وزيادات 20%",
    "source": "نبض",
    "sourceUrl": "https://nabdapp.com/t/182384773-1f6145",
    "restitution_status": "in_progress",
    "status_after_fall": "بعد السقوط: جرد الأوقاف واسترداد المعتدى عليه جارٍ بلا سجل كامل منشور؛ لم تثبت إعادة شاملة لهذه المنطقة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "aleppo-old-souks-waqf",
    "name": "أسواق حلب القديمة الوقفية (المدينة القديمة)",
    "governorate": "حلب",
    "category": "awqaf",
    "level": "review",
    "lat": 36.2,
    "lng": 37.16,
    "radius": 1000,
    "reason": "تقدير 18 ألف عقار وقفي بحلب وبيع أملاك وقف منذ الستينيات بأسعار زهيدة لمتنفذين مع تلاعب بالسجلات",
    "source": "العين السورية",
    "sourceUrl": "https://www.alainsyria.com/article/1471",
    "restitution_status": "in_progress",
    "status_after_fall": "بعد السقوط: جرد الأوقاف واسترداد المعتدى عليه جارٍ بلا سجل كامل منشور؛ لم تثبت إعادة شاملة لهذه المنطقة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "zahraa-aleppo-mall",
    "name": "جمعية الزهراء وحي المعلمين – موقع سرايا مول",
    "governorate": "حلب",
    "category": "expropriation",
    "level": "banned",
    "lat": 36.21,
    "lng": 37.09,
    "radius": 1000,
    "reason": "استُملك 11 هكتاراً بتعويض زهيد لمساكن مسؤولين ثم أُقيم مشروع استثماري (مول) لا منفعة عامة",
    "source": "صفحات سورية",
    "sourceUrl": "https://www.alsafahat.net/2026/10/19/%d9%82%d9%88%d8%a7%d9%86%d9%8a%d9%86-%d8%a7%d9%84%d8%a7%d8%b3%d8%aa%d9%85%d9%84%d8%a7%d9%83-%d9%81%d9%8a-%d8%b3%d9%88%d8%b1%d9%8a%d8%a7-%d8%ad%d9%82%d9%88%d9%82-%d9%85%d8%b9%d9%84%d9%91%d9%82%d8%a9/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "qadi-askar",
    "name": "قاضي عسكر (أحياء شرقي حلب العشوائية)",
    "governorate": "حلب",
    "category": "displacement",
    "level": "review",
    "lat": 36.2,
    "lng": 37.18,
    "radius": 2000,
    "reason": "هدم مئات الأبنية العشوائية كإجراء عقابي للمعارضة ورفض تراخيص الترميم بعد 2016",
    "source": "وكالة الأخبار الدولية",
    "sourceUrl": "https://www.innlb.com/news/article/978077",
    "polygon_geojson": {
      "type": "Polygon",
      "coordinates": [
        [
          [
            37.1773711,
            36.1995574
          ],
          [
            37.1773354,
            36.1991933
          ],
          [
            37.1775789,
            36.1993609
          ],
          [
            37.1773711,
            36.1995574
          ]
        ]
      ]
    },
    "boundary_source": "OpenStreetMap way/191198541",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: عودة عامة متفاوتة في سوريا، لكن لا دليل خاصاً موثقاً باسترداد حقوق هذه المنطقة كاملة؛ يبقى التحقق حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "salahuddin-aleppo",
    "name": "صلاح الدين",
    "governorate": "حلب",
    "category": "mixed",
    "level": "review",
    "lat": 36.18,
    "lng": 37.11,
    "radius": 1200,
    "reason": "أبنية على أراض دولة/زراعية/خاصة غير مخصصة للبناء وطوابق مخالفة لا يحق إعادة بنائها، وملكيات مفقودة الوثائق",
    "source": "فوكس حلب",
    "sourceUrl": "https://focusaleppo.com/2026/12/25/%d8%ad%d9%8a%d9%91-%d8%b5%d9%84%d8%a7%d8%ad-%d8%a7%d9%84%d8%af%d9%8a%d9%86-%d8%a8%d8%ad%d9%84%d8%a8/",
    "polygon_geojson": {
      "type": "Polygon",
      "coordinates": [
        [
          [
            37.112841,
            36.1926246
          ],
          [
            37.1183475,
            36.1784476
          ],
          [
            37.1239578,
            36.1803481
          ],
          [
            37.1270535,
            36.1804782
          ],
          [
            37.1211344,
            36.1966442
          ],
          [
            37.1216065,
            36.1938281
          ],
          [
            37.1190718,
            36.1932177
          ],
          [
            37.118597,
            36.1956637
          ],
          [
            37.112841,
            36.1926246
          ]
        ]
      ]
    },
    "boundary_source": "OpenStreetMap way/234947840",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا دليل خاصاً موثقاً بتسوية شاملة؛ تبقى مراجعة أصل الملكية حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "tishrin-west-villages",
    "name": "قرى سد تشرين الغربية: شاش البوبنا ويوسف باشا وخربة خالد والسعيدين والحج حسين وحويجة الذرة وخربة تويني",
    "governorate": "حلب",
    "category": "displacement",
    "level": "review",
    "lat": 36.38,
    "lng": 38.18,
    "radius": 4000,
    "reason": "طردت قسد مئات العائلات ومنعت عودتها ثم تحولت القرى لحزام أمني حول السد وهُجّرت مجدداً بالقصف 2024-2025؛ المرصد السوري مصدر وحيد/أساسي بلا تأكيد مستقل — ثقة منخفضة، لا يُعتمد وحده للحظر",
    "source": "المرصد السوري",
    "sourceUrl": "https://www.syriahr.com/en/49785/",
    "confidence": "low",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: عودة عامة متفاوتة في سوريا، لكن لا دليل خاصاً موثقاً باسترداد حقوق هذه المنطقة كاملة؛ يبقى التحقق حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "qara-qozak-cluster",
    "name": "قره قوزاق–الشيوخ–القبة–تل أحمر–بوراز (ضفاف بحيرة تشرين)",
    "governorate": "حلب",
    "category": "flooding",
    "level": "review",
    "lat": 36.75,
    "lng": 38.05,
    "radius": 5000,
    "reason": "غمرت مياه بحيرة تشرين أراضي ومنازل بعد إغلاق العنفات إثر سيطرة قسد على السد 2015",
    "source": "الغربال",
    "sourceUrl": "https://www.algherbal.com/archives/3210",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: الغمر قائم والأرض تحت الماء/البحيرة؛ لا عودة ولا استرداد موثق.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "maizila-ghazala",
    "name": "معيزيلة وغزالة شرقية (أصل مغمور)",
    "governorate": "الرقة",
    "category": "flooding",
    "level": "banned",
    "lat": 35.95,
    "lng": 38.55,
    "radius": 1500,
    "reason": "قريتان غمرتهما بحيرة الأسد وانتقل سكانهما إلى شعيب الذكر",
    "source": "eSyria",
    "sourceUrl": "https://www.esyria.sy/2009/07/%D9%82%D8%B1%D9%8A%D8%A9-%D8%B4%D8%B9%D9%8A%D8%A8-%D8%A7%D9%84%D8%B0%D9%83%D8%B1-%D8%A7%D8%A8%D9%86%D8%A9-%D8%A7%D9%84%D9%81%D8%B1%D8%A7%D8%AA",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: الغمر قائم والأرض تحت الماء/البحيرة؛ لا عودة ولا استرداد موثق.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "jarniya-origin",
    "name": "الجرنية (أصل المغمورين)",
    "governorate": "الرقة",
    "category": "flooding",
    "level": "review",
    "lat": 36.05,
    "lng": 38.45,
    "radius": 3000,
    "reason": "أراض غمرتها بحيرة سد الفرات ونُقل أهلها قسراً إلى الحسكة بتعويضات منقوصة جداً",
    "source": "تلفزيون سوريا/مرصد",
    "sourceUrl": "https://marsad.app/news/6ad588e373c30a5b30073e24/",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: الغمر قائم والأرض تحت الماء/البحيرة؛ لا عودة ولا استرداد موثق.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "bayn-jisrayn",
    "name": "بين الجسرين – الكورنيش الجنوبي",
    "governorate": "الرقة",
    "category": "expropriation",
    "level": "review",
    "lat": 35.94,
    "lng": 39.01,
    "radius": 1200,
    "reason": "أراض مستملكة بقرارات 1983-1984 بقيت خالية عقوداً وأزالت البلدية أشجار أصحابها لتوسعة الكورنيش بلا تعويض",
    "source": "Syria TV أرشيف",
    "sourceUrl": "https://archive.org/details/SYRIATV_20260925_140000",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "mabrouka",
    "name": "المبروكة",
    "governorate": "الحسكة",
    "category": "agrarian",
    "level": "review",
    "lat": 36.85,
    "lng": 40.75,
    "radius": 2000,
    "reason": "أراض مصادرة بالإصلاح الزراعي وُزعت على المغمورين ضمن هندسة ديموغرافية",
    "source": "سوريا الطازجة",
    "sourceUrl": "https://freshsyria.net/archives/143736",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: الحزام العربي بلا آلية استرداد منفذة؛ لجان اندماج 2026 ناقشت إزالة آثاره وبيوع أراضٍ مستولى عليها موثقة — يبقى بلا تسوية. (حالة ما بعد السقوط من المرصد السوري وحده — غير مؤكدة بمصدر مستقل)",
    "status_source": "المرصد السوري — لجان الاندماج والحزام العربي",
    "status_source_url": "https://www.syriahr.com/en/382228/",
    "status_date": "2026"
  },
  {
    "id": "basil-khabur-lake",
    "name": "بحيرة سد الباسل (الخابور) جنوب الحسكة",
    "governorate": "الحسكة",
    "category": "flooding",
    "level": "review",
    "lat": 36.3,
    "lng": 40.75,
    "radius": 6000,
    "reason": "مصدر مهني 1998: الخزان سيغمر نحو 8200 هكتار وسيُرحَّل نحو 30 ألف شخص مع وعد تعويض؛ ما نُفذ فعلاً غير موثق",
    "source": "Water Power Magazine",
    "sourceUrl": "https://www.waterpowermagazine.com/analysis/full-of-eastern-promise/",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: الغمر قائم والأرض تحت الماء/البحيرة؛ لا عودة ولا استرداد موثق.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "qamishli-convent",
    "name": "دير راهبات الأرمن الكاثوليك ومدرسة راهبات الحكمة (القامشلي)",
    "governorate": "الحسكة",
    "category": "awqaf",
    "level": "review",
    "lat": 37.05,
    "lng": 41.22,
    "radius": 300,
    "reason": "صادر البعث العقار 1967 وحوله لمدرسة حكومية، واستعادته الكنيسة قضائياً مؤخراً",
    "source": "نبض/هاوار",
    "sourceUrl": "https://nabdapp.com/t/182680236-f72f75",
    "restitution_status": "in_progress",
    "status_after_fall": "بعد السقوط: جرد الأوقاف واسترداد المعتدى عليه جارٍ بلا سجل كامل منشور؛ لم تثبت إعادة شاملة لهذه المنطقة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "qamishli-khalij-masarif",
    "name": "حي الخليج وحي المصارف (القامشلي)",
    "governorate": "الحسكة",
    "category": "seizure",
    "level": "banned",
    "lat": 37.05,
    "lng": 41.23,
    "radius": 800,
    "reason": "استولت قسد على بيوت فارغة بعد مغادرة أصحابها ومنحتها لقادة تابعين لها",
    "source": "AINA/عنب بلدي",
    "sourceUrl": "http://www.aina.org/news/20250114130213.htm",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "qamishli-wusta-gharbi",
    "name": "الحي الوسطى والحي الغربي (القامشلي)",
    "governorate": "الحسكة",
    "category": "seizure",
    "level": "banned",
    "lat": 37.05,
    "lng": 41.21,
    "radius": 800,
    "reason": "كُسرت أقفال بيوت مسيحيين وفُتحت قسراً نهاية 2024",
    "source": "AINA",
    "sourceUrl": "http://www.aina.org/news/20250114130213.htm",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "hasakah-shahada-mahatta",
    "name": "مساكن الشهداء ومساكن المحطة وتل عزا",
    "governorate": "الحسكة",
    "category": "seizure",
    "level": "banned",
    "lat": 36.5,
    "lng": 40.75,
    "radius": 1500,
    "reason": "بيوت مسيحيين كُسرت أقفالها وأُسكن فيها مهجرون من عفرين وحلب",
    "source": "AINA",
    "sourceUrl": "http://www.aina.org/news/20250114130213.htm",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "qamishli-security-square",
    "name": "المربع الأمني – غربي كنيسة مار يعقوب النصيبيني (القامشلي)",
    "governorate": "الحسكة",
    "category": "seizure",
    "level": "review",
    "lat": 37.05,
    "lng": 41.22,
    "radius": 500,
    "reason": "بيع عقار سرياني بتزوير بيانات وتواقيع أصحابه بتغطية متنفذين في النظام والإدارة الذاتية",
    "source": "AINA",
    "sourceUrl": "http://Aina.org/news/20220711154003.htm",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "khabur-assyrian-villages",
    "name": "تل جزيرة وتل باز وتل نصري (الخابور)",
    "governorate": "الحسكة",
    "category": "seizure",
    "level": "review",
    "lat": 36.65,
    "lng": 40.55,
    "radius": 3000,
    "reason": "احتلت قوات كردية قريتين آشوريتين وأُسكن أكثر من 150 لاجئاً كردياً من عفرين في تل نصري",
    "source": "AINA",
    "sourceUrl": "http://www.aina.org/news/20180706120829.htm",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "tal-tamr-khabur",
    "name": "تل تمر وقرى الخابور الآشورية",
    "governorate": "الحسكة",
    "category": "displacement",
    "level": "review",
    "lat": 36.67,
    "lng": 40.37,
    "radius": 6000,
    "reason": "اجتاح داعش القرى 2015 وخطف مئات وهجّر آلافاً وبقيت شبه خالية مع اتهامات استيلاء لاحقة",
    "source": "المركز الثقافي القبطي",
    "sourceUrl": "https://copticocc.org/%d8%af%d8%a7%d8%b9%d8%b4-%d8%aa%d9%82%d8%ad%d8%aa%d9%85-%d8%a7%d9%84%d9%82%d8%b1%d9%89-%d8%a7%d9%84%d8%a2%d8%b4%d9%88%d8%b1%d9%8a%d8%a9-%d9%81%d9%8a-%d8%a7%d9%84%d8%ad%d8%b3%d9%83%d8%a9-%d9%88%d8%aa/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: عودة عامة متفاوتة في سوريا، لكن لا دليل خاصاً موثقاً باسترداد حقوق هذه المنطقة كاملة؛ يبقى التحقق حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "ariha-ghanaim",
    "name": "أريحا (مكاتب الغنائم)",
    "governorate": "إدلب",
    "category": "seizure",
    "level": "review",
    "lat": 35.82,
    "lng": 36.6,
    "radius": 1500,
    "reason": "صودرت بيوت غائبين بمكاتب الغنائم منذ 2015 وأُسكنت مهجرين، والتسليم للملاك جار ببطء مع رفض إخلاء",
    "source": "المدن عبر نبض",
    "sourceUrl": "https://nabdapp.com/t/181731114-b27575",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "maarat-misrin-ghanaim",
    "name": "معرة مصرين (مكاتب الغنائم)",
    "governorate": "إدلب",
    "category": "seizure",
    "level": "review",
    "lat": 36.02,
    "lng": 36.68,
    "radius": 1200,
    "reason": "ضمن مناطق تسليم العقارات المصادرة بمكاتب الغنائم لملاكها الأصليين",
    "source": "المدن عبر نبض",
    "sourceUrl": "https://nabdapp.com/t/181731114-b27575",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "rashdiya-deir",
    "name": "حي الرشدية – شارع النهر (دير الزور)",
    "governorate": "دير الزور",
    "category": "seizure",
    "level": "banned",
    "lat": 35.33,
    "lng": 40.14,
    "radius": 800,
    "reason": "استولى الحرس الثوري على عقارات خاصة للمدنيين قرب المشفى الوطني ومشفى الساعي",
    "source": "نون بوست/الشرق العربي",
    "sourceUrl": "http://www.asharqalarabi.org.uk/جهاد-البناء-ي-دير-الزور--كي-تستولي-إيران-على-ممتلكات-السوريين_ad-id!513645.ks",
    "restitution_status": "partially_restored",
    "status_after_fall": "بعد السقوط: عودة واسعة لدير الزور والميادين والبوكمال 2025 لبيوت متضررة/ملغومة ونقص وثائق؛ العودة لا تسوّي البيوع القسرية/الاستيلاء هنا — يبقى محظوراً.",
    "status_source": "Levant24 — عودة دير الزور",
    "status_source_url": "https://levant24.com/news/2025/04/challenges-remain-in-rebuilding-war-torn-province-as-thousands-return-to-deir-ezzor/",
    "status_date": "2025-04"
  },
  {
    "id": "villas-deir",
    "name": "حي الفيلات (فيلات البلدية)",
    "governorate": "دير الزور",
    "category": "seizure",
    "level": "review",
    "lat": 35.32,
    "lng": 40.13,
    "radius": 700,
    "reason": "استخدمت الميليشيات الإيرانية فيلات مدنيين مقار اتصالات وآليات مخبأة بين المنازل",
    "source": "الشرق العربي",
    "sourceUrl": "http://www.asharqalarabi.org.uk/دير-الزور--السوريون-يرضون-تأجير-بيوتهم-للإيرانيين-خوًا-من-القص-الإسرائيلي_ad-id!525423.ks",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "hamidiya-jubaila-deir",
    "name": "الحميدية والجبيلة (دير الزور)",
    "governorate": "دير الزور",
    "category": "seizure",
    "level": "review",
    "lat": 35.34,
    "lng": 40.13,
    "radius": 1000,
    "reason": "اختارت الفصائل الإيرانية منازل في الحيين المدمرين قليلي السكان للتمويه",
    "source": "الشرق العربي",
    "sourceUrl": "http://www.asharqalarabi.org.uk/دير-الزور--السوريون-يرضون-تأجير-بيوتهم-للإيرانيين-خوًا-من-القص-الإسرائيلي_ad-id!525423.ks",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "mayadin-tammu",
    "name": "حي التمو وحاوي/المجري (الميادين)",
    "governorate": "دير الزور",
    "category": "seizure",
    "level": "banned",
    "lat": 35.02,
    "lng": 40.45,
    "radius": 1500,
    "reason": "شهادات أهالي حي التمو/الميادين عن تهديد وبيع قسري بأسعار زهيدة لميليشيات إيران منذ 2018 ورفض إخلاء بيوت مبيوعة قسراً؛ الاستيلاء على الملكية موثق بشهادات لا بخبر المرصد وحده",
    "source": "963 ميديا — شهادات أهالي الميادين",
    "sourceUrl": "https://963media.com/archives/42604",
    "confidence": "medium",
    "restitution_status": "partially_restored",
    "status_after_fall": "بعد السقوط: عودة واسعة لدير الزور والميادين والبوكمال 2025 لبيوت متضررة/ملغومة ونقص وثائق؛ العودة لا تسوّي البيوع القسرية/الاستيلاء هنا — يبقى محظوراً.",
    "status_source": "Levant24 — عودة دير الزور",
    "status_source_url": "https://levant24.com/news/2025/04/challenges-remain-in-rebuilding-war-torn-province-as-thousands-return-to-deir-ezzor/",
    "status_date": "2025-04"
  },
  {
    "id": "bukamal-jamiyat",
    "name": "حي الجمعيات والبيوع القسرية (البوكمال)",
    "governorate": "دير الزور",
    "category": "seizure",
    "level": "banned",
    "lat": 34.45,
    "lng": 40.92,
    "radius": 1000,
    "reason": "ضغطت جهاد البناء بالتهديد لبيع الفيلات ومن رفض أُدرج عقاره في مخططات الهدم، وإنذار نحو 50 منزلاً بالإخلاء بطلب مكتب الأصدقاء وبيوع قسرية بربع القيمة",
    "source": "نون بوست/الشرق العربي؛ المرصد",
    "sourceUrl": "http://www.asharqalarabi.org.uk/جهاد-البناء-ي-دير-الزور--كي-تستولي-إيران-على-ممتلكات-السوريين_ad-id!513645.ks",
    "restitution_status": "partially_restored",
    "status_after_fall": "بعد السقوط: عودة واسعة لدير الزور والميادين والبوكمال 2025 لبيوت متضررة/ملغومة ونقص وثائق؛ العودة لا تسوّي البيوع القسرية/الاستيلاء هنا — يبقى محظوراً.",
    "status_source": "Levant24 — عودة دير الزور",
    "status_source_url": "https://levant24.com/news/2025/04/challenges-remain-in-rebuilding-war-torn-province-as-thousands-return-to-deir-ezzor/",
    "status_date": "2025-04"
  },
  {
    "id": "hari-bukamal",
    "name": "الهري (ريف البوكمال)",
    "governorate": "دير الزور",
    "category": "seizure",
    "level": "banned",
    "lat": 34.4,
    "lng": 40.95,
    "radius": 1000,
    "reason": "استولى الحرس الثوري على بيوت وحولها مقار تصنيع ألغام ومخازن سلاح ورفض إخلاءها بحجة منطقة عسكرية",
    "source": "IFMAT",
    "sourceUrl": "https://www.ifmat.org/07/19/irgc-refuse-to-evacuate-civilian-houses-in-al-bokamal-countryside/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "ashara-cluster",
    "name": "العشارة وموحسن والبوليل والمريعية وبقرص والسبيخان ودبلان",
    "governorate": "دير الزور",
    "category": "seizure",
    "level": "review",
    "lat": 35.1,
    "lng": 40.45,
    "radius": 8000,
    "reason": "ضمن مناطق توثيق استيلاء الميليشيات الإيرانية والنظام على 1097 وحدة (1001 أرض زراعية و50 محلاً و46 منزلاً) منذ 2021؛ المرصد السوري مصدر وحيد/أساسي بلا تأكيد مستقل — ثقة منخفضة، لا يُعتمد وحده للحظر",
    "source": "المرصد السوري",
    "sourceUrl": "https://www.syriahr.com/en/228223/",
    "confidence": "low",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "suwayda-bedouin-maqwas",
    "name": "حي المقوس والحروبي والمشورب / مدينة السويداء",
    "governorate": "السويداء",
    "category": "displacement",
    "level": "banned",
    "lat": 32.715,
    "lng": 36.555,
    "radius": 2500,
    "reason": "هُجّر بدو المقوس وتجمعات العشائر قسراً في تموز 2025 بعد هجمات فصائل درزية، واستُولي على بيوت وسُرقت أو حُرقت، والعودة مرفوضة/غير آمنة حتى أواخر 2026",
    "source": "لجنة التحقيق الأممية 2026؛ رويترز؛ صفحات سورية",
    "sourceUrl": "https://news.un.org/en/story/2026/03/1167210",
    "restitution_status": "new_displacement",
    "status_after_fall": "تهجير جديد بعد السقوط (تموز 2025): نحو 155 ألفاً من السويداء عاجزون عن العودة آذار 2026 وكل البدو تقريباً مهجرون وعودة محدودة جداً — يبقى محظوراً.",
    "status_source": "The Truce Record — عودة السويداء 2026",
    "status_source_url": "https://www.thetrucerecord.org/returning-to-sweida-syria-who-has-gone-home-2026",
    "status_date": "2026-12"
  },
  {
    "id": "suwayda-bedouin-shahba",
    "name": "حي البدو في شهبا وتل لحف وميامس وعفينة",
    "governorate": "السويداء",
    "category": "displacement",
    "level": "banned",
    "lat": 32.853,
    "lng": 36.631,
    "radius": 4000,
    "reason": "طُردت عائلات بدوية من شهبا ومحيطها في تموز 2025، واحتُجز أفرادها، وبقيت العودة ممنوعة عملياً مع شهادات استيلاء على منازل وبيع أثاثها",
    "source": "لجنة التحقيق الأممية 2026؛ الأناضول؛ صفحات سورية",
    "sourceUrl": "https://news.un.org/en/story/2026/03/1167210",
    "restitution_status": "new_displacement",
    "status_after_fall": "تهجير جديد بعد السقوط (تموز 2025): نحو 155 ألفاً من السويداء عاجزون عن العودة آذار 2026 وكل البدو تقريباً مهجرون وعودة محدودة جداً — يبقى محظوراً.",
    "status_source": "The Truce Record — عودة السويداء 2026",
    "status_source_url": "https://www.thetrucerecord.org/returning-to-sweida-syria-who-has-gone-home-2026",
    "status_date": "2026-12"
  },
  {
    "id": "suwayda-bedouin-villages",
    "name": "قرى البدو: الثعلة والكفر وسهوة بلاطة والرحى ولوزة ورجم الزيتون والمنصورة",
    "governorate": "السويداء",
    "category": "displacement",
    "level": "banned",
    "lat": 32.72,
    "lng": 36.47,
    "radius": 9000,
    "reason": "نحو 25 قرية بدوية هُجّرت بالكامل بعد حرق وتخريب في تموز 2025، وطُرد تقريباً كل بدو المحافظة من مناطق سيطرة الفصائل الدرزية، والعودة مرفوضة حتى أواخر 2026",
    "source": "لجنة التحقيق الأممية 2026؛ رويترز؛ ممثلو العشائر",
    "sourceUrl": "https://news.un.org/en/story/2026/03/1167210",
    "restitution_status": "new_displacement",
    "status_after_fall": "تهجير جديد بعد السقوط (تموز 2025): نحو 155 ألفاً من السويداء عاجزون عن العودة آذار 2026 وكل البدو تقريباً مهجرون وعودة محدودة جداً — يبقى محظوراً.",
    "status_source": "The Truce Record — عودة السويداء 2026",
    "status_source_url": "https://www.thetrucerecord.org/returning-to-sweida-syria-who-has-gone-home-2026",
    "status_date": "2026-12"
  },
  {
    "id": "sultaniya-homs-law10",
    "name": "حي السلطانية (حمص) / قانون 10",
    "governorate": "حمص",
    "category": "regulation",
    "level": "review",
    "lat": 34.704,
    "lng": 36.682,
    "radius": 700,
    "reason": "من أولى المناطق التي حددها وزير الإدارة المحلية لتطبيق القانون 10 مع بابا عمرو وجوبر حمص؛ الحي مدمر ومهجور، ولم يثبت تنفيذ تنظيم ناقل للملكية بعد",
    "source": "مركز كارنيغي للشرق الأوسط — سياسات نزع الملكية",
    "sourceUrl": "https://nube.ceip.org/middle-east/diwan/2018/05/the-politics-of-dispossession",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: المرسوم 66 والقانون 10 لم يُلغيا؛ تعليق/مراجعة جزئية بلا تسوية حقوق نهائية، فالحقوق غير مستردة.",
    "status_source": "هيومن رايتس ووتش — إعادة الإعمار وحقوق الملكية 2026",
    "status_source_url": "https://www.hrw.org/node/394277/printable/print",
    "status_date": "2026-09-27"
  },
  {
    "id": "tishreen-damascus",
    "name": "حي تشرين (شمال القابون)",
    "governorate": "دمشق",
    "category": "seizure",
    "level": "review",
    "lat": 33.551,
    "lng": 36.331,
    "radius": 600,
    "reason": "نحو 18 ألفاً خارج بيوتهم، هدم نحو 6000 منزل، ونقل نحو 100 عقار كبير بمسارات ملتوية 2018-2022 مع بيع مزدوج باستغلال وكالات كاتب عدل غير مسجلة ومنع أمني من الوصول؛ وخطط إعادة تطوير تشمل أراضي مهجرين",
    "source": "سوريا اليوم / بلاغ مفوضية حقوق الإنسان OHCHR 2026",
    "sourceUrl": "https://www.syria-today.org/%d9%85%d9%86-%d8%a7%d9%84%d8%af%d9%85%d8%a7%d8%b1-%d8%a5%d9%84%d9%89-%d8%a7%d9%84%d9%85%d8%ad%d8%a7%d9%83%d9%85-%d9%85%d8%b9%d8%b1%d9%83%d8%a9-%d8%a7%d9%84%d8%b3%d9%88%d8%b1%d9%8a%d9%8a%d9%86-%d8%a7%d9%84/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "saraqib-idlib",
    "name": "سراقب وأراضيها شرق سكة الحجاز",
    "governorate": "إدلب",
    "category": "seizure",
    "level": "review",
    "lat": 35.862,
    "lng": 36.801,
    "radius": 6000,
    "reason": "بعد سيطرة النظام: استيلاء ميليشيات على بيوت وأملاك مدنيين ومنع الأهالي من الوصول، وطرح أراضٍ زراعية واسعة في سراقب وأبو الظهور بمزادات استثمار واشتراط عودة المهجرين وتسوية أوضاعهم لاستردادها",
    "source": "مركز الشرق العربي للدراسات",
    "sourceUrl": "https://www.asharqalarabi.org.uk/%D8%B9%D8%A8%D8%B1-%D8%A7%D9%84%D9%85%D8%B2%D8%A7%D8%AF%D8%A7%D8%AA-%D8%A7%D9%84%D8%B9%D9%84%D9%86%D9%8A%D8%A9--%D8%A7%D9%84%D9%86%D8%B8%D8%A7%D9%85-%D9%8A%D8%B3%D8%AA%D9%88%D9%84%D9%8A-%D8%B9%D9%84%D9%89-%D8%A3%D9%85%D9%84%D8%A7%D9%83-%D8%A7%D9%84%D9%86%D8%A7%D8%B2%D8%AD%D9%8A%D9%86-%D8%B1%D9%8A%D9%81-%D8%A5%D8%AF%D9%84%D8%A8_ad-id!498762.ks",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "sbeineh-camp",
    "name": "مخيم سبينة (لاجئون فلسطينيون)",
    "governorate": "ريف دمشق",
    "category": "seizure",
    "level": "review",
    "lat": 33.437,
    "lng": 36.301,
    "radius": 800,
    "reason": "استيلاء أجهزة أمنية وميليشيات على بيوت لاجئين فلسطينيين وهدم ومصادرة بعد الاستيلاء",
    "source": "مركز الشرق العربي للدراسات",
    "sourceUrl": "http://www.asharqalarabi.org.uk/الجيش-الروسي-يستولي-على-أملاك-للاجئين-لسطينيين-ي-المخيمات-والأسد-يصادر-الكثير-منها-بالقوة_ad-id!446672.ks",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "khan-shih-camp",
    "name": "مخيم خان الشيح (لاجئون فلسطينيون)",
    "governorate": "ريف دمشق",
    "category": "seizure",
    "level": "review",
    "lat": 33.361,
    "lng": 36.093,
    "radius": 1000,
    "reason": "استيلاء أجهزة أمنية وميليشيات على بيوت لاجئين فلسطينيين وهدم ومصادرة بعد الاستيلاء",
    "source": "مركز الشرق العربي للدراسات",
    "sourceUrl": "http://www.asharqalarabi.org.uk/الجيش-الروسي-يستولي-على-أملاك-للاجئين-لسطينيين-ي-المخيمات-والأسد-يصادر-الكثير-منها-بالقوة_ad-id!446672.ks",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "aidin-camp-homs",
    "name": "مخيم العائدين (حمص)",
    "governorate": "حمص",
    "category": "seizure",
    "level": "review",
    "lat": 34.728,
    "lng": 36.692,
    "radius": 600,
    "reason": "استيلاء أجهزة أمنية وميليشيات على بيوت لاجئين فلسطينيين وهدم ومصادرة بعد الاستيلاء",
    "source": "مركز الشرق العربي للدراسات",
    "sourceUrl": "http://www.asharqalarabi.org.uk/الجيش-الروسي-يستولي-على-أملاك-للاجئين-لسطينيين-ي-المخيمات-والأسد-يصادر-الكثير-منها-بالقوة_ad-id!446672.ks",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "raml-camp-latakia",
    "name": "مخيم الرمل (اللاذقية)",
    "governorate": "اللاذقية",
    "category": "seizure",
    "level": "review",
    "lat": 35.515,
    "lng": 35.782,
    "radius": 700,
    "reason": "استيلاء أجهزة أمنية وميليشيات على بيوت لاجئين فلسطينيين وهدم ومصادرة بعد الاستيلاء",
    "source": "مركز الشرق العربي للدراسات",
    "sourceUrl": "http://www.asharqalarabi.org.uk/الجيش-الروسي-يستولي-على-أملاك-للاجئين-لسطينيين-ي-المخيمات-والأسد-يصادر-الكثير-منها-بالقوة_ad-id!446672.ks",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "dhiyabiya-hujaira",
    "name": "الذيابية والحجيرة (جنوب دمشق)",
    "governorate": "ريف دمشق",
    "category": "seizure",
    "level": "review",
    "lat": 33.425,
    "lng": 36.325,
    "radius": 1200,
    "reason": "استيلاء ميليشيات إيرانية على بيوت كثيرة وتمركز فيها ومنع الأهالي من العودة؛ وبعض العائدين في الذيابية أُجبروا على مشاركة بيوتهم مع عائلات موالية",
    "source": "Eurasia Review / مركز الشرق العربي",
    "sourceUrl": "https://eurasia.ro/2020/11/13/is-iran-reproducing-lebanon-example-in-syria/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "north-hama-villages-2025",
    "name": "عنقود قرى ريف حماة الشمالي المهجرة بعد 2024: مريود والمبطن والزغبل والفن القبلي والفن الوسطاني والشاطي وطوبا وأبو منسف والخرسان وكفر الطون وأرزة والشيخ علي قاصون",
    "governorate": "حماة",
    "category": "displacement",
    "level": "review",
    "lat": 35.31,
    "lng": 36.8,
    "radius": 9000,
    "reason": "أهالي قرى شمال حماة ما زالوا مهجرين وممنوعين من العودة، وأراضٍ عُرضت للاستثمار دون رضا المالكين؛ الملكية ما زالت باسم الأهالي بحسب المصدر، لذا مشبوه لا محظور",
    "source": "Levant News / سوريا الغد",
    "sourceUrl": "https://levant-news.com/en/article/displacement-of-residents-from-14-villages-in-northern-hama-countryside-continues-amid-fears-of-demographic-changeseptember-3,-2026,-3:38-pm",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: عودة عامة متفاوتة في سوريا، لكن لا دليل خاصاً موثقاً باسترداد حقوق هذه المنطقة كاملة؛ يبقى التحقق حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "bayda-ras-nabaa-baniyas",
    "name": "البيضا ورأس النبع (بانياس)",
    "governorate": "طرطوس",
    "category": "displacement",
    "level": "review",
    "lat": 35.152,
    "lng": 35.952,
    "radius": 1500,
    "reason": "مجزرة أيار 2013 مع نهب محتويات البيوت وتدمير واعتقال عائلات عائدة وتهجير ومنع عودة؛ لم يثبت نقل ملكية رسمي",
    "source": "الوحدة نقلاً عن توثيق الشبكة السورية لحقوق الإنسان",
    "sourceUrl": "https://ouruba.alwehda.gov.sy/?p=155445",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: عودة عامة متفاوتة في سوريا، لكن لا دليل خاصاً موثقاً باسترداد حقوق هذه المنطقة كاملة؛ يبقى التحقق حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "jabal-akrad-salma",
    "name": "عنقود جبل الأكراد: سلمى وكنسبا وكبانة والدويركة",
    "governorate": "اللاذقية",
    "category": "displacement",
    "level": "review",
    "lat": 35.72,
    "lng": 36.1,
    "radius": 7000,
    "reason": "نحو 15 سنة تهجير وبيوت مدمرة وألغام وذخائر غير منفجرة تمنع العودة والعمل؛ لم يثبت استيلاء أو نقل ملكية محدد",
    "source": "وكالة أنباء هاوار ANF",
    "sourceUrl": "https://arabic.anfnewtest.com/ar/144220",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: عودة عامة متفاوتة في سوريا، لكن لا دليل خاصاً موثقاً باسترداد حقوق هذه المنطقة كاملة؛ يبقى التحقق حالة بحالة.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "asaliya-jableh",
    "name": "العسالية (جبلة)",
    "governorate": "اللاذقية",
    "category": "seizure",
    "level": "review",
    "lat": 35.37,
    "lng": 35.95,
    "radius": 800,
    "reason": "ضمن أحداث الساحل آذار 2025: استيلاء على بيوت وأراضٍ ومزارع وطرد مالكين وحرق محاصيل",
    "source": "يلا سوريا نقلاً عن ورقة سياسات",
    "sourceUrl": "https://yallasyrianews.com/a/134199",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "sanawbar-hanadi",
    "name": "صنوبر الهنادي (ريف اللاذقية الجنوبي)",
    "governorate": "اللاذقية",
    "category": "seizure",
    "level": "review",
    "lat": 35.475,
    "lng": 35.855,
    "radius": 800,
    "reason": "ضمن أحداث الساحل آذار 2025: استيلاء على بيوت وأراضٍ ومزارع وطرد مالكين",
    "source": "يلا سوريا نقلاً عن ورقة سياسات",
    "sourceUrl": "https://yallasyrianews.com/a/134199",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لجان غصب بيّن/محاكم في بعض المحافظات أعادت حالات فردية، بلا دليل باسترداد شامل لهذه المنطقة.",
    "status_source": "ComeSyria — استرداد منزل محتل",
    "status_source_url": "https://comesyria.com/en/guides/reclaiming-an-occupied-home-in-syria",
    "status_date": "2026-12"
  },
  {
    "id": "maydanki-lake-afrin",
    "name": "بحيرة ميدانكي / سد 17 نيسان (عفرين)",
    "governorate": "حلب",
    "category": "flooding",
    "level": "review",
    "lat": 36.605,
    "lng": 36.945,
    "radius": 3500,
    "reason": "بحيرة السد غمرت أراضي الوادي، وشملت كلفة المشروع استملاك أراضي البحيرة؛ كفاية التعويض وعدد المهجرين غير موثقين",
    "source": "ComeSyria — سد 17 نيسان",
    "sourceUrl": "https://comesyria.com/ar/amakin/sadd-17-nisan-afrin",
    "restitution_status": "blocked",
    "status_after_fall": "بعد السقوط: الغمر قائم والأرض تحت الماء/البحيرة؛ لا عودة ولا استرداد موثق.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "huraytan-aleppo",
    "name": "حريتان / امتداد منطقة W3",
    "governorate": "حلب",
    "category": "expropriation",
    "level": "review",
    "lat": 36.285,
    "lng": 37.115,
    "radius": 2000,
    "reason": "امتداد استملاكات الليرمون وكفر حمرا إلى حريتان لتحويل ملكيات خاصة لمشاريع وجمعيات بتعويض متنازع عليه",
    "source": "فوكس حلب / الميادين",
    "sourceUrl": "https://focusaleppo.com/2026/05/18/%d8%a3%d8%b1%d8%a7%d8%b6%d9%8a-%d8%a7%d9%84%d9%84%d9%8a%d8%b1%d9%85%d9%88%d9%86-%d8%a7%d9%84%d9%81%d9%8a-%d8%ad%d9%84%d8%a8-%d9%82%d8%a7%d9%86%d9%88%d9%86-%d9%82%d8%af%d9%8a%d9%85-%d9%88%d8%aa%d8%b9%d9%88/",
    "restitution_status": "unknown",
    "status_after_fall": "بعد السقوط: لا إلغاء عام للاستملاكات القديمة ولا إعادة موثقة شاملة لهذه المنطقة؛ التحقق من أصل الأرض لازم.",
    "status_source": "PAX — استرداد ما سُلب في سوريا ما بعد الأسد",
    "status_source_url": "https://paxvoorvrede.nl/wp-content/uploads/2025/09/PAX_Syria-Report_Reclaiming-What-Was-Taken_v1.4.pdf",
    "status_date": "2025-09"
  },
  {
    "id": "coast-march-2025",
    "name": "قرى وأحياء الساحل المنكوبة آذار 2025 (اللاذقية وطرطوس وبانياس وجبلة والقرداحة)",
    "governorate": "اللاذقية وطرطوس",
    "category": "displacement",
    "level": "review",
    "lat": 35.45,
    "lng": 35.95,
    "radius": 25000,
    "reason": "عنف آذار 2025 بعد السقوط: قتل وتهجير عشرات الآلاف ونهب وحرق بيوت واحتلال ممتلكات موثق أممياً",
    "source": "لجنة التحقيق الأممية — الساحل كانون الثاني–آذار 2025",
    "sourceUrl": "https://reliefweb.int/report/syrian-arab-republic/violations-against-civilians-coastal-and-western-central-syria-january-march-2025-enar",
    "restitution_status": "new_displacement",
    "status_after_fall": "تهجير جديد بعد السقوط: لجنة التحقيق الأممية وثقت نهباً وحرقاً وتهجيراً واسعاً آذار 2025 واستمرار نهب واحتلال ممتلكات حتى آب 2025؛ لا استرداد شامل موثق — مراجعة كعنقود: الحرق/النهب لا ينقل الملكية، يُحظر فقط عقار محتل/مستولى عليه بعينه.",
    "status_source": "لجنة التحقيق الأممية — الساحل كانون الثاني–آذار 2025",
    "status_source_url": "https://reliefweb.int/report/syrian-arab-republic/violations-against-civilians-coastal-and-western-central-syria-january-march-2025-enar",
    "status_date": "2025-08-14"
  },
  {
    "id": "quneitra-buffer-2024",
    "name": "المنطقة العازلة وقرى القنيطرة ودرعا تحت الاحتلال الإسرائيلي منذ كانون الأول 2024",
    "governorate": "القنيطرة ودرعا",
    "category": "displacement",
    "level": "review",
    "lat": 33.05,
    "lng": 35.85,
    "radius": 15000,
    "reason": "احتلال إسرائيلي للمنطقة العازلة بعد السقوط وهدم بيوت وإخلاء قرى ومواقع عسكرية جديدة",
    "source": "العفو الدولية عبر Radio Free Syria — هدم القنيطرة",
    "sourceUrl": "https://radiofreesyria.com/amnesty-calls-for-war-crimes-investigation-into-israeli-demolitions-in-southern-syria/",
    "restitution_status": "new_displacement",
    "status_after_fall": "احتلال/تهجير جديد بعد السقوط منذ 8 كانون الأول 2024، هدم 23 بيتاً على الأقل حتى منتصف 2025 — مراجعة كعنقود: الاحتلال/الهدم لا ينقل الملكية، بيع المالك مشروع ويُتحقق من إمكان التسليم.",
    "status_source": "العفو الدولية عبر Radio Free Syria — هدم القنيطرة",
    "status_source_url": "https://radiofreesyria.com/amnesty-calls-for-war-crimes-investigation-into-israeli-demolitions-in-southern-syria/",
    "status_date": "2026"
  },
  {
    "id": "quniyah-yaqubiya-jdida",
    "name": "القنية واليعقوبية والجديدة (قرى مسيحية رُدت غالباً)",
    "governorate": "إدلب",
    "category": "seizure",
    "level": "review",
    "lat": 35.95,
    "lng": 36.35,
    "radius": 4000,
    "reason": "مصادرات حرب على بيوت وأراضي مسيحيين، رُد معظمها بعد السقوط بلجان محلية",
    "source": "أسوشيتد برس عبر Religion News — القنية وإدلب",
    "sourceUrl": "https://religionnews.com/2026/12/28/in-syrias-idlib-a-christmas-mass-signals-a-villages-comeback-after-years-of-dispossession/",
    "restitution_status": "partially_restored",
    "status_after_fall": "رجعت لأصحابها غالباً بعد السقوط: نحو 90% من سكان القنية عادوا ومعظم البيوت والأراضي رُدت، ونسبة صغيرة ما تزال مصادرة — استرداد جزئي كبير، تبقى مراجعة للتحقق الفردي لا حظر.",
    "status_source": "أسوشيتد برس عبر Religion News — القنية وإدلب",
    "status_source_url": "https://religionnews.com/2026/12/28/in-syrias-idlib-a-christmas-mass-signals-a-villages-comeback-after-years-of-dispossession/",
    "status_date": "2026-12-28"
  },
  {
    "id": "suwayda-druze-villages-2025",
    "name": "قرى السويداء الدرزية المحروقة/المهجرة تموز 2025",
    "governorate": "السويداء",
    "category": "displacement",
    "level": "review",
    "lat": 32.75,
    "lng": 36.55,
    "radius": 20000,
    "reason": "حرق ونهب بيوت في حتى 35 قرية درزية/مختلطة وتهجير واسع تموز 2025",
    "source": "The Truce Record — عودة السويداء 2026",
    "sourceUrl": "https://www.thetrucerecord.org/returning-to-sweida-syria-who-has-gone-home-2026",
    "restitution_status": "new_displacement",
    "status_after_fall": "تهجير جديد بعد السقوط: نحو 155 ألفاً عاجزون عن العودة آذار 2026 وعودة محدودة (عشرات الأسر بقرى معدودة) — مراجعة كعنقود: الحرق لا ينقل الملكية، يُحظر فقط عقار مستولى عليه بعينه. السويداء مستبعدة من السحب أصلاً.",
    "status_source": "The Truce Record — عودة السويداء 2026",
    "status_source_url": "https://www.thetrucerecord.org/returning-to-sweida-syria-who-has-gone-home-2026",
    "status_date": "2026-12"
  },
  {
    "id": "dimas-harasta-evictions-2024",
    "name": "مساكن الديماس وضاحية حرستا/مساكن الشرطة — إخلاءات بعد السقوط",
    "governorate": "ريف دمشق",
    "category": "seizure",
    "level": "review",
    "lat": 33.58,
    "lng": 36.08,
    "radius": 6000,
    "reason": "مداهمات وإخلاء واستيلاء على بيوت منذ 10 كانون الأول 2024 بلا أوامر قضائية موثقة من سوريون من أجل الحقيقة والعدالة",
    "source": "سوريون من أجل الحقيقة والعدالة — الديماس وحرستا",
    "sourceUrl": "https://stj-sy.org/wp-content/uploads/2025/02/STJ_Submits-Report-to-Damascus-Governorate-on-Cases-of-Home-Seizures-and-Arbitrary-Evictions-of-Homeowners-in-Harasta.pdf",
    "restitution_status": "new_displacement",
    "status_after_fall": "استيلاء جديد بعد السقوط موثق 2024-25 ولجان شكاوى بلا إنفاذ متسق — مراجعة حالة بحالة.",
    "status_source": "سوريون من أجل الحقيقة والعدالة",
    "status_source_url": "https://stj-sy.org/wp-content/uploads/2025/02/STJ_Submits-Report-to-Damascus-Governorate-on-Cases-of-Home-Seizures-and-Arbitrary-Evictions-of-Homeowners-in-Harasta.pdf",
    "status_date": "2025-02-26"
  },
  {
    "id": "rural-hama-alawi-villages-2025",
    "name": "قرى ريف حماة العلوية المصادرة أراضيها 2025 (منها أرزة ومعان)",
    "governorate": "حماة",
    "category": "seizure",
    "level": "review",
    "lat": 35.05,
    "lng": 36.75,
    "radius": 20000,
    "reason": "مصادرة أراضٍ وبيوت في 12 قرية بريف حماة وتهجير نحو ألفي أسرة 2025 رغم الملكية",
    "source": "وكالة اللجوء الأوروبية نقلاً عن المفوضية",
    "sourceUrl": "https://www.euaa.europa.eu/print/pdf/node/27131",
    "restitution_status": "new_displacement",
    "status_after_fall": "استيلاء/تهجير جديد بعد السقوط 2025 بلا استرداد شامل موثق — مراجعة كعنقود والتحقق بالقرية.",
    "status_source": "وكالة اللجوء الأوروبية",
    "status_source_url": "https://www.euaa.europa.eu/print/pdf/node/27131",
    "status_date": "2025-07"
  }
];
