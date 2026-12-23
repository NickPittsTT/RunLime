import { deadline } from './deadline';
import { nominatimReverseUrl, parseNominatimReverse } from '@runlime/shared/location';

/** Address or landmark near a point, or null (offline, slow or nothing near). Only the position goes to OpenStreetMap. */
export async function nearbyAddress(p: { lat: number; lng: number }): Promise<string | null> {
  const stop = new AbortController();
  const done = deadline(8000, () => stop.abort());
  try {
    const r = await fetch(nominatimReverseUrl(p.lat, p.lng), { signal: stop.signal, headers: { Accept: 'application/json', 'User-Agent': 'RunLime-app' } });
    return r.ok ? parseNominatimReverse(await r.json()) : null;
  } catch {
    return null;
  } finally {
    done();
  }
}
