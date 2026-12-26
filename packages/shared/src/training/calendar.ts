import { z } from 'zod';

const localDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Port_of_Spain', year: 'numeric', month: '2-digit', day: '2-digit',
});

// Use integer civil days for arithmetic, never the device's local midnight.
export const day = z.union([z.iso.date(), z.iso.datetime({ offset: true })])
  .refine(value => Number.isFinite(Date.parse(value)))
  .transform(value => {
    const date = value.includes('T') ? localDate.format(new Date(value)) : value;
    return Date.parse(date) / 86400000;
  });
export const dateOf = (d: number) => new Date(d * 86400000).toISOString().slice(0, 10);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** A date in words, as race plans and their messages write it: 11 January 2027. */
export const longDate = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
/** A typed date ("11 January 2027", "11 Jan 2027" or 2027-01-11) as YYYY-MM-DD, or null. */
export function typedDate(text: string): string | null {
  const t = text.trim();
  const words = /^(\d{1,2})\s+([a-z]{3,9})\.?,?\s+(\d{4})$/i.exec(t);
  const month = words ? MONTHS.findIndex((m) => m.toLowerCase().startsWith(words[2]!.toLowerCase())) + 1 : 0;
  const iso = words && month ? `${words[3]}-${String(month).padStart(2, '0')}-${words[1]!.padStart(2, '0')}` : t;
  return z.iso.date().safeParse(iso).success ? iso : null;
}
export const raceKm = z.union([z.literal(5), z.literal(10), z.literal(21.1)]);
