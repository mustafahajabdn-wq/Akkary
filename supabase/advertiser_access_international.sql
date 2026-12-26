-- طابو أخضر: السماح بأي رقم واتساب دولي E.164 في تعديل المعلن دون حساب.
-- الصق هذا الملف وحده مرة واحدة في Supabase -> SQL Editor -> Run.
-- آمن لإعادة التشغيل، وبلا dollar-quoting.
alter table public.advertiser_access_requests
  drop constraint if exists advertiser_access_requests_phone_check,
  drop constraint if exists advertiser_access_requests_phone_e164_check;
alter table public.advertiser_access_requests
  add constraint advertiser_access_requests_phone_e164_check
  check (phone ~ '^[1-9][0-9]{6,14}$' and phone <> '963999999999');

alter table public.advertiser_access_tokens
  drop constraint if exists advertiser_access_tokens_phone_check,
  drop constraint if exists advertiser_access_tokens_phone_e164_check;
alter table public.advertiser_access_tokens
  add constraint advertiser_access_tokens_phone_e164_check
  check (phone ~ '^[1-9][0-9]{6,14}$' and phone <> '963999999999');

alter table public.advertiser_access_sessions
  drop constraint if exists advertiser_access_sessions_phone_check,
  drop constraint if exists advertiser_access_sessions_phone_e164_check;
alter table public.advertiser_access_sessions
  add constraint advertiser_access_sessions_phone_e164_check
  check (phone ~ '^[1-9][0-9]{6,14}$' and phone <> '963999999999');

alter table public.advertiser_access_attempts
  drop constraint if exists advertiser_access_attempts_phone_check,
  drop constraint if exists advertiser_access_attempts_phone_e164_check;
alter table public.advertiser_access_attempts
  add constraint advertiser_access_attempts_phone_e164_check
  check (phone ~ '^[1-9][0-9]{6,14}$' and phone <> '963999999999');

alter table public.advertiser_access_events
  drop constraint if exists advertiser_access_events_phone_check,
  drop constraint if exists advertiser_access_events_phone_e164_check;
alter table public.advertiser_access_events
  add constraint advertiser_access_events_phone_e164_check
  check (phone is null or (phone ~ '^[1-9][0-9]{6,14}$' and phone <> '963999999999'));
