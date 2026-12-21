-- Phase 7 Coach v1 (owner message 2026-12-21-06 §5, map C-22). A new consent kind for the activity notice
-- ("training plans, Coach and activity features are general suggestions, not medical advice").
-- Its own migration: a new enum value cannot be used in the transaction that adds it.
alter type public.consent_kind add value if not exists 'activity_terms';
