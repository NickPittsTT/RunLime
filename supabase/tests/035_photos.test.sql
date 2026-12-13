-- Phase 6.7: photos (post-moderation), likes, comments, reports that hide at once, visibility, blocks.
begin;
\ir _helpers.psql
select plan(45);

select tests.create_user('admin35@runlime.test') as admin \gset
select tests.create_user('ana35@runlime.test') as ana \gset
select tests.create_user('ben35@runlime.test') as ben \gset
select tests.create_user('cat35@runlime.test') as cat \gset
select tests.create_user('dan35@runlime.test') as dan \gset
insert into public.user_roles values (:'admin', 'platform_admin');
-- Ana is Private (default); Ben follows her (approved). Cat is Public. Dan follows nobody.
insert into public.follows (follower_id, followee_id, status) values (:'ben', :'ana', 'accepted');
update public.profiles set account_privacy = 'public' where id = :'cat';

\set ev '{"name":"Photo 5K","starts_at":"2031-05-01T06:00:00-04:00","venue_name":"Photo Park","start_lat":10.6700,"start_lng":-61.5100,"registration_url":"https://example.org/r"}'
select tests.authenticate_as(:'admin', 'aal2');
select public.save_event(null, :'ev'::jsonb || jsonb_build_object('listing_source', 'runlime', 'region_id', tests.area_id('Central')), '[{"km":5,"label":"5K"}]') as race \gset
select public.review_event(:'race', 'published', null, true, true);
select tests.clear_authentication();
-- Likes left by earlier runs on a non-reset database must not change the summary count below.
update public.photo_likes set summarised_at = now() where summarised_at is null;
select ok((select is_public and value #>> '{}' like 'I took this photo%' from public.app_settings where key = 'photos.disclaimer_text'), 'the upload statement text is a public setting (legal text never hardcoded)');
update public.events set starts_at = now() + interval '10 minutes' where id = :'race';

-- ---------- Upload rules ----------
select tests.authenticate_as(:'ana');
select throws_ok($$select public.create_photo(null, 'Hi', 'old-version', 800, 600)$$, '22023', 'Tick the photo statement to post', 'the disclaimer must be ticked (current version) at every upload');
select throws_ok(format($$select public.create_photo(%L, 'Finish', 'upload-2026-12-11-draft1', 800, 600)$$, :'race'), '22023', null, 'race gallery: check-in required');
select public.check_in(:'race', 10.6705, -61.5100, 10);
select public.create_photo(:'race', 'Finish line!', 'upload-2026-12-11-draft1', 1600, 1200) ->> 'id' as p1 \gset
select public.create_photo(null, 'Morning run', 'upload-2026-12-11-draft1', 800, 800) ->> 'id' as p2 \gset
select throws_ok($$select * from public.photos$$, '42501', null, 'no direct table access');
select tests.clear_authentication();
select is((select path from public.photos where id = :'p1'), :'ana' || '/' || :'p1' || '.jpg', 'files live under the owner''s folder');
select ok((select expires_at between now() + interval '11 months' and now() + interval '13 months' from public.photos where id = :'p1'), 'deleted after 12 months (setting)');
select tests.authenticate_as(:'ana');

-- Per-race limit (setting).
select tests.clear_authentication();
update public.app_settings set value = '1' where key = 'photos.per_runner_per_race';
select tests.authenticate_as(:'ana');
select throws_ok(format($$select public.create_photo(%L, null, 'upload-2026-12-11-draft1', 800, 600)$$, :'race'), '22023', 'You have posted the most photos allowed for this race', 'per-race limit');
select tests.clear_authentication();
update public.app_settings set value = '5' where key = 'photos.per_runner_per_race';
select tests.authenticate_as(:'ana');

-- Blocked words (owner decision pending; empty = no filter).
select tests.clear_authentication();
update public.app_settings set value = '["badword"]' where key = 'moderation.blocked_words';
select tests.authenticate_as(:'ana');
select throws_ok($$select public.create_photo(null, 'what a BadWord day', 'upload-2026-12-11-draft1', 800, 600)$$, '22023', null, 'blocked words in a caption are refused');
select tests.clear_authentication();
update public.app_settings set value = '[]' where key = 'moderation.blocked_words';
select tests.authenticate_as(:'ana');

-- Terms gate (when a Terms version is required for posting).
select tests.clear_authentication();
update public.app_settings set value = '"2026-12-11-terms-draft"' where key = 'photos.required_terms_version';
select tests.authenticate_as(:'ana');
select throws_ok($$select public.create_photo(null, null, 'upload-2026-12-11-draft1', 800, 600)$$, '22023', 'Accept the updated Terms to post photos', 'new Terms must be accepted before posting');
select public.accept_posting_terms();
select lives_ok($$select public.create_photo(null, null, 'upload-2026-12-11-draft1', 800, 600)$$, 'after accepting, posting works');
select tests.clear_authentication();
select ok(exists (select 1 from public.consents where user_id = :'ana' and kind = 'terms' and version = '2026-12-11-terms-draft'), 'acceptance recorded with its version');
select tests.clear_authentication();
update public.app_settings set value = 'null' where key = 'photos.required_terms_version';
select tests.authenticate_as(:'ana');

-- ---------- Visibility ----------
select tests.authenticate_as(:'ben');
select is(jsonb_array_length(public.photo_feed()), 3, 'an approved follower sees a Private account''s photos in the feed');
select is(public.race_gallery(:'race') -> 'photos' -> 0 ->> 'caption', 'Finish line!', 'and in the race gallery');
select is((public.race_gallery(:'race') ->> 'can_post')::boolean, false, 'not checked in: can''t post to the gallery');
select tests.authenticate_as(:'dan');
select is(jsonb_array_length(public.race_gallery(:'race') -> 'photos'), 0, 'a non-follower never sees a Private account''s photos');
select is((public.profile_photos(:'ana') ->> 'visible')::boolean, false, 'nor the profile grid');
select throws_ok(format($$select public.photo_detail(%L)$$, :'p1'), 'P0002', null, 'nor the photo itself');
select ok(not public.can_view_photo_file(:'ana' || '/' || :'p1' || '.jpg'), 'nor the file');
select tests.authenticate_as(:'cat');
select public.create_photo(null, 'Public photo', 'upload-2026-12-11-draft1', 800, 600) ->> 'id' as pc \gset
select tests.authenticate_as(:'dan');
select is((public.profile_photos(:'cat') ->> 'visible')::boolean, true, 'a Public account''s grid is visible to everyone signed in');
select tests.authenticate_anon();
select throws_ok($$select public.photo_feed()$$, '42501', null, 'signed-out visitors see nothing');

-- ---------- Likes and comments ----------
select tests.authenticate_as(:'ben');
select is(public.like_photo(:'p1', true), 1, 'cheer');
select is(public.like_photo(:'p1', true), 1, 'one cheer per person per photo');
select public.add_photo_comment(:'p1', 'Great run!') as c1 \gset
select tests.authenticate_as(:'ana');
select is((select count(*)::int from information_schema.routines where routine_schema = 'public' and routine_name = 'photo_likers'), 0, 'nobody sees a list of who cheered (owner 2026-12-13-06)');
select tests.clear_authentication();
select ok(exists (select 1 from public.notifications where user_id = :'ana' and kind = 'photo_comment'), 'comment notifies the photo''s owner');
select tests.authenticate_as(:'ben');
select is((public.photo_detail(:'p1') ->> 'liked')::boolean, true, 'you see that you cheered');
select tests.clear_authentication();
update public.app_settings set value = 'false' where key = 'photos.reactions_enabled';
select tests.authenticate_as(:'ben');
select throws_ok(format($$select public.like_photo(%L, false)$$, :'p1'), '22023', 'Reactions are turned off', 'the setting turns reactions off');
select tests.clear_authentication();
update public.app_settings set value = 'true' where key = 'photos.reactions_enabled';
select tests.authenticate_as(:'ben');
select tests.authenticate_as(:'ana');
select public.set_photo_comments(:'p1', false);
select tests.authenticate_as(:'ben');
select throws_ok(format($$select public.add_photo_comment(%L, 'Again')$$, :'p1'), '22023', 'Comments are turned off for this photo', 'the owner can turn comments off');
select tests.authenticate_as(:'ana');
select public.set_photo_comments(:'p1', true);
select public.delete_photo_comment(:'c1');
select is((public.photo_detail(:'p1') ->> 'comment_count')::int, 0, 'the owner can delete any comment on their photo');
-- Likes summary: one notification per owner.
select tests.clear_authentication();
select is(public.send_photo_like_summaries(), 1, 'daily cheer summary');
select ok(exists (select 1 from public.notifications where user_id = :'ana' and kind = 'photo_likes' and title = '1 new cheer on your photos'), 'summary text says cheer, never like');

-- ---------- Reports ----------
select tests.authenticate_as(:'ben');
select public.add_photo_comment(:'p1', 'nice') as c2 \gset
select is(public.export_my_data() -> 'photo_comments_written' -> 0 ->> 'comment', 'nice', 'comments written are in the data export');
select is(jsonb_array_length(public.export_my_data() -> 'photo_likes_given'), 1, 'likes given are in the data export');
select tests.authenticate_as(:'ana');
select is((select (x ->> 'likes')::int from jsonb_array_elements(public.export_my_data() -> 'photos') x where x ->> 'id' = :'p1'), 1, 'own photos are in the data export, with counts');
select tests.authenticate_as(:'dan');
select throws_ok(format($$select public.submit_report('photo_of_me', 'profile', %L, null, '')$$, :'ana'), '22023', null, '"photo of me" is only for photos');
select tests.authenticate_as(:'ben');
select public.submit_report('child_identifiable', 'photo', null, :'p1', '');
select tests.clear_authentication();
select ok((select hidden_at is not null from public.photos where id = :'p1'), '"A child is identifiable" hides the photo at once');
select is((select target_user_id from public.reports where target_ref = :'p1'), :'ana'::uuid, 'the reported person is worked out on the server');
select tests.authenticate_as(:'ben');
select throws_ok(format($$select public.photo_detail(%L)$$, :'p1'), 'P0002', null, 'hidden: the follower can no longer see it');
select tests.authenticate_as(:'ana');
select is((public.photo_detail(:'p1') ->> 'hidden')::boolean, true, 'the owner still sees it, marked hidden');
select tests.clear_authentication();
select ok(exists (select 1 from public.notifications n where n.user_id = :'admin' and n.kind = 'report_received' and n.title like 'Urgent report:%'), 'admins get an urgent alert');
select (select id from public.reports where target_ref = :'p1') as rep \gset
select tests.authenticate_as(:'admin', 'aal2');
select is(public.admin_report_content(:'rep') ->> 'kind', 'photo', 'the admin queue shows the photo');
select public.admin_set_photo_hidden(:'p1', false, 'Reviewed: no child identifiable');
select tests.clear_authentication();
select ok((select hidden_at is null from public.photos where id = :'p1'), 'admin shows it again after review');
select ok(exists (select 1 from audit.log where table_name = 'photos' and reason = 'Reviewed: no child identifiable'), 'audited with the note');
select tests.authenticate_as(:'admin', 'aal2');
select is(public.admin_remove_photo(:'p2', null, 'Spam') ->> 'path', :'ana' || '/' || :'p2' || '.jpg', 'admin removal returns the files to delete');

-- ---------- Blocks ----------
select tests.authenticate_as(:'ana');
select public.block_user(:'cat');
select tests.authenticate_as(:'cat');
select throws_ok(format($$select public.like_photo(%L, true)$$, :'p1'), 'P0002', null, 'blocked: can''t see, like or comment');

-- Owner deletes their photo; account deletion takes the rows with it.
select tests.authenticate_as(:'ana');
select is(public.delete_photo(:'p1') ->> 'thumb_path', :'ana' || '/' || :'p1' || '_t.jpg', 'the owner deletes a photo (files returned for deletion)');

select * from finish();
rollback;
