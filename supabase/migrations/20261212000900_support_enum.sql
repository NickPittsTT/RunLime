-- Slice 6.0 (D12): admin alert kind for support requests (own migration: new enum values can't be used in the same transaction).
alter type public.notification_kind add value if not exists 'support_request';
