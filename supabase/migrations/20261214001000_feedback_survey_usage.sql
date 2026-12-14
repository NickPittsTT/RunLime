-- Slice 6.29 (owner message 2026-12-13-07 §1): pilot feedback, a pilot survey and privacy-friendly usage counts.
--   Feedback: category, text, optional screenshot (stored by the "feedback" Edge Function), screen name, app version,
--             phone model. Never a location. Admins read it at /admin/feedback. Kept 12 months after closing (as support).
--   Survey:   admin-scheduled, optional, answered once; results exported as a table (no names). Answers can be made
--             anonymous after the pilot review.
--   Usage:    totals per day and per feature only. No user id, device id, advertising id or location is stored, and no
--             third-party analytics service is used. People can turn it off in the app's Settings.

insert into public.app_settings (key, value, is_public, description) values
  ('feedback.daily_limit', '10', true, 'Send feedback: most messages one person can send in 24 hours.'),
  ('feedback.retention_months', '12', false, 'Closed feedback (and its screenshot) is deleted this many months after it was closed (as support messages).'),
  ('usage.enabled', 'true', true, 'Usage counts (6.29): false stops the app sending daily feature counts for everyone.'),
  ('usage.max_per_feature', '500', false, 'Usage counts: most a single app upload may add to one feature (limits bad data).')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- Feedback
-- ---------------------------------------------------------------------------
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  category text not null check (category in ('bug', 'idea', 'confusing', 'praise')),
  message text not null check (char_length(btrim(message)) between 5 and 2000),
  screen text check (screen is null or screen ~ '^[A-Za-z0-9_./\[\]()-]{1,120}$'),
  app_version text check (app_version is null or char_length(app_version) <= 40),
  platform text check (platform is null or platform in ('android', 'ios', 'web')),
  device_model text check (device_model is null or char_length(device_model) <= 80),
  screenshot_path text unique check (screenshot_path is null or screenshot_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'),
  status text not null default 'open' check (status in ('open', 'closed')),
  admin_note text check (admin_note is null or char_length(admin_note) <= 1000),
  closed_at timestamptz,
  closed_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index feedback_open_idx on public.feedback (created_at) where status = 'open';
create index feedback_user_idx on public.feedback (user_id, created_at);
alter table public.feedback enable row level security;
-- People see only their own feedback; sending, admin reading and closing go through the functions below.
create policy "feedback: own rows" on public.feedback for select to authenticated using (user_id = auth.uid());
grant select on public.feedback to authenticated;

create trigger audit_feedback after update on public.feedback
  for each row when (old.status is distinct from new.status)
  execute function audit.capture('id', 'id,category,status,closed_at,created_at', 'user_id');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('feedback-screenshots', 'feedback-screenshots', false, 2097152, array['image/jpeg'])
on conflict (id) do update set public = false;
-- Only MFA admins can read screenshots (signed links in the console). Files are written and deleted only by the
-- "feedback" Edge Function with the service role.
create policy "feedback screenshots: admins read" on storage.objects for select to authenticated
  using (bucket_id = 'feedback-screenshots' and public.is_admin());

create function public.submit_feedback(p_category text, p_message text, p_screen text default null, p_app_version text default null,
                                       p_platform text default null, p_device_model text default null, p_with_screenshot boolean default false)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid := gen_random_uuid();
  v_path text;
begin
  if v_uid is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if p_category is null or p_category not in ('bug', 'idea', 'confusing', 'praise') then
    raise exception 'Choose what your feedback is about.' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_message, ''))) < 5 then
    raise exception 'Please write a little more (at least 5 characters).' using errcode = '22023';
  end if;
  if (select count(*) from public.feedback where user_id = v_uid and created_at > now() - interval '24 hours')
       >= public.setting_int('feedback.daily_limit', 10) then
    raise exception 'You''ve sent a lot of feedback today. Thank you! Please try again tomorrow.' using errcode = '54000';
  end if;
  if coalesce(p_with_screenshot, false) then
    v_path := v_uid::text || '/' || v_id::text || '.jpg';
  end if;
  insert into public.feedback (id, user_id, category, message, screen, app_version, platform, device_model, screenshot_path)
  values (v_id, v_uid, p_category, left(btrim(p_message), 2000),
          case when p_screen ~ '^[A-Za-z0-9_./\[\]()-]{1,120}$' then p_screen end,
          left(p_app_version, 40),
          case when p_platform in ('android', 'ios', 'web') then p_platform end,
          nullif(left(btrim(coalesce(p_device_model, '')), 80), ''),
          v_path);
  return jsonb_build_object('id', v_id, 'path', v_path);
end $$;

-- The Edge Function calls this (as the sender) when storing the screenshot failed: the feedback stays, without it.
create function public.drop_feedback_screenshot(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.feedback set screenshot_path = null where id = p_id and user_id = auth.uid()
$$;

-- Before account deletion (the app calls the Edge Function, which deletes these files).
create function public.my_feedback_screenshots() returns table (path text)
language sql stable security definer set search_path = '' as $$
  select f.screenshot_path from public.feedback f where f.user_id = auth.uid() and f.screenshot_path is not null
$$;

create function public.admin_feedback(p_status text default 'open')
returns table (id uuid, display_name text, category text, message text, screen text, app_version text, platform text,
               device_model text, screenshot_path text, status text, admin_note text, created_at timestamptz, closed_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  return query
    select f.id, p.display_name, f.category, f.message, f.screen, f.app_version, f.platform, f.device_model, f.screenshot_path,
           f.status, f.admin_note, f.created_at, f.closed_at
    from public.feedback f join public.profiles p on p.id = f.user_id
    where p_status is null or f.status = p_status
    order by f.created_at desc limit 200;
end $$;

create function public.admin_feedback_open_count() returns integer
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  return (select count(*)::int from public.feedback where status = 'open');
end $$;

create function public.admin_close_feedback(p_id uuid, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  update public.feedback
     set status = 'closed', closed_at = now(), closed_by = auth.uid(), admin_note = nullif(left(btrim(coalesce(p_note, '')), 1000), '')
   where id = p_id and status = 'open';
  if not found then
    raise exception 'Not found or already closed' using errcode = 'P0002';
  end if;
end $$;

-- Retention: closed feedback past feedback.retention_months. Rows without a screenshot go nightly (cron below). Rows
-- with one are handed to the "feedback" Edge Function by an admin (console button), which deletes the file first;
-- storage files can't be deleted from SQL.
create function public.purge_closed_feedback() returns integer
language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  perform set_config('runlime.audit_reason', 'retention: closed feedback older than feedback.retention_months', true);
  delete from public.feedback
   where status = 'closed' and screenshot_path is null
     and closed_at < now() - make_interval(months => public.setting_int('feedback.retention_months', 12));
  get diagnostics v_count = row_count;
  return v_count;
end $$;
select cron.schedule('purge-closed-feedback', '41 4 * * *', $$select public.purge_closed_feedback()$$);

create function public.admin_expired_feedback_screenshots() returns table (id uuid, path text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  return query
    select f.id, f.screenshot_path from public.feedback f
    where f.status = 'closed' and f.screenshot_path is not null
      and f.closed_at < now() - make_interval(months => public.setting_int('feedback.retention_months', 12))
    order by f.closed_at limit 200;
end $$;

-- Called by the Edge Function after it deleted the files.
create function public.admin_delete_feedback(p_ids uuid[]) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  perform set_config('runlime.audit_reason', 'retention: closed feedback older than feedback.retention_months (with screenshot)', true);
  delete from public.feedback f
   where f.id = any (p_ids) and f.status = 'closed'
     and f.closed_at < now() - make_interval(months => public.setting_int('feedback.retention_months', 12));
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- ---------------------------------------------------------------------------
-- Pilot survey
-- ---------------------------------------------------------------------------
-- questions: [{"id": "q1", "kind": "single" | "multi" | "text", "text": "...", "options": ["...", ...]}], 1–12 questions.
create function public.survey_questions_valid(p jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare q jsonb; ids text[] := '{}';
begin
  if p is null or jsonb_typeof(p) <> 'array' or jsonb_array_length(p) not between 1 and 12 then
    return false;
  end if;
  for q in select * from jsonb_array_elements(p) loop
    if jsonb_typeof(q) <> 'object'
       or coalesce(q ->> 'id', '') !~ '^[a-z0-9_]{1,20}$'
       or (q ->> 'id') = any (ids)
       or coalesce(q ->> 'kind', '') not in ('single', 'multi', 'text')
       or char_length(btrim(coalesce(q ->> 'text', ''))) not between 3 and 300 then
      return false;
    end if;
    if q ->> 'kind' in ('single', 'multi') then
      if jsonb_typeof(q -> 'options') <> 'array' or jsonb_array_length(q -> 'options') not between 2 and 12
         or exists (select 1 from jsonb_array_elements(q -> 'options') o
                     where jsonb_typeof(o) <> 'string' or char_length(btrim(o #>> '{}')) not between 1 and 120) then
        return false;
      end if;
    end if;
    ids := ids || (q ->> 'id');
  end loop;
  return true;
end $$;

create table public.surveys (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 3 and 120),
  intro text check (intro is null or char_length(intro) <= 1000),
  questions jsonb not null check (public.survey_questions_valid(questions)),
  opens_at timestamptz,
  closes_at timestamptz,
  answers_anonymised_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (closes_at is null or opens_at is null or closes_at > opens_at)
);
alter table public.surveys enable row level security;
-- No direct access: the app reads the open survey through my_open_survey(); admins through the functions below.

create trigger audit_surveys after insert or update on public.surveys
  for each row execute function audit.capture('id', 'id,title,opens_at,closes_at,answers_anonymised_at,created_at', '');

create table public.survey_responses (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null references public.surveys (id) on delete cascade,
  -- Set to null when the answers are made anonymous after the pilot review.
  user_id uuid references public.profiles (id) on delete cascade,
  answers jsonb not null check (jsonb_typeof(answers) = 'object'),
  created_at timestamptz not null default now(),
  unique (survey_id, user_id)
);
alter table public.survey_responses enable row level security;
create policy "survey responses: own rows" on public.survey_responses for select to authenticated using (user_id = auth.uid());
grant select on public.survey_responses to authenticated;

create function public.survey_is_open(s public.surveys) returns boolean
language sql stable set search_path = '' as $$
  select s.opens_at is not null and s.opens_at <= now() and (s.closes_at is null or s.closes_at > now()) and s.answers_anonymised_at is null
$$;

-- The survey the app should offer now: open, not yet answered by this person (newest first).
create function public.my_open_survey() returns table (id uuid, title text, intro text, questions jsonb, closes_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.id, s.title, s.intro, s.questions, s.closes_at
  from public.surveys s
  where public.survey_is_open(s) and auth.uid() is not null
    and not exists (select 1 from public.survey_responses r where r.survey_id = s.id and r.user_id = auth.uid())
  order by s.opens_at desc limit 1
$$;

create function public.submit_survey_response(p_survey uuid, p_answers jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  s public.surveys;
  q jsonb;
  a jsonb;
  v_clean jsonb := '{}'::jsonb;
begin
  if v_uid is null or not public.has_profile() then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  select * into s from public.surveys where id = p_survey;
  if not found or not public.survey_is_open(s) then
    raise exception 'This survey is closed.' using errcode = 'P0002';
  end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then
    raise exception 'Answers are missing.' using errcode = '22023';
  end if;
  -- Keep only answers to this survey's questions, each checked against its kind and options; every question is optional.
  for q in select * from jsonb_array_elements(s.questions) loop
    a := p_answers -> (q ->> 'id');
    continue when a is null or a = 'null'::jsonb;
    if q ->> 'kind' = 'single' then
      if jsonb_typeof(a) <> 'string' or not (q -> 'options') @> jsonb_build_array(a) then
        raise exception 'An answer doesn''t match the question.' using errcode = '22023';
      end if;
    elsif q ->> 'kind' = 'multi' then
      if jsonb_typeof(a) <> 'array' or exists (select 1 from jsonb_array_elements(a) x where not (q -> 'options') @> jsonb_build_array(x)) then
        raise exception 'An answer doesn''t match the question.' using errcode = '22023';
      end if;
      continue when jsonb_array_length(a) = 0;
    else
      if jsonb_typeof(a) <> 'string' then
        raise exception 'An answer doesn''t match the question.' using errcode = '22023';
      end if;
      continue when btrim(a #>> '{}') = '';
      a := to_jsonb(left(btrim(a #>> '{}'), 1000));
    end if;
    v_clean := v_clean || jsonb_build_object(q ->> 'id', a);
  end loop;
  insert into public.survey_responses (survey_id, user_id, answers) values (p_survey, v_uid, v_clean)
  on conflict (survey_id, user_id) do nothing;
  if not found then
    raise exception 'You''ve already answered this survey. Thank you!' using errcode = '23505';
  end if;
end $$;

create function public.admin_surveys()
returns table (id uuid, title text, intro text, questions jsonb, opens_at timestamptz, closes_at timestamptz,
               answers_anonymised_at timestamptz, responses integer, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  return query
    select s.id, s.title, s.intro, s.questions, s.opens_at, s.closes_at, s.answers_anonymised_at,
           (select count(*)::int from public.survey_responses r where r.survey_id = s.id), s.created_at
    from public.surveys s order by s.created_at desc;
end $$;

-- Create (p_id null) or change a survey. Questions can't change once anyone has answered.
create function public.admin_save_survey(p_id uuid, p_title text, p_intro text, p_questions jsonb, p_opens_at timestamptz, p_closes_at timestamptz)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  if not public.survey_questions_valid(p_questions) then
    raise exception 'Check the questions: 1 to 12, each with a short id, a kind (single, multi or text), text, and 2 to 12 options for single or multi.' using errcode = '22023';
  end if;
  if p_id is null then
    insert into public.surveys (title, intro, questions, opens_at, closes_at, created_by)
    values (btrim(p_title), nullif(btrim(coalesce(p_intro, '')), ''), p_questions, p_opens_at, p_closes_at, auth.uid())
    returning id into v_id;
    return v_id;
  end if;
  if exists (select 1 from public.survey_responses r where r.survey_id = p_id)
     and (select questions from public.surveys where id = p_id) is distinct from p_questions then
    raise exception 'People have already answered: the questions can''t change now (dates and wording of the title can).' using errcode = '22023';
  end if;
  update public.surveys
     set title = btrim(p_title), intro = nullif(btrim(coalesce(p_intro, '')), ''), questions = p_questions,
         opens_at = p_opens_at, closes_at = p_closes_at, updated_at = now()
   where id = p_id;
  if not found then
    raise exception 'Survey not found' using errcode = 'P0002';
  end if;
  return p_id;
end $$;

-- Results for the CSV download: answers only, never names or ids.
create function public.admin_survey_responses(p_survey uuid) returns table (submitted_at timestamptz, answers jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  return query select r.created_at, r.answers from public.survey_responses r where r.survey_id = p_survey order by r.created_at;
end $$;

-- After the pilot review: unlink every answer from its account (the survey closes for good).
create function public.admin_anonymise_survey(p_survey uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  update public.surveys set answers_anonymised_at = coalesce(answers_anonymised_at, now()),
                            closes_at = least(coalesce(closes_at, now()), now()), updated_at = now()
   where id = p_survey;
  if not found then
    raise exception 'Survey not found' using errcode = 'P0002';
  end if;
  update public.survey_responses set user_id = null where survey_id = p_survey and user_id is not null;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- A proposed pilot survey for the owner to review in the console. Not scheduled (opens_at null), so nobody sees it.
insert into public.surveys (title, intro, questions) values (
  'RunLime pilot survey',
  'Thank you for trying RunLime. Every question is optional and takes about two minutes. Your answers help decide what comes next and what stays free.',
  $json$[
    {"id": "ease", "kind": "single", "text": "How easy was RunLime to use?", "options": ["Very easy", "Easy", "OK", "Hard", "Very hard"]},
    {"id": "used", "kind": "multi", "text": "Which parts did you use?", "options": ["Race calendar", "Run tracker", "Race check-in", "Leaderboards and badges", "Photos and cheers", "Chat", "Clubs", "Voice coach", "Heat guide"]},
    {"id": "chat", "kind": "single", "text": "Would you use chat with other runners?", "options": ["Yes, often", "Sometimes", "Probably not", "No"]},
    {"id": "pay_for", "kind": "multi", "text": "Which of these would you pay for?", "options": ["Training plans for a real race", "Guided workouts and a First 5K programme", "Race-day pace plan", "Advanced stats", "Watch and heart-rate import", "Premium finisher cards and themes", "Smart race alerts", "None of these"]},
    {"id": "price", "kind": "single", "text": "If Premium had the features you picked, what would you pay per month?", "options": ["Nothing: I'd use the free app", "Up to TT$10", "TT$10 to TT$20", "TT$20 to TT$30", "More than TT$30"]},
    {"id": "recommend", "kind": "single", "text": "Would you recommend RunLime to a running friend?", "options": ["Definitely", "Probably", "Not sure", "Probably not", "No"]},
    {"id": "fix_first", "kind": "text", "text": "What should we fix or add first?"},
    {"id": "other", "kind": "text", "text": "Anything else you'd like to tell us?"}
  ]$json$::jsonb
);

-- ---------------------------------------------------------------------------
-- Usage counts (aggregated only)
-- ---------------------------------------------------------------------------
create table public.usage_daily (
  day date not null,
  feature text not null check (feature ~ '^[a-z0-9_.:/\[\]-]{1,64}$'),
  count bigint not null default 0 check (count >= 0),
  primary key (day, feature)
);
alter table public.usage_daily enable row level security;
-- No direct access. Nothing here says who did what: there is no user column.

-- p_counts: {"screen:race/[id]": 3, "run.start.walk": 1, ...}. Keys are feature names (route patterns, never ids).
create function public.record_usage(p_counts jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_day date := (now() at time zone 'America/Port_of_Spain')::date;
  v_cap integer := public.setting_int('usage.max_per_feature', 500);
  k text;
  v jsonb;
  n bigint;
  v_rows integer := 0;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if (select value #>> '{}' from public.app_settings where key = 'usage.enabled') = 'false' then
    return 0;
  end if;
  if p_counts is null or jsonb_typeof(p_counts) <> 'object' then
    raise exception 'Counts are missing.' using errcode = '22023';
  end if;
  for k, v in select * from jsonb_each(p_counts) limit 100 loop
    continue when k !~ '^[a-z0-9_.:/\[\]-]{1,64}$' or jsonb_typeof(v) <> 'number';
    n := least(greatest(floor((v #>> '{}')::numeric), 0), v_cap)::bigint;
    continue when n = 0;
    insert into public.usage_daily (day, feature, count) values (v_day, k, n)
    on conflict (day, feature) do update set count = public.usage_daily.count + excluded.count;
    v_rows := v_rows + 1;
  end loop;
  return v_rows;
end $$;

create function public.admin_usage(p_days integer default 28) returns table (day date, feature text, count bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  return query
    select u.day, u.feature, u.count from public.usage_daily u
    where u.day > (now() at time zone 'America/Port_of_Spain')::date - least(greatest(coalesce(p_days, 28), 1), 366)
    order by u.day, u.feature;
end $$;

-- ---------------------------------------------------------------------------
-- Data download: feedback sent and survey answers (still linked to the account)
-- ---------------------------------------------------------------------------
alter function public.export_my_data() rename to export_my_data_before_feedback;
revoke execute on function public.export_my_data_before_feedback() from public, anon, authenticated;

create function public.export_my_data() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  return public.export_my_data_before_feedback() || jsonb_build_object(
    'feedback_sent', (select coalesce(jsonb_agg(jsonb_build_object('category', f.category, 'message', f.message, 'screen', f.screen,
                                                                   'app_version', f.app_version, 'phone_model', f.device_model,
                                                                   'with_screenshot', f.screenshot_path is not null, 'status', f.status,
                                                                   'sent_at', f.created_at, 'closed_at', f.closed_at, 'note', f.admin_note)
                                                order by f.created_at), '[]'::jsonb)
                        from public.feedback f where f.user_id = v_uid),
    'survey_answers', (select coalesce(jsonb_agg(jsonb_build_object('survey', s.title, 'answers', r.answers, 'sent_at', r.created_at)
                                                 order by r.created_at), '[]'::jsonb)
                         from public.survey_responses r join public.surveys s on s.id = r.survey_id where r.user_id = v_uid));
end $$;

-- ---------------------------------------------------------------------------
-- Grants: signed-in people (each function checks the caller); cron-only functions get nothing.
-- ---------------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'public.submit_feedback(text, text, text, text, text, text, boolean)', 'public.drop_feedback_screenshot(uuid)',
    'public.my_feedback_screenshots()', 'public.admin_feedback(text)', 'public.admin_feedback_open_count()',
    'public.admin_close_feedback(uuid, text)', 'public.admin_expired_feedback_screenshots()', 'public.admin_delete_feedback(uuid[])',
    'public.my_open_survey()', 'public.submit_survey_response(uuid, jsonb)', 'public.admin_surveys()',
    'public.admin_save_survey(uuid, text, text, jsonb, timestamptz, timestamptz)', 'public.admin_survey_responses(uuid)',
    'public.admin_anonymise_survey(uuid)', 'public.record_usage(jsonb)', 'public.admin_usage(integer)', 'public.export_my_data()'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
revoke execute on function public.purge_closed_feedback() from public, anon, authenticated;
revoke execute on function public.survey_questions_valid(jsonb) from public, anon;
revoke execute on function public.survey_is_open(public.surveys) from public, anon;
