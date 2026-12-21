-- Phase 7 Coach seasons (owner message 2026-12-21-11 §8, map C-47).
-- Season dates are rules in the app (coach_rules.seasons: the owner's Carnival table for 2027-2029, Easter -48/-47/-46
-- from 2030). A website admin can move one season for one year, for example if Carnival is moved. The overrides are a
-- public setting (no personal data): only admins with MFA (aal2) can change it (existing app_settings policy, is_admin()
-- requires aal2) and every change is in the audit log (existing audit_app_settings trigger). Joining a season is
-- personal and stays on the phone; nothing about who joined is stored here. Seasons are never on boards.
insert into public.app_settings (key, value, is_public, description) values
  ('coach.season_overrides', '[]', true,
   'Coach season date overrides (21-11 §8): a list of {season, year, starts_on, ends_on}. Edit on Admin, Seasons. Empty = the app''s own dates.')
on conflict (key) do nothing;

-- Shape check: a JSON array (at most 60 entries) of objects with exactly these keys; a known season; a year 2026-2100;
-- ISO dates with ends_on on or after starts_on, within 120 days, and starting in the given year (the holiday week may
-- run into the next year); no duplicate (season, year).
create function public.coach_season_overrides_valid(p jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare e jsonb; s date; t date;
begin
  if jsonb_typeof(p) <> 'array' or jsonb_array_length(p) > 60 then return false; end if;
  for e in select * from jsonb_array_elements(p) loop
    if jsonb_typeof(e) <> 'object'
       or (select array_agg(k order by k) from jsonb_object_keys(e) k) <> array['ends_on','season','starts_on','year']
       or e ->> 'season' not in ('carnival-ready','lent-reset','vacation-season','back-to-routine','christmas-countdown','holiday-maintenance')
       or jsonb_typeof(e -> 'year') <> 'number' or (e ->> 'year') !~ '^\d{4}$' or (e ->> 'year')::int not between 2026 and 2100
       or (e ->> 'starts_on') !~ '^\d{4}-\d{2}-\d{2}$' or (e ->> 'ends_on') !~ '^\d{4}-\d{2}-\d{2}$' then
      return false;
    end if;
    begin
      s := (e ->> 'starts_on')::date; t := (e ->> 'ends_on')::date;
    exception when others then return false;
    end;
    if t < s or t - s > 120 or extract(year from s)::int <> (e ->> 'year')::int then return false; end if;
  end loop;
  return (select count(*) = count(distinct (x ->> 'season', x ->> 'year')) from jsonb_array_elements(p) x);
end $$;

create function public.check_coach_season_overrides() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.key = 'coach.season_overrides' and not public.coach_season_overrides_valid(new.value) then
    raise exception 'Season overrides: each entry needs season, year, starts_on and ends_on (on or after starts_on, at most 120 days, starting in that year), once per season and year'
      using errcode = '22023';
  end if;
  return new;
end $$;
create trigger check_coach_season_overrides before insert or update of value on public.app_settings
  for each row execute function public.check_coach_season_overrides();
