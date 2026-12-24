-- تقوية نظام الرسائل — نسخة حذف المحادثات المكررة القديمة.
-- الصقه كاملاً في Supabase ← SQL Editor ← Run.
-- آمن لإعادة التشغيل، وبلا أي dollar-quoting حتى لا ينكسر اللصق.
--
-- ماذا يفعل؟
-- 1) يبقي محادثة واحدة فقط لكل طرفين وإعلان: الأحدث نشاطاً.
--    وينطبق الأمر نفسه على المحادثات العامة بلا إعلان.
-- 2) يحذف كل المحادثات المكررة الأقدم، ورسائلها، وإشعاراتها المرتبطة،
--    وبلاغات المحادثة المرتبطة بها.
-- 3) يضيف بقية تعديلات تقوية الرسائل وينشئ فهرسي منع التكرار.
-- كل ذلك داخل معاملة واحدة: إن فشل أي جزء تراجع كل شيء ولم يُحذف شيء.

begin;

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

-- 4) تحديد المحادثات المكررة القديمة المراد حذفها.
-- الأحدث نشاطاً هي الباقية: النشاط هو الأحدث بين last_at وآخر رسالة فيها،
-- وعند التعادل تبقى الأكثر رسائل.
drop table if exists pg_temp.conversation_duplicate_map;
create temp table conversation_duplicate_map on commit drop as
with conversation_activity as (
  select
    c.id,
    c.buyer_id,
    c.seller_id,
    c.listing_id,
    count(m.id) as message_count,
    greatest(c.last_at, max(m.created_at)) as activity_at
  from public.conversations c
  left join public.messages m on m.conversation_id = c.id
  group by c.id, c.buyer_id, c.seller_id, c.listing_id, c.last_at
),
ranked as (
  select
    id as duplicate_id,
    row_number() over (
      partition by
        least(buyer_id, seller_id),
        greatest(buyer_id, seller_id),
        listing_id
      order by activity_at desc nulls last, message_count desc, id desc
    ) as keep_rank
  from conversation_activity
)
select duplicate_id
from ranked
where keep_rank > 1;

-- 5) حذف إشعارات المحادثات المكررة القديمة المرتبطة بها داخل data.
delete from public.notifications n
using pg_temp.conversation_duplicate_map d
where n.data ->> 'conversation_id' = d.duplicate_id::text
   or n.data ->> 'conversationId' = d.duplicate_id::text;

-- 6) حذف بلاغات المحادثات المكررة القديمة حتى لا تمنع حذفها أو تبقى يتيمة.
delete from public.reports r
using pg_temp.conversation_duplicate_map d
where r.conversation_id = d.duplicate_id;

-- 7) حذف رسائل المحادثات المكررة القديمة.
delete from public.messages m
using pg_temp.conversation_duplicate_map d
where m.conversation_id = d.duplicate_id;

-- 8) حذف المحادثات المكررة القديمة نفسها، وإبقاء الأحدث نشاطاً فقط.
delete from public.conversations c
using pg_temp.conversation_duplicate_map d
where c.id = d.duplicate_id;

-- 9) منع تكرار المحادثات نهائياً على مستوى القاعدة بعد تنظيف القديم.
create unique index if not exists conversations_pair_listing_key
  on public.conversations (least(buyer_id, seller_id), greatest(buyer_id, seller_id), listing_id)
  where listing_id is not null;
create unique index if not exists conversations_pair_general_key
  on public.conversations (least(buyer_id, seller_id), greatest(buyer_id, seller_id))
  where listing_id is null;

commit;

-- 10) مقترح لاحق (لا تشغّله الآن): إيقاف الحظر للإرسال على مستوى RLS.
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
