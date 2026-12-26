import { personalStats } from '@runlime/shared/training';
import { formatDuration, formatPace } from '@runlime/shared/runs';
import { Feature } from '@/components/Feature';
import { Fold } from '@/components/FoldHeader';
import { Screen, Row, T } from '@/components/ui';
import { useHistory } from '@/lib/trainingHistory';

function History() {
  const { history, offline } = useHistory();
  if (!history) return <T>Loading your outings…</T>;
  const s = personalStats(history, new Date().toISOString());
  return <>
    {offline && <T>Showing only outings available on this phone.</T>}
    <T variant="headline">Your activity</T>
    <T>{s.streak.throughCurrentWeek} consecutive active weeks · longest {s.streak.longest}</T>
    <T variant="caption">Monday to Sunday in Trinidad and Tobago. A run or walk counts once for the week. {s.streak.activeThisWeek ? 'This week counts.' : 'You have through Sunday to keep your streak.'}</T>
    <Fold testID="stats-recent" title="Recent weeks and months">{(['weekly', 'monthly'] as const).map(key => <T key={key}>
      {key === 'weekly' ? 'Recent weeks' : 'Recent months'}
      {s[key].slice(-6).reverse().map(r => '\n' + r.start + '   ' + (r.distanceM / 1000).toFixed(2) + ' km · ' + formatDuration(r.movingS) +
        (r.change ? ' (' + (r.change.distanceM >= 0 ? '+' : '') + (r.change.distanceM / 1000).toFixed(2) + ' km)' : ''))}
    </T>)}</Fold>
    <Fold testID="stats-years" title="Year in review">{Object.entries(s.years).map(([year, r]) => <T key={year}>{year} · {r.runs} runs · {r.walks} walks · {(r.distanceM / 1000).toFixed(2)} km · longest {(r.longestM / 1000).toFixed(2)} km</T>)}</Fold>
    <Fold testID="stats-paces" title="Your recorded run paces">
    <T>Historical thirds by average pace. Equal paces stay together.</T>
    {!s.paceBands.length && <T>Record at least three runs to see bands.</T>}
    {s.paceBands.map(b => <Row key={b.name} label={b.name + (b.upToSPerKm ? ' up to ' + formatPace(b.upToSPerKm) : '')} value={String(b.runs)} />)}
    </Fold>
    <Fold testID="stats-estimates" title="Finish estimates">
    <T>Based on a comparable uninterrupted tracked race in the past 90 days. An estimate does not earn a personal best.</T>
    {s.predictions.map(({ distanceM, estimate }) => <Row key={distanceM} label={distanceM / 1000 + ' km'} value={estimate ? formatDuration(estimate.seconds) + ' · from ' + estimate.sourceM / 1000 + ' km on ' + estimate.sourceDate : 'Unavailable'} />)}
    </Fold>
  </>;
}
export default function Advanced() { return <Screen><Feature id="stats" title="Advanced stats"><History /></Feature></Screen>; }
