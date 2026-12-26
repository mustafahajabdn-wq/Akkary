-- ربط رقم واتساب الموثق بهوية Supabase الداخلية للمعلن.
-- اختياري للتدقيق والحذف/الإلغاء السريع: الدخول يعمل قبله أيضاً،
-- لأن الخادم يشتق عنوان الهوية الاصطناعي من تجزئة الرقم.
-- آمن لإعادة التشغيل، بلا dollar-quoting.

create table if not exists public.advertiser_identities (
  phone text primary key,
  user_id uuid not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint advertiser_identities_phone_format
    check (phone ~ '^[1-9][0-9]{6,14}$')
);

alter table public.advertiser_identities enable row level security;

-- لا سياسات للزوار أو المستخدمين المسجلين؛ الخادم فقط عبر service_role.
