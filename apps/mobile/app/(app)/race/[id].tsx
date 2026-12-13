import { useLocalSearchParams } from 'expo-router';
import { RaceDetailView } from '@/components/RaceDetailView';

/** M16: race details for signed-in runners. */
export default function RaceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RaceDetailView id={id} />;
}
