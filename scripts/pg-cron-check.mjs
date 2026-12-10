// Read-only pg_cron check for a hosted environment (GitHub Actions, "Staging diagnostics" → pg-cron).
// Lists every scheduled job (name, schedule, active) and, per job, the last run, its status and failures in the
// last 7 days. Prints job names and statuses only: no command text (it can hold URLs), no secrets, no user data.
//   SUPABASE_ACCESS_TOKEN SUPABASE_PROJECT_REF
const { SUPABASE_ACCESS_TOKEN: mgmt, SUPABASE_PROJECT_REF: ref } = process.env;
if (!mgmt || !ref) throw new Error('SUPABASE_ACCESS_TOKEN and SUPABASE_PROJECT_REF are required');

async function sql(query) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: 'POST',
    headers: { authorization: `Bearer ${mgmt}`, 'content-type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`HTTP ${res.status} ${JSON.stringify(body).slice(0, 300)}`);
  return body;
}

const rows = await sql(`
  select j.jobname, j.schedule, j.active,
         max(d.start_time) as last_run,
         (array_agg(d.status order by d.start_time desc))[1] as last_status,
         count(*) filter (where d.status = 'failed' and d.start_time > now() - interval '7 days') as failed_7d,
         count(*) filter (where d.start_time > now() - interval '7 days') as runs_7d
  from cron.job j left join cron.job_run_details d on d.jobid = j.jobid
  group by j.jobid, j.jobname, j.schedule, j.active
  order by j.jobname`);
console.table(rows);
const inactive = rows.filter((r) => !r.active).map((r) => r.jobname);
const failing = rows.filter((r) => Number(r.failed_7d) > 0).map((r) => `${r.jobname} (${r.failed_7d} failed)`);
const neverRan = rows.filter((r) => r.active && !r.last_run).map((r) => r.jobname);
console.log(`jobs: ${rows.length}; inactive: ${inactive.join(', ') || 'none'}; failures in 7 days: ${failing.join(', ') || 'none'}; active but never ran: ${neverRan.join(', ') || 'none'}`);
if (failing.length) process.exitCode = 1;
