-- Slice 6.27 (owner message 2026-12-13-05): in-app chat. Enum values go in their own migration (used in the next one).
alter type public.report_target add value if not exists 'message';
alter type public.report_target add value if not exists 'conversation';
-- Chat-only reasons. Both are urgent (the existing child-safety alert email goes out at once).
alter type public.report_category add value if not exists 'minor_involved';
alter type public.report_category add value if not exists 'chat_sexual_content';
alter type public.notification_kind add value if not exists 'chat_message';
alter type public.notification_kind add value if not exists 'moderation_warning';
