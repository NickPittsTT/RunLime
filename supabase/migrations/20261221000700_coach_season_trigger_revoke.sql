-- C-55: the trigger function from 20261221000500_coach_season_overrides.sql must not be callable through the API
-- (pgTAP 024_security_baseline test 10). It only runs as the app_settings trigger. The validity check stays callable
-- (read-only, no data) so the admin form and tests can use it.
revoke execute on function public.check_coach_season_overrides() from public, anon, authenticated;
