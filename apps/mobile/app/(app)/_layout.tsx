import * as Notifications from 'expo-notifications';
import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Linking } from 'react-native';
import { refreshRainOnOpen } from '@/lib/coachRain';
import { retryUnshare } from '@/lib/challengeFriends';
import { tidyForecast } from '@/lib/coachWeather';
import { tidyRaceEmergency } from '@/lib/emergency';
import { dropExports } from '@/lib/exportFile';
import { checkRaceDate, tellOldRacePlans } from '@/lib/raceCheck';
import { refreshNudge } from '@/lib/useCoach';
import { coachOff } from '@/lib/coachStore';
import { notificationTarget, notificationUrl, type AppNotification } from '@/lib/notifications';
import { configureForegroundNotifications, ensurePushChannel, syncPushRegistration, watchPushToken } from '@/lib/push';
import { bringBackService, checkRunOnLaunch, newAppSession } from '@/lib/tracker';
import { usePublicSettings } from '@/lib/settings';
import { countScreen, startUsageCounts } from '@/lib/usage';
import { useSession } from '@/state/session';
import { useHeaderOptions } from '@/lib/theme';
import { SharingNotice, useCloseLinks } from '@/components/SharingNotice';
import { TopNotice } from '@/components/ui';
import { profileTitleBar } from '@/components/ProfileHeader';

configureForegroundNotifications();

/** Keep this phone registered for phone notifications while someone is signed in (no prompt; only if allowed). */
function useKeepPhoneRegistered() {
  const { profile } = useSession();
  const uid = profile?.id;
  useEffect(() => {
    void ensurePushChannel();
    // FA-14: a race contact or a forecast place past its time is deleted, also when Coach or the race day is over.
    void tidyRaceEmergency();
    void tidyForecast();
    void dropExports().catch(() => undefined); // FA-12: files made for sharing before the app was closed
    if (!uid) return;
    void syncPushRegistration();
    void retryUnshare(); // FA-11
    return watchPushToken();
  }, [uid]);
}

/** N1–N4: no tab bar. Home (race calendar) has its own top bar + side menu; other screens push on top. */
/** Tapping a phone notification opens the same screen as tapping it in the inbox. */
function useOpenTappedNotifications() {
  const router = useRouter();
  useEffect(() => {
    const open = (r: Notifications.NotificationResponse | null) => {
      const content = r?.notification.request.content;
      if (!content) return;
      const data = (content.data ?? {}) as Record<string, unknown>;
      const n = { id: '', kind: String(data.kind ?? ''), title: content.title ?? '', body: content.body ?? '', data, created_at: '', read_at: null } as AppNotification;
      const url = notificationUrl(n);
      if (url) return void Linking.openURL(url).catch(() => undefined);
      const target = notificationTarget(n);
      if (target) router.push(target as never);
    };
    void Notifications.getLastNotificationResponseAsync().then(open, () => undefined);
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [router]);
}

/** 21-16 §2 / MR7-09: opening RunLime (or coming back to it) schedules today's and tomorrow's rain notice for Coach days.
 *  B12-2: and it checks the date of the race behind the race plan. */
function useCoachOnOpen() {
  const { profile } = useSession();
  const settings = usePublicSettings();
  const uid = profile?.id;
  const home = profile?.home_region_id ?? null;
  const off = coachOff(settings);
  useEffect(() => {
    if (!uid || off) return;
    let on = true;
    const open = () => {
      void refreshRainOnOpen(uid, home);
      void refreshNudge(uid);
      void tellOldRacePlans(uid);
      // Other training days now: the rain notices follow.
      void checkRaceDate(uid, () => on).then((changed) => { if (changed && on) void refreshRainOnOpen(uid, home); });
    };
    open();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') open();
    });
    return () => {
      on = false;
      sub.remove();
    };
  }, [uid, home, off]);
}

/** T-4: whatever screen is open, a run or an emergency link whose service the phone ended gets it back at once. */
function useKeepRecording() {
  useEffect(() => {
    const check = () => void checkRunOnLaunch().then(() => bringBackService());
    check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') check();
    });
    return () => sub?.remove(); // the test renderer's AppState mock returns nothing
  }, []);
}

/** 6.29: counts which screens are used (route patterns only, never ids), sent as daily totals. */
function useCountScreens() {
  const segments = useSegments();
  const name = segments.join('/');
  useEffect(() => {
    startUsageCounts();
  }, []);
  useEffect(() => {
    if (['steps','health'].includes(name.split('/').at(-1) ?? '')) return;
    countScreen(name.split('/'));
  }, [name]);
}

export default function AppLayout() {
  // Before any screen's effects run: a fresh launch check for this app session (reopen after swipe-away included).
  useState(newAppSession);
  const headerOptions = useHeaderOptions();
  useOpenTappedNotifications();
  useKeepPhoneRegistered();
  useCountScreens();
  useCoachOnOpen();
  useKeepRecording();
  useCloseLinks(useSession().profile?.id);
  return (
    <TopNotice.Provider value={<SharingNotice />}>
    <Stack screenOptions={headerOptions}>
      <Stack.Screen name="index" options={{ headerShown: false, title: 'Races' }} />
      <Stack.Screen name="onboarding" options={{ title: 'Welcome' }} />
      <Stack.Screen name="leaderboards" options={{ title: 'Leaderboards' }} />
      <Stack.Screen name="support" options={{ title: 'Contact support' }} />
      <Stack.Screen name="feedback" options={{ title: 'Send feedback' }} />
      <Stack.Screen name="survey" options={{ title: 'Pilot survey' }} />
      <Stack.Screen name="pilot-notice" options={{ title: 'Before you start', headerBackVisible: false, gestureEnabled: false }} />
      <Stack.Screen name="coach" options={{ title: 'Coach' }} />
      <Stack.Screen name="library" options={{ title: 'Workout library' }} />
      <Stack.Screen name="season" options={{ title: 'Season' }} />
      <Stack.Screen name="journey" options={{ title: 'Milestones and reviews' }} />
      <Stack.Screen name="coach-review" options={{ title: 'Look back' }} />
      <Stack.Screen name="whats-next" options={{ title: 'What’s next?' }} />
      <Stack.Screen name="session-timer" options={{ title: 'Session' }} />
      <Stack.Screen name="activity-notice" options={{ title: 'Before you continue', headerBackVisible: false, gestureEnabled: false }} />
      <Stack.Screen name="race/[id]" options={{ title: 'Race details' }} />
      <Stack.Screen name="race/map" options={{ title: 'Map' }} />
      <Stack.Screen name="photos/index" options={{ title: 'Race photos' }} />
      <Stack.Screen name="photos/new" options={{ title: 'Share a race photo' }} />
      <Stack.Screen name="photos/[id]" options={{ title: 'Race photo' }} />
      <Stack.Screen name="run" options={{ title: 'Start run' }} />
      <Stack.Screen name="runs/index" options={{ title: 'My runs' }} />
      <Stack.Screen name="runs/[id]" options={{ title: 'Run' }} />
      <Stack.Screen name="pacing" options={{ title: 'Pacing calculator' }} />
      <Stack.Screen name="event-plan" options={{ title: 'Train for an event' }} />
      <Stack.Screen name="plans" options={{ title: 'Plans' }} />
      <Stack.Screen name="heat-guide" options={{ title: 'Heat guide' }} />
      <Stack.Screen name="shoes" options={{ title: 'Shoes' }} />
      <Stack.Screen name="training" options={{ title: 'Training' }} />
      <Stack.Screen name="advanced" options={{ title: 'Advanced stats' }} />
      <Stack.Screen name="steps" options={{ title: 'Daily steps' }} />
      <Stack.Screen name="health" options={{ title: 'Watch workouts' }} />
      <Stack.Screen name="smart-alerts" options={{ title: 'New-race alerts' }} />
      <Stack.Screen name="race-training" options={{ title: 'Race pace and splits' }} />
      <Stack.Screen name="premium" options={{ title: 'Premium' }} />
      <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      <Stack.Screen name="pilot-notice-view" options={{ title: 'Pilot notice' }} />
      <Stack.Screen name="suggest-race" options={{ title: 'Suggest a race' }} />
      <Stack.Screen name="profile" options={profileTitleBar} />
      <Stack.Screen name="edit-profile" options={{ title: 'Edit profile' }} />
      <Stack.Screen name="emergency" options={{ title: 'Emergency', presentation: 'modal' }} />
      <Stack.Screen name="emergency-contact" options={{ title: 'Emergency contacts' }} />
      <Stack.Screen name="your-data" options={{ title: 'Your data' }} />
      <Stack.Screen name="legal" options={{ title: 'Help & legal' }} />
      <Stack.Screen name="delete-account" options={{ title: 'Delete account' }} />
      <Stack.Screen name="report" options={{ title: 'Report' }} />
      <Stack.Screen name="my-races" options={{ title: 'My races' }} />
      <Stack.Screen name="people" options={{ title: 'Followers' }} />
      <Stack.Screen name="person/[id]" options={{ title: 'Profile' }} />
      <Stack.Screen name="clubs" options={{ title: 'Clubs' }} />
      <Stack.Screen name="club/[id]" options={{ title: 'Club' }} />
      <Stack.Screen name="request-club" options={{ title: 'Ask for a new club' }} />
      <Stack.Screen name="inbox" options={{ title: 'Notifications' }} />
      <Stack.Screen name="chat/index" options={{ title: 'Chat' }} />
      <Stack.Screen name="chat/[id]" options={{ title: 'Chat' }} />
      <Stack.Screen name="chat/new" options={{ title: 'New chat' }} />
      <Stack.Screen name="chat/settings" options={{ title: 'Chat settings' }} />
      <Stack.Screen name="chat/report" options={{ title: 'Report' }} />
      <Stack.Screen name="notification-settings" options={{ title: 'Notification settings' }} />
      <Stack.Screen name="notifications-explainer" options={{ title: 'Notifications' }} />
    </Stack>
    </TopNotice.Provider>
  );
}
