-- طابو أخضر: جدول بلاغات إشكال الملكية في المنطقة
-- الصق هذا الملف كاملاً مرة واحدة في Supabase -> SQL Editor -> Run.
-- آمن لإعادة التشغيل: لا يحذف أي بيانات. بلا أي dollar-quoting
-- حتى لا ينكسر اللصق.
-- عند 3 بلاغات مفتوحة (جديد/قيد المراجعة) على إعلان واحد يُخفى
-- الإعلان تلقائياً من الكود الخادمي (admin_status = hidden_by_reports).

create table if not exists public.ownership_reports (
  id uuid primary key default gen_random_uuid(),
  listing_id bigint not null,
  city text,
  district text,
  report_type text not null
    check (report_type in ('awqaf', 'expropriation', 'possession', 'agrarian_reform', 'disputed', 'other')),
  description text check (description is null or char_length(description) <= 1000),
  contact_phone text check (contact_phone is null or contact_phone ~ '^9639[0-9]{8}$'),
  status text not null default 'new'
    check (status in ('new', 'reviewing', 'done')),
  reporter_ip_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- تحديث قيد الأنواع إن كان الجدول منشأ قبل إضافة «إصلاح زراعي/أرض انتفاع»:
-- إعادة تشغيل هذا الملف كاملاً تنفّذ هذا التحديث، أو نفّذ السطرين التاليين فقط.
alter table public.ownership_reports
  drop constraint if exists ownership_reports_report_type_check;
alter table public.ownership_reports
  add constraint ownership_reports_report_type_check
  check (report_type in ('awqaf', 'expropriation', 'possession', 'agrarian_reform', 'disputed', 'other'));

comment on table public.ownership_reports is
  'بلاغات إشكال ملكية في منطقة الإعلان: أوقاف، استملاك، وضع يد، إصلاح زراعي، متنازع عليها';
comment on column public.ownership_reports.report_type is
  'awqaf / expropriation / possession / agrarian_reform / disputed / other';
comment on column public.ownership_reports.status is 'new / reviewing / done';
comment on column public.ownership_reports.reporter_ip_hash is
  'بصمة مشفرة لعنوان المبلّغ لمنع الإغراق، لا العنوان نفسه';

create index if not exists ownership_reports_listing_idx
  on public.ownership_reports (listing_id, status);
create index if not exists ownership_reports_status_idx
  on public.ownership_reports (status, created_at desc);
create index if not exists ownership_reports_created_at_idx
  on public.ownership_reports (created_at desc);
create index if not exists ownership_reports_reporter_idx
  on public.ownership_reports (reporter_ip_hash, created_at desc)
  where reporter_ip_hash is not null;

-- تحديث updated_at تلقائياً.
create or replace function public.ownership_reports_touch_updated_at()
returns trigger
language plpgsql
as 'begin new.updated_at = now(); return new; end;';

drop trigger if exists ownership_reports_touch_updated_at on public.ownership_reports;
create trigger ownership_reports_touch_updated_at
  before update on public.ownership_reports
  for each row execute function public.ownership_reports_touch_updated_at();

-- الخصوصية: لا وصول للزوار أو المستخدمين المسجلين إطلاقاً.
-- الكتابة من نموذج البلاغ خادمياً بمفتاح service_role، والقراءة
-- والتعديل من لوحة التحكم عبر وكيل الإدارة بنفس المفتاح.
alter table public.ownership_reports enable row level security;
revoke all on public.ownership_reports from anon, authenticated;
grant select, insert, update, delete on public.ownership_reports to service_role;

-- للتحقق بعد التشغيل (اختياري): يجب أن يعيد عدد البلاغات بحسب الحالة.
-- select status, count(*) from public.ownership_reports group by 1;
