-- Slice 6.5: sharing settings. The hashtag and the "Follow RunLime" links are public settings, readable signed out;
-- the follow links start empty (hidden until the owner sets them).
begin;
\ir _helpers.psql
select plan(4);

select tests.authenticate_anon();
select is((select value #>> '{}' from public.app_settings where key = 'share.hashtag'), '#RunLimeTT', 'hashtag readable signed out');
select is((select count(*)::int from public.app_settings where key like 'social.link\_%'), 4, 'four follow links readable signed out');
select is((select count(*)::int from public.app_settings where key like 'social.link\_%' and value #>> '{}' <> ''), 0, 'follow links start empty (hidden)');
select tests.clear_authentication();
select ok((select bool_and(is_public) from public.app_settings where key = 'share.hashtag' or key like 'social.link\_%'), 'all marked public');

select * from finish();
rollback;
