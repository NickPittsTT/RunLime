import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import { challengeText, coachLibrary, coachRules, reviewYear, dateOf } from '@runlime/shared/training';
import { CoachFirstOpen } from '@/components/CoachFirstOpen';
import { Feature } from '@/components/Feature';
import { Fold, countOf } from '@/components/FoldHeader';
import { MilestoneOffer } from '@/components/Journey';
import { PersonRow } from '@/components/PersonRow';
import { StartGate } from '@/components/StartGate';
import { Button, LinkRow, Notice, Screen, T } from '@/components/ui';
import { challengeFriends, onUnshareChange, retryUnshare, shareChallenge, unshareWaiting, type ChallengeFriends } from '@/lib/challengeFriends';
import { currentChallenge, joinChallenge, leaveChallenge, setMilestones } from '@/lib/coachJourney';
import { acceptCaveat, caveatAccepted, todayTT, type CoachData } from '@/lib/coachStore';
import { useCoach } from '@/lib/useCoach';

/**
 * Personal milestones, look-back reviews and the monthly challenge (21-11 §7, §9; CX-32). Personal only: never on boards,
 * separate from race badges. The one thing that can leave the phone is "I joined this month's challenge", and only
 * after the person turns on "Let friends see I joined".
 */
const w = coachRules.wording;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const nice = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;

function Friends() {
  const router = useRouter();
  const [state, setState] = useState<ChallengeFriends | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  // Nothing is asked of the server until one of these buttons is pressed.
  const run = async (change?: boolean) => {
    setBusy(true);
    setFailed(false);
    try {
      if (change !== undefined) await shareChallenge(change);
      const next = await challengeFriends();
      if (alive.current) setState(next);
    } catch {
      if (alive.current) setFailed(true);
    } finally {
      if (alive.current) setBusy(false);
    }
  };
  return (
    <View testID="challenge-friends" style={{ gap: 8 }}>
      <T variant="caption">{w.challengeFriendsDetail}</T>
      {state?.sharing ? (
        <>
          <T style={{ fontWeight: '700' }}>{state.friends.length ? 'Friends who joined this month' : 'None of your friends are showing here yet.'}</T>
          {state.friends.map((f) => <PersonRow key={f.id} person={f} onPress={() => router.push({ pathname: '/person/[id]', params: { id: f.id } })} />)}
          <Button testID="challenge-unshare" variant="secondary" label="Stop showing that I joined" busy={busy} onPress={() => void run(false)} />
        </>
      ) : (
        <>
          <Button testID="challenge-share" variant="secondary" label={w.challengeFriends} busy={busy} onPress={() => void run(true)} />
          {state ? <T variant="caption">You are not shown to friends.</T> : <LinkRow label="Already sharing? See friends" onPress={() => void run()} />}
        </>
      )}
      {failed ? <Notice tone="danger">Could not reach RunLime. Your challenge on this phone is not affected. Please try again.</Notice> : null}
    </View>
  );
}

/** FA-11: friends may still see "I joined" until RunLime confirms. Shown also after leaving the challenge. */
function StillShown() {
  const [waiting, setWaiting] = useState(unshareWaiting);
  const [busy, setBusy] = useState(false);
  useEffect(() => onUnshareChange(() => setWaiting(unshareWaiting())), []);
  const again = () => {
    setBusy(true);
    void retryUnshare().finally(() => setBusy(false));
  };
  useEffect(() => {
    void retryUnshare();
  }, []);
  if (!waiting) return null;
  return (
    <Notice tone="danger" testID="challenge-still-shown">
      <View style={{ gap: 8 }}>
        <T>Your friends may still see that you joined. RunLime has not been able to take it back yet, and tries again each time you open the app.</T>
        <Button variant="secondary" label="Try again" busy={busy} onPress={again} />
      </View>
    </Notice>
  );
}

function Milestones({ data, update }: { data: CoachData; update: (d: CoachData) => void }) {
  const list = coachLibrary().milestones;
  const reached = list.filter((m) => m.id in data.milestones.reached);
  // The newest stays in view: the latest date, and of two on one day the later one in the list. '' = reached before the first look.
  const newest = reached.reduce<(typeof list)[number] | undefined>((a, b) => (a && data.milestones.reached[a.id]! > data.milestones.reached[b.id]! ? a : b), undefined);
  const older = reached.filter((m) => m !== newest);
  const line = (m: (typeof list)[number]) => (
    <T key={m.id} testID={`milestone-${m.id}`}>{m.name}{data.milestones.reached[m.id] ? ` · ${nice(data.milestones.reached[m.id]!)}` : ''}</T>
  );
  return (
    <View testID="milestones" style={{ gap: 8 }}>
      <T variant="title">{w.milestonesTitle}</T>
      <T variant="muted">{w.milestonesIntro}</T>
      {data.milestones.on ? (
        <>
          <MilestoneOffer data={data} update={update} />
          {newest ? line(newest) : <T variant="muted">None yet.</T>}
          <Button testID="milestones-off" variant="secondary" label={w.milestonesOff} onPress={() => update(setMilestones(data, false))} />
          {older.length ? <Fold testID="older-milestones" title="Older milestones" detail={countOf(older.length, 'milestone')}>{older.map(line)}</Fold> : null}
        </>
      ) : <Button testID="milestones-on" label={w.milestonesOn} onPress={() => update(setMilestones(data, true))} />}
    </View>
  );
}

export default function Journey() {
  const router = useRouter();
  const coach = useCoach();
  const { data, update, outings } = coach;
  if (!data || coach.failed) return <Screen testID="journey"><StartGate coach={coach} /></Screen>;
  if (!caveatAccepted(data)) {
    return <Screen key="first" testID="journey-first"><CoachFirstOpen onAccept={() => update(acceptCaveat(data))} /></Screen>;
  }
  const c = currentChallenge(data, outings);
  const year = reviewYear(dateOf(todayTT()));
  const leave = () => Alert.alert('Leave this challenge?', 'Your outings stay as they are. You can join again any time this month.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Leave', style: 'destructive', onPress: () => { update(leaveChallenge(data)); void shareChallenge(false).catch(() => undefined); } },
  ]);
  return (
    <Screen key="list" testID="journey">
      <Feature id="coach" title="Coach">
        <View testID="challenge" style={{ gap: 8 }}>
          <T variant="title">{w.challengeTitle}</T>
          <T style={{ fontWeight: '800' }}>{MONTHS[Number(c.month.slice(5)) - 1]}: {c.challenge.name}</T>
          <T>{c.challenge.description}</T>
          <T variant="caption">{c.challenge.safety}</T>
          <StillShown />
          {c.joined ? (
            <>
              <T testID="challenge-progress" style={{ fontWeight: '700' }}>{challengeText(c.challenge, c.value)}</T>
              {c.done ? <Notice tone="success">{w.challengeDone}</Notice> : null}
              <Friends />
              <LinkRow label="Leave this challenge" onPress={leave} />
            </>
          ) : <Button testID="challenge-join" label="Join" onPress={() => update(joinChallenge(data))} />}
          <T variant="caption">{w.challengePersonal}</T>
        </View>
        <Milestones data={data} update={update} />
        <T variant="title">Look back</T>
        <LinkRow label="My time with Coach so far" onPress={() => router.push({ pathname: '/coach-review', params: { kind: 'six-month' } })} />
        {year ? <LinkRow label={`${w.yearTitle}: ${year}`} onPress={() => router.push({ pathname: '/coach-review', params: { kind: `year-${year}` } })} /> : null}
        <LinkRow label={w.whatsNext} onPress={() => router.push('/whats-next')} />
        <T variant="caption">{w.privacy}</T>
      </Feature>
    </Screen>
  );
}
