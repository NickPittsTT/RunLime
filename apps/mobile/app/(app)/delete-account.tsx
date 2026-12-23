import { useState } from 'react';
import { Alert } from 'react-native';
import { Button, Notice, Screen, T, TextField } from '@/components/ui';
import { deleteAllChatImages } from '@/lib/chat';
import { deleteAllFeedbackScreenshots } from '@/lib/feedback';
import { deleteAllPhotos } from '@/lib/photos';
import { removePhoto } from '@/lib/profilePhoto';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/state/session';
import { wipeAccountRuns } from '@/lib/runDb';

/** M47: in-app account deletion (Apple 5.1.1(v), Google). Two-step confirmation. */
export default function DeleteAccountScreen() {
  const { signOut, session } = useSession();
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  return (
    <Screen>
      <T variant="title">Delete your RunLime account</T>
      <T>
        This permanently deletes your account, profile, emergency contact and all your activity. It cannot be undone. Event totals stay but are
        no longer linked to you.
      </T>
      <Notice>Deleting your account does not cancel a Premium subscription. Cancel it in your App Store or Google Play settings.</Notice>
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <TextField label="Type DELETE to confirm" value={confirm} onChangeText={setConfirm} autoCapitalize="characters" autoCorrect={false} />
      <Button
        label="Delete my account"
        variant="danger"
        busy={busy}
        disabled={confirm.trim() !== 'DELETE'}
        onPress={async () => {
          setBusy(true);
          setError(undefined);
          // Stored files go first. FA-13: what can't be deleted now is written down by the server and deleted by its
          // daily job; the person is told.
          const files = await Promise.all([removePhoto(), deleteAllPhotos(), deleteAllChatImages(), deleteAllFeedbackScreenshots()]);
          const { error: err } = await supabase.rpc('delete_my_account');
          setBusy(false);
          if (err) return setError('We could not delete your account. Please try again or contact support.');
          // IR-01: deleting the account removes all of its runs on this phone too, uploaded or not.
          if (session?.user.id) {
            try { wipeAccountRuns(session.user.id); } catch { /* no local run store */ }
          }
          await signOut();
          if (!files.every(Boolean)) {
            Alert.alert('Your account is deleted', 'Some of your photos or screenshots could not be removed straight away. They can no longer be seen in RunLime, and they are deleted automatically, usually within a day.');
          }
        }}
      />
    </Screen>
  );
}
