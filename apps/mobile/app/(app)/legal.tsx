import { followLinks } from '@runlime/shared/community';
import { useRouter } from 'expo-router';
import { Linking } from 'react-native';
import { LinkRow, Screen, T } from '@/components/ui';
import { LEGAL_PAGES, openWebPage } from '@/lib/legalLinks';
import { usePublicSettings } from '@/lib/settings';

export default function LegalScreen() {
  const router = useRouter();
  const follow = followLinks(usePublicSettings());
  return (
    <Screen>
      <T variant="muted">RunLime is for adults 18+. Children are welcome at races with an adult, who adds them to their group.</T>
      <LinkRow label="Contact support" onPress={() => router.push('/support')} />
      <LinkRow label="Report a safety concern" onPress={() => router.push({ pathname: '/report', params: { kind: 'general' } })} />
      {LEGAL_PAGES.map((p) => (
        <LinkRow key={p.path} label={p.label} onPress={() => void openWebPage(p.path)} />
      ))}
      {follow.length > 0 ? <T variant="muted">Follow RunLime</T> : null}
      {follow.map((l) => (
        <LinkRow key={l.label} label={`RunLime on ${l.label}`} onPress={() => void Linking.openURL(l.url)} />
      ))}
    </Screen>
  );
}
