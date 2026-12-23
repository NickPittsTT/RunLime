'use client';
import { usePathname } from 'next/navigation';
import { OpenAppButton } from './OpenAppButton';

const WORK = ['/admin', '/organiser', '/account', '/sign-in', '/complete-profile', '/get-app', '/live', '/where'];

/** 21-12: sticky on every public page; not on the organiser, admin and account pages, or where the page has its own button. */
export function AppBanner() {
  const path = usePathname() ?? '/';
  if (WORK.some((p) => path === p || path.startsWith(`${p}/`))) return null;
  const race = path.startsWith('/e/');
  return (
    <aside aria-label="RunLime app" data-testid="app-banner" className="sticky bottom-0 z-20 bg-forest text-white border-t border-line">
      <div className="mx-auto max-w-5xl px-4 py-3 flex items-center justify-between gap-4">
        <p className="m-0 font-semibold">{race ? 'See this race in the RunLime app' : 'Races, runs and training are in the RunLime app'}</p>
        <OpenAppButton path={race ? path : '/'} className="shrink-0 rounded-lg bg-lime text-forest px-5 py-3 font-bold no-underline">
          Open app
        </OpenAppButton>
      </div>
    </aside>
  );
}
