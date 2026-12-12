import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Alert } from 'react-native';
import { dismissPrompt, loadChoice, setOptIn } from './leaderboards';

let askedThisSession = false;

/**
 * Slice 6.3 (D7): after a run is saved, ask once whether to join the leaderboards. Not asked again after either answer;
 * the choice stays in Leaderboards. Offline or on error: not asked (it comes back after the next saved run).
 */
export function useLeaderboardPrompt(justSaved: boolean) {
  const router = useRouter();
  useEffect(() => {
    if (!justSaved || askedThisSession) return;
    let active = true;
    void loadChoice().then((choice) => {
      if (!active || !choice || choice.prompted || choice.opted_in) return;
      askedThisSession = true;
      Alert.alert(
        'Join the leaderboards?',
        'Show your weekly, monthly and yearly km and races to others signed in, using your nickname (or name). Never your routes or times. You can change this any time in Leaderboards.',
        [
          { text: 'Not now', style: 'cancel', onPress: () => void dismissPrompt() },
          { text: 'Join', onPress: () => void setOptIn(true).then(() => router.push('/leaderboards'), () => undefined) },
        ],
      );
    });
    return () => {
      active = false;
    };
  }, [justSaved, router]);
}

/** Tests only. */
export function resetLeaderboardPrompt(): void {
  askedThisSession = false;
}
