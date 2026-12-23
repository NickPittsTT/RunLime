import { describe, expect, it } from 'vitest';
import { ANDROID_APPS, APP_ACTIONS, assetLinks, liveId, liveLink, openAppIntent, raceSlug, storeUrl } from '../src/community';

describe('the website sends people to the app (21-12)', () => {
  it('assetlinks names the app with its own key only; the old public key is gone (Q10, SIGNING-KEY-PLAN step 11)', () => {
    expect(assetLinks()[0]).toEqual({ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: 'tt.runlime.app.dev', sha256_cert_fingerprints: [expect.stringMatching(/^95:E3:92:6F:.*:CD:7A$/)] } });
    expect(JSON.stringify(assetLinks())).not.toContain('FA:C6:17:45');
    for (const f of ANDROID_APPS.flatMap((a) => a.sha256)) expect(f).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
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

describe('live-position links (MR7-12)', () => {
  const id = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
  it('are https on the website, and app-only without one', () => {
    expect(liveLink('https://run.example/', id)).toBe(`https://run.example/live/${id}`);
    expect(liveLink('http://localhost:3000', id)).toBe(`runlime://live/${id}`);
  });
  it('accept only a complete id', () => {
    expect(liveId(id)).toBe(id);
    for (const v of [undefined, [id], '', id.slice(1), `${id}/x`, 'latest']) expect(liveId(v)).toBeNull();
  });
});
