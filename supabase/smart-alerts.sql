-- طابو أخضر: التنبيهات الذكية — جدول alerts + قائمة إرسال واتساب.
-- آمن لإعادة التشغيل. بلا begin/commit (محرر /admin/sql).
-- الضوابط في app_settings وتُدار من الإعدادات العامة في الإدارة:
-- smart_alerts_enabled / duration_days / max_per_user / daily_limit / whatsapp_enabled

create extension if not exists pgcrypto;

create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  query text,
  city text,
  district text,
  village text,
  city_id text,
  district_id text,
  village_id text,
  operation_type text check (operation_type in ('sell','rent')),
  category text,
  max_price numeric check (max_price is null or max_price > 0),
  currency text,
  rooms integer check (rooms is null or rooms > 0),
  status text not null default 'active' check (status in ('active','paused')),
  expires_at timestamptz not null default (now() + interval '30 days'),
  last_notified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists alerts_active_idx on public.alerts (status, expires_at);
create index if not exists alerts_user_idx on public.alerts (user_id, created_at desc);

create table if not exists public.alert_deliveries (
  id uuid primary key default gen_random_uuid(),
  alert_id uuid not null references public.alerts(id) on delete cascade,
  user_id uuid not null,
  listing_id bigint not null,
  phone text,
  message text not null,
  token uuid not null default gen_random_uuid(),
  status text not null default 'pending' check (status in ('pending','sent','skipped')),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique (alert_id, listing_id)
);
create index if not exists alert_deliveries_pending_idx
  on public.alert_deliveries (status, created_at);
create index if not exists alert_deliveries_alert_day_idx
  on public.alert_deliveries (alert_id, created_at desc);

-- سجل التسليم صار لكل مطابقة لا للواتساب فقط: من بلا رقم/المحظور/
-- الواتساب المعطّل صف status='skipped' مع سبب صريح يظهر في /admin/alerts.
alter table public.alert_deliveries
  add column if not exists skip_reason text
  check (skip_reason in ('no_number','blocked','whatsapp_disabled'));

-- إعدادات افتراضية (لا تدهس ما ضبطه المدير)
insert into public.app_settings (key, value) values
  ('smart_alerts_enabled', 'true'),
  ('smart_alerts_duration_days', '30'),
  ('smart_alerts_max_per_user', '5'),
  ('smart_alerts_daily_limit', '3'),
  ('smart_alerts_whatsapp_enabled', 'true')
on conflict (key) do nothing;

-- مفاتيح التنبيهات إعدادات عامة: سياسة RLS الحالية على app_settings
-- قائمة بيضاء لا تشملها، فكانت القراءة العامة تعود بلا صفوف وتظهر
-- الميزة رغم ضبط الإدارة smart_alerts_enabled=false. سياسة قراءة
-- إضافية (permissive) لهذه المفاتيح الخمسة فقط، للزائر والمسجّل.
-- الواجهة تقرأها خادمياً أيضاً، وهذه تجعل القراءة المباشرة صحيحة.
alter table public.app_settings enable row level security;
drop policy if exists app_settings_smart_alerts_public_read on public.app_settings;
create policy app_settings_smart_alerts_public_read on public.app_settings
  for select to anon, authenticated
  using (key in (
    'smart_alerts_enabled',
    'smart_alerts_duration_days',
    'smart_alerts_max_per_user',
    'smart_alerts_daily_limit',
    'smart_alerts_whatsapp_enabled'
  ));

-- المدة والحد الأقصى من الإعدادات خادمياً: الإنشاء والتجديد يأخذان مدة
-- الإعدادات مهما أرسل العميل، وتجاوز حد الحساب يُرفض.
create or replace function public.smart_alerts_guard()
returns trigger language plpgsql security definer set search_path = public as $func$
declare
  v_days integer;
  v_max integer;
  v_count integer;
  v_enabled text;
begin
  if tg_op = 'INSERT' then
    select trim(both '"' from lower(trim(value::text)))
      into v_enabled from public.app_settings where key = 'smart_alerts_enabled';
    if v_enabled in ('false', '0') then
      raise exception 'smart_alerts_disabled';
    end if;
  end if;
  select coalesce(nullif(regexp_replace(value::text, '[^0-9]', '', 'g'), '')::integer, 30)
    into v_days from public.app_settings where key = 'smart_alerts_duration_days';
  v_days := least(greatest(coalesce(v_days, 30), 1), 365);
  if tg_op = 'INSERT' then
    select coalesce(nullif(regexp_replace(value::text, '[^0-9]', '', 'g'), '')::integer, 5)
      into v_max from public.app_settings where key = 'smart_alerts_max_per_user';
    v_max := least(greatest(coalesce(v_max, 5), 1), 50);
    select count(*) into v_count from public.alerts where user_id = new.user_id;
    if auth.uid() is not null and v_count >= v_max then
      raise exception 'smart_alerts_max_per_user';
    end if;
    new.status := coalesce(new.status, 'active'); -- ترحيل نجمة موقوفة يبقى موقوفاً
    new.expires_at := now() + make_interval(days => v_days);
  else
    new.user_id := old.user_id;
    new.created_at := old.created_at;
    -- أي تغيير في الانتهاء = تجديد بمدة الإعدادات من الآن
    if new.expires_at is distinct from old.expires_at then
      new.expires_at := now() + make_interval(days => v_days);
    end if;
    new.updated_at := now();
  end if;
  return new;
end;
$func$;
drop trigger if exists alerts_guard on public.alerts;
create trigger alerts_guard before insert or update on public.alerts
  for each row execute function public.smart_alerts_guard();

alter table public.alerts enable row level security;
alter table public.alert_deliveries enable row level security;
drop policy if exists alerts_own_select on public.alerts;
create policy alerts_own_select on public.alerts
  for select using (auth.uid() = user_id);
drop policy if exists alerts_own_insert on public.alerts;
create policy alerts_own_insert on public.alerts
  for insert with check (auth.uid() = user_id);
drop policy if exists alerts_own_update on public.alerts;
create policy alerts_own_update on public.alerts
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists alerts_own_delete on public.alerts;
create policy alerts_own_delete on public.alerts
  for delete using (auth.uid() = user_id);
-- alert_deliveries: لا سياسات عامة؛ الإدارة والخادم فقط (service_role).

-- ترحيل البحوث المحفوظة القديمة إلى تنبيهات (مرة واحدة، بلا تكرار،
-- ويتخطى بهدوء إن غابت أعمدة اختيارية في الجدول القديم)
do $mig$
begin
  if to_regclass('public.saved_searches') is null then return; end if;
  execute $q$
    insert into public.alerts
      (user_id, query, city, district, operation_type, category, max_price, status)
    select s.user_id, s.query, s.city, s.district,
      case when s.type in ('sell','rent') then s.type else null end,
      s.category, s.max_price,
      case when s.notif then 'active' else 'paused' end
    from public.saved_searches s
    where s.user_id is not null
      and not exists (
        select 1 from public.alerts a
        where a.user_id = s.user_id
          and coalesce(a.query,'') = coalesce(s.query,'')
          and coalesce(a.city,'') = coalesce(s.city,'')
          and coalesce(a.district,'') = coalesce(s.district,'')
      )
  $q$;
exception when others then
  raise notice 'saved_searches migration skipped: %', sqlerrm;
end;
$mig$;


-- توحيد النجمة ⭐ والتنبيهات 🔔: alerts المصدر الوحيد.
-- أعمدة فلاتر النجمة الإضافية حتى لا يضيع معيار عند الحفظ بالنجمة.
alter table public.alerts add column if not exists min_price numeric;
alter table public.alerts add column if not exists min_area numeric;
alter table public.alerts add column if not exists max_area numeric;
alter table public.alerts add column if not exists floor text;
alter table public.alerts add column if not exists facing text;
alter table public.alerts add column if not exists ownership_type text;

-- مزامنة حالة التفعيل والفلاتر الإضافية من النجوم القديمة المرحّلة،
-- وترحيل ما بقي منها (أُنشئ بعد الترحيل الأول) بلا تكرار وبلا فقدان.
do $uni$
begin
  if to_regclass('public.saved_searches') is null then return; end if;
  execute $q$
    insert into public.alerts
      (user_id, query, city, district, operation_type, category,
       min_price, max_price, ownership_type, status)
    select s.user_id, s.query, s.city, s.district,
      case when s.type in ('sell','rent') then s.type else null end,
      s.category, s.min_price, s.max_price, s.ownership_type,
      case when s.notif then 'active' else 'paused' end
    from public.saved_searches s
    where s.user_id is not null
      and not exists (
        select 1 from public.alerts a
        where a.user_id = s.user_id
          and coalesce(a.query,'') = coalesce(s.query,'')
          and coalesce(a.city,'') = coalesce(s.city,'')
          and coalesce(a.district,'') = coalesce(s.district,'')
      )
  $q$;
  execute $q$
    update public.alerts a set
      status = case when s.notif then 'active' else 'paused' end,
      min_price = coalesce(a.min_price, s.min_price),
      ownership_type = coalesce(a.ownership_type, s.ownership_type)
    from public.saved_searches s
    where a.user_id = s.user_id
      and coalesce(a.query,'') = coalesce(s.query,'')
      and coalesce(a.city,'') = coalesce(s.city,'')
      and coalesce(a.district,'') = coalesce(s.district,'')
      and a.last_notified_at is null
      and abs(extract(epoch from (a.updated_at - a.created_at))) < 120
  $q$;
exception when others then
  raise notice 'star unification skipped: %', sqlerrm;
end;
$uni$;

select
  (select count(*) from public.alerts) as alerts,
  (select count(*) from public.alerts where status='active') as active,
  (select count(*) from public.alert_deliveries where status='pending') as pending_whatsapp;
