import { liveLink } from '@runlime/shared/community';
import { contactMessage, describeWhere, emergencyShareMessage, locationMessage, mapLink, OSM_CREDIT, smsLink, whatsappLink, withEmergencyLink, type FoundAddress, type WherePlace } from '@runlime/shared/location';
import { coachRules } from '@runlime/shared/training';
import type { EmergencyContact } from '@runlime/shared/schemas';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Platform, Pressable, Share, Text, View } from 'react-native';
import { useLinkNotice } from '@/components/EmergencyLinkNotice';
import { SharingNotice } from '@/components/SharingNotice';
import { Button, LinkRow, Notice, Screen, T } from '@/components/ui';
import { config } from '@/lib/config';
import { loadRaceEmergency, sharePlan, shareWithFollowers, useWhereAmI, type SharePlan, type ShownRace } from '@/lib/emergency';
import { contactsOnPhone, fetchContacts } from '@/lib/emergencyContacts';
import { startLink } from '@/lib/emergencyLink';
import { stopSharing } from '@/lib/livePosition';
import { useTheme } from '@/lib/theme';

const NUMBERS = coachRules.emergency;
const dial = (n: string) => void Linking.openURL(`tel:${n.replace(/[^\d+]/g, '')}`).catch(() => undefined);

const whereNow = (h: { place: WherePlace | null; found: FoundAddress | null }) => contactMessage(h.place, h.found, Date.now());

/**
 * 21-12: the emergency sheet. Opens the phone's dialler with a number filled in (never calls), shows where you are and
 * shares it. Free forever. The Android lock screen has its own copy of this sheet (EmergencyActivity.kt).
 */
export default function EmergencyScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { c, radius, spacing } = useTheme();
  const [race, setRace] = useState<ShownRace | null>(null);
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState<SharePlan | null>(null);
  const [failed, setFailed] = useState(false);
  const { place, found, looking, problem, now } = useWhereAmI();
  // Starting to share takes a moment: the message uses the newest position, not the one from the tap.
  const here = useRef({ place, found });
  useEffect(() => {
    here.current = { place, found };
  }, [place, found]);
  const where = place ? describeWhere(place, found, now) : null;
  // FA-06: who would get the live link is on the screen before the tap.
  useEffect(() => {
    let on = true;
    void sharePlan().then((p) => on && setPlan((had) => had ?? p));
    return () => {
      on = false;
    };
  }, []);
  useEffect(() => {
    let on = true;
    void loadRaceEmergency(id).then((r) => {
      if (on) setRace(r);
    });
    return () => {
      on = false;
    };
  }, [id]);

  // L-3: the phone's copy first (no connection needed), then the newest list from the server.
  const [contacts, setContacts] = useState<EmergencyContact[]>();
  const [noApp, setNoApp] = useState('');
  useFocusEffect(useCallback(() => {
    let on = true;
    let fresh = false;
    void contactsOnPhone().then((l) => on && !fresh && setContacts(l));
    void fetchContacts().then((l) => { fresh = true; if (on) setContacts(l); }, () => undefined);
    return () => { on = false; };
  }, []));
  // Item 9: the link works without a run. While it is on, every message from this screen carries it.
  const shown = useLinkNotice()?.link;
  const link = shown?.state === 'on' ? shown : null;
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkFailed, setLinkFailed] = useState(false);
  const message = (url = link?.url) => (url ? withEmergencyLink(whereNow(here.current), url) : whereNow(here.current));
  const send = (url?: string) => void Share.share({ message: message(url) }).catch(() => undefined);
  const begin = async () => {
    setLinkBusy(true);
    setLinkFailed(false);
    try {
      send(await startLink(place, found)); // what the screen shows at the tap; the ref is one step behind it
    } catch {
      setLinkFailed(true);
    }
    setLinkBusy(false);
  };
  /** Opens a message to that person with the place typed in. RunLime sends nothing itself. */
  const tell = async (p: EmergencyContact, by: 'whatsapp' | 'sms') => {
    const text = message();
    const sms = smsLink(p.phone, text, Platform.OS);
    setNoApp('');
    try {
      await Linking.openURL((by === 'whatsapp' && whatsappLink(p.phone, text)) || sms);
    } catch {
      setNoApp(by === 'whatsapp' ? `WhatsApp could not be opened. Use SMS for ${p.name}.` : `Your messages app could not be opened. The number is ${p.phone}.`);
    }
  };

  const call = (label: string, n: string) => (
    <Pressable
      key={n}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${n}`}
      accessibilityHint="Opens your phone's dialler with this number. You press call."
      onPress={() => dial(n)}
      style={({ pressed }) => ({ minHeight: 64, borderRadius: radius.md, backgroundColor: c.danger, opacity: pressed ? 0.85 : 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, gap: 12 })}
    >
      <Text style={{ color: c.onDanger, fontSize: 18, fontWeight: '700', flexShrink: 1 }}>{label}</Text>
      <Text style={{ color: c.onDanger, fontSize: 26, fontWeight: '800' }}>{n}</Text>
    </Pressable>
  );
  const share = async () => {
    setBusy(true);
    setFailed(false);
    const r = await shareWithFollowers(plan);
    setBusy(false);
    if (r.state === 'failed') return setFailed(true);
    setPlan(r);
    // MR7-11: the position goes in the same message, so it helps even someone who cannot open the link. Closing the
    // share window does not stop the sharing: the screen says so before the tap, and has Stop sharing.
    if (r.state === 'on') await Share.share({ message: emergencyShareMessage(here.current.place, here.current.found, Date.now(), liveLink(config.webUrl, r.id)) }).catch(() => undefined);
  };
  const stop = async () => {
    void stopSharing();
    setPlan(null);
    setPlan(await sharePlan());
  };
  const clock = (at: number) => new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  return (
    <Screen testID="emergency-screen" ownNotice>
      {race ? (
        <View testID="race-emergency" style={{ borderWidth: 2, borderColor: c.danger, borderRadius: radius.lg, padding: spacing.md, gap: 8 }}>
          <T variant="title">{race.name}</T>
          {race.medical_tent ? <T style={{ fontSize: 20 }}>{`Medical tent: ${race.medical_tent}`}</T> : null}
          {race.contact_phone ? call(race.contact_name ? `Race contact: ${race.contact_name}` : 'Race emergency contact', race.contact_phone) : null}
          {race.savedAt ? <T variant="caption">{`Saved on this phone at ${clock(race.savedAt)}. No connection now, so it may have changed.`}</T> : null}
        </View>
      ) : null}

      <SharingNotice />
      <T>Tap a number to open your phone&apos;s dialler, then press call. RunLime never calls for you.</T>
      <View style={{ gap: spacing.sm }}>
        {call('Ambulance', NUMBERS.ambulance)}
        {call('Police', NUMBERS.police)}
        {call('Fire, or backup ambulance', NUMBERS.fire)}
      </View>

      <View testID="where-am-i" style={{ gap: 6 }}>
        <T variant="title">Where am I</T>
        {place ? (
          <>
            <T testID="where-lead" style={{ fontSize: 24, fontWeight: '700', lineHeight: 32 }}>{where!.lead}</T>
            {where!.last ? <T>{where!.last}</T> : null}
            <T variant="muted">
              {[where!.detail, where!.street ? null : looking ? 'looking for the street name…' : 'no street name found, or no connection'].filter(Boolean).join(' · ')}
            </T>
            {found ? <T variant="caption">{`Address: ${OSM_CREDIT}`}</T> : null}
            <Button variant="secondary" label={where!.old ? 'Open the last known place on the map' : 'Open this place on the map'} onPress={() => void Linking.openURL(mapLink(place)).catch(() => undefined)} />
          </>
        ) : (
          <T>
            {problem === 'denied'
              ? 'RunLime is not allowed to use your location. Say the street, junction or landmark you can see.'
              : problem === 'none'
                ? 'Your position is not available. Turn on location, or say the street, junction or landmark you can see.'
                : 'Finding your position…'}
          </T>
        )}
      </View>

      <View testID="emergency-people" style={{ gap: spacing.sm }}>
        {contacts?.map((p, i) => (
          <View key={`${p.name}${p.phone}`} style={{ gap: 6 }}>
            <T variant="title">{`Tell ${p.name} where I am`}</T>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              {(['sms', ...(whatsappLink(p.phone, '') ? ['whatsapp'] : [])] as ('sms' | 'whatsapp')[]).map((by) => (
                <View key={by} style={{ flex: 1 }}>
                  <Button testID={`tell-${i + 1}-${by}`} label={by === 'sms' ? 'SMS' : 'WhatsApp'} accessibilityLabel={`Tell ${p.name} where I am by ${by === 'sms' ? 'SMS' : 'WhatsApp'}`} accessibilityHint="Opens the message with your place typed in. You press send." onPress={() => void tell(p, by)} />
                </View>
              ))}
            </View>
          </View>
        ))}
        {noApp ? <Notice tone="danger">{noApp}</Notice> : null}
        {contacts?.length ? <T variant="caption">The message opens with your place typed in. You press send. SMS works without data.</T> : null}
        {contacts && !contacts.length ? <LinkRow label="Save up to three emergency contacts" onPress={() => router.push('/emergency-contact')} /> : null}
      </View>

      <View testID="emergency-link" style={{ gap: spacing.sm }}>
        {link ? (
          <Button label="Send the emergency link" onPress={() => send()} />
        ) : (
          <>
            <Button label="Start an emergency link" busy={linkBusy} onPress={() => void begin()} accessibilityHint="Makes a link that shows where you are, then opens a message for you to send" />
            {linkFailed ? <Notice tone="danger">The link could not be started. It needs a connection and your location. Send your place by SMS instead: that works without data.</Notice> : null}
            <T variant="muted">Anyone who has the link can see where you are in a web browser, without RunLime. It updates while your phone has power and a connection, for 6 hours or until you stop it. You choose who gets it, and you press send. Use it only in an emergency.</T>
          </>
        )}
      </View>

      <View style={{ gap: spacing.sm }}>
        <Button label="Share my location with followers" busy={busy} onPress={() => void share()} accessibilityHint="Starts live sharing with your approved followers" />
        {failed ? <Notice tone="danger">Live sharing could not start. Send your location by message (SMS works without data).</Notice> : null}
        {plan ? (
          <T testID="share-plan" variant="muted">
            {plan.state === 'ready'
              ? `One tap starts live sharing with ${plan.people.map((p) => p.display_name).join(', ')}${plan.more ? ` (one link takes ${plan.people.length} people; ${plan.more} more can get your location by message)` : ''}, then opens a message for you to send. Sharing goes on, even if you close that message, until you stop it, your run ends or ${plan.minutes % 60 ? `${plan.minutes} minutes` : plan.minutes === 60 ? '1 hour' : `${plan.minutes / 60} hours`} pass.`
              : plan.state === 'on'
                ? `Live sharing is on${plan.names.length ? ` with ${plan.names.join(', ')}` : ''}, until you stop it, your run ends or ${clock(plan.until)} at the latest. They see it when they open the link you send.`
                : plan.state === 'no_run'
                  ? 'Live sharing works while a run is being recorded. Send your location by message instead.'
                  : plan.state === 'no_followers'
                    ? 'You have no approved followers. Send your location by message instead.'
                    : 'Your followers could not be loaded. Send your location by message (SMS works without data).'}
          </T>
        ) : null}
        {plan?.state === 'on' ? <Button label="Stop sharing" variant="danger" onPress={() => void stop()} /> : null}
        <T variant="caption">Anyone who gets one of these messages, or has it forwarded, can read where you are now. Only the followers named here can open the live link. Anyone can open an emergency link.</T>
        {place ? <Button label="Send my location by message" variant="secondary" onPress={() => void Share.share({ message: locationMessage(place, found, Date.now()) }).catch(() => undefined)} /> : null}
      </View>
      <T variant="caption">
        RunLime is not an emergency service and does not contact anyone for you. To find the nearest address, your position is sent to OpenStreetMap; RunLime does not keep it.
      </T>
    </Screen>
  );
}
