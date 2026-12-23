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
await show('Race notices, last 24 h (UTC): made, handed over, phones the account has now', `
  select n.kind, ${utc('n.created_at')} as made, ${utc('n.push_sent_at')} as handed_over, n.push_attempts as tries,
         dense_rank() over (order by n.user_id) as account,
         (select count(*) from public.push_tokens t where t.user_id = n.user_id)::int as phones
    from public.notifications n
   where n.kind in ('race_postponed', 'race_cancelled', 'race_back_on') and n.created_at > now() - interval '24 hours'
   order by n.created_at, n.user_id`);
await show('Sender answers that sent, retried, failed or checked receipts (UTC; kept about 6 h)', `
  select ${utc('created')} as answered, status_code as http, timed_out,
         case when content like '{%' then left(regexp_replace(content, '[^{}":,a-zA-Z0-9_]', '', 'g'), 300) end as answer
    from net._http_response
   where content is null or status_code is distinct from 200
      or content ~ '"(sent|removed|retry|checked)":[1-9]' or content ~ '"errors":\\{"'
   order by created limit 60`);
await show('How far back the sender answers go (UTC)', `select ${utc('min(created)')} as first, ${utc('max(created)')} as last, count(*)::int as answers from net._http_response`);
await show('Receipts still waiting', `select count(*)::int as waiting, ${utc('min(created_at)')} as oldest from public.push_receipts`);
