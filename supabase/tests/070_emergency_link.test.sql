-- Build 11, item 9: the emergency link. Anyone with the link reads it; only its owner starts, updates and stops it.
begin;
\ir _helpers.psql
select no_plan();
select tests.create_user('runner70@runlime.test') as runner \gset
select tests.create_user('other70@runlime.test') as other \gset

select ok((select relrowsecurity from pg_class where oid = 'public.emergency_links'::regclass), 'row security is on');
select ok(not has_table_privilege('authenticated', 'public.emergency_links', 'select,insert,update,delete'), 'no signed-in person touches the table');
select ok(not has_table_privilege('anon', 'public.emergency_links', 'select,insert,update,delete'), 'nor a visitor');
select ok(not has_function_privilege('anon', 'public.open_emergency_link()', 'execute'), 'a visitor cannot start a link');
select ok(not has_function_privilege('anon', 'public.emergency_link_fix(uuid,double precision,double precision,double precision,double precision,text)', 'execute'), 'nor move one');
select ok(not has_function_privilege('anon', 'public.close_emergency_link(uuid)', 'execute'), 'nor stop one');
select ok(not has_function_privilege('authenticated', 'public.tidy_emergency_links()', 'execute'), 'nobody runs the tidy-up by hand');

select tests.authenticate_as(:'runner');
select public.open_emergency_link() as opened \gset
select :'opened'::jsonb ->> 'id' as id, :'opened'::jsonb ->> 'token' as token \gset
select ok(:'token' ~ '^[0-9a-f]{64}$', 'the link is long and random');
select is((:'opened'::jsonb ->> 'seconds')::int, 6 * 3600, 'it lasts 6 hours');
select tests.clear_authentication();
select is((select count(*)::int from public.emergency_links l where position(:'token' in l::text) > 0), 0, 'the link itself is not stored');
select is((select token_hash from public.emergency_links where id = :'id'), sha256(convert_to(:'token', 'UTF8')), 'only its hash is');

select tests.authenticate_anon();
select is(public.read_emergency_link(:'token') ->> 'state', 'on', 'anyone with the link can read it, also before the first position');
select is(public.read_emergency_link(repeat('a', 64)), null, 'a wrong link gives nothing');
select is(public.read_emergency_link(:'id'), null, 'the id is not a link');
select is(public.read_emergency_link(null), null, 'nothing gives nothing');

select tests.authenticate_as(:'runner');
select ok(public.emergency_link_fix(:'id', 10.66, -61.51, 12, 0, '  Maraval Road, Port of Spain '), 'a position is accepted');
select tests.authenticate_anon();
select is(public.read_emergency_link(:'token') ->> 'street', 'Maraval Road, Port of Spain', 'the street is there');
select is(public.read_emergency_link(:'token') ->> 'street_at', public.read_emergency_link(:'token') ->> 'at', 'and belongs to the position');
select is((select string_agg(k, ',' order by k) from jsonb_object_keys(public.read_emergency_link(:'token')) k), 'accuracy,at,lat,lng,state,street,street_at,until', 'no name, account or id goes out');

select tests.authenticate_as(:'other');
select is(public.emergency_link_fix(:'id', 1, 1, 1, 0, 'Elsewhere'), false, 'another account cannot move it');
select lives_ok(format('select public.close_emergency_link(%L)', :'id'), 'another account asking to stop it changes nothing');
select tests.authenticate_as(:'runner');
select ok(public.emergency_link_fix(:'id', 0, 0, 5, 600, 'An old place'), 'a late, older position is taken without an error');
select is((public.read_emergency_link(:'token') ->> 'lat')::float, 10.66::float, 'but never replaces a newer one');
select throws_ok(format('select public.emergency_link_fix(%L, 100, 0, 5, 0, null)', :'id'), '22023', null, 'nonsense is refused');
select tests.clear_authentication();
update public.emergency_links set fixed_at = now() - interval '3 hours', street_at = now() - interval '3 hours' where id = :'id';
select tests.authenticate_anon();
select is(public.read_emergency_link(:'token') ->> 'state', 'on', 'a gap of hours does not end it');
select tests.authenticate_as(:'runner');
select ok(public.emergency_link_fix(:'id', 10.70, -61.40, null, -30, null), 'after a gap positions go on, also from a phone whose clock is off');
select is(public.read_emergency_link(:'token') ->> 'street', 'Maraval Road, Port of Spain', 'no new street: the last known one stays');
select ok((public.read_emergency_link(:'token') ->> 'street_at')::timestamptz < (public.read_emergency_link(:'token') ->> 'at')::timestamptz, 'with its own, older time');

-- Nobody stopped it: at 6 hours the position goes, the street stays 24 hours more.
select tests.clear_authentication();
update public.emergency_links set expires_at = now() - interval '1 second' where id = :'id';
select tests.authenticate_anon();
select is(public.read_emergency_link(:'token') ->> 'state', 'ended', 'it ends by itself');
select ok(not (public.read_emergency_link(:'token') ?| array['lat', 'lng', 'at', 'accuracy']), 'from that second no position is given, before any tidy-up');
select is(public.read_emergency_link(:'token') ->> 'street', 'Maraval Road, Port of Spain', 'only the last known street');
select tests.authenticate_as(:'runner');
select is(public.emergency_link_fix(:'id', 10.7, -61.4, 5, 0, null), false, 'and it takes no more positions');
select tests.clear_authentication();
select public.tidy_emergency_links();
select ok((select lat is null and lng is null and fixed_at is null and street is not null from public.emergency_links where id = :'id'), 'the stored position is removed');
select tests.authenticate_as(:'runner');
select tests.clear_authentication();
update public.emergency_links set expires_at = now() - interval '24 hours 1 second' where id = :'id';
select is(public.read_emergency_link(:'token'), null, 'after 24 hours nothing is given');
select public.tidy_emergency_links();
select is((select count(*)::int from public.emergency_links where id = :'id'), 0, 'and nothing is stored');

-- BR-2: a new link closes the one that ended by itself; its owner's phone keeps only the new one.
select tests.authenticate_as(:'runner');
select public.open_emergency_link() as early \gset
select public.emergency_link_fix((:'early'::jsonb ->> 'id')::uuid, 10.66, -61.51, 5, 0, 'Maraval Road');
select tests.clear_authentication();
update public.emergency_links set expires_at = now() - interval '1 second' where id = (:'early'::jsonb ->> 'id')::uuid;
select is(public.read_emergency_link(:'early'::jsonb ->> 'token') ->> 'street', 'Maraval Road', 'ended: its last street is readable');
select tests.authenticate_as(:'runner');
select public.open_emergency_link() as second \gset
select tests.authenticate_anon();
select is(public.read_emergency_link(:'early'::jsonb ->> 'token'), null, 'a new link closes the ended one, last street included');
select tests.clear_authentication();
select is((select count(*)::int from public.emergency_links where id = (:'early'::jsonb ->> 'id')::uuid), 0, 'and nothing of it is stored');

-- A link that ended without any street leaves nothing.
update public.emergency_links set expires_at = now() - interval '1 second', lat = 10, lng = -61, fixed_at = now() where id = (:'second'::jsonb ->> 'id')::uuid;
select is(public.read_emergency_link(:'second'::jsonb ->> 'token'), null, 'no street known: the link ends at once');
select public.tidy_emergency_links();
select is((select count(*)::int from public.emergency_links where owner_id = :'runner'), 0, 'and its position is deleted');

-- Stopped, replaced, account gone: dead at once.
select tests.authenticate_as(:'runner');
select public.open_emergency_link() as third \gset
select public.emergency_link_fix((:'third'::jsonb ->> 'id')::uuid, 10.66, -61.51, 5, 0, 'Maraval Road');
select public.close_emergency_link((:'third'::jsonb ->> 'id')::uuid);
select tests.authenticate_anon();
select is(public.read_emergency_link(:'third'::jsonb ->> 'token'), null, 'stopped: dead at once, and no last street');
select tests.authenticate_as(:'runner');
select public.open_emergency_link() as fourth \gset
select public.open_emergency_link() as fifth \gset
select is(public.read_emergency_link(:'fourth'::jsonb ->> 'token'), null, 'a new link ends the one that was on');
select is(public.read_emergency_link(:'fifth'::jsonb ->> 'token') ->> 'state', 'on', 'the new one works');
select tests.clear_authentication();
delete from public.profiles where id = :'runner';
select is(public.read_emergency_link(:'fifth'::jsonb ->> 'token'), null, 'deleting the account ends the link at once');
select is((select count(*)::int from public.emergency_links), 0, 'and leaves nothing');
select is((select schedule from cron.job where jobname = 'tidy-emergency-links'), '* * * * *', 'the tidy-up runs every minute');
select throws_ok('select public.open_emergency_link()', '42501', null, 'signed out: no link');

select * from finish();
rollback;
