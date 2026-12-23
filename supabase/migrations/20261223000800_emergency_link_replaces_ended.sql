-- BR-2 (Main Reviewer, owner message 2026-12-23-05): a link that ended by itself keeps its last street readable for a day,
-- with "Remove it now" on the phone. A new link replaces that on the phone, so the server closes the ended one too: nothing
-- stays readable that its owner can no longer remove. Only the delete changed (it kept ended links before).
create or replace function public.open_emergency_link() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  -- 244 random bits from the database's secure generator
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_row public.emergency_links;
begin
  if auth.uid() is null or not public.has_profile() then
    raise exception 'Sign in to start an emergency link' using errcode = '42501';
  end if;
  delete from public.emergency_links where owner_id = auth.uid();
  insert into public.emergency_links (owner_id, token_hash, expires_at)
  values (auth.uid(), sha256(convert_to(v_token, 'UTF8')), now() + make_interval(hours => public.setting_int('emergency_link.hours', 6)))
  returning * into v_row;
  -- seconds and not a time: the phone counts them on its own clock, which may be wrong
  return jsonb_build_object('id', v_row.id, 'token', v_token, 'seconds', extract(epoch from v_row.expires_at - now())::integer);
end $$;
