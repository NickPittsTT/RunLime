import { describe, expect, it } from 'vitest';
import { ANDROID_APPS, APP_ACTIONS, assetLinks, openAppIntent, raceSlug, storeUrl } from '../src/community';

describe('the website sends people to the app (21-12)', () => {
  it('assetlinks names the app and its certificate', () => {
    expect(assetLinks()[0]).toEqual({ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: 'tt.runlime.app.dev', sha256_cert_fingerprints: [ANDROID_APPS[0].sha256] } });
    for (const a of ANDROID_APPS) expect(a.sha256).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
  });
  it('the store link is used only when it is a Play Store address', () => {
    const play = 'https://play.google.com/store/apps/details?id=tt.runlime.app';
    expect(storeUrl({ 'app.store_url': ` ${play} ` })).toBe(play);
    for (const v of ['', null, undefined, 'https://evil.example/store', 'http://play.google.com/store/apps/details?id=x', `${play}\n<script>`]) expect(storeUrl({ 'app.store_url': v })).toBeNull();
  });
  it('the Android address opens the app on the race and falls back to an encoded https page', () => {
    expect(openAppIntent('/e/savannah-5k', 'https://site.example/get-app?a=1;b')).toBe(
      'intent://e/savannah-5k#Intent;scheme=runlime;package=tt.runlime.app.dev;S.browser_fallback_url=https%3A%2F%2Fsite.example%2Fget-app%3Fa%3D1%3Bb;end',
    );
  });
  it('only a real slug is looked up', () => {
    expect(raceSlug('savannah-5k-2027')).toBe('savannah-5k-2027');
    for (const v of [undefined, ['a'], '', 'A B', '../x', 'a--b', '-a', 'a'.repeat(201)]) expect(raceSlug(v)).toBeNull();
  });
  it('covers the runner actions the owner listed ("This is me" sits beside the results)', () => {
    expect(APP_ACTIONS.join(' ')).toMatch(/going.*Check in.*photos.*training plan.*Follow.*chat/);
  });
});
