import { useEffect } from 'react';
import { AppState } from 'react-native';
import { retryLinkClosing, tidyLink } from '@/lib/emergencyLink';
import { closeOldSharing } from '@/lib/oldLiveSharing';
import { EmergencyLinkNotice } from './EmergencyLinkNotice';

const RETRY_CLOSE_MS = 15_000;

/** What the emergency link is doing, on every screen. It is the only way to share a live position (Q26, build 12). */
export function SharingNotice() {
  return <EmergencyLinkNotice />;
}

/** Mounted once, while signed in: keeps trying to close links, at every opening of the app and every 15 seconds. */
export function useCloseLinks(user: string | undefined) {
  useEffect(() => {
    if (!user) return;
    let left = true; // a live link of build 11 that is still open
    const go = () => {
      tidyLink();
      void retryLinkClosing().catch(() => undefined);
      if (left) void closeOldSharing().then((done) => { left = !done; }, () => undefined);
    };
    go();
    const timer = setInterval(go, RETRY_CLOSE_MS);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && go());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [user]);
}
