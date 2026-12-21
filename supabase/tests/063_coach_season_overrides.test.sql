-- Phase 7 Coach seasons (owner message 2026-12-21-11 §8, map C-47): the season date override is a public setting that
-- only an admin with MFA can change, every change is audited, and bad shapes are refused.
begin;
\ir _helpers.psql
select no_plan();

select tests.create_user('sam63@runlime.test') as sam \gset
select tests.create_user('ada63@runlime.test') as ada \gset
insert into public.user_roles (user_id, role) values (:'ada', 'platform_admin');

select is((select value from public.app_settings where key = 'coach.season_overrides'), '[]'::jsonb, 'no overrides at first: the app''s own dates');
select ok((select is_public from public.app_settings where key = 'coach.season_overrides'), 'a public setting (no personal data)');

select tests.authenticate_anon();
select is((select value from public.app_settings where key = 'coach.season_overrides'), '[]'::jsonb, 'signed-out people (the app before sign-in) can read it');

select tests.authenticate_as(:'sam');
update public.app_settings set value = '[{"season":"carnival-ready","year":2027,"starts_on":"2027-01-10","ends_on":"2027-02-09"}]' where key = 'coach.season_overrides';
select tests.clear_authentication();
select is((select value from public.app_settings where key = 'coach.season_overrides'), '[]'::jsonb, 'a runner cannot change it');

select tests.authenticate_as(:'ada', 'aal1');
update public.app_settings set value = '[{"season":"carnival-ready","year":2027,"starts_on":"2027-01-10","ends_on":"2027-02-09"}]' where key = 'coach.season_overrides';
select tests.clear_authentication();
select is((select value from public.app_settings where key = 'coach.season_overrides'), '[]'::jsonb, 'an admin without MFA cannot change it');

select tests.authenticate_as(:'ada', 'aal2');
update public.app_settings set value = '[{"season":"carnival-ready","year":2027,"starts_on":"2027-01-10","ends_on":"2027-02-09"}]' where key = 'coach.season_overrides';
select tests.clear_authentication();
select is((select value -> 0 ->> 'starts_on' from public.app_settings where key = 'coach.season_overrides'), '2027-01-10', 'an admin with MFA can move a season');
select ok(exists (select 1 from audit.log where table_name = 'app_settings' and row_id = 'coach.season_overrides' and action = 'update'
  and after -> 'value' -> 0 ->> 'season' = 'carnival-ready' and actor_alias is not null), 'the change is in the audit log, with a pseudonymous actor');

select tests.authenticate_as(:'ada', 'aal2');
select throws_ok($$update public.app_settings set value = '{"season":"carnival-ready"}' where key = 'coach.season_overrides'$$, '22023', null, 'not a list: refused');
select throws_ok($$update public.app_settings set value = '[{"season":"easter-fun","year":2027,"starts_on":"2027-01-10","ends_on":"2027-02-09"}]' where key = 'coach.season_overrides'$$, '22023', null, 'unknown season: refused');
select throws_ok($$update public.app_settings set value = '[{"season":"lent-reset","year":2027,"starts_on":"2027-03-10","ends_on":"2027-03-01"}]' where key = 'coach.season_overrides'$$, '22023', null, 'ends before it starts: refused');
select throws_ok($$update public.app_settings set value = '[{"season":"lent-reset","year":2027,"starts_on":"2027-02-30","ends_on":"2027-03-01"}]' where key = 'coach.season_overrides'$$, '22023', null, 'not a real date: refused');
select throws_ok($$update public.app_settings set value = '[{"season":"lent-reset","year":2028,"starts_on":"2027-03-01","ends_on":"2027-03-20"}]' where key = 'coach.season_overrides'$$, '22023', null, 'starts outside its year: refused');
select throws_ok($$update public.app_settings set value = '[{"season":"vacation-season","year":2027,"starts_on":"2027-03-29","ends_on":"2027-12-31"}]' where key = 'coach.season_overrides'$$, '22023', null, 'longer than 120 days: refused');
select throws_ok($$update public.app_settings set value = '[{"season":"lent-reset","year":2027,"starts_on":"2027-02-10","ends_on":"2027-03-28","note":"x"}]' where key = 'coach.season_overrides'$$, '22023', null, 'extra fields: refused');
select throws_ok($$update public.app_settings set value = '[{"season":"lent-reset","year":2027,"starts_on":"2027-02-10","ends_on":"2027-03-28"},{"season":"lent-reset","year":2027,"starts_on":"2027-02-11","ends_on":"2027-03-28"}]' where key = 'coach.season_overrides'$$, '22023', null, 'the same season and year twice: refused');
select lives_ok($$update public.app_settings set value = '[{"season":"holiday-maintenance","year":2028,"starts_on":"2028-12-24","ends_on":"2029-01-01"},{"season":"carnival-ready","year":2028,"starts_on":"2028-01-02","ends_on":"2028-02-29"}]' where key = 'coach.season_overrides'$$,
  'the holiday week may run into the next year; the 2028 leap day is a valid date');
select lives_ok($$update public.app_settings set value = '[]' where key = 'coach.season_overrides'$$, 'clearing the overrides goes back to the app''s own dates');
select lives_ok($$update public.app_settings set value = 'true' where key = 'coach.enabled'$$, 'other settings are not affected by the check');

select * from finish();
rollback;
