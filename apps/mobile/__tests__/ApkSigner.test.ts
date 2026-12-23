/**
 * MR7-14 / D-14: installable APKs are signed with RunLime's own key, never again with the public debug key.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ANDROID_APPS } from '@runlime/shared/community';

const root = join(__dirname, '../../..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');
const script = join(root, 'scripts/check-apk-signer.sh');
const pilot: string = ANDROID_APPS[0].sha256[0];
const publicKey = /^PUBLIC_SHA256=(\S+)$/m.exec(read('scripts/check-apk-signer.sh'))![1]!;

/** Runs the real script with a stand-in apksigner that prints these certificates. */
function check(sha256: string[], valid = true) {
  const home = mkdtempSync(join(tmpdir(), 'signer-'));
  mkdirSync(join(home, 'build-tools/36.0.0'), { recursive: true });
  const lines = sha256.map((s, i) => `echo "Signer #${i + 1} certificate SHA-256 digest: ${s.replace(/:/g, '').toLowerCase()}"`);
  writeFileSync(join(home, 'build-tools/36.0.0/apksigner'), `#!/bin/sh\n${lines.join('\n')}\nexit ${valid ? 0 : 1}\n`, { mode: 0o755 });
  return spawnSync('bash', [script, 'app.apk'], { env: { ...process.env, ANDROID_HOME: home }, encoding: 'utf8' });
}

it('the build check accepts only the pilot key, the only one the website lists (Q10)', () => {
  expect(ANDROID_APPS.flatMap((a) => [...a.sha256])).toEqual([pilot]);
  expect(publicKey).toMatch(/^FA:C6:17:45:/);
  expect(check([pilot]).status).toBe(0);
  const bad = check([publicKey]);
  expect(bad.status).toBe(3);
  expect(bad.stdout).toContain('PUBLIC debug key');
  expect(check(['AB:'.repeat(31) + 'AB']).status).toBe(1); // any other key
  expect(check([pilot, publicKey]).status).toBe(3); // signed with both
  expect(check([]).status).toBe(1); // nothing readable
  expect(check([pilot], false).status).toBe(1); // signature not valid
});

it('no build profile falls back to the public key, and both build workflows run the check', () => {
  expect(read('apps/mobile/eas.json')).not.toContain('withoutCredentials');
  for (const w of ['mobile-dev-build', 'mobile-build-logs']) expect(read(`.github/workflows/${w}.yml`)).toContain('check-apk-signer.sh');
});
