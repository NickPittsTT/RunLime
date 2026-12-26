import type { ExpoConfig } from 'expo/config';
// eslint-disable-next-line @typescript-eslint/no-require-imports -- plain JS so it also runs before TypeScript tooling
const { assertPublicEnv } = require('./build-guards/publicEnv');

// Never compile a secret into the app (incident review 31 Oct 2026).
assertPublicEnv();

/**
 * Bundle identifiers are DEVELOPMENT values until the owner confirms the RunLime name is available
 * on both stores, domains and trademark registers (Phase 8 fixes the store IDs).
 */
const APP_ENV = process.env.APP_ENV ?? 'development';
/** Existing Expo project (owner-created on expo.dev). Not a secret. */
const EAS_PROJECT_ID = 'ca1a5ee2-b15a-488d-b123-8fd075db8be1';
const bundleId = process.env.APP_BUNDLE_ID ?? 'tt.runlime.app.dev';
const webUrl = process.env.EXPO_PUBLIC_WEB_URL ?? 'http://localhost:3000';
/** Android App Links (21-12): shared race links and live-position links (MR7-12) on
 *  the website's own domain open the app. The site proves it at
 *  /.well-known/assetlinks.json. The domain follows EXPO_PUBLIC_WEB_URL, so a new domain needs a new build. */
const linkHost = /^https:\/\/([^/:]+)/.exec(webUrl)?.[1];
const googleIosUrlScheme = process.env.GOOGLE_IOS_URL_SCHEME; // reversed iOS client ID from Google Cloud

const config: ExpoConfig = {
  name: APP_ENV === 'production' ? 'RunLime' : `RunLime (${APP_ENV})`,
  slug: 'runlime',
  scheme: 'runlime',
  version: '0.1.0',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  ios: {
    bundleIdentifier: bundleId,
    supportsTablet: false,
    usesAppleSignIn: true,
    config: { usesNonExemptEncryption: false },
    infoPlist: { ITSAppUsesNonExemptEncryption: false, NSHealthShareUsageDescription: 'Choose whether to read daily steps or workouts, walking and running distance and heart rate for private summaries on this phone.' },
  },
  android: {
    package: bundleId.replace(/-/g, '_'),
    adaptiveIcon: { foregroundImage: './assets/adaptive-icon.png', backgroundColor: '#0B1210' },
    // Push (Phase 3): Firebase config from an EAS file environment variable. Without it the app builds and
    // works; the in-app inbox still works, only phone notifications are unavailable.
    ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}),
    ...(linkHost ? { intentFilters: [{ action: 'VIEW', autoVerify: true, data: ['/e/', '/live/'].map((pathPrefix) => ({ scheme: 'https', host: linkHost, pathPrefix })), category: ['BROWSABLE', 'DEFAULT'] }] } : {}),
    // Phase 2: foreground location for "Near me" only (asked when the user taps it; never sent or stored).
    // Background location and activity recognition arrive in Phase 5 with their own disclosures.
    blockedPermissions: [
      'android.permission.ACCESS_BACKGROUND_LOCATION',
      'android.permission.RECORD_AUDIO',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      // Phase 3 profile photos use Android's system photo picker, which needs no permission (Play photo/video
      // permissions policy): no camera, no media-library access.
      'android.permission.CAMERA',
      'android.permission.READ_MEDIA_IMAGES',
      'android.permission.READ_MEDIA_VIDEO',
      'android.permission.READ_MEDIA_VISUAL_USER_SELECTED',
      // The dev menu overlay needs this in development builds only.
      ...(APP_ENV === 'development' ? [] : ['android.permission.SYSTEM_ALERT_WINDOW']),
    ],
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    'expo-apple-authentication',
    // The splash plugin always references a logo drawable, so it must be given an image (EAS build 98d0e228).
    ['expo-splash-screen', { image: './assets/splash-icon.png', imageWidth: 288, backgroundColor: '#0B1210', resizeMode: 'contain' }],
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'RunLime uses your location while the app is open: to show races near you, to check you in at a race, and to record a run you start (recording continues with the screen locked until you stop the run).',
        locationAlwaysAndWhenInUsePermission: false,
        locationAlwaysPermission: false,
        motionUsagePermission: false,
        // iOS keeps a started run recording with the screen locked through the location background mode (When In
        // Use; Phase 0 design). Android uses a foreground service started from the open app, so "all the time"
        // location (ACCESS_BACKGROUND_LOCATION) is never requested and stays blocked below.
        isIosBackgroundLocationEnabled: true,
        isAndroidBackgroundLocationEnabled: false,
        isAndroidForegroundServiceEnabled: true,
      },
    ],
    ['expo-sensors', { motionPermission: 'RunLime counts your steps during a run you start. You can say no; the run still records.' }],
    'expo-sqlite',
    // White letters on clear: Android draws only the shape of a notice's icon. Without one it fills in the app icon: a blank square (NI-1).
    ['expo-notifications', { icon: './assets/notification-icon.png', color: '#3F7D0F' }],
    ['expo-image-picker', { photosPermission: 'RunLime uses the photo you choose as your profile picture.', cameraPermission: false, microphonePermission: false }],
    '@maplibre/maplibre-react-native',
    ...(googleIosUrlScheme ? [['@react-native-google-signin/google-signin', { iosUrlScheme: googleIosUrlScheme }] as [string, unknown]] : []),
  ],
  experiments: { typedRoutes: true },
  extra: {
    appEnv: APP_ENV,
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
    supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
    webUrl,
    googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    googleIosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
    eas: { projectId: EAS_PROJECT_ID },
  },
};

export default config;
