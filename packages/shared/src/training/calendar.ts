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
export const raceKm = z.union([z.literal(5), z.literal(10), z.literal(21.1)]);
