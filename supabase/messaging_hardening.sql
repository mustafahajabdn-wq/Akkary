-- تقوية نظام الرسائل — اختياري لكنه موصى به.
-- الموقع يعمل بدونه؛ هذا الملف يضيف ضمانات على مستوى قاعدة البيانات.
-- آمن لإعادة التشغيل. الصقه كاملاً في Supabase ← SQL Editor ← Run.

-- 1) معرّف عميل لكل رسالة: مطابقة دقيقة للرسالة المعلّقة ومنع تكرارها عند إعادة الإرسال.
alter table public.messages add column if not exists client_id text;
create unique index if not exists messages_sender_client_id_key
  on public.messages (sender_id, client_id)
  where client_id is not null;

-- 2) عمود data في الإشعارات إن لم يوجد (لربط إشعار الرسالة بمحادثته).
alter table public.notifications add column if not exists data jsonb;

-- 3) أعمدة حذف ناعم لكل طرف (تجهيزاً لحذف حقيقي من جهة واحدة داخل القاعدة).
alter table public.conversations add column if not exists deleted_for_buyer_at timestamptz;
alter table public.conversations add column if not exists deleted_for_seller_at timestamptz;

-- 4) منع تكرار المحادثات نهائياً على مستوى القاعدة.
-- ملاحظة: إن فشل أحد هذين الفهرسين فمعناه وجود محادثات مكررة قديمة؛
-- أخبر المطوّر لدمجها أولاً ثم أعد التشغيل. بقية الملف يكون قد نُفّذ بنجاح.
create unique index if not exists conversations_pair_listing_key
  on public.conversations (least(buyer_id, seller_id), greatest(buyer_id, seller_id), listing_id)
  where listing_id is not null;
create unique index if not exists conversations_pair_general_key
  on public.conversations (least(buyer_id, seller_id), greatest(buyer_id, seller_id))
  where listing_id is null;

-- 5) مقترح لاحق (لا تشغّله الآن): إيقاف الحظر للإرسال على مستوى RLS.
-- يحتاج مراجعة سياسات messages الحالية أولاً حتى لا يكسر المراسلة.
-- create policy "blocked users cannot send messages"
--   on public.messages for insert to authenticated
--   with check (
--     sender_id = auth.uid()
--     and not exists (
--       select 1 from public.blocked_users b
--       where (b.blocker_id = sender_id and b.blocked_id = receiver_id)
--          or (b.blocker_id = receiver_id and b.blocked_id = sender_id)
--     )
--   );
