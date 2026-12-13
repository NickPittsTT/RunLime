import { useLocalSearchParams, useRouter } from 'expo-router';
import { RaceDetailView } from '@/components/RaceDetailView';

/** Slice 6.13: a race page for visitors without an account: facts only, with a sign-up prompt. */
export default function BrowseRaceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  return <RaceDetailView id={id} guest onSignUp={() => router.dismissTo('/')} />;
}
