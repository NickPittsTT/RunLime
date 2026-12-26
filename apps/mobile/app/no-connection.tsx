import { useState } from 'react';
import { EmergencyNumbers } from '@/components/EmergencyCall';
import { Button, Notice, Screen, T } from '@/components/ui';
import { useSession } from '@/state/session';

/** B12-3: signed in, nothing kept on this phone yet, and the server gave no answer. Never the date of birth question. */
export default function NoConnectionScreen() {
  const { retryProfile } = useSession();
  const [busy, setBusy] = useState(false);
  const [again, setAgain] = useState(false);
  return (
    <Screen testID="no-connection">
      <T variant="headline">RunLime can&apos;t be reached</T>
      <T>You are still signed in. RunLime needs a connection once to open on this phone. Check your connection and try again. It also opens by itself when the connection comes back.</T>
      {again && !busy ? <Notice tone="danger">Still no connection to RunLime.</Notice> : null}
      <Button
        label="Try again"
        busy={busy}
        onPress={async () => {
          setBusy(true);
          setAgain(true);
          await retryProfile();
          setBusy(false);
        }}
      />
      <T variant="title">In an emergency</T>
      <T>Tap a number to open your phone&apos;s dialler, then press call. RunLime never calls for you.</T>
      <EmergencyNumbers />
    </Screen>
  );
}
