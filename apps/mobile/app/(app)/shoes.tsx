import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Switch, View } from 'react-native';
import { Fold, countOf } from '@/components/FoldHeader';
import { Button, Notice, Screen, T, TextButton, TextField } from '@/components/ui';
import { useTheme } from '@/lib/theme';
import { deleteShoe, dueForReplacement, loadShoes, saveShoe, type Shoe } from '@/lib/shoes';

type Draft = { id: string | null; name: string; startKm: string; reminderKm: string; isDefault: boolean };
const EMPTY: Draft = { id: null, name: '', startKm: '0', reminderKm: '', isDefault: true };

/** Slice 6.17: shoe mileage. Private: only you see your shoes. New runs go on your default pair. */
export default function ShoesScreen() {
  const { c, spacing, radius } = useTheme();
  const [shoes, setShoes] = useState<Shoe[] | null | undefined>(undefined);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    void loadShoes().then(setShoes);
  }, []);
  useFocusEffect(refresh);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      setDraft(null);
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }

  function save(d: Draft) {
    const startKm = Number(d.startKm.replace(',', '.') || '0');
    const reminderKm = d.reminderKm.trim() ? Number(d.reminderKm) : null;
    if (!Number.isFinite(startKm) || startKm < 0 || (reminderKm !== null && (!Number.isInteger(reminderKm) || reminderKm < 50 || reminderKm > 5000))) {
      setError('Check the numbers: km before RunLime 0 or more; reminder 50 to 5000 km.');
      return;
    }
    void run(() => saveShoe({ id: d.id, name: d.name, startKm, reminderKm, isDefault: d.isDefault }));
  }

  function confirmDelete(s: Shoe) {
    Alert.alert('Delete these shoes?', `${s.name} will be removed. Your runs stay; they just won't show a pair.`, [
      { text: 'Keep', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void run(() => deleteShoe(s.id)) },
    ]);
  }

  const active = (shoes ?? []).filter((s) => !s.retired);
  const retired = (shoes ?? []).filter((s) => s.retired);

  const card = (s: Shoe) => (
    <View key={s.id} testID={`shoe-${s.id}`} style={{ borderWidth: 1, borderColor: c.border, borderRadius: radius.md, padding: spacing.md, gap: 4 }}>
      <T variant="title">{s.name + (s.is_default ? ' (default)' : '')}</T>
      <T>{`${s.km.toFixed(1)} km · ${s.runs} ${s.runs === 1 ? 'run' : 'runs'}`}</T>
      <T variant="caption">{s.retired ? 'Retired' : `Reminder at ${s.reminder_km} km`}</T>
      {dueForReplacement(s) ? <Notice tone="info">{`These have passed ${s.reminder_km} km. Worn shoes give less cushioning, so think about a new pair.`}</Notice> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
        <TextButton label="Edit" onPress={() => setDraft({ id: s.id, name: s.name, startKm: String(s.start_km), reminderKm: String(s.reminder_km), isDefault: s.is_default })} />
        {!s.retired && !s.is_default ? <TextButton label="Make default" onPress={() => void run(() => saveShoe({ id: s.id, name: s.name, startKm: s.start_km, reminderKm: s.reminder_km, isDefault: true }))} /> : null}
        <TextButton
          label={s.retired ? 'Bring back' : 'Retire'}
          onPress={() => void run(() => saveShoe({ id: s.id, name: s.name, startKm: s.start_km, reminderKm: s.reminder_km, isDefault: false, retired: !s.retired }))}
        />
        <TextButton label="Delete" onPress={() => confirmDelete(s)} />
      </View>
    </View>
  );

  return (
    <Screen testID="shoes">
      <T variant="muted">{"Track how far your shoes have gone. Only you can see this. New runs go on your default pair; you can change a run's pair on the run page."}</T>
      {error ? <Notice tone="danger">{error}</Notice> : null}
      {shoes === null ? <Notice tone="danger">{"Couldn't load your shoes. Go back and open this page again."}</Notice> : null}
      {draft ? (
        <View testID="shoe-form" style={{ gap: spacing.sm }}>
          <TextField label="Name" value={draft.name} onChangeText={(name) => setDraft({ ...draft, name })} maxLength={60} testID="shoe-name" />
          <TextField label="Km before RunLime" hint="Leave 0 for a new pair" keyboardType="decimal-pad" value={draft.startKm} onChangeText={(startKm) => setDraft({ ...draft, startKm })} testID="shoe-start" />
          <TextField label="Remind me at (km)" hint="Leave empty for the usual 600 km" keyboardType="number-pad" value={draft.reminderKm} onChangeText={(reminderKm) => setDraft({ ...draft, reminderKm })} testID="shoe-reminder" />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <T>Use for new runs</T>
            <Switch accessibilityLabel="Use for new runs" value={draft.isDefault} onValueChange={(isDefault) => setDraft({ ...draft, isDefault })} />
          </View>
          <Button label="Save" busy={busy} onPress={() => save(draft)} />
          <Button label="Cancel" variant="secondary" onPress={() => setDraft(null)} />
        </View>
      ) : (
        <Button label="Add shoes" onPress={() => setDraft({ ...EMPTY, isDefault: active.length === 0 })} />
      )}
      {shoes && shoes.length === 0 && !draft ? <T variant="muted">No shoes yet.</T> : null}
      {active.map(card)}
      {retired.length ? <Fold testID="retired-shoes" title="Retired shoes" detail={countOf(retired.length, 'pair')} startOpen={active.length === 0}>{retired.map(card)}</Fold> : null}
    </Screen>
  );
}
