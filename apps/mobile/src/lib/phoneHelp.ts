import { Platform } from 'react-native';

/**
 * How to keep RunLime going in the background (owner, 25 Dec 2026: fixes are for every phone). The standard Android step
 * comes first on every phone. Under it, only for the make of the phone in the person's hand, that maker's own extra step, and
 * only where the maker's own help pages describe it. Any other make gets the standard step alone.
 *
 * Checked 25 Dec 2026, through search extracts of the makers' own pages (their sites could not be opened from where this was
 * written): Samsung ANS10003442; Xiaomi KA-497677 (REDMI 13C), KA-507611 (Xiaomi 14T Pro), KA-538010 (Xiaomi 15); Huawei
 * en-us00420068; HONOR en-us00685514 and en-us00428704; realme doc 2083586; Motorola moto g06 "Allow apps to run in
 * background". No page of their own found for OPPO, OnePlus, vivo, TECNO, Infinix and itel.
 */
const STANDARD = 'Tap “Open RunLime’s phone settings”, then Battery (or App battery usage), and choose Unrestricted, or allow background use. The words differ a little from phone to phone.';
const APP_LAUNCH = 'in Settings, search for App launch, turn off “Manage automatically” for RunLime, then turn on Auto-launch and Run in background.';
const MAKERS: { make: RegExp; name: string; step: string }[] = [
  { make: /samsung/, name: 'Samsung', step: 'in Settings › Battery › Background usage limits, open “Never sleeping apps” (or “Never auto sleeping apps”) and add RunLime. On some models Battery is under Battery and device care.' },
  { make: /xiaomi|redmi|poco/, name: 'Xiaomi, Redmi and POCO', step: 'in Settings › Apps › Permissions › Background autostart, turn RunLime on, and in Settings › Battery, tap RunLime and choose “No restrictions”.' },
  { make: /honor/, name: 'HONOR', step: APP_LAUNCH },
  { make: /huawei/, name: 'Huawei', step: APP_LAUNCH },
  { make: /realme/, name: 'realme', step: 'in RunLime’s phone settings, open Battery usage and turn on “Allow background activity” and “Allow auto launch”.' },
  { make: /motorola/, name: 'Motorola', step: 'if your phone has Settings › Battery › Manage background apps, choose “Always allow” for RunLime there.' },
];

/** The help for this phone; '' where it does not apply (not Android). */
export function backgroundHelp(): string {
  if (Platform.OS !== 'android') return '';
  const c = ((Platform as { constants?: unknown }).constants ?? {}) as { Brand?: unknown; Manufacturer?: unknown };
  const phone = [c.Brand, c.Manufacturer].filter((x) => typeof x === 'string').join(' ').toLowerCase();
  const maker = MAKERS.find((m) => m.make.test(phone));
  return maker ? `${STANDARD} On ${maker.name} phones also: ${maker.step}` : STANDARD;
}
