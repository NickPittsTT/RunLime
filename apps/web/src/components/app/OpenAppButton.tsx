'use client';
import { openAppIntent } from '@runlime/shared/community';
import type { ReactNode } from 'react';
import { useBrowserValue } from '@/lib/ageGate';

/**
 * 21-12: opens the installed app on `path` (Android browsers), otherwise goes to /get-app, which is the "Join the
 * pilot" page now and the Play Store once app.store_url is set.
 */
export function OpenAppButton({ path = '/', children, className }: { path?: string; children: ReactNode; className?: string }) {
  const intent = useBrowserValue(() => (/android/i.test(navigator.userAgent) ? openAppIntent(path, `${window.location.origin}/get-app`) : null));
  return (
    <a href={intent ?? '/get-app'} data-open-app={path} className={className ?? 'rounded-lg bg-leaf text-white px-5 py-3 font-semibold no-underline inline-block'}>
      {children}
    </a>
  );
}
