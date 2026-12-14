-- Slice 6.21 (owner message 2026-12-13-06 §1.4): "Report a result" on official results lines.
-- Enum value in its own migration (it can't be used in the transaction that adds it).
alter type public.report_target add value if not exists 'result';
