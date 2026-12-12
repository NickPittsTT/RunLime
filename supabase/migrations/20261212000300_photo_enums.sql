-- Phase 6.7 (photos): new report reasons and targets, and notification kinds. Added in their own migration because
-- a new enum value can't be used in the transaction that adds it.
alter type public.report_category add value if not exists 'photo_of_me';
alter type public.report_category add value if not exists 'child_identifiable';
alter type public.report_target add value if not exists 'photo';
alter type public.report_target add value if not exists 'comment';
alter type public.notification_kind add value if not exists 'photo_comment';
alter type public.notification_kind add value if not exists 'photo_likes';
