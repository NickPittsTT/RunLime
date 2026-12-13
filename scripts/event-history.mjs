// Read-only: list events matching a name (case-insensitive) with their status, start pin (live position, a moved pin
// waiting for "Confirm the new pin", the two ticks) and change history. No name: events updated in the last 3 days.
//   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/event-history.mjs ["<name fragment>"]
const [frag = ''] = process.argv.slice(2);
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error('usage: event-history.mjs ["<name fragment>"]');
const headers = { apikey: key, authorization: `Bearer ${key}` };
const get = async (path) => {
  const res = await fetch(`${url}/rest/v1/${path}`, { headers });
  const body = await res.json();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(body).slice(0, 200)}`);
  return body;
};
const cols = 'id,name,status,listing_source,starts_at,updated_at,created_at,start_lat,start_lng,pending_start_lat,pending_start_lng,pending_pin_at,pin_start_line_at,pin_checked_at';
const filter = frag
  ? `name=ilike.${encodeURIComponent(`*${frag}*`)}`
  : `updated_at=gte.${encodeURIComponent(new Date(Date.now() - 3 * 86_400_000).toISOString())}`;
const events = await get(`events?${filter}&select=${cols}&order=created_at`);
console.log(`${events.length} event(s) ${frag ? `matching "${frag}"` : 'updated in the last 3 days'}`);
for (const e of events) {
  console.log(`\n${e.name} | ${e.status} | ${e.listing_source} | starts ${e.starts_at} | created ${e.created_at} | updated ${e.updated_at} | ${e.id}`);
  console.log(`  pin ${e.start_lat},${e.start_lng} | waiting new pin: ${e.pending_start_lat === null ? 'none' : `${e.pending_start_lat},${e.pending_start_lng} since ${e.pending_pin_at}`} | on start line: ${e.pin_start_line_at ?? 'no'} | pin checked: ${e.pin_checked_at ?? 'no'}`);
  const changes = await get(`event_changes?event_id=eq.${e.id}&select=field,old_value,new_value,changed_at&order=changed_at`);
  for (const c of changes) console.log(`  ${c.changed_at}  ${c.field}: ${c.old_value} -> ${c.new_value}`);
}
