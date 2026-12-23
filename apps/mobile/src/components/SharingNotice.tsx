import { useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import { closingNotice, dismissClosed, onClosingChange, RETRY_CLOSE_MS, retryClosing } from '@/lib/livePosition';
import { retryLinkClosing, tidyLink } from '@/lib/emergencyLink';
import { EmergencyLinkNotice } from './EmergencyLinkNotice';
import { Button, Notice, T } from './ui';

/** Storage that can't be opened must never take Home or a race page down with it. */
function notice() {
  try {
    return closingNotice();
  } catch {
    return null;
  }
}

/**
 * T-2 / FA-05: what became of the live link after Stop sharing. It stays through leaving the screen and ending the run,
 * until the link is confirmed closed and the runner has pressed OK.
 */
export function SharingNotice() {
  return (
    <>
      <EmergencyLinkNotice />
      <LiveNotice />
    </>
  );
}
function LiveNotice() {
  const [, redraw] = useState(0);
  useEffect(() => onClosingChange(() => redraw((n) => n + 1)), []);
  const n = notice();
  if (!n) return null;
  if (n.state === 'closed') {
    return (
      <Notice tone="success" testID="sharing-closed">
        <View style={{ gap: 8 }}>
          <T style={{ fontWeight: '700' }}>Live sharing is closed. Your followers can no longer see your position.</T>
          <Button label="OK" variant="secondary" onPress={dismissClosed} />
        </View>
      </Notice>
    );
  }
  return (
    <Notice tone={n.state === 'waiting' ? 'danger' : 'info'} testID={`sharing-${n.state}`}>
      {n.state === 'closing'
        ? 'Live sharing stopped on this phone. Closing the link…'
        : `Live sharing stopped on this phone, but the link is not closed yet. Trying again. Until then the followers you chose can still see your last position, until ${new Date(n.until).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} at the latest. RunLime needs a connection to close it.`}
    </Notice>
  );
}

/** Mounted once, while signed in: keeps trying to close links, at every opening of the app and every 15 seconds. */
export function useCloseLinks(user: string | undefined) {
  useEffect(() => {
    if (!user) return;
    const goLink = () => {
      tidyLink();
      void retryLinkClosing().catch(() => undefined);
    };
    const go = () => {
      void retryClosing().catch(() => undefined);
      goLink();
    };
    go();
    const timer = setInterval(() => {
      if (notice()?.state === 'waiting') void retryClosing().catch(() => undefined);
      goLink();
    }, RETRY_CLOSE_MS);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && go());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [user]);
}
