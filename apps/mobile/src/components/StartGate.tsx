import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useRouter } from 'expo-router';
import { coachRules } from '@runlime/shared/training';
import { PainPause } from '@/components/PainPause';
import { Button, Notice, T } from '@/components/ui';
import { clearCoach, type CoachData, type CoachUpdate } from '@/lib/coachStore';
import { startState, type CoachFailure } from '@/lib/workoutStart';
import { useSession } from '@/state/session';

/** Owner, 26 Dec 2026: 14 days or more off when the race plan starts again. The question itself is on Train for an event. */
function LevelFirst() {
  const router = useRouter();
  return (
    <View testID="start-level" style={{ gap: 8 }}>
      <Notice tone="info">{coachRules.wording.restart}</Notice>
      <T>Ordinary runs and walks are open.</T>
      <Button label="Open my race plan" onPress={() => router.push('/event-plan')} />
    </View>
  );
}

export type CoachRead = { data: CoachData | null; failed?: CoachFailure; update: CoachUpdate; check: () => unknown };

/** IR12-02: why no guided workout can start now, and what the person can do. Nothing when one may start. */
export function StartGate({ coach }: { coach: CoachRead }) {
  const user = useSession().session?.user.id;
  const [notDeleted, setNotDeleted] = useState(false);
  const state = startState(coach);
  if (state === 'ready') return null;
  if (state === 'paused') return <PainPause data={coach.data!} update={coach.update} />;
  if (state === 'level') return <LevelFirst />;
  if (state === 'checking') return <T variant="muted" testID="start-checking">Checking your Coach plan on this phone…</T>;
  const unreadable = state === 'unreadable';
  const startOver = () => {
    if (!user) return;
    setNotDeleted(false);
    void clearCoach(user).then(() => coach.check(), () => setNotDeleted(true));
  };
  return (
    <View testID={`start-${state}`} style={{ gap: 8 }}>
      <Notice tone="danger">{unreadable
        ? 'Your Coach plan is on this phone, but RunLime cannot understand it. Nothing was deleted. RunLime does not know if you are paused for pain, so guided workouts wait.'
        : 'Could not read your Coach plan on this phone. RunLime does not know if you are paused for pain, so guided workouts wait.'}</Notice>
      <T>Ordinary runs and walks are open.</T>
      <Button label="Try again" variant="secondary" onPress={() => void coach.check()} />
      {unreadable ? (
        <>
          <T variant="caption">An update of RunLime may be able to read it. If not, you can delete your Coach plan and start again.</T>
          <Button label="Delete my Coach plan" variant="danger" onPress={() => Alert.alert('Delete your Coach plan?', 'Your plan, history and any pain pause on this phone are deleted and cannot be brought back. If you felt pain or unwell, start guided workouts only when you feel well.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: startOver },
          ])} />
          {notDeleted ? <Notice tone="danger">Your Coach data could not be deleted. It is still on this phone. Please try again.</Notice> : null}
        </>
      ) : null}
    </View>
  );
}
