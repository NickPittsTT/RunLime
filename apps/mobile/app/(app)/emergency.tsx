import { liveLink } from '@runlime/shared/community';
import { emergencyShareMessage, locationMessage, OSM_CREDIT, spokenCoordinates } from '@runlime/shared/location';
import { coachRules } from '@runlime/shared/training';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, Share, Text, View } from 'react-native';
import { Button, Notice, Screen, T } from '@/components/ui';
import { config } from '@/lib/config';
import { loadRaceEmergency, shareWithFollowers, useWhereAmI, type RaceEmergency, type ShareResult } from '@/lib/emergency';
import { useTheme } from '@/lib/theme';

const NUMBERS = coachRules.emergency;
const dial = (n: string) => void Linking.openURL(`tel:${n.replace(/[^\d+]/g, '')}`).catch(() => undefined);

/**
 * 21-12: the emergency sheet. Opens the phone's dialler with a number filled in (never calls), shows where you are and
 * shares it. Free forever. The Android lock screen has its own copy of this sheet (EmergencyActivity.kt).
 */
export default function EmergencyScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { c, radius, spacing } = useTheme();
  const [race, setRace] = useState<RaceEmergency | null>(null);
  const [sharing, setSharing] = useState<ShareResult | 'busy' | null>(null);
  const { place, address, problem } = useWhereAmI();
  // Starting to share takes a moment: the message uses the newest position, not the one from the tap.
  const here = useRef<Parameters<typeof locationMessage>[0] | null>(null);
  useEffect(() => {
    here.current = place ? { ...place, address: address ?? null } : null;
  }, [place, address]);
  useEffect(() => {
    let on = true;
    void loadRaceEmergency(id).then((r) => {
      if (on) setRace(r);
    });
    return () => {
      on = false;
    };
  }, [id]);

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
    setSharing('busy');
    const r = await shareWithFollowers();
    setSharing(r);
    // MR7-11: the position goes in the same message, so it helps even someone who cannot open the link. Closing the
    // share window does not stop the sharing.
    if (r.state === 'on') await Share.share({ message: emergencyShareMessage(here.current, liveLink(config.webUrl, r.id)) }).catch(() => undefined);
  };

  return (
    <Screen testID="emergency-screen">
      {race ? (
        <View testID="race-emergency" style={{ borderWidth: 2, borderColor: c.danger, borderRadius: radius.lg, padding: spacing.md, gap: 8 }}>
          <T variant="title">{race.name}</T>
          {race.medical_tent ? <T style={{ fontSize: 20 }}>{`Medical tent: ${race.medical_tent}`}</T> : null}
          {race.contact_phone ? call(race.contact_name ? `Race contact: ${race.contact_name}` : 'Race emergency contact', race.contact_phone) : null}
        </View>
      ) : null}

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
            {address ? <T style={{ fontSize: 24, fontWeight: '700', lineHeight: 32 }}>{`Near ${address}`}</T> : null}
            {address ? <T variant="caption">{`Address: ${OSM_CREDIT}`}</T> : null}
            <T selectable style={{ fontSize: 24, fontWeight: '700', lineHeight: 32 }}>{spokenCoordinates(place.lat, place.lng)}</T>
            <T variant="muted">
              {[
                place.accuracyM ? `Within about ${Math.max(5, Math.round(place.accuracyM / 5) * 5)} m` : null,
                new Date(place.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
                address === undefined ? 'looking for the nearest address…' : address === null ? 'no address found or no connection: read out the numbers above' : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </T>
          </>
        ) : (
          <T>
            {problem === 'denied'
              ? 'RunLime is not allowed to use your location. Tell the dispatcher the nearest street, landmark or km marker.'
              : problem === 'none'
                ? 'Your position is not available. Turn on location, or tell the dispatcher the nearest street or landmark.'
                : 'Finding your position…'}
          </T>
        )}
      </View>

      <View style={{ gap: spacing.sm }}>
        <Button label="Share my location with followers" busy={sharing === 'busy'} onPress={() => void share()} accessibilityHint="Starts live sharing with your approved followers" />
        {sharing && sharing !== 'busy' ? (
          <Notice tone={sharing.state === 'on' ? 'info' : 'danger'}>
            {sharing.state === 'on'
              ? `Live sharing is on${sharing.names.length ? ` with ${sharing.names.join(', ')}` : ''}. They see it when they open the link you send. The message also says where you are now.${sharing.more ? ` One link takes ${sharing.names.length} people; ${sharing.more} more can get your location by message.` : ''}`
              : sharing.state === 'no_run'
                ? 'Live sharing works while a run is being recorded. Send your location by message instead.'
                : sharing.state === 'no_followers'
                  ? 'You have no approved followers. Send your location by message instead.'
                  : 'Live sharing could not start. Send your location by message (SMS works without data).'}
          </Notice>
        ) : null}
        {place ? <Button label="Send my location by message" variant="secondary" onPress={() => void Share.share({ message: locationMessage({ ...place, address: address ?? null }) }).catch(() => undefined)} /> : null}
      </View>
      <T variant="caption">
        RunLime is not an emergency service and does not contact anyone for you. To find the nearest address, your position is sent to OpenStreetMap; RunLime does not keep it.
      </T>
    </Screen>
  );
}
