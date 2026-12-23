import { emergencyContactSchema, type EmergencyContact } from '@runlime/shared/schemas';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button, LinkRow, Notice, Screen, T, TextField } from '@/components/ui';
import { contactsOnPhone, fetchContacts, MAX_CONTACTS, saveContacts } from '@/lib/emergencyContacts';
import { useTheme } from '@/lib/theme';

type Draft = { name: string; phone: string; relationship: string };
const EMPTY: Draft = { name: '', phone: '', relationship: '' };
const draft = (c: EmergencyContact): Draft => ({ name: c.name, phone: c.phone, relationship: c.relationship ?? '' });
const who = (c: { name: string; phone: string }) => `${c.name.trim()}|${c.phone.replace(/\D/g, '')}`;

/**
 * M43, and L-3 (owner, 23 Dec 2026): up to three people, used on the Emergency screen. Stored encrypted. Their name and
 * number are someone else's data, so a new person can only be saved with the runner's word that they agreed.
 */
export default function EmergencyContactScreen() {
  const { c, spacing, radius, minTouchTarget } = useTheme();
  const [list, setList] = useState<Draft[]>();
  const [saved, setSaved] = useState<EmergencyContact[]>([]);
  const [agreed, setAgreed] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string }>();
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let on = true;
    void (async () => {
      let got: EmergencyContact[];
      try {
        got = await fetchContacts();
      } catch {
        got = await contactsOnPhone();
        if (on) {
          setOffline(true);
          setMessage({ tone: 'danger', text: 'Could not load your contacts from RunLime. Check your connection, then open this screen again to change them.' });
        }
      }
      if (!on) return;
      setSaved(got);
      setList(got.length ? got.map(draft) : [EMPTY]);
    })();
    return () => {
      on = false;
    };
  }, []);

  if (!list) return null;
  const known = new Set(saved.map(who));
  const typed = list.filter((d) => d.name.trim() || d.phone.trim() || d.relationship.trim());
  const someoneNew = typed.some((d) => !known.has(who(d)));
  const edit = (i: number, change: Partial<Draft>) => {
    setMessage(undefined);
    setAgreed(false);
    setList(list.map((d, n) => (n === i ? { ...d, ...change } : d)));
  };
  const save = async () => {
    const parsed = typed.map((d) => emergencyContactSchema.safeParse({ ...d, relationship: d.relationship.trim() || undefined }));
    const bad = parsed.findIndex((p) => !p.success);
    if (bad >= 0) {
      const at = parsed[bad]!.error!.issues[0];
      return setMessage({ tone: 'danger', text: `${typed[bad]!.name.trim() || `Contact ${bad + 1}`}: ${at?.path[0] === 'name' ? 'type a name.' : at?.path[0] === 'phone' ? 'type a valid phone number.' : 'check the details.'}` });
    }
    if (someoneNew && !agreed) return setMessage({ tone: 'danger', text: 'Ask each person first, then tick the box.' });
    const next = parsed.map((p) => p.data!);
    setBusy(true);
    try {
      await saveContacts(next);
      setSaved(next);
      setList(next.length ? next.map(draft) : [EMPTY]);
      setAgreed(false);
      setMessage({ tone: 'success', text: next.length ? 'Saved. You will find them on the Emergency screen.' : 'All contacts removed.' });
    } catch {
      setMessage({ tone: 'danger', text: 'Not saved. Check your connection and try again.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen testID="emergency-contacts">
      <T>{`Up to ${MAX_CONTACTS} people. On the Emergency screen, one tap opens a message to them with where you are. You press send.`}</T>
      <T variant="muted">Stored encrypted. RunLime staff and organisers can&apos;t see them on any page. This phone keeps a copy, so it works without a connection.</T>
      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}
      {list.map((d, i) => (
        <View key={i} testID={`contact-${i + 1}`} style={{ gap: spacing.sm, borderWidth: 1, borderColor: c.border, borderRadius: radius.md, padding: spacing.md }}>
          <T variant="title">{`Contact ${i + 1}`}</T>
          <TextField label="Name" testID={`contact-name-${i + 1}`} value={d.name} onChangeText={(name) => edit(i, { name })} maxLength={80} />
          <TextField label="Phone" testID={`contact-phone-${i + 1}`} hint="A number outside Trinidad and Tobago needs + and the country code." value={d.phone} onChangeText={(phone) => edit(i, { phone })} keyboardType="phone-pad" autoComplete="tel" />
          <TextField label="Relationship (optional)" value={d.relationship} onChangeText={(relationship) => edit(i, { relationship })} maxLength={40} />
          <LinkRow label={`Remove contact ${i + 1}`} danger onPress={() => { setMessage(undefined); setList(list.length > 1 ? list.filter((_, n) => n !== i) : [EMPTY]); }} />
        </View>
      ))}
      {list.length < MAX_CONTACTS ? <Button label="Add another contact" variant="secondary" onPress={() => setList([...list, EMPTY])} /> : null}
      {someoneNew ? (
        <Pressable
          testID="contacts-agreed"
          accessibilityRole="checkbox"
          accessibilityState={{ checked: agreed }}
          accessibilityLabel="I told each person, and they agreed that I save their name and number"
          onPress={() => setAgreed((v) => !v)}
          style={{ flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: minTouchTarget }}
        >
          <View style={{ width: 24, height: 24, borderRadius: 4, borderWidth: 2, borderColor: c.leaf, backgroundColor: agreed ? c.leaf : 'transparent' }} />
          <T style={{ flex: 1 }}>I told each person, and they agreed that I save their name and number.</T>
        </Pressable>
      ) : null}
      <Button label="Save" testID="contacts-save" busy={busy} disabled={offline} onPress={() => void save()} />
      <T variant="caption">Remove someone when they ask you to. Removing is saved when you press Save.</T>
    </Screen>
  );
}
