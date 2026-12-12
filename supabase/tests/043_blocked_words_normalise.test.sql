-- Owner message 2026-12-12-02 §2.2: blocked words ignore case, repeated letters and common symbol swaps; whole words only.
begin;
\ir _helpers.psql
select plan(15);
update public.app_settings set value = '["fuck", "shit", "bitch", "asshole", "porn", "hate group"]'::jsonb where key = 'moderation.blocked_words';

select ok(public.has_blocked_words('what the FUUUCK'), 'repeated letters and case');
select ok(public.has_blocked_words('$hit happens'), '$ → s');
select ok(public.has_blocked_words('sh1t'), '1 → i');
select ok(public.has_blocked_words('5h!t'), '5 → s and ! → i');
select ok(public.has_blocked_words('b!tch please'), '! → i');
select ok(public.has_blocked_words('a$$h0le'), '$ → s and 0 → o');
select ok(public.has_blocked_words('P0RN'), '0 → o with capitals');
select ok(public.has_blocked_words('join the HATE   GROUP'), 'phrases: repeated spaces');
select ok(not public.has_blocked_words('as fast as I could'), 'a letter never repeats fewer times than in the word');
select ok(not public.has_blocked_words('shitake mushrooms'), 'whole words only');
select ok(not public.has_blocked_words('Scunthorpe 10K, Class of 2021'), 'no partial-word or digit false alarms');
select ok(not public.has_blocked_words('5K finish, 3:45 pace!'), 'ordinary race text passes');
select ok(not public.has_blocked_words(null), 'empty caption passes');
select ok(public.has_blocked_words('what a load of shit!'), 'a closing ! stays punctuation');
select is(public.blocked_word_pattern('a.b'), 'a{1,}\.{1,}b{1,}', 'symbols in list words are matched literally');
select * from finish();
rollback;
