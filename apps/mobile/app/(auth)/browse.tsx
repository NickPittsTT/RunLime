import { todayKey } from '@runlime/shared/events';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { RefreshControl } from 'react-native';
import { NO_FILTERS } from '@/components/FilterSheet';
import { RaceCard } from '@/components/RaceCard';
import { Button, Notice, Screen, T, TextField } from '@/components/ui';
import { formatUpdated, useCalendar } from '@/lib/calendar';
import { selectRaces } from '@/lib/raceQuery';

const TT = 'America/Port_of_Spain';

/**
 * Slice 6.13: look at upcoming races without an account. Read-only public listings, nothing saved about the visitor.
 * The 18+ check still comes before any sign-up (age gate first, then sign-in).
 */
export default function BrowseScreen() {
  const router = useRouter();
  const cal = useCalendar();
  const [text, setText] = useState('');
  const today = todayKey(TT);
  const races = useMemo(() => selectRaces(cal.events ?? [], { filters: NO_FILTERS, text, near: null, day: null, today }), [cal.events, text, today]);

  return (
    <Screen testID="browse" refreshControl={<RefreshControl refreshing={cal.refreshing && cal.events !== null} onRefresh={() => void cal.refresh()} />}>
      <T variant="muted">Upcoming races in Trinidad and Tobago. You don&apos;t need an account to look.</T>
      <TextField label="Search races" value={text} onChangeText={setText} placeholder="Race name or venue" returnKeyType="search" autoCorrect={false} />
      {cal.offlineSince ? <Notice>{`Offline. Showing races as last updated ${formatUpdated(cal.offlineSince)}.`}</Notice> : null}
      {cal.failed && !cal.events ? <Notice tone="danger">Could not load races. Check your connection and pull down to try again.</Notice> : null}
      {cal.events && races.length === 0 ? <T variant="muted">{text ? 'No races match your search.' : 'No upcoming races yet. Check back soon.'}</T> : null}
      {races.map((e) => (
        <RaceCard key={e.id} event={e} onPress={() => router.push({ pathname: '/browse-race', params: { id: e.id } })} />
      ))}
      <Button label="Sign up or sign in" variant="secondary" onPress={() => router.dismissTo('/')} />
    </Screen>
  );
}
