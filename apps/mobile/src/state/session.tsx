import { forgetRaceEmergency } from '@/lib/emergency';
import { stopLink } from '@/lib/emergencyLink';
import { closeOldSharing } from '@/lib/oldLiveSharing';
import { accountLeaves, onlyAccount } from '@/lib/accountData';
import { forgetSteps } from '@/lib/stepPrefs';
import { forgetRain } from '@/lib/coachWeather';
import { chooseWorkout } from '@/lib/guided';
import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { forgetProfile, keepProfile, keptProfile, type Profile } from '@/lib/keptProfile';
import { forgetPhotoUrls } from '@/lib/profilePhoto';
import { getState, setRunOwner, signOutRuns } from '@/lib/runDb';
import { clearRunPrefs } from '@/lib/runPrefs';
import { syncRuns } from '@/lib/runSync';
import { endRecordingForSignOut, keepLeftRecordings } from '@/lib/tracker';
import { disablePushForThisPhone, retryPendingUnregister } from '@/lib/push';
import { forgetGoogleAccount } from '@/lib/socialSignIn';
import { removeSignIn, renewNow, savedSignIn, supabase } from '@/lib/supabase';

export type { Profile };

/** `needsProfile`: the server answered that this account has no profile. `unreachable`: signed in, nothing kept on this phone, and
 *  no answer from the server. */
export type SessionStatus = 'loading' | 'signedOut' | 'needsProfile' | 'unreachable' | 'ready';

/** B12-3: without a kept profile, how long to wait for the server before "RunLime can't be reached" (the read goes on). */
export const WAIT_MS = 10_000;
/** While the last read of the profile failed, it is tried again this often (and when RunLime comes to the front). */
export const RETRY_MS = 15_000;

interface SessionContextValue {
  status: SessionStatus;
  session: Session | null;
  profile: Profile | null;
  /** DOB that passed the on-device age gate in this app session (memory only). */
  passedDob: string | null;
  setPassedDob: (dob: string | null) => void;
  refreshProfile: () => Promise<void>;
  /** "Try again" with no connection: asks the server now; done after WAIT_MS at the latest. */
  retryProfile: () => Promise<void>;
  /** `keepPlan`: Coach and the race plans stay on this phone for this account (asked in lib/signOutFlow.ts). */
  signOut: (keepPlan?: boolean) => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

/** IR-01: the phone's runs are read and saved for the signed-in account only. */
function ownRuns(user: string | null): Promise<void> {
  try {
    // MR7-15: another account signed in while a run was recording (an expired sign-in, not our Sign out button): that
    // run is ended and kept for the account that started it. Signed out for a moment (null), recording goes on.
    const recordedBy = getState<{ owner?: string | null }>('active')?.owner;
    if (user && recordedBy && recordedBy !== user) void endRecordingForSignOut();
    setRunOwner(user);
    keepLeftRecordings(); // IR13-03: one that could not be saved at a sign-out
  } catch {
    // no local run store (web, tests)
  }
  // FA-09: whatever another account left on this phone goes, however its session ended.
  return onlyAccount(user).catch(() => undefined);
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [status, setStatus] = useState<SessionStatus>('loading');
  const [passedDob, setPassedDob] = useState<string | null>(null);

  // The account signed in now. An answer for another one, still on its way, changes nothing.
  const here = useRef<string | null>(null);
  const leaving = useRef(false);
  const opening = useRef(Promise.resolve());
  const reading = useRef<string | null>(null);
  const asked = useRef(0);
  const answered = useRef(0);
  /** The last read of the profile got no answer: it is tried again. */
  const [failing, setFailing] = useState(false);

  /** B12-3: only an answer of the server for this very account says that there is, or is not, a profile. */
  const readProfile = useCallback(async (user: string) => {
    const mine = ++asked.current;
    reading.current = user;
    const noAnswer = () => setStatus((prev) => (prev === 'loading' || prev === 'signedOut' ? 'unreachable' : prev));
    const slow = setTimeout(() => { if (here.current === user) noAnswer(); }, WAIT_MS);
    let read: { profile: Profile | null } | undefined;
    try {
      // Without a valid sign-in the request would go out as a visitor, who sees no profile at all.
      const { data: now } = await supabase.auth.getSession();
      if (now.session?.user.id === user) {
        const { data, error } = await supabase
          .from('profiles')
          .select('id, display_name, nickname, home_region_id, account_privacy, runner_level, avatar_path, show_attendance_to_clubs')
          .maybeSingle();
        const profile = data as Profile | null;
        if (!error && (!profile || profile.id === user)) read = { profile };
      }
    } catch {
      // no answer
    }
    clearTimeout(slow);
    if (mine === asked.current) reading.current = null;
    if (here.current !== user || mine < answered.current) return;
    if (!read) {
      setFailing(true);
      noAnswer();
      return;
    }
    answered.current = mine;
    if (!leaving.current) void (read.profile ? keepProfile(read.profile) : forgetProfile(user)).catch(() => undefined);
    setFailing(false);
    setProfile(read.profile);
    setStatus(read.profile ? 'ready' : 'needsProfile');
  }, []);

  const enter = useCallback(async (s: Session | null) => {
    const user = s?.user.id ?? null;
    const before = here.current;
    here.current = user;
    setSession(s);
    const tidy = ownRuns(user);
    if (!user || user !== before) {
      setProfile(null); // never the previous account's
      setFailing(false);
      if (!user) return setStatus('signedOut');
      if (before) setStatus('loading');
      opening.current = (async () => {
        await tidy; // what a sign-out left behind goes first
        const kept = await keptProfile(user);
        if (!kept || here.current !== user) return;
        setProfile(kept);
        setStatus('ready');
      })();
    }
    // The kept profile first, always: a quick "no connection" must not show before it.
    await opening.current;
    if (here.current === user && reading.current !== user) await readProfile(user);
  }, [readProfile]);

  useEffect(() => {
    // A phone removal that failed at the last sign-out is retried at every start.
    void retryPendingUnregister();
    let told = false;
    // B12-3: the sign-in as it is saved here, also an expired one: without a connection the client would say "nobody".
    savedSignIn().then(
      (s) => { if (!told) void enter(s); },
      () => { if (!told) setStatus('signedOut'); }, // this phone refuses to be read
    );
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      // Only SIGNED_OUT means that nobody is signed in any more; no sign-in in another event = it could not be renewed now.
      if (!s && event !== 'SIGNED_OUT') return;
      told = true;
      const previous = here.current;
      if (previous && previous !== s?.user.id) {
        void stopLink().catch(() => undefined);
        void forgetSteps(previous).catch(() => undefined);
        void forgetRain().catch(() => undefined);
        void forgetRaceEmergency().catch(() => undefined);
        chooseWorkout(undefined);
      }
      // Photo links were signed for the previous account: never reuse them for the next one.
      if (event === 'SIGNED_OUT' || event === 'SIGNED_IN') forgetPhotoUrls();
      void enter(s);
    });
    return () => sub.subscription.unsubscribe();
  }, [enter]);

  // The connection may be back: the newest profile loads by itself, without a restart.
  const user = session?.user.id;
  const busy = useRef(false);
  const again = useCallback(async () => {
    if (!user || busy.current) return;
    busy.current = true;
    renewNow();
    await readProfile(user);
    busy.current = false;
  }, [user, readProfile]);
  useEffect(() => {
    if (!failing) return;
    const timer = setInterval(() => { if (AppState.currentState !== 'background') void again(); }, RETRY_MS);
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') void again(); });
    return () => {
      clearInterval(timer);
      sub?.remove(); // the test renderer's AppState mock returns nothing
    };
  }, [failing, again]);

  // IR-01: runs kept on this phone for this account upload as soon as it is signed in and ready, not only when a run
  // screen opens. Each upload is tied to this account's sign-in (MR7-15).
  const readyFor = status === 'ready' ? session?.user.id : undefined;
  // B12-3: and once more when the server answers again after RunLime opened without a connection.
  useEffect(() => {
    if (readyFor && !failing) void syncRuns().catch(() => undefined);
  }, [readyFor, failing]);

  const value = useMemo<SessionContextValue>(
    () => ({
      status,
      session,
      profile,
      passedDob,
      setPassedDob,
      refreshProfile: async () => { if (session) await readProfile(session.user.id); },
      retryProfile: () => Promise.race([again(), new Promise<void>((r) => setTimeout(r, WAIT_MS))]),
      signOut: async (keepPlan = false) => {
        setPassedDob(null);
        leaving.current = true; // an answer still on its way must not put the profile back on this phone
        // FA-05: only this account can close its emergency link (and a live link left from build 11), so give that a moment before the sign-in goes. If it does not
        // work, the link stays on the list for this account and ends at its own time at the latest.
        await Promise.race([Promise.all([closeOldSharing().catch(() => false), stopLink().catch(() => false)]), new Promise((r) => setTimeout(r, 5000))]);
        // This phone stops getting the account's push notifications (retried later if offline), and the next
        // Google sign-in shows the account chooser. Neither may block signing out.
        await disablePushForThisPhone();
        // B4: a run in progress is ended and kept, and recording stops (5 s limit), before anything is wiped.
        await endRecordingForSignOut().catch(() => undefined);
        // IR-01: runs on this phone belong to this account. Upload any still waiting; the ones that could not
        // upload stay on this phone for this account only (uploaded when it signs back in), the uploaded copies go.
        // The next account never sees or uploads them. The screen asked first (lib/signOutFlow.ts).
        await syncRuns().catch(() => undefined);
        try {
          signOutRuns();
        } catch {
          // no local run store yet
        }
        chooseWorkout(undefined);
        // Coach v1 (2026-12-21-06 §4), FA-09: weight, steps and exports of this account go, and Coach and the race plans
        // unless the person chose to keep them (Q25). What can't be
        // removed now is tried again at the next opening.
        if (session?.user.id) await accountLeaves(session.user.id, keepPlan === true);
        await forgetRain().catch(() => undefined); // no rain notice for a signed-out account
        await forgetRaceEmergency().catch(() => undefined); // FA-14
        await clearRunPrefs().catch(() => undefined);
        await forgetGoogleAccount();
        try {
          let ended = false;
          try {
            // B12-3: an expired sign-in can't be ended without a connection, and the client then leaves it on the phone.
            ended = !(await supabase.auth.signOut()).error;
          } catch {
            // PC-5: the phone's secure store refused a read
          }
          if (!ended) {
            // The saved sign-in goes all the same, and RunLime shows signed out.
            await removeSignIn();
            await enter(null);
          }
        } finally {
          leaving.current = false;
        }
        forgetPhotoUrls();
      },
    }),
    [status, session, profile, passedDob, readProfile, again, enter],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}
