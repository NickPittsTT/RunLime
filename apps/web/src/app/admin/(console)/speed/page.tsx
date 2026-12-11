import { formatDuration, formatPace } from '@runlime/shared/runs';
import { PageTitle } from '@/components/ui';
import { requireAdmin } from '@/lib/auth';
import { SpeedDecision } from './SpeedDecision';

interface QueueRow {
  kind: 'run' | 'time';
  source: 'tracked' | 'typed';
  id: string;
  user_id: string;
  display_name: string;
  started_at: string;
  distance_m: number;
  moving_seconds: number;
  avg_pace_sec_per_km: number | null;
  splits: number[];
  race_name: string | null;
}

const when = (iso: string) =>
  new Intl.DateTimeFormat('en-TT', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Port_of_Spain' }).format(new Date(iso));

/** Phase 6.1/6.2: one speed review queue for leaderboard runs and community times. Numbers only, never routes. */
export default async function SpeedReview() {
  const { supabase } = await requireAdmin('/admin/speed');
  const [{ data }, { data: settings }] = await Promise.all([
    supabase.rpc('admin_speed_review_queue'),
    supabase.from('app_settings').select('key, value').in('key', ['speed.accept_pace_sec_per_km', 'speed.reject_pace_sec_per_km']),
  ]);
  const rows = (data ?? []) as QueueRow[];
  const s = Object.fromEntries((settings ?? []).map((r: { key: string; value: unknown }) => [r.key, Number(r.value)]));
  const accept = s['speed.accept_pace_sec_per_km'] ?? 180;
  const reject = s['speed.reject_pace_sec_per_km'] ?? 155;
  return (
    <>
      <PageTitle
        lead={`Runs and community times with an average or a 1 km split between ${formatPace(reject)} and ${formatPace(accept)} /km. They don't count on leaderboards until approved. Faster than ${formatPace(reject)} never counts. You see pace and split numbers only, never the route. Verified runners skip this queue (Users page).`}
      >
        Speed review
      </PageTitle>
      <h2 className="text-xl font-bold mb-3">Waiting ({rows.length})</h2>
      {rows.length === 0 && <p className="text-ink-muted">None waiting.</p>}
      <ul className="divide-y divide-line">
        {rows.map((r) => (
          <li key={`${r.kind}-${r.id}`} className="py-4" data-testid="speed-review">
            <p className="m-0 font-semibold">
              {r.kind === 'time' ? `Community time (${r.source === 'typed' ? 'Typed in' : 'Tracked'})` : 'Run'} · {r.display_name} · {when(r.started_at)}
              {r.race_name ? ` · ${r.race_name}` : ''}
            </p>
            <p className="m-0 text-sm text-ink-muted">
              {(r.distance_m / 1000).toFixed(2)} km · {formatDuration(r.moving_seconds)} {r.kind === 'time' ? 'time' : 'moving'} · average {formatPace(r.avg_pace_sec_per_km)} /km
            </p>
            <p className="m-0 mt-1 text-sm">
              Splits:{' '}
              {r.splits.length === 0
                ? r.source === 'typed' ? 'none (typed in)' : 'none (under 1 km)'
                : r.splits.map((sp, i) => (
                    <span key={i} className={sp < accept ? 'font-bold' : undefined}>
                      {i > 0 ? ' · ' : ''}km {i + 1} {formatPace(sp)}
                    </span>
                  ))}
            </p>
            <SpeedDecision runId={r.id} kind={r.kind} />
          </li>
        ))}
      </ul>
    </>
  );
}
