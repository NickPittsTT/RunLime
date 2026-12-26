import { Ionicons } from '@expo/vector-icons';
import { goingLabel } from '@runlime/shared/community';
import { formatEventDate, todayKey } from '@runlime/shared/events';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@runlime/ui-tokens';
import { FilterSheet, NO_FILTERS, activeFilterCount, filterSummary, type RaceFilters } from '@/components/FilterSheet';
import { RaceDayCard } from '@/components/RaceDayCard';
import { MonthPager } from '@/components/MonthPager';
import { RaceCard } from '@/components/RaceCard';
import { RaceMap } from '@/components/RaceMap';
import { SideMenu, type MenuGroup, type MenuItem } from '@/components/SideMenu';
import { SharingNotice } from '@/components/SharingNotice';
import { TopBar } from '@/components/TopBar';
import { Button, Chip, LinkRow, Notice, Segmented, ShortcutChip, T, TextButton, TextField } from '@/components/ui';
import { calendarWindow, formatUpdated, useCalendar } from '@/lib/calendar';
import { useOpenSurvey } from '@/lib/feedback';
import { getNearMe } from '@/lib/location';
import { loadPilotStatus } from '@/lib/pilot';
import { loadActivityStatus } from '@/lib/activityNotice';
import { coachOff, joinSeason, loadCoach, seasonKey, todayTT, saveTold, updateCoach, type CoachData } from '@/lib/coachStore';
import { coachRules, dateOf, parseSeasonOverrides, seasonContent, seasonOn } from '@runlime/shared/training';
import { loadPreferences } from '@/lib/preferences';
import { raceDayMarks, selectRaces } from '@/lib/raceQuery';
import { useAreas } from '@/lib/regions';
import { useRsvpCounts } from '@/lib/rsvp';
import { useKeepFresh } from '@/lib/keepFresh';
import { useUnreadCount } from '@/lib/notifications';
import { loadUnread } from '@/lib/chat';
import { settingNumber, usePublicSettings } from '@/lib/settings';
import { useTheme } from '@/lib/theme';
import { loadTotals } from '@/lib/runSync';
import { appSession, checkRunOnLaunch } from '@/lib/tracker';
import { usePremiumEnabled } from '@/lib/premium';
import { useSession } from '@/state/session';
import { confirmSignOut } from '@/lib/signOutFlow';

const TT = 'America/Port_of_Spain';

let routedSession = -1;

/** "1 race · 5.0 km" (km from tracked runs, races from GPS check-ins). */
export function menuStatText(races: number, distanceM: number): string {
  return `${races} ${races === 1 ? 'race' : 'races'} · ${(distanceM / 1000).toFixed(1)} km`;
}

/** N1–N4 + M13/M14: Home = race calendar (month view + upcoming list), filters, search, near me, Start run. */
export default function HomeScreen() {
  const router = useRouter();
  const { c, spacing, radius } = useTheme();
  const insets = useSafeAreaInsets();
  const { profile, signOut } = useSession();
  const { areas } = useAreas();
  const settings = usePublicSettings();
  const cal = useCalendar();

  const [menuOpen, setMenuOpen] = useState(false);
  const [menuGroup, setMenuGroup] = useState<string>();
  const openMenu = (group?: string) => { setMenuGroup(group); setMenuOpen(true); };
  // Side menu quick stat from the account's real totals (external review T7: no placeholder "0 races · 0 km").
  const [menuStat, setMenuStat] = useState('');
  useEffect(() => {
    if (!menuOpen) return;
    let active = true;
    void loadTotals().then((t) => {
      if (active && t) setMenuStat(menuStatText(t.races_attended, t.distance_m));
    });
    return () => {
      active = false;
    };
  }, [menuOpen]);
  const [coach, setCoach] = useState<CoachData | null>(null);
  const profileId = profile?.id;
  useFocusEffect(useCallback(() => {
    let active = true;
    if (profileId) void loadCoach(profileId).then((d) => { if (active) setCoach(d); }).catch(() => undefined);
    return () => { active = false; };
  }, [profileId]));
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState<RaceFilters>(NO_FILTERS);
  // A choice the person made always wins: saved areas and distances that arrive later (a slow connection) change nothing.
  const chose = useRef(false);
  const chooseFilters = (f: RaceFilters) => { chose.current = true; setFilters(f); };
  const [text, setText] = useState('');
  const [day, setDay] = useState<string | null>(null);
  const [mode, setMode] = useState<'list' | 'map'>('list');
  const [near, setNear] = useState<{ lat: number; lng: number } | null>(null);
  const [nearMsg, setNearMsg] = useState<string>();
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const bell = useUnreadCount();
  const [chatUnread, setChatUnread] = useState(0);
  // Bell badge and the chat badge (6.27): kept up to date while Home is shown (IR-N03), and after each calendar refresh.
  useKeepFresh(
    useCallback(() => {
      void loadUnread().then((r) => r.ok && setChatUnread(r.data.chats + r.data.requests));
    }, [cal.updatedAt]), // eslint-disable-line react-hooks/exhaustive-deps -- re-check after each calendar refresh
  );

  // Owner test B5.6: a run in progress or one stopped by the phone (app swiped away, battery saver) opens the run
  // screen once per app start, where an unfinished run offers Save / Discard.
  useEffect(() => {
    if (routedSession === appSession()) return;
    routedSession = appSession();
    void checkRunOnLaunch().then((state) => {
      if (state !== 'none') router.push('/run');
    });
  }, [router]);

  // First run: pilot notice (6.0, while the pilot is on), then onboarding (M8/M9). Its answers become the default filters.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      // Slice 6.0: while the pilot is on, the pilot notice comes before everything else.
      void loadPilotStatus(profileId)
        .then((pilot) => {
          if (active && pilot.required) {
            router.replace('/pilot-notice');
            return null;
          }
          // Phase 7 Coach v1 (2026-12-21-06 §5): the activity notice, once per version, for every account.
          return loadActivityStatus(profileId).then((activity) => {
            if (active && activity.required) {
              router.replace('/activity-notice');
              return null;
            }
            return loadPreferences();
          });
        })
        .then((p) => {
          if (!active || !p) return;
          if (!p.onboarded) {
            router.replace('/onboarding');
            return;
          }
          if (!prefsLoaded) {
            if (!chose.current) setFilters({ ...NO_FILTERS, regionIds: p.regionIds, distanceKm: p.distanceKm });
            setPrefsLoaded(true);
          }
        });
      return () => {
        active = false;
      };
    }, [router, prefsLoaded, profileId]),
  );

  const today = todayKey(TT);
  const { firstYear } = calendarWindow();
  const [ty, tm] = today.split('-').map(Number) as [number, number];
  const radiusKm = settingNumber(settings, 'calendar.near_me_radius_km', 25);
  const nearQ = near ? { ...near, radiusKm } : null;

  const events = cal.events ?? [];
  const races = useMemo(() => selectRaces(events, { filters, text, near: nearQ, day, today }), [events, filters, text, nearQ?.lat, nearQ?.lng, radiusKm, day, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const counts = useRsvpCounts(races.map((e) => e.id), cal.updatedAt);
  const dayMarks = useMemo(() => raceDayMarks(events, { filters, text, near: nearQ }), [events, filters, text, nearQ?.lat, nearQ?.lng, radiusKm]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!nearMsg) return;
    const t = setTimeout(() => setNearMsg(undefined), 6000);
    return () => clearTimeout(t);
  }, [nearMsg]);

  const toggleNear = () => {
    if (near) {
      setNear(null);
      return;
    }
    Alert.alert('Races near you', `RunLime uses your location once to show races within ${radiusKm} km. Your location stays on your phone and is not saved.`, [
      { text: 'Not now', style: 'cancel' },
      {
        text: 'Continue',
        onPress: () =>
          void getNearMe().then((r) => {
            if (r.status === 'ok') setNear({ lat: r.lat, lng: r.lng });
            else if (r.status === 'denied') setNearMsg('Location permission is off. You can turn it on in your phone settings.');
            else setNearMsg('Could not get your location. Try again outside or check that location is on.');
          }),
      },
    ]);
  };

  const surveyOpen = useOpenSurvey();
  const premiumOn = usePremiumEnabled(); // 6.24: off for the pilot, so no Premium entry
  const chatOn = settings?.['chat.enabled'] !== false;
  const coachOn = !coachOff(settings);
  // 21-11 §8: join the current season from Home as well as from Coach (personal, on this phone). B12-1: it opens the season
  // itself, with or without a plan, and the Coach group has the same item.
  const season = coachOn ? seasonOn(dateOf(todayTT()), parseSeasonOverrides(settings?.['coach.season_overrides'])) : undefined;
  const seasonName = season ? seasonContent(season.id).name : '';
  const seasonJoined = !!(season && coach?.seasons[seasonKey(season)]);
  const openSeason = () => {
    if (season && coach && profile && !seasonJoined && coach.caveat?.version === coachRules.wording.caveatVersion) {
      // IR12-02: joins on what is stored now, never on the copy that Home read earlier. Home reads again when it is shown.
      saveTold(profile.id, () => updateCoach(profile.id, (latest) => (latest.caveat && !latest.seasons[seasonKey(season)] ? joinSeason(latest, season) : latest)));
    }
    router.push('/season');
  };
  const seasonLabel = seasonJoined ? seasonName : `Join ${seasonName}`;
  // B12-1 (owner, 26 Dec): every button on Home works the same as the same item in this menu.
  // Slice 6.14: the most-used items stay one tap away; the rest in five groups (owner, 12 Dec: keep the hamburger menu).
  const menu: MenuItem[] = [
    { key: 'my-races', label: 'My races', icon: 'flag-outline', onPress: () => router.push('/my-races') },
    { key: 'history', label: 'Run history', icon: 'time-outline', onPress: () => router.push('/runs') },
  ];
  const menuGroups: MenuGroup[] = [
    // Q17 (owner, 24 Dec): Coach is a drop-down like Social, while coach.enabled is on. All but the plan itself
    // open without a plan, but each shows the Coach safety notice first to someone who has not accepted it.
    ...(coachOn ? [{
      key: 'coach',
      title: 'Coach',
      icon: 'barbell-outline',
      items: [
        { key: 'coach-plan', label: 'Build my exercise plan', icon: 'barbell-outline', onPress: () => router.push('/coach') },
        { key: 'coach-library', label: 'Workout library', icon: 'library-outline', onPress: () => router.push('/library') },
        { key: 'coach-plans', label: 'Plans', icon: 'list-outline', onPress: () => router.push('/plans') },
        { key: 'coach-event', label: 'Train for an event', icon: 'stopwatch-outline', onPress: () => router.push('/event-plan') },
        { key: 'coach-milestones', label: 'Milestones, reviews and this month’s challenge', icon: 'checkmark-done-outline', onPress: () => router.push('/journey') },
        ...(season ? [{ key: 'coach-season', label: seasonLabel, icon: 'leaf-outline', onPress: openSeason } satisfies MenuItem] : []),
      ],
    } satisfies MenuGroup] : []),
    // Q15 (owner, 23 Dec): right under Coach, with Race photos; an unread chat shows on the closed heading.
    {
      key: 'social',
      title: 'Social',
      icon: 'people-outline',
      badge: chatOn ? chatUnread : 0,
      items: [
        { key: 'photos', label: 'Race photos', icon: 'images-outline', onPress: () => router.push('/photos') },
        { key: 'followers', label: 'Followers and following', icon: 'person-add-outline', onPress: () => router.push('/people') },
        // 6.27: hidden at once when an admin turns chat off (chat.enabled).
        ...(chatOn ? [{ key: 'chat', label: 'Chat', icon: 'chatbubbles-outline', badge: chatUnread, onPress: () => router.push('/chat') } satisfies MenuItem] : []),
        { key: 'clubs', label: 'Clubs', icon: 'shield-outline', onPress: () => router.push('/clubs') },
        { key: 'leaderboards', label: 'Leaderboards', icon: 'bar-chart-outline', onPress: () => router.push('/leaderboards') }, // OBS-02 / IR-02: no prize imagery
      ],
    },
    {
      key: 'races',
      title: 'Races',
      icon: 'calendar-outline',
      items: [
        { key: 'calendar', label: 'Race calendar', icon: 'calendar-outline', onPress: () => undefined },
        { key: 'suggest', label: 'Suggest a race', icon: 'add-circle-outline', onPress: () => router.push('/suggest-race') },
        { key: 'race-alerts', label: 'New-race alerts', icon: 'notifications-outline', onPress: () => router.push('/smart-alerts') },
      ],
    },
    {
      key: 'run',
      title: 'Run',
      icon: 'walk-outline',
      items: [
        { key: 'start', label: 'Start a run', icon: 'play-circle-outline', onPress: () => router.push('/run') },
        { key: 'training', label: 'Training and insights', icon: 'fitness-outline', onPress: () => router.push('/training') },
        { key: 'pacing', label: 'Pacing calculator', icon: 'calculator-outline', onPress: () => router.push('/pacing') },
        { key: 'heat', label: 'Heat guide', icon: 'sunny-outline', onPress: () => router.push('/heat-guide') },
        { key: 'shoes', label: 'Shoes', icon: 'footsteps-outline', onPress: () => router.push('/shoes') },
      ],
    },
    {
      key: 'me',
      title: 'Me',
      icon: 'person-circle-outline',
      items: [
        { key: 'profile', label: 'Profile and badges', icon: 'person-circle-outline', onPress: () => router.push('/profile') },
        { key: 'data', label: 'Your data', icon: 'document-text-outline', onPress: () => router.push('/your-data') },
        ...(premiumOn ? [{ key: 'premium', label: 'Premium', icon: 'star-outline', onPress: () => router.push('/premium') } satisfies MenuItem] : []),
      ],
    },
    {
      key: 'settings',
      title: 'Settings and help',
      icon: 'settings-outline',
      items: [
        { key: 'settings', label: 'Settings', icon: 'settings-outline', onPress: () => router.push('/settings') },
        { key: 'emergency', label: 'Emergency contacts', icon: 'medkit-outline', onPress: () => router.push('/emergency-contact') },
        { key: 'feedback', label: 'Send feedback', icon: 'create-outline', onPress: () => router.push('/feedback') },
        // 6.29: shown only while a pilot survey is open and not yet answered.
        ...(surveyOpen ? [{ key: 'survey', label: 'Pilot survey', icon: 'clipboard-outline', badge: 1, onPress: () => router.push('/survey') } satisfies MenuItem] : []),
        { key: 'support', label: 'Contact support', icon: 'chatbubble-ellipses-outline', onPress: () => router.push('/support') },
        { key: 'legal', label: 'Help & legal', icon: 'help-circle-outline', onPress: () => router.push('/legal') },
        { key: 'sign-out', label: 'Sign out', icon: 'log-out-outline', danger: true, onPress: () => void confirmSignOut(signOut) },
      ],
    },
  ];

  const fc = activeFilterCount(filters);
  // The floating Start run button's real height (font size, navigation bar), measured; every card can scroll clear of
  // it with a margin (owner retest B5: the button covered a race card).
  const [startRunHeight, setStartRunHeight] = useState(92 + insets.bottom);
  const START_RUN_SPACE = startRunHeight + spacing.xl;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <TopBar title="Races" {...bell} onMenu={() => openMenu()} onBell={() => router.push('/inbox')} />
      {cal.offlineSince ? (
        <View style={{ backgroundColor: c.surface, borderBottomWidth: 1, borderColor: c.border, padding: spacing.sm }} accessibilityLiveRegion="polite">
          <T variant="caption" style={{ textAlign: 'center' }}>
            Offline. Showing races as last updated {formatUpdated(cal.offlineSince)}. Status changes since then are not shown. Pull down to refresh.
          </T>
        </View>
      ) : null}
      <ScrollView
        testID="races-scroll"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: START_RUN_SPACE }}
        refreshControl={<RefreshControl testID="races-refresh" refreshing={cal.refreshing && cal.events !== null} onRefresh={() => void cal.refresh()} />}
      >
        <SharingNotice />
        <MonthPager firstYear={firstYear} initial={{ year: ty, month: tm }} raceDays={dayMarks} today={today} selected={day} onSelect={setDay} />
        <View style={{ padding: spacing.lg, gap: spacing.md }}>
          <RaceDayCard />
          {/* Option B (proposal, messages 2026-12-18-01 §3 and 2026-12-20-01 §2): shortcuts to the most-used screens. */}
          <View testID="home-shortcuts" accessibilityRole="toolbar" accessibilityLabel="Shortcuts" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            <ShortcutChip label="Share a race photo" onPress={() => router.push('/photos/new')} />
            <ShortcutChip label="Race photos" onPress={() => router.push('/photos')} />
            {/* Q27 (owner, 25 Dec): the choice can also be reached from the calendar. */}
            <ShortcutChip label="New-race alerts" onPress={() => router.push('/smart-alerts')} />
            {/* Phase 7 (map C-06, owner 2026-12-21-01): training plans one tap from Home, not only inside the Run group. */}
            <ShortcutChip label="Training" onPress={() => router.push('/training')} />
            {coachOn ? <ShortcutChip label="Coach" onPress={() => openMenu('coach')} /> : null}
            {season ? <ShortcutChip label={seasonLabel} onPress={openSeason} /> : null}
            <ShortcutChip label="Shoes" onPress={() => router.push('/shoes')} />
            <ShortcutChip label="Leaderboards" onPress={() => router.push('/leaderboards')} />
            <ShortcutChip label="Profile" onPress={() => router.push('/profile')} />
          </View>
          <TextField label="Search races" value={text} onChangeText={setText} placeholder="Race name or venue" returnKeyType="search" autoCorrect={false} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' }}>
            <Chip label={fc ? `Filters (${fc})` : 'Filters'} selected={fc > 0} onPress={() => setFiltersOpen(true)} accessibilityHint="Opens race filters" />
            <Chip label="Near me" selected={!!near} onPress={toggleNear} />
          </View>
          {fc > 0 ? (
            <View testID="filter-summary" style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap' }}>
              <T variant="muted" style={{ flexShrink: 1 }} numberOfLines={2}>
                Showing: {filterSummary(filters, areas)}
              </T>
              <TextButton label="Clear filters" onPress={() => chooseFilters(NO_FILTERS)} />
            </View>
          ) : null}
          <Segmented
            label="Show races as"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'list', label: 'List' },
              { value: 'map', label: 'Map' },
            ]}
          />
          {nearMsg ? <Notice>{nearMsg}</Notice> : null}
          <T variant="title">{day ? `Races on ${formatEventDate(`${day}T16:00:00Z`, 'UTC')}` : near ? `Races within ${radiusKm} km` : 'Upcoming races'}</T>
          {cal.updatedAt && !cal.offlineSince ? <T variant="caption">Updated {formatUpdated(cal.updatedAt)}. Pull down to refresh.</T> : null}
          {day ? <LinkRow label="Show all upcoming races" onPress={() => setDay(null)} /> : null}
          {cal.events === null && !cal.failed ? <T variant="muted">Loading races…</T> : null}
          {cal.failed ? (
            <Notice tone="danger">
              <T>Could not load races. Check your connection.</T>
              <Button label="Try again" variant="secondary" onPress={() => void cal.refresh()} />
            </Notice>
          ) : null}
          {cal.events !== null && races.length === 0 ? (
            <T variant="muted">{fc || text || near || day ? 'No races match. Try clearing filters or search.' : 'No upcoming races yet. Check back soon.'}</T>
          ) : null}
          {mode === 'map' && races.length > 0 ? (
            <RaceMap
              height={360}
              label={`Map of ${races.length} races`}
              pins={races.map((e) => ({ id: e.id, lat: e.start_lat, lng: e.start_lng, label: e.name }))}
              onPinPress={(id) => router.push({ pathname: '/race/[id]', params: { id } })}
            />
          ) : null}
          {mode === 'list' ? races.map((e) => <RaceCard key={e.id} event={e} near={near} going={goingLabel(counts.get(e.id)?.going ?? 0)} onPress={() => router.push({ pathname: '/race/[id]', params: { id: e.id } })} />) : null}
          <LinkRow label="Know a race we're missing? Suggest it" onPress={() => router.push('/suggest-race')} />
        </View>
      </ScrollView>

      <View
        testID="start-run-bar"
        pointerEvents="box-none"
        onLayout={(e) => setStartRunHeight(e.nativeEvent.layout.height)}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: spacing.lg, paddingBottom: spacing.lg + insets.bottom }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Start run"
          accessibilityHint="Opens the run tracker"
          onPress={() => router.push('/run')}
          style={({ pressed }) => ({
            minHeight: 60,
            borderRadius: radius.pill,
            backgroundColor: colors.lime,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            opacity: pressed ? 0.85 : 1,
            elevation: 4,
            shadowColor: '#000',
            shadowOpacity: 0.2,
            shadowRadius: 6,
            shadowOffset: { width: 0, height: 2 },
          })}
        >
          <Ionicons name="play" size={22} color={colors.ink} />
          <T style={{ color: colors.ink, fontWeight: '800', fontSize: 18 }}>Start run</T>
        </Pressable>
      </View>

      <SideMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        name={profile?.display_name ?? ''}
        nickname={profile?.nickname ?? null}
        avatarPath={profile?.avatar_path ?? null}
        stat={menuStat}
        onProfile={() => {
          setMenuOpen(false);
          router.push('/profile');
        }}
        items={menu}
        groups={menuGroups}
        startGroup={menuGroup}
      />
      <FilterSheet open={filtersOpen} value={filters} areas={areas} onChange={chooseFilters} onClose={() => setFiltersOpen(false)} />
    </View>
  );
}
