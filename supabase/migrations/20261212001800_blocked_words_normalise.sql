-- Blocked words: catch simple disguises (owner message 2026-12-12-02 §2.2). Before matching, the text and each list
-- word are lower-cased and common symbol swaps are undone ($→s, @→a, 0→o, 1→i, 3→e, 4→a, 5→s, 7→t, and ! → i when a letter follows, so a
-- closing "!" stays punctuation).
-- Repeated letters: each letter of a list word may be repeated in the text ("fuuuck" matches "fuck"), but never
-- fewer times than in the word ("as" never matches "ass"). Whole-word rule unchanged; the list stays the
-- editable setting moderation.blocked_words. Only matching changes: captions and comments are stored as written.

create or replace function public.blocked_words_normalise(p_text text) returns text
language sql immutable set search_path = '' as $$
  select translate(regexp_replace(lower(coalesce(p_text, '')), '!([[:alpha:]])', 'i\1', 'g'), '$@013457', 'saoieast')
$$;
revoke execute on function public.blocked_words_normalise(text) from public, anon, authenticated;

-- "hello" → 'h{1,}e{1,}l{2,}o{1,}' (non-alphanumeric characters escaped).
create or replace function public.blocked_word_pattern(p_word text) returns text
language sql immutable set search_path = '' as $$
  select coalesce(string_agg(
           regexp_replace(substr(m[1], 1, 1), '([^[:alnum:][:space:]])', '\\\1') || '{' || char_length(m[1]) || ',}',
           '' order by n), '')
    from regexp_matches(public.blocked_words_normalise(btrim(p_word)), '((.)\2*)', 'g') with ordinality as r(m, n)
$$;
revoke execute on function public.blocked_word_pattern(text) from public, anon, authenticated;

create or replace function public.has_blocked_words(p_text text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from jsonb_array_elements_text(coalesce((select value from public.app_settings where key = 'moderation.blocked_words'), '[]'::jsonb)) w
     where char_length(btrim(w)) > 0
       and public.blocked_words_normalise(p_text) ~ ('(^|[^[:alnum:]])' || public.blocked_word_pattern(w) || '($|[^[:alnum:]])'))
$$;
revoke execute on function public.has_blocked_words(text) from public, anon, authenticated;

update public.app_settings
   set description = 'Captions and comments containing any of these whole words or phrases are refused. Matching ignores case, repeated letters and common symbol swaps ($ @ 0 1 3 4 5 7 !). A JSON list; admins add local words and hate terms here.'
 where key = 'moderation.blocked_words';
