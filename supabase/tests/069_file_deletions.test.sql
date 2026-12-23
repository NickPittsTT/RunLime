-- FA-13: files left behind by an account deletion are remembered until they are gone. FA-17: no body weight on the server.
begin;
\ir _helpers.psql
select plan(15);
select tests.create_user('leaver69@runlime.test') as leaver \gset
select tests.create_user('stays69@runlime.test') as stays \gset
insert into storage.objects (bucket_id, name) values
  ('avatars', :'leaver' || '/a.jpg'), ('photos', :'leaver' || '/p.jpg'), ('feedback-screenshots', :'leaver' || '/f.jpg'),
  ('photos', :'stays' || '/p.jpg');

select tests.authenticate_as(:'leaver');
select throws_ok($$select * from public.file_deletions$$, '42501', null, 'accounts cannot read the list');
select throws_ok($$select public.queue_file_deletions('photos', array['x/y.jpg'])$$, '42501', null, 'or add to it');
select throws_ok($$select * from public.due_file_deletions()$$, '42501', null, 'or run it');
select throws_ok(format($$update public.profiles set weight_kg = 70, health_consent_at = now() where id = %L$$, :'leaver'), '42501', null, 'FA-17: an account cannot store a body weight');
select lives_ok(format($$update public.profiles set display_name = 'Still me' where id = %L$$, :'leaver'), 'FA-17: the rest of the profile can be changed');
select lives_ok($$select public.delete_my_account()$$, 'the account goes although its files are still stored');
select tests.clear_authentication();
select is((select count(*)::int from auth.users where id = :'leaver'), 0, 'account gone');
select is((select count(*)::int from public.file_deletions), 3, 'its three files are written down');
select is((select count(*)::int from public.file_deletions where path like :'stays' || '%'), 0, 'nobody else''s');
select is(public.dispatch_photo_purge(), false, 'the daily job sends nothing without its settings');
select is((select count(*)::int from public.due_file_deletions()), 3, 'the purge is given all three');
set local storage.allow_delete_query = 'true';
delete from storage.objects where name = :'leaver' || '/p.jpg';
select is((select count(*)::int from public.due_file_deletions()), 2, 'a file that is gone is finished');
select lives_ok($$select public.queue_file_deletions('photos', array['x/y.jpg', 'x/y.jpg', null])$$, 'the functions can add files, twice is fine');
select throws_ok($$select public.queue_file_deletions('event-media', array['x/y.jpg'])$$, '23514', null, 'only the four private stores');
select ok(not has_table_privilege('anon', 'public.file_deletions', 'select'), 'nothing for visitors');
select * from finish();
rollback;
