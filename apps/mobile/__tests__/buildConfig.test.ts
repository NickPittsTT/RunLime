/**
 * Guards the Android/iOS release build: Babel resolves presets relative to apps/mobile, and pnpm does not
 * expose transitive packages there. A preset that is only a dependency of `expo` bundles locally but fails
 * on EAS ("Cannot find module 'babel-preset-expo'", build 2827c6eb, 2026-10-15).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

describe('mobile build configuration', () => {
  const appDir = path.resolve(__dirname, '..');

  it('every Babel preset in babel.config.js is a direct, resolvable dependency of apps/mobile', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const factory = require('../babel.config.js') as (api: { cache: (v: boolean) => void }) => { presets?: (string | [string, unknown])[] };
    const config = factory({ cache: () => undefined });
    const pkg = require('../package.json') as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
    const declared = { ...pkg.dependencies, ...pkg.devDependencies };
    for (const preset of config.presets ?? []) {
      const name = Array.isArray(preset) ? preset[0] : preset;
      expect(declared).toHaveProperty([name]);
      expect(() => require.resolve(name, { paths: [appDir] })).not.toThrow();
    }
  });

  it('the splash screen and app icons point at image files that exist (EAS build 98d0e228: splashscreen_logo not found)', () => {
    process.env.APP_ENV = 'staging';
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const config = (require('../app.config') as { default: import('expo/config').ExpoConfig }).default;
    const splash = (config.plugins ?? []).find((p) => Array.isArray(p) && p[0] === 'expo-splash-screen') as [string, { image?: string }] | undefined;
    const images = [config.icon, config.android?.adaptiveIcon?.foregroundImage, splash?.[1].image];
    for (const img of images) {
      expect(typeof img).toBe('string');
      expect(fs.existsSync(path.resolve(appDir, img as string))).toBe(true);
    }
  });

  it('NI-1: notices have their own icon, exactly the file that the owner chose, on the green #3F7D0F', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const config = (require('../app.config') as { default: import('expo/config').ExpoConfig }).default;
    const notices = (config.plugins ?? []).find((p) => Array.isArray(p) && p[0] === 'expo-notifications') as [string, { icon?: string; color?: string }] | undefined;
    expect(notices?.[1]).toEqual({ icon: './assets/notification-icon.png', color: '#3F7D0F' });
    const file = fs.readFileSync(path.resolve(appDir, notices![1].icon!));
    expect(crypto.createHash('sha256').update(file).digest('hex')).toBe('bbaff706865b0b013a9419a5790a7e20c2582bb8774365928e5bd531367ccaab');
  });

  it('App Links (21-12): race links and live-position links on the website\'s own https domain open the app, and nothing else on it does', () => {
    const load = (url: string | undefined) => {
      if (url) process.env.EXPO_PUBLIC_WEB_URL = url;
      else delete process.env.EXPO_PUBLIC_WEB_URL;
      let config: import('expo/config').ExpoConfig | undefined;
      jest.isolateModules(() => {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        config = (require('../app.config') as { default: import('expo/config').ExpoConfig }).default;
      });
      return config!.android?.intentFilters;
    };
    const before = process.env.EXPO_PUBLIC_WEB_URL;
    expect(load('https://runlime.example')).toEqual([{ action: 'VIEW', autoVerify: true, data: ['/e/', '/live/'].map((pathPrefix) => ({ scheme: 'https', host: 'runlime.example', pathPrefix })), category: ['BROWSABLE', 'DEFAULT'] }]);
    expect(load(undefined)).toBeUndefined(); // http://localhost: no App Links in a local build
    if (before) process.env.EXPO_PUBLIC_WEB_URL = before;
  });
});
