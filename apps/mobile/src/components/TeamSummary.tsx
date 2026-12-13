import { formatEventDate } from '@runlime/shared/events';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Row, T } from '@/components/ui';
import { loadTeamSummary, type TeamSummary as Summary } from '@/lib/leaderboards';

const monthName = (ym: string) => new Intl.DateTimeFormat('en-TT', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${ym}-01T12:00:00Z`));

/** Slice 6.22: a workplace team's totals per month and per race, from members who chose to be on leaderboards. */
export function TeamSummary({ teamId }: { teamId: string }) {
  const [s, setS] = useState<Summary | null | undefined>(undefined);
  useEffect(() => {
    let active = true;
    void loadTeamSummary(teamId).then((r) => active && setS(r));
    return () => {
      active = false;
    };
  }, [teamId]);
  if (!s) return null;
  if (!s.months) {
    return (
      <T variant="muted" testID="team-summary-hidden">
        {`Team totals show once ${s.min_members} members are on leaderboards (now ${s.members}), so no one's own numbers can be picked out.`}
      </T>
    );
  }
  return (
    <View testID="team-summary" style={{ gap: 6 }}>
      <T variant="title">Team totals by month</T>
      {s.months.map((m) => (
        <Row key={m.month} label={monthName(m.month)} value={`${m.km.toFixed(1)} km · ${m.runs} runs · ${m.races} race check-ins`} />
      ))}
      {s.races && s.races.length ? (
        <>
          <T variant="title">Races together</T>
          {s.races.map((r) => (
            <Row key={r.event_id} label={`${r.name}, ${formatEventDate(r.starts_at, r.timezone)}`} value={`${r.members} checked in`} />
          ))}
        </>
      ) : null}
      <T variant="caption">From members who chose to be on leaderboards: tracked runs that pass the speed checks and GPS race check-ins. For fun only: no prizes or rewards of value.</T>
    </View>
  );
}
