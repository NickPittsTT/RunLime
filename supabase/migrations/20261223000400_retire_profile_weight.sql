-- FA-17 (owner message 2026-12-23-02): body weight stays on the phone. The Phase 1 columns profiles.weight_kg and
-- health_consent_at were never used by the app; accounts can no longer write them. Nothing is deleted here.
revoke update (weight_kg, health_consent_at) on public.profiles from authenticated;
comment on column public.profiles.weight_kg is 'Retired (FA-17): never used; not writable by accounts. Weight stays on the phone.';
comment on column public.profiles.health_consent_at is 'Retired (FA-17): never used; not writable by accounts.';
