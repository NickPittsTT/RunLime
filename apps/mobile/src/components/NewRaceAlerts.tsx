import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Switch, View } from 'react-native';
import { fetchRaceAlerts, newRaceChoice, saveRaceAlerts, withNewRaceChoice, type NewRaceChoice, type RaceAlerts } from '@/lib/notifications';
import { useSession } from '@/state/session';
import { Button, Chip, LinkRow, Notice, T } from './ui';

const CHOICES: [NewRaceChoice, string][] = [['all', 'All'], ['preferences', 'Only my preferences'], ['off', 'Off']];

/** Q27 (owner, 25 Dec 2026): new-race alerts, saved on tap. In Notification settings and from the calendar. */
export function NewRaceAlerts() {
  const router = useRouter();
  const user = useSession().profile?.id;
  const [s, setS] = useState<RaceAlerts | null>();
  const [note, setNote] = useState<'saving' | 'saved' | 'failed'>();
  /** What the server has, and the taps still to be saved: one at a time, the last tap wins. */
  const stored = useRef<RaceAlerts | null>(null);
  const wanted = useRef<RaceAlerts | null>(null);
  const saving = useRef(false);
  const load = useCallback(() => {
    void fetchRaceAlerts().then((r) => { stored.current = r; setS(r); });
  }, []);
  useEffect(load, [load]);
  const choose = async (next: RaceAlerts) => {
    if (!user) return;
    wanted.current = next;
    setS(next);
    setNote('saving');
    if (saving.current) return;
    saving.current = true;
    let ok = true;
    while (wanted.current) {
      const now: RaceAlerts = wanted.current;
      wanted.current = null;
      ok = await saveRaceAlerts(user, now);
      if (ok) stored.current = now;
    }
    saving.current = false;
    if (!ok) setS(stored.current); // never show a choice that is not stored
    setNote(ok ? 'saved' : 'failed');
  };
  if (s === undefined) return <T variant="muted">Loading…</T>;
  if (s === null) return (
    <Notice tone="danger" testID="race-alerts-failed">
      <T>Could not load your new-race alerts.</T>
      <Button label="Try again" variant="secondary" onPress={() => { setS(undefined); load(); }} />
    </Notice>
  );
  const choice = newRaceChoice(s);
  const matching = s.smart_races_scope === 'preferences';
  return (
    <View testID="race-alerts" style={{ gap: 8 }}>
      <T variant="title">New-race alerts</T>
      <T variant="muted">One notice for each race that is added to the calendar from now on. Races already on the calendar are not announced.</T>
      <View accessibilityRole="radiogroup" accessibilityLabel="New-race alerts" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {CHOICES.map(([k, label]) => <Chip key={k} testID={`race-alerts-${k}`} label={label} selected={choice === k} onPress={() => void choose(withNewRaceChoice(s, k))} />)}
      </View>
      {matching ? (
        <>
          <T variant="caption">A race must match one of your areas and one of your distances. With none chosen, no race matches.</T>
          <LinkRow label="Choose areas and distances" onPress={() => router.push({ pathname: '/onboarding', params: { edit: '1' } })} />
        </>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <T style={{ fontWeight: '700' }}>Registration deadline reminders</T>
          <T variant="caption">{matching ? 'For races that match your areas and distances.' : 'For all races with a closing date.'}</T>
        </View>
        <Switch accessibilityLabel="Registration deadline reminders" value={s.smart_deadlines} onValueChange={(smart_deadlines) => void choose({ ...s, smart_deadlines })} />
      </View>
      {note === 'failed' ? <Notice tone="danger">Could not save. Your alerts have not changed. Please try again.</Notice>
        : <T variant="caption" testID="race-alerts-note">{note === 'saving' ? 'Saving…' : note === 'saved' ? 'Saved.' : 'Saved as soon as you tap.'}</T>}
    </View>
  );
}
