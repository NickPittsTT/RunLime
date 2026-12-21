-- MR7-01 (owner messages 2026-12-21-04/-05): a gap makes a live link stale instead of ending it; fixes resume after a
-- gap; chosen followers read the last known position with its time; expiry and the runner's stop still end it.
begin;
\ir _helpers.psql
select no_plan();

select tests.create_user('gaprunner60@runlime.test') as runner \gset
select tests.create_user('gapfriend60@runlime.test') as friend \gset
select tests.create_user('gapother60@runlime.test') as other \gset
insert into public.follows(follower_id,followee_id,status,accepted_at) values
 (:'friend',:'runner','accepted',now()),(:'other',:'runner','accepted',now());

select tests.authenticate_as(:'runner');
select public.open_live(array[:'friend'::uuid])->>'id' as link \gset

-- Before the first fix: open, no position yet.
select tests.authenticate_as(:'friend');
select is(public.read_live(:'link')->>'lat',null,'Open link with no fix yet has no position');
select ok(public.read_live(:'link') is not null,'Open link with no fix yet is still readable');

select tests.authenticate_as(:'runner');
select ok(public.live_fix(:'link',10.5,-61.4,now()),'First fix accepted');
select tests.authenticate_as(:'friend');
select is((public.read_live(:'link')->>'stale')::boolean,false,'Fresh right after a fix');

-- A gap: no fix for longer than live.stale_seconds (45 s).
select tests.clear_authentication();
update public.live_positions set fresh_until=now()-interval '1 second', fixed_at=now()-interval '3 minutes' where id=:'link';
select tests.authenticate_as(:'friend');
select is(public.read_live(:'link')->>'lat','10.5','After a gap the follower still sees the last known position');
select is((public.read_live(:'link')->>'stale')::boolean,true,'After a gap the share is marked stale');
select ok(public.read_live(:'link')->>'at' is not null,'The last position comes with its time');
select ok((public.read_live(:'link')->>'remaining')::numeric > 0,'The link stays open until it expires');

-- Resume after the gap.
select tests.authenticate_as(:'runner');
select ok(public.live_fix(:'link',10.6,-61.4,now()),'A new fix after a gap is accepted (sharing resumes)');
select tests.authenticate_as(:'friend');
select is(public.read_live(:'link')->>'lat','10.6','The follower sees the resumed position');
select is((public.read_live(:'link')->>'stale')::boolean,false,'Fresh again after resuming');

-- Still owner-only and time-checked.
select tests.authenticate_as(:'other');
select ok(not public.live_fix(:'link',1,1,now()),'Only the runner can send fixes');
select is(public.read_live(:'link'),null,'A follower who was not chosen still cannot read');
select tests.authenticate_as(:'runner');
select ok(not public.live_fix(:'link',10.7,-61.4,now()-interval '2 minutes'),'An old fix (older than the stale window) is refused');
select ok(not public.live_fix(:'link',10.7,-61.4,now()+interval '1 minute'),'A future-dated fix is refused');

-- Expiry and stop still end sharing.
select tests.clear_authentication();
-- Purge job removes links only at expiry.
select ok((select command from cron.job where jobname='expire-live-positions') like '%expires_at<=now()%'
 and (select command from cron.job where jobname='expire-live-positions') not like '%fresh_until%',
 'The purge job no longer deletes stale links');

update public.live_positions set expires_at=now() where id=:'link';
select tests.authenticate_as(:'friend');
select is(public.read_live(:'link'),null,'Nothing to read once the link has expired');
select tests.authenticate_as(:'runner');
select ok(not public.live_fix(:'link',10.8,-61.4,now()),'An expired link cannot be revived');
select public.open_live(array[:'friend'::uuid])->>'id' as second \gset
select public.close_live(:'second');
select tests.authenticate_as(:'friend');
select is(public.read_live(:'second'),null,'Stopping closes the link at once');

-- Unchanged: no direct access, no guest access.
select tests.authenticate_as(:'runner');
select throws_ok('select * from public.live_positions','42501',null,'Still no direct table access');
select ok(not has_function_privilege('anon','public.read_live(uuid)','execute'),'Still no guest access');

select * from finish();
rollback;
