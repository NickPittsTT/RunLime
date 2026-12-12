-- Slice 6.0: consent kind for the pilot notice (own migration: a new enum value can't be used in the same transaction).
alter type public.consent_kind add value if not exists 'pilot_terms';
