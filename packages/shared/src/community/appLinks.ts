// 21-12: the website sends people to the app. Public facts only: the package name and the signing certificate's
// fingerprint are in every APK.

/** Apps allowed to open this website's race links (served at /.well-known/assetlinks.json). The first is the pilot app.
 *  tt.runlime.app.dev: first RunLime's own pilot key (build 10 on, D-14), then the public debug key of builds up to 9.
 *  Remove the public one once the owner's phone has build 10, before any tester installs (SIGNING-KEY-PLAN step 11).
 *  Phase 8: add the store app's package with the Play App Signing fingerprint, then remove this app. */
export const ANDROID_APPS = [
  {
    package: 'tt.runlime.app.dev',
    sha256: [
      '95:E3:92:6F:FE:F4:2A:58:99:B8:9B:15:D9:C4:92:DB:85:02:97:67:57:FE:25:F6:36:17:D9:81:5C:7D:CD:7A',
      'FA:C6:17:45:DC:09:03:78:6F:B9:ED:E6:2A:96:2B:39:9F:73:48:F0:BB:6F:89:9B:83:32:66:75:91:03:3B:9C',
    ],
  },
] as const;

export const assetLinks = () =>
  ANDROID_APPS.map((a) => ({
    relation: ['delegate_permission/common.handle_all_urls'],
    target: { namespace: 'android_app', package_name: a.package, sha256_cert_fingerprints: [...a.sha256] },
  }));

/** Where someone without the app goes: the Play Store once app.store_url is set, otherwise "Join the pilot". */
export function storeUrl(settings: Record<string, unknown>): string | null {
  const v = settings['app.store_url'];
  return typeof v === 'string' && /^https:\/\/play\.google\.com\/store\/apps\/details\?id=[\w.]+(&[\w=&.-]*)?$/.test(v.trim()) ? v.trim() : null;
}

/** Android browsers: opens the app on `path` when it is installed, otherwise goes to `fallback` (an https address). */
export function openAppIntent(path: string, fallback: string): string {
  return `intent://${path.replace(/^\/+/, '')}#Intent;scheme=runlime;package=${ANDROID_APPS[0].package};S.browser_fallback_url=${encodeURIComponent(fallback)};end`;
}

/** The slug in a shared race link (https://site/e/<slug> or runlime://e/<slug>), or null. */
export const raceSlug = (v: unknown): string | null => (typeof v === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(v) && v.length <= 200 ? v : null);

/** The id in a live-position link, or null. */
export const liveId = (v: unknown): string | null => (typeof v === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v) ? v : null);

/** MR7-12: message apps only make web addresses tappable, so a live link is https on the website (it opens the app; the
 *  page itself shows no position). Without a website address (local builds) it stays an app-only link. */
export const liveLink = (siteUrl: string, id: string): string => (/^https:\/\//.test(siteUrl) ? `${siteUrl.replace(/\/+$/, '')}/live/${id}` : `runlime://live/${id}`);

/** Runner actions that live only in the app (website race page). */
export const APP_ACTIONS = ['Say you’re going', 'Check in on race day', 'See and share race photos', 'Get a training plan', 'Follow other runners', 'Join the race chat'] as const;
