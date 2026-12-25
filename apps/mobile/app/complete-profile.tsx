import { completeSignupSchema } from '@runlime/shared/schemas';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { AgeBlocked } from '@/components/AgeBlocked';
import { AreaPicker } from '@/components/AreaPicker';
import { DateOfBirthInput } from '@/components/DateOfBirthInput';
import { Button, Notice, Screen, T, TextField } from '@/components/ui';
import { recordBlocked, runAgeGate } from '@/lib/ageGate';
import { acceptActivityNotice, signupActivityNotice } from '@/lib/activityNotice';
import { friendlyError } from '@/lib/errors';
import { openWebPage } from '@/lib/legalLinks';
import { useAreas } from '@/lib/regions';
import { usePublicSettings } from '@/lib/settings';
import { supabase } from '@/lib/supabase';
import { useFieldErrors } from '@/lib/form';
import { useTheme } from '@/lib/theme';
import { confirmSignOut } from '@/lib/signOutFlow';
import { useSession } from '@/state/session';

/** M6 + M7. If the app restarted after Google/Apple sign-in, the age gate is asked again before anything is saved. */
export default function CompleteProfileScreen() {
  const { c, minTouchTarget } = useTheme();
  const { session, passedDob, setPassedDob, refreshProfile, signOut } = useSession();
  const { areas, error: areasError } = useAreas();
  const [displayName, setDisplayName] = useState('');
  const [nickname, setNickname] = useState('');
  const [areaId, setAreaId] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(false);
  // Phase 7 Coach v1 (2026-12-21-06 §5): required activity tick at sign-up (text and version from settings).
  const activity = signupActivityNotice(usePublicSettings());
  const [activityTicked, setActivityTicked] = useState(false);
  const { errors, setErrors, clear, edit } = useFieldErrors();
  const [formError, setFormError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [versions, setVersions] = useState<{ terms: string; privacy: string } | null>(null);
  const [versionsError, setVersionsError] = useState(false);
  const [versionsTry, setVersionsTry] = useState(0);

  // B9 (message 2026-12-12-03 §2f): the account records the exact Terms and Privacy versions accepted. If they can't
  // be loaded, nothing is guessed: an error with Try again, and "Create my account" stays blocked.
  useEffect(() => {
    let active = true;
    void supabase
      .from('legal_documents')
      .select('slug, version')
      .in('slug', ['terms', 'privacy'])
      .order('published_at', { ascending: false })
      .then(
        ({ data, error }) => {
          if (!active) return;
          const v = (slug: string) => data?.find((d) => d.slug === slug)?.version;
          const terms = v('terms');
          const privacy = v('privacy');
          if (error || !terms || !privacy) return setVersionsError(true);
          setVersions({ terms, privacy });
        },
        () => active && setVersionsError(true),
      );
    return () => {
      active = false;
    };
  }, [versionsTry]);

  // B3 (message 2026-12-12-03 §2f, LEGAL): show the under-18 notice first, then sign out. Signing out first unmounted
  // this screen before the notice could show. The block is recorded on the phone, so the signed-out first screen
  // keeps showing the notice too.
  // Sign-out starts from an effect, so it runs only after the notice has been drawn (CI showed that calling it right
  // after setBlocked could start sign-out before the notice was on screen).
  async function blockAndSignOut() {
    await recordBlocked();
    setBlocked(true);
  }
  const signedOut = useRef(false);
  useEffect(() => {
    if (!blocked || signedOut.current) return;
    signedOut.current = true;
    void signOut();
  }, [blocked, signOut]);

  if (blocked) {
    return (
      <Screen>
        <AgeBlocked />
      </Screen>
    );
  }

  if (!passedDob) {
    return (
      <Screen>
        <DateOfBirthInput
          onSubmit={async (d, m, y) => {
            const r = await runAgeGate(d, m, y);
            if (r.status === 'allowed') setPassedDob(`${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`);
            else if (r.status === 'blocked') {
              // Delete the just-created auth account server-side, then sign out. Nothing else is stored.
              await supabase.rpc('complete_signup', {
                p_date_of_birth: `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`,
                p_display_name: '-',
                p_nickname: null,
                p_home_region_id: null,
                p_terms_version: '-',
                p_privacy_version: '-',
              });
              await blockAndSignOut();
            } else setFormError('Please enter a valid date of birth.');
          }}
        />
        {formError ? <Notice tone="danger">{formError}</Notice> : null}
      </Screen>
    );
  }

  async function submit() {
    if (!accepted) return setErrors({ accept: 'Please accept the Terms of Use and Privacy Policy to continue.' });
    if (activity && !activityTicked) return setErrors({ activity: 'Please tick the training and Coach notice to continue.' });
    if (!versions) return setFormError(versionsError ? 'Could not load the Terms of Use and Privacy Policy. Tap Try again.' : 'Still loading the Terms of Use and Privacy Policy. Check your connection and try again.');
    const parsed = completeSignupSchema.safeParse({
      dateOfBirth: passedDob,
      displayName,
      nickname: nickname.trim() || undefined,
      homeRegionId: areaId ?? '',
      termsVersion: versions?.terms ?? '',
      privacyVersion: versions?.privacy ?? '',
    });
    if (!parsed.success) {
      return setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.path[0] === 'homeRegionId' ? 'Choose your home area' : i.message])));
    }
    setErrors({});
    setBusy(true);
    const { data, error } = await supabase.rpc('complete_signup', {
      p_date_of_birth: parsed.data.dateOfBirth,
      p_display_name: parsed.data.displayName,
      p_nickname: parsed.data.nickname ?? null,
      p_home_region_id: parsed.data.homeRegionId,
      p_terms_version: parsed.data.termsVersion,
      p_privacy_version: parsed.data.privacyVersion,
    });
    setBusy(false);
    if (error) {
      // FA-07: published while this screen was open: load the new versions; the box has to be ticked again.
      if (/read them again/i.test(error.message)) {
        setVersions(null);
        setAccepted(false);
        setVersionsTry((n) => n + 1);
      }
      return setFormError(friendlyError(error));
    }
    if ((data as { status: string }).status === 'blocked') {
      return blockAndSignOut();
    }
    // Recorded after the account exists. If this fails, the notice is asked again on the next app open.
    if (activity) await acceptActivityNotice(activity.version, session?.user.id).catch(() => undefined);
    setPassedDob(null);
    await refreshProfile();
  }

  return (
    <Screen>
      <T variant="muted">A few details and you&apos;re in.</T>
      {formError ? <Notice tone="danger">{formError}</Notice> : null}
      {areasError ? <Notice tone="danger">Could not load areas. Check your connection.</Notice> : null}
      {versionsError ? (
        <>
          <Notice tone="danger">Could not load the Terms of Use and Privacy Policy. Check your connection.</Notice>
          <Button label="Try again" variant="secondary" onPress={() => {
              setVersionsError(false);
              setVersionsTry((n) => n + 1);
            }} />
        </>
      ) : null}
      <TextField label="Display name" hint="Shown to people you choose to share with." value={displayName} onChangeText={edit('displayName', setDisplayName)} maxLength={50} error={errors.displayName} autoComplete="name" />
      <TextField label="Nickname (optional)" hint="Used on community boards if you prefer not to show your name." value={nickname} onChangeText={edit('nickname', setNickname)} maxLength={30} error={errors.nickname} autoCapitalize="none" />
      {areas ? <AreaPicker areas={areas} value={areaId} onChange={edit('homeRegionId', setAreaId)} error={errors.homeRegionId} /> : null}
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: accepted }}
        accessibilityLabel="I accept the Terms of Use and Privacy Policy"
        onPress={() => {
          setAccepted((v) => !v);
          clear('accept');
        }}
        style={{ flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: minTouchTarget }}
      >
        <View style={{ width: 24, height: 24, borderRadius: 4, borderWidth: 2, borderColor: c.leaf, backgroundColor: accepted ? c.leaf : 'transparent' }} />
        <T style={{ flex: 1 }}>I accept the Terms of Use and Privacy Policy</T>
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 16 }}>
        <T style={{ color: c.leaf, textDecorationLine: 'underline' }} accessibilityRole="link" onPress={() => void openWebPage('/legal/terms')}>
          Read the Terms
        </T>
        <T style={{ color: c.leaf, textDecorationLine: 'underline' }} accessibilityRole="link" onPress={() => void openWebPage('/legal/privacy')}>
          Read the Privacy Policy
        </T>
      </View>
      {errors.accept ? <T style={{ color: c.danger }}>{errors.accept}</T> : null}
      {activity ? (
        <Pressable
          testID="signup-activity-tick"
          accessibilityRole="checkbox"
          accessibilityState={{ checked: activityTicked }}
          accessibilityLabel={activity.notice.tick}
          onPress={() => {
            setActivityTicked((v) => !v);
            clear('activity');
          }}
          style={{ flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: minTouchTarget }}
        >
          <View style={{ width: 24, height: 24, borderRadius: 4, borderWidth: 2, borderColor: c.leaf, backgroundColor: activityTicked ? c.leaf : 'transparent' }} />
          <T style={{ flex: 1 }}>{activity.notice.tick}</T>
        </Pressable>
      ) : null}
      {errors.activity ? <T style={{ color: c.danger }}>{errors.activity}</T> : null}
      <Button label="Create my account" busy={busy} disabled={!versions} onPress={() => void submit()} />
      <Button label="Cancel and sign out" variant="secondary" onPress={() => void confirmSignOut(signOut)} />
    </Screen>
  );
}
