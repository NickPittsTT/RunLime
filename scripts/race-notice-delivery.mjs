// T-1 (owner message 2026-12-23-02): were race notices sent to phones, and what did Expo's receipts say? Read-only.
// Prints kinds, times and counts only: no tokens, accounts, race names or message text.
//   SUPABASE_ACCESS_TOKEN SUPABASE_PROJECT_REF
const { SUPABASE_ACCESS_TOKEN: mgmt, SUPABASE_PROJECT_REF: ref } = process.env;
if (!mgmt || !ref) throw new Error('SUPABASE_ACCESS_TOKEN and SUPABASE_PROJECT_REF are required');
async function show(title, query) {
  console.log(`\n===== ${title} =====`);
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query/read-only`, {
    method: 'POST',
    headers: { authorization: `Bearer ${mgmt}`, 'content-type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  const rows = await res.json().catch(() => null);
  if (!res.ok || !Array.isArray(rows)) {
    console.log(`  query failed: HTTP ${res.status} ${String(rows?.message ?? '').slice(0, 200)}`);
    process.exitCode = 1;
  } else if (rows.length) for (const r of rows) console.log('  ' + Object.entries(r).map(([k, v]) => `${k}=${v}`).join('  '));
  else console.log('  (none)');
}
const utc = (c) => `to_char(${c} at time zone 'UTC', 'MM-DD HH24:MI:SS')`;
console.log(`How to read this (IR-N04), four separate steps:
  made         the notice exists in the inbox (bell) of the account
  tries        how often the sender picked it up for the phone
  handed_over  the sender finished with it: Expo took it, or the account had no phone to send to
  receipt      what Google answered to Expo about 15 minutes later (totals only, in the sender answers below)
An accepted receipt means Google took it. It does not show that the phone displayed it, or displayed it while locked.`);
await show('Race notices, last 24 h (UTC): made, handed over, phones the account has now', `
  select n.kind, case when n.kind = 'smart_race' then case when n.data ->> 'deadline' = 'true' then 'deadline' else 'new_race' end else '-' end as what,
         ${utc('n.created_at')} as made, ${utc('n.push_sent_at')} as handed_over, n.push_attempts as tries,
         dense_rank() over (order by n.user_id) as account,
         (select count(*) from public.push_tokens t where t.user_id = n.user_id)::int as phones
    from public.notifications n
   where n.kind in ('race_postponed', 'race_cancelled', 'race_back_on', 'race_reminder', 'organiser_message', 'checkin_update', 'smart_race') and n.created_at > now() - interval '24 hours'
   order by n.created_at, n.user_id limit 200`);
await show('Sender answers that sent, retried, failed or checked receipts (UTC; kept about 6 h)', `
  select ${utc('created')} as answered, status_code as http, timed_out,
         case when content like '{%' then left(regexp_replace(content, '[^{}":,a-zA-Z0-9_]', '', 'g'), 300) end as answer
    from net._http_response
   where content is null or status_code is distinct from 200
      or content ~ '"(sent|removed|retry|checked)":[1-9]' or content ~ '"errors":\\{"'
   order by created limit 60`);
await show('How far back the sender answers go (UTC)', `select ${utc('min(created)')} as first, ${utc('max(created)')} as last, count(*)::int as answers from net._http_response`);
await show('Receipts still waiting', `select count(*)::int as waiting, ${utc('min(created_at)')} as oldest from public.push_receipts`);
await show('All notices made in the last 24 h (UTC)', `
  select kind, ${utc('n.created_at')} as made, ${utc('n.push_sent_at')} as handed_over, n.push_attempts as tries,
         (select count(*) from public.push_tokens t where t.user_id = n.user_id)::int as phones_now
    from public.notifications n where n.created_at > now() - interval '24 hours' order by n.created_at limit 60`);
await show('Race status changes, last 24 h (UTC)', `
  select ${utc('changed_at')} as changed, field, case when field = 'status' then old_value || ' > ' || new_value end as status,
         dense_rank() over (order by event_id) as race,
         (select count(*) from public.rsvps r where r.event_id = c.event_id and r.status in ('going', 'maybe'))::int as going_now
    from public.event_changes c where changed_at > now() - interval '24 hours' order by changed_at limit 40`);
await show('Races changed in the last 24 h: who is going, who checked in (counts)', `
  select dense_rank() over (order by e.id) as race, e.status, (select count(*) from public.rsvps r where r.event_id = e.id)::int as answers_any,
         (select string_agg(c.status::text || '=' || c.n, ' ') from (select status, count(*) n from public.check_ins where event_id = e.id group by 1) c) as check_ins
    from public.events e where exists (select 1 from public.event_changes c where c.event_id = e.id and c.changed_at > now() - interval '24 hours')`);
await show('Phones registered now (UTC)', `
  select ${utc('t.created_at')} as registered, ${utc('t.last_seen_at')} as last_seen, dense_rank() over (order by t.user_id) as account,
         exists (select 1 from auth.sessions s where s.id = t.session_id and s.user_id = t.user_id) as signed_in from public.push_tokens t order by t.created_at`);
await show('Cron job push-dispatch, last 24 h', `
  select d.status, count(*)::int as runs, ${utc('min(d.start_time)')} as first, ${utc('max(d.start_time)')} as last
    from cron.job_run_details d join cron.job j on j.jobid = d.jobid where j.jobname = 'push-dispatch' and d.start_time > now() - interval '24 hours' group by 1`);
await show('Accounts deleted or made in the last 24 h (UTC, counts only)', `select payload ->> 'action' as action, count(*)::int as times, ${utc('min(created_at)')} as first, ${utc('max(created_at)')} as last
    from auth.audit_log_entries where created_at > now() - interval '24 hours' group by 1 order by 3`);

await show('Sign-in sessions touched in the last 24 h (UTC)', `
  select dense_rank() over (order by user_id) as account, ${utc('created_at')} as signed_in, ${utc('coalesce(refreshed_at::timestamptz, updated_at)')} as last_refresh,
         case when user_agent ~* 'okhttp|expo|reactnative' then 'app' when user_agent ~* 'mozilla' then 'browser' else 'other' end as client,
         (select count(*) from public.push_tokens t where t.session_id = s.id)::int as phones
    from auth.sessions s where coalesce(updated_at, created_at) > now() - interval '24 hours' order by created_at`);
await show('Accounts (counts)', `select count(*)::int as accounts, count(*) filter (where created_at > now() - interval '24 hours')::int as made_today, ${utc('max(created_at)')} as newest from auth.users`);

// Server log: only the time, function name and status of each call (addresses and messages are not printed).
const end = new Date();
async function logs(query) {
  const q = new URLSearchParams({ sql: query, iso_timestamp_start: new Date(end.getTime() - 24 * 3600_000).toISOString().replace(/\.\d+Z$/, 'Z'), iso_timestamp_end: end.toISOString().replace(/\.\d+Z$/, 'Z') });
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/analytics/endpoints/logs?${q}`, { headers: { authorization: `Bearer ${mgmt}` } });
  const body = await res.json().catch(() => null);
  if (!res.ok || body?.error) console.log(`  log query failed (HTTP ${res.status}) ${JSON.stringify(body?.error ?? '').slice(0, 200)}`);
  return body?.result ?? body?.data ?? [];
}
console.log('\n===== Log columns (names only) =====\n  ' + (await logs('describe table logs')).map((c) => c.name).join(', '));
console.log('\n===== Calls to the sender and phone registration, last 24 h (UTC) =====');
for (const word of ['push-dispatch', 'push_token', 'delete-account', '/logout', '/token?', '/signup']) {
  for (const row of await logs(`select timestamp, event_message from logs where position(event_message, '${word}') > 0 order by timestamp desc limit 40`)) {
    const msg = String(row.event_message ?? '');
    console.log(`  ${row.timestamp}  ${msg.match(/(un)?register_push_token|push-dispatch|push_tokens|delete-account|logout|token\?grant_type=\w+|signup/)?.[0] ?? '?'}  ${msg.match(/\|\s*(\d{3})\s*\|/)?.[1] ?? msg.match(/\b[2-5]\d\d\b/)?.[0] ?? '?'}`);
  }
}
