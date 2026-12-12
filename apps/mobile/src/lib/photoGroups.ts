import { formatEventDate } from '@runlime/shared/events';
import type { PhotoCard } from './photos';

/**
 * Race-centred photos (owner message 2026-12-12-01 §2): photos are grouped by race (each race has one race day), newest
 * group first. Photos posted without a race are grouped by the day they were posted.
 */
export type PhotoGroup = { key: string; eventId: string | null; title: string; date: string; photos: PhotoCard[] };

const FALLBACK_TZ = 'America/Port_of_Spain';

/** The race's date in the race's own time zone, e.g. "Sun, 1 Feb 2027". */
export function raceDay(p: Pick<PhotoCard, 'event_starts_at' | 'event_timezone' | 'created_at'>): string {
  return formatEventDate(p.event_starts_at ?? p.created_at, p.event_timezone ?? FALLBACK_TZ);
}

export function groupPhotosByRace(photos: PhotoCard[]): PhotoGroup[] {
  const groups = new Map<string, PhotoGroup>();
  for (const p of photos) {
    const key = p.event_id ? `race:${p.event_id}` : `day:${raceDay({ created_at: p.created_at })}`;
    let g = groups.get(key);
    if (!g) {
      g = p.event_id
        ? { key, eventId: p.event_id, title: p.event_name ?? 'Race', date: raceDay(p), photos: [] }
        : { key, eventId: null, title: 'Other photos', date: `Posted ${raceDay({ created_at: p.created_at })}`, photos: [] };
      groups.set(key, g);
    }
    g.photos.push(p);
  }
  // Photos arrive newest first, so groups keep the order of their newest photo.
  return [...groups.values()];
}
