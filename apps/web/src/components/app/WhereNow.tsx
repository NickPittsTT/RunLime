'use client';
import { describeLink, emergencyToken, OSM_CREDIT, type EmergencyLinkView } from '@runlime/shared/location';
import { useEffect, useState } from 'react';
import { Notice } from '@/components/ui';

const EVERY_MS = 15_000;
const subscribe = (f: () => void) => {
  window.addEventListener('hashchange', f);
  return () => window.removeEventListener('hashchange', f);
};

/** Plain request without cookies or sign-in; the secret goes in the body, never in an address. */
async function read(token: string): Promise<EmergencyLinkView | null> {
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/rpc/read_emergency_link`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_token: token }),
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
  });
  if (!r.ok) throw new Error(String(r.status));
  return (await r.json()) as EmergencyLinkView | null;
}

export function WhereNow() {
  const [view, setView] = useState<EmergencyLinkView | null | 'loading'>('loading');
  const [offline, setOffline] = useState(false);
  const [now, setNow] = useState(0);
  useEffect(() => {
    let on = true;
    let turn = 0;
    const go = async () => {
      const mine = ++turn;
      const token = emergencyToken(window.location.hash);
      try {
        const v = token ? await read(token) : null;
        if (!on || mine !== turn) return;
        setView(v); // stopped: what was on the page goes
        setOffline(false);
      } catch {
        if (on && mine === turn) setOffline(true);
      }
      if (on) setNow(Date.now());
    };
    void go();
    const timer = setInterval(() => void go(), EVERY_MS);
    const undo = subscribe(() => {
      setView('loading');
      void go();
    });
    return () => {
      on = false;
      clearInterval(timer);
      undo();
    };
  }, []);

  if (view === 'loading') return offline ? <Notice tone="danger">No connection. Trying again…</Notice> : <p role="status">Loading…</p>;
  if (!view) {
    return (
      <p data-testid="link-ended" role="status" className="text-xl font-bold">
        This link has ended or is not complete. It shows nothing any more. Call or message the person who sent it.
      </p>
    );
  }
  const d = describeLink(view, now);
  return (
    <section data-testid="where-now" aria-live="polite" className={`rounded-xl border-2 p-5 ${d.old ? 'border-line' : 'border-forest'}`}>
      <p className="text-2xl font-bold mb-2">{d.lead}</p>
      {d.lines.map((l) => (
        <p key={l} className="mb-2">{l}</p>
      ))}
      {offline && <Notice tone="danger">No connection. This is what the page last received. Trying again…</Notice>}
      {d.map && (
        <p className="my-4">
          <a href={d.map} target="_blank" rel="noreferrer noopener" className="inline-block rounded-lg bg-forest text-white px-5 py-3 font-bold no-underline">
            Open the map
          </a>
        </p>
      )}
      {view.state === 'on' && <p className="text-sm text-ink-muted">Updates by itself every 15 seconds.</p>}
      {view.street && <p className="text-sm text-ink-muted">Address: {OSM_CREDIT}</p>}
    </section>
  );
}
