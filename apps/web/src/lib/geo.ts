/**
 * Owner test H1 (message 2026-12-20-01 §3): say which of the three browser location errors happened, and how to fix it
 * on an Android phone. Codes from the Geolocation API: 1 permission denied, 2 position unavailable, 3 timeout.
 */
export function locationErrorMessage(code: number | undefined): string {
  if (code === 1)
    return 'Location is blocked for this site. In Chrome on Android: tap the icon left of the web address → Permissions → Location → Allow, then try again. Or place the pin on the map.';
  if (code === 2)
    return 'Your phone could not find its location. Turn on Location in the phone’s quick settings (and Google Location Accuracy), go outside or near a window, then try again. Or place the pin on the map.';
  if (code === 3) return 'Finding your location took too long. Try again outside or near a window, or place the pin on the map.';
  return 'Your location could not be read. Try again, or place the pin on the map.';
}

export const NO_GEOLOCATION = 'This browser cannot share its location. Place the pin on the map instead.';
