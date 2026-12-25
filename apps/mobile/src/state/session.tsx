import { forgetRaceEmergency } from '@/lib/emergency';
import { stopLink } from '@/lib/emergencyLink';
import { closeOldSharing } from '@/lib/oldLiveSharing';
import { accountLeaves, onlyAccount } from '@/lib/accountData';
import { forgetSteps } from '@/lib/stepPrefs';
import { forgetRain } from '@/lib/coachWeather';
import { chooseWorkout } from '@/lib/guided';
import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { forgetPhotoUrls } from '@/lib/profilePhoto';
import { getState, setRunOwner, signOutRuns } from '@/lib/runDb';
import { clearRunPrefs } from '@/lib/runPrefs';
import { syncRuns } from '@/lib/runSync';
import { endRecordingForSignOut } from '@/lib/tracker';
import { disablePushForThisPhone, retryPendingUnregister } from '@/lib/push';
import { forgetGoogleAccount } from '@/lib/socialSignIn';
import { removeSignIn, supabase } from '@/lib/supabase';

export interface Profile {
  id: string;
  display_name: string;
  nickname: string | null;
  home_region_id: string;
  account_privacy: 'private' | 'public';
  runner_level: 'casual' | 'club_runner' | 'competitive' | null;
  avatar_path: string | null;
  show_attendance_to_clubs: boolean;
}

export type SessionStatus = 'loading' | 'signedOut' | 'needsProfile' | 'ready';

interface SessionContextValue {
  status: SessionStatus;
  session: Session | null;
  profile: Profile | null;
  /** DOB that passed the on-device age gate in this app session (memory only). */
  passedDob: string | null;
  setPassedDob: (dob: string | null) => void;
  refreshProfile: () => Promise<void>;
  /** `keepPlan`: Coach and the race plans stay on this phone for this account (asked in lib/signOutFlow.ts). */
  signOut: (keepPlan?: boolean) => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

/** IR-01: the phone's runs are read and saved for the signed-in account only. */
function ownRuns(user: string | null) {
  try {
    // MR7-15: another account signed in while a run was recording (an expired sign-in, not our Sign out button): that
    // run is ended and kept for the account that started it. Signed out for a moment (null), recording goes on.
    const recordedBy = getState<{ owner?: string | null }>('active')?.owner;
    if (user && recordedBy && recordedBy !== user) void endRecordingForSignOut();
    setRunOwner(user);
  } catch {
    // no local run store (web, tests)
  }
  // FA-09: whatever another account left on this phone goes, however its session ended.
  void onlyAccount(user).catch(() => undefined);
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [status, setStatus] = useState<SessionStatus>('loading');
  const [passedDob, setPassedDob] = useState<string | null>(null);

  const loadProfile = useCallback(async (s: Session | null) => {
    if (!s) {
      setProfile(null);
      setStatus('signedOut');
      return;
    }
    const { data, error } = await supabase
      .from('profiles')
      .select('id, display_name, nickname, home_region_id, account_privacy, runner_level, avatar_path, show_attendance_to_clubs')
      .maybeSingle();
    if (error) {
      // Offline or server error: keep the session, retry on next refresh.
      setStatus((prev) => (prev === 'loading' ? 'needsProfile' : prev));
      return;
    }
    setProfile(data as Profile | null);
    setStatus(data ? 'ready' : 'needsProfile');
  }, []);

  useEffect(() => {
    // A phone removal that failed at the last sign-out is retried at every start.
    void retryPendingUnregister();
    supabase.auth.getSession().then(({ data }) => {
      ownRuns(data.session?.user.id ?? null);
      setSession(data.session);
      void loadProfile(data.session);
    });
    let previous:string|undefined;
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (previous && previous !== s?.user.id) {
        void stopLink().catch(() => undefined);
        void forgetSteps(previous).catch(() => undefined);
        void forgetRain().catch(() => undefined);
        void forgetRaceEmergency().catch(() => undefined);
        chooseWorkout(undefined);
      }
      previous = s?.user.id;
      ownRuns(s?.user.id ?? null);
      // Photo links were signed for the previous account: never reuse them for the next one.
      if (event === 'SIGNED_OUT' || event === 'SIGNED_IN') forgetPhotoUrls();
      setSession(s);
      void loadProfile(s);
    });
    return () => sub.subscription.unsubscribe();
  }, [loadProfile]);

  // IR-01: runs kept on this phone for this account upload as soon as it is signed in and ready, not only when a run
  // screen opens. Each upload is tied to this account's sign-in (MR7-15).
  const readyFor = status === 'ready' ? session?.user.id : undefined;
  useEffect(() => {
    if (readyFor) void syncRuns().catch(() => undefined);
  }, [readyFor]);

  const value = useMemo<SessionContextValue>(
    () => ({
      status,
      session,
      profile,
      passedDob,
      setPassedDob,
      refreshProfile: () => loadProfile(session),
      signOut: async (keepPlan = false) => {
        setPassedDob(null);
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
          await supabase.auth.signOut();
        } catch {
          // PC-5: the phone's secure store refused a read. The saved sign-in goes all the same, and RunLime shows signed out.
          await removeSignIn();
          ownRuns(null);
          setSession(null);
          await loadProfile(null);
        }
        forgetPhotoUrls();
      },
    }),
    [status, session, profile, passedDob, loadProfile],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}
