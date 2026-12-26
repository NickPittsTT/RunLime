import { followLinks } from '@runlime/shared/community';
import { useRouter } from 'expo-router';
import { Linking } from 'react-native';
import { Fold } from '@/components/FoldHeader';
import { LinkRow, Screen, T } from '@/components/ui';
import { LEGAL_PAGES, openWebPage } from '@/lib/legalLinks';
import { usePublicSettings } from '@/lib/settings';

/** The policies fold together; the website's help page is not a policy and stays in view with the other ways to get help. */
const POLICIES = LEGAL_PAGES.filter((p) => p.path.startsWith('/legal/'));
const HELP = LEGAL_PAGES.filter((p) => !p.path.startsWith('/legal/'));

export default function LegalScreen() {
  const router = useRouter();
  const follow = followLinks(usePublicSettings());
  const page = (p: (typeof LEGAL_PAGES)[number]) => <LinkRow key={p.path} label={p.label} onPress={() => void openWebPage(p.path)} />;
  return (
    <Screen>
      <T variant="muted">RunLime is for adults 18+. Children are welcome at races with an adult, who adds them to their group.</T>
      <LinkRow label="Contact support" onPress={() => router.push('/support')} />
      <LinkRow label="Report a safety concern" onPress={() => router.push({ pathname: '/report', params: { kind: 'general' } })} />
      {HELP.map(page)}
      <Fold testID="policies" title="Policies">{POLICIES.map(page)}</Fold>
      {follow.length > 0 ? (
        <Fold testID="follow-runlime" title="Follow RunLime">
          {follow.map((l) => (
            <LinkRow key={l.label} label={`RunLime on ${l.label}`} onPress={() => void Linking.openURL(l.url)} />
          ))}
        </Fold>
      ) : null}
    </Screen>
  );
}
