/** Owner, 25 Dec 2026: battery help for the make of the phone in the person's hand, plain Android wording for any other. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Platform } from 'react-native';
import { backgroundHelp } from '@/lib/phoneHelp';
import { stoppedHelp } from '@/lib/stepSensor';

const was = { os: Object.getOwnPropertyDescriptor(Platform, 'OS')!, constants: Object.getOwnPropertyDescriptor(Platform, 'constants')! };
const phone = (Brand: unknown, Manufacturer: unknown = Brand, OS = 'android') => {
  Object.defineProperty(Platform, 'OS', { value: OS, configurable: true });
  Object.defineProperty(Platform, 'constants', { value: { Brand, Manufacturer }, configurable: true });
};
afterAll(() => {
  Object.defineProperty(Platform, 'OS', was.os);
  Object.defineProperty(Platform, 'constants', was.constants);
});
const MAKER_WORDS = /Samsung|sleeping|Xiaomi|autostart|HONOR|Huawei|App launch|realme|Motorola/i;

it.each([
  ['samsung', 'samsung', /On Samsung phones also: .*Background usage limits.*Never sleeping apps/],
  ['Redmi', 'Xiaomi', /On Xiaomi, Redmi and POCO phones also: .*Apps › Permissions › Background autostart.*No restrictions/],
  ['POCO', 'Xiaomi', /Background autostart/],
  ['HONOR', 'HUAWEI', /On HONOR phones also: .*App launch.*Manage automatically/],
  ['HUAWEI', 'HUAWEI', /On Huawei phones also: .*Run in background/],
  ['realme', 'realme', /On realme phones also: .*Allow auto launch/],
  ['motorola', 'motorola', /On Motorola phones also: .*Manage background apps/],
])('%s: the standard step first, then only its own maker step', (brand, maker, extra) => {
  phone(brand, maker);
  const help = backgroundHelp();
  expect(help).toMatch(/^Tap “Open RunLime’s phone settings”.*Unrestricted/);
  expect(help).toMatch(extra);
  expect(help.match(/ phones also: /g)).toHaveLength(1);
  expect(stoppedHelp()).toContain(help);
});
it.each([['google', 'Google'], ['OPPO', 'OPPO'], ['OnePlus', 'OnePlus'], ['vivo', 'vivo'], ['TECNO', 'TECNO'], ['Infinix', 'INFINIX'], [undefined, undefined]])('%s: the standard Android step alone', (brand, maker) => {
  phone(brand, maker);
  expect(backgroundHelp()).toMatch(/Unrestricted, or allow background use/);
  expect(stoppedHelp()).not.toMatch(MAKER_WORDS);
});
it('nothing on an iPhone', () => {
  phone(undefined, undefined, 'ios');
  expect(backgroundHelp()).toBe('');
});
it('no other file names a phone maker’s steps', () => {
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : /\.tsx?$/.test(f.name) ? [join(dir, f.name)] : []));
  const code = (f: string) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  const all = [join(__dirname, '../src'), join(__dirname, '../app')].flatMap(files).filter((f) => !f.endsWith('phoneHelp.ts'));
  expect(all.filter((f) => /xiaomi|redmi|hyperos|autostart|samsung/i.test(code(f)))).toEqual([]);
});
