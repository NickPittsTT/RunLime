// Phase 4 (GPS check-in + venue search) and Phase 5 (run tracking) helpers shared by app, website and tests.

/** Great-circle distance in metres (same formula as public.distance_m in the database). */
export function distanceM(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const r = (d: number) => (d * Math.PI) / 180;
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lng2 - lng1) / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(a)));
}

// ---------------------------------------------------------------------------
// Venue search (Nominatim). OSMF usage policy: an identifying User-Agent, at most 1 request per second for the whole
// app, no type-ahead (a Search button only), cache results, show "© OpenStreetMap contributors".
// ---------------------------------------------------------------------------
export type GeocodePrecision = 'exact' | 'street' | 'town';
export interface GeocodeResult {
  label: string;
  lat: number;
  lng: number;
  precision: GeocodePrecision;
}

export const NOMINATIM_ATTRIBUTION = 'Search by Nominatim · © OpenStreetMap contributors';

/** Search URL for the public Nominatim server, limited to the race's country. */
export function nominatimSearchUrl(query: string, countryCode = 'tt', base = 'https://nominatim.openstreetmap.org'): string {
  const q = new URLSearchParams({ q: query.trim(), format: 'jsonv2', countrycodes: countryCode.toLowerCase(), limit: '5', addressdetails: '0' });
  return `${base}/search?${q.toString()}`;
}

const STREET = new Set(['road', 'street', 'highway', 'residential', 'primary', 'secondary', 'tertiary', 'trunk', 'unclassified', 'service', 'pedestrian', 'footway', 'path', 'track']);
const TOWN = new Set(['city', 'town', 'village', 'hamlet', 'suburb', 'neighbourhood', 'quarter', 'borough', 'municipality', 'county', 'state', 'region', 'country', 'island', 'administrative', 'locality', 'district']);

/** How precise a Nominatim hit is: a place (exact), a street, or only a town/area (forces manual pin placement). */
export function precisionOf(hit: { addresstype?: string; type?: string; category?: string; class?: string }): GeocodePrecision {
  const kinds = [hit.addresstype, hit.type].filter(Boolean).map((k) => String(k).toLowerCase());
  if (kinds.some((k) => TOWN.has(k)) || (hit.category ?? hit.class) === 'boundary' || (hit.category ?? hit.class) === 'place') return 'town';
  if (kinds.some((k) => STREET.has(k)) || (hit.category ?? hit.class) === 'highway') return 'street';
  return 'exact';
}

/** Parses Nominatim jsonv2 search results (invalid entries dropped). */
export function parseNominatim(json: unknown): GeocodeResult[] {
  if (!Array.isArray(json)) return [];
  return json.slice(0, 5).flatMap((h) => {
    const lat = Number(h?.lat);
    const lng = Number(h?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || typeof h?.display_name !== 'string') return [];
    return [{ label: h.display_name.slice(0, 200), lat, lng, precision: precisionOf(h) }];
  });
}

export const PRECISION_LABEL: Record<GeocodePrecision, string> = {
  exact: 'Exact place',
  street: 'Street only: move the pin to the start line',
  town: 'Town only: place the pin yourself',
};

/** True when the pin is further than the warning distance from what the venue search found. */
export function pinFarFromAddress(pin: { lat: number; lng: number }, found: { lat: number; lng: number }, warnM = 1000): boolean {
  return distanceM(pin.lat, pin.lng, found.lat, found.lng) > warnM;
}

/**
 * Keyless Google Maps link (owner decision, 31 Oct 2026: no satellite layer in the pilot; this link instead).
 * Google "Maps URLs" open Google Maps in a new tab or the Maps app and need no API key or account. The map is
 * centred on the pin with the satellite basemap. Only the pin's coordinates go to Google, and only when the
 * organiser or admin taps the link.
 */
export function googleSatelliteUrl(lat: number, lng: number, zoom = 19): string {
  const c = `${lat.toFixed(6)},${lng.toFixed(6)}`;
  return `https://www.google.com/maps/@?api=1&map_action=map&center=${encodeURIComponent(c)}&zoom=${zoom}&basemap=satellite`;
}
export const GOOGLE_SATELLITE_LINK_LABEL = 'Open in Google Maps (satellite)';

// ---------------------------------------------------------------------------
// "Where am I" on the Emergency screen (21-12). One Nominatim request when the person opens the screen while online.
// ---------------------------------------------------------------------------
export function nominatimReverseUrl(lat: number, lng: number, base = 'https://nominatim.openstreetmap.org'): string {
  const q = new URLSearchParams({ lat: lat.toFixed(5), lon: lng.toFixed(5), format: 'jsonv2', zoom: '18', addressdetails: '0', 'accept-language': 'en' });
  return `${base}/reverse?${q.toString()}`;
}

/** Address or landmark near a point, without the country and postcode at the end; null when there is none. */
export function parseNominatimReverse(json: unknown): string | null {
  const name = (json as { display_name?: unknown } | null)?.display_name;
  if (typeof name !== 'string') return null;
  const parts = name.split(',').map((p) => p.trim()).filter((p) => p && !/^\d{5,6}$/.test(p) && p !== 'Trinidad and Tobago');
  return parts.length ? parts.slice(0, 5).join(', ').slice(0, 160) : null;
}

/** Licence credit wherever an address from OpenStreetMap is shown (also in EmergencyActivity.kt). */
export const OSM_CREDIT = '© OpenStreetMap contributors';

/** FA-04: a position older than this is "last known", never "I am here". */
export const OLD_PLACE_MS = 2 * 60_000;
/** An address belongs to the spot it was looked up for; further away than this it is only the last known street. */
export const SAME_STREET_M = 100;
export interface WherePlace { lat: number; lng: number; accuracyM: number | null; at: number }
export interface FoundAddress { text: string; lat: number; lng: number; at: number }
export const SAY_THE_STREET = 'Say the street, junction or landmark you can see.';

const clock = (at: number) => new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
export function ago(ms: number): string {
  const min = Math.floor(Math.max(0, ms) / 60_000);
  return min < 1 ? 'less than a minute ago' : min < 60 ? `${min} min ago` : `${Math.floor(min / 60)} h ${min % 60} min ago`;
}
const within = (p: WherePlace) => (p.accuracyM ? `within about ${Math.max(5, Math.round(p.accuracyM / 5) * 5)} m` : null);
export const mapLink = (p: { lat: number; lng: number }) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.lat.toFixed(5)},${p.lng.toFixed(5)}`)}`;

/**
 * FA-04, owner 22 and 23 Dec 2026: the street leads, and only while it belongs to this position. Coordinates are never
 * written out (people and dispatchers here do not use them); they are only inside the map link. `lead` is the large line,
 * `last` an older street, `detail` the time and accuracy. EmergencyActivity.kt follows the same rules.
 */
export function describeWhere(p: WherePlace, found: FoundAddress | null, now: number) {
  const age = now - p.at;
  const old = age > OLD_PLACE_MS;
  const street = found && distanceM(found.lat, found.lng, p.lat, p.lng) <= SAME_STREET_M ? found.text : null;
  return {
    old,
    street,
    lead: !street ? SAY_THE_STREET : old ? `Last known place, ${ago(age)}: near ${street}` : `Near ${street}`,
    last: found && !street ? `Last known street, ${ago(now - found.at)}: ${found.text}` : null,
    detail: [old ? `Old position, from ${clock(p.at)} (${ago(age)})` : `Position at ${clock(p.at)}`, within(p)].filter(Boolean).join(' · '),
  };
}

/** The text for a message: street, time and accuracy in words, the coordinates only inside the map link. */
export function locationMessage(p: WherePlace, found: FoundAddress | null, now: number): string {
  const w = describeWhere(p, found, now);
  const when = [clock(p.at), within(p)].filter(Boolean).join(', ');
  const words = w.street
    ? (w.old ? `My last known place, ${ago(now - p.at)} (${when}), is near ${w.street}.` : `I am near ${w.street} (${when}).`)
    : `I could not get the street name. The map shows ${w.old ? `my last known place, ${ago(now - p.at)}` : 'where I am'} (${when}).${w.last ? ` ${w.last}.` : ''}`;
  return `Emergency. ${words}\nMap: ${mapLink(p)}`;
}

/** The message for a saved contact, or for one follower message: where the person is, or that it is not known yet. */
export const contactMessage = (p: WherePlace | null, found: FoundAddress | null, now: number): string =>
  p ? locationMessage(p, found, now) : 'Emergency. I need help. My position is not known yet.';

/**
 * WhatsApp needs a full international number, digits only. Seven digits are a Trinidad and Tobago number (868), ten a
 * number in the +1 area. Anything else without + or 00 is not guessed: null, and the person uses SMS.
 */
export function whatsappNumber(phone: string): string | null {
  let d = phone.replace(/\D/g, '');
  let international = phone.trim().startsWith('+');
  const prefix = international ? null : /^(011|00)(?=[1-9])/.exec(d);
  if (prefix) {
    d = d.slice(prefix[0].length);
    international = true;
  }
  if (!international) {
    if (d.length === 7) d = `1868${d}`;
    else if (d.length === 10 && !d.startsWith('0')) d = `1${d}`;
    else if (!(d.length === 11 && d.startsWith('1'))) return null;
  }
  return d.length >= 8 && d.length <= 15 ? d : null;
}
/** Opens WhatsApp on that person with the message typed; the runner presses send. Null when the number can't be used. */
export const whatsappLink = (phone: string, text: string): string | null => {
  const n = whatsappNumber(phone);
  return n ? `whatsapp://send?phone=${n}&text=${encodeURIComponent(text)}` : null;
};
/** Opens the phone's own messages on that number with the message typed. SMS works without mobile data. */
export const smsLink = (phone: string, text: string, os: string): string =>
  `sms:${phone.trim().startsWith('+') ? '+' : ''}${phone.replace(/\D/g, '')}${os === 'ios' ? '&' : '?'}body=${encodeURIComponent(text)}`;

/** MR7-11: one message with where the person is (readable by anyone) and the live link (chosen followers only). */
export function emergencyShareMessage(p: WherePlace | null, found: FoundAddress | null, now: number, link: string): string {
  return `${contactMessage(p, found, now)}\n\nFollow my live position in RunLime (only the followers I chose can open it): ${link}`;
}

// ---------------------------------------------------------------------------
// The emergency link (build 11, item 9; docs/phase-7/EMERGENCY-LINK.md)
// ---------------------------------------------------------------------------
/** What follows # is never sent to the website, so the link is in no server log and no referrer. */
export const emergencyLink = (siteUrl: string, token: string): string => `${siteUrl.replace(/\/+$/, '')}/where#${token}`;
/** The token in the address of the page, or null. */
export const emergencyToken = (hash: string): string | null => /^#?([0-9a-f]{64})$/.exec(hash)?.[1] ?? null;
/** The link in a message, under the place typed in. */
export const withEmergencyLink = (message: string, link: string): string => `${message}\n\nSee where I am now, in any browser (no app or account needed): ${link}`;

/** The answer of read_emergency_link. */
export type EmergencyLinkView =
  | { state: 'on'; lat: number | null; lng: number | null; accuracy: number | null; at: string | null; street: string | null; street_at: string | null; until: string }
  | { state: 'ended'; street: string; street_at: string; until: string };

/**
 * What the web page says. The same rules as the Emergency screen (FA-04): the street leads and only when it belongs to
 * the position shown; an old position says so; coordinates only inside the map link.
 */
export function describeLink(v: EmergencyLinkView, now: number): { lead: string; old: boolean; lines: string[]; map: string | null } {
  if (v.state === 'ended') {
    return { lead: `Last known street: ${v.street}`, old: true, lines: [`At ${clock(Date.parse(v.street_at))} (${ago(now - Date.parse(v.street_at))}).`, `This link has ended and shows no position any more. The street is removed at ${clock(Date.parse(v.until))}.`], map: null };
  }
  if (v.lat === null || v.lng === null || !v.at) return { lead: 'Waiting for the first position…', old: false, lines: ['The phone has not sent a position yet. This page updates by itself.'], map: null };
  const at = Date.parse(v.at);
  const p = { lat: v.lat, lng: v.lng, accuracyM: v.accuracy, at };
  const age = now - at;
  const old = age > OLD_PLACE_MS;
  const here = v.street && v.street_at === v.at ? v.street : null;
  return {
    old,
    lead: here ? (old ? `Last known place: near ${here}` : `Near ${here}`) : old ? 'Last known place: see the map' : 'Open the map to see the place',
    lines: [
      ...(v.street && !here && v.street_at ? [`Last known street, ${ago(now - Date.parse(v.street_at))}: ${v.street}`] : []),
      [`Position at ${clock(at)} (${ago(age)})`, within(p)].filter(Boolean).join(', ') + '.',
      ...(old ? ['The phone has not sent a newer position. It may have no signal or no power.'] : []),
    ],
    map: mapLink(p),
  };
}
