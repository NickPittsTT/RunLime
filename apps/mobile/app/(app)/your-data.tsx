import { useState } from 'react';
import { Button, Notice, Screen, T } from '@/components/ui';
import { callFunction } from '@/lib/edgeFunctions';
import { exportFile, shareAndDrop } from '@/lib/exportFile';

/** M46: download all personal data as a JSON file. */
export default function YourDataScreen() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  return (
    <Screen>
      <T>Download a copy of everything RunLime holds about you: your account, profile, consents, clubs, emergency contact, check-ins and runs.</T>
      <T variant="muted">Your data downloads as a JSON file (a standard format other apps can read).</T>
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <Button
        label="Download my data"
        busy={busy}
        onPress={async () => {
          setBusy(true);
          setError(undefined);
          try {
            const res = await callFunction('export-user-data', { method: 'POST' });
            if (!res.ok) throw new Error();
            const text = await res.text();
            const file = exportFile('runlime-my-data.json');
            file.write(text);
            await shareAndDrop(file, { mimeType: 'application/json', dialogTitle: 'Save your RunLime data' });
          } catch {
            setError('We could not prepare your download. Please try again.');
          } finally {
            setBusy(false);
          }
        }}
      />
    </Screen>
  );
}
