import { describe, expect, it } from 'vitest';
import { calendarEntry, raceIcs } from '../src/events';

// IR-05 (independent review, owner message 2026-12-21-15): a postponed race without a new date is never exported as
// confirmed; both clients hide "Add to calendar" for it and the direct .ics says TENTATIVE.
const race = { id: 'e1', name: 'Savannah 5K', venue_name: 'Queen’s Park Savannah', registration_url: null };
const now = new Date('2026-12-21T12:00:00Z');

describe('IR-05: races in calendars, all five states', () => {
  it('published: button, CONFIRMED on its date', () => {
    const e = { ...race, status: 'published', starts_at: '2027-01-10T10:00:00Z', original_starts_at: null };
    expect(calendarEntry(e)).toEqual({ button: true, status: 'CONFIRMED', note: null });
    const ics = raceIcs(e, now);
    expect(ics).toContain('STATUS:CONFIRMED');
    expect(ics).toContain('DTSTART:20270110T100000Z');
    expect(ics).not.toContain('DESCRIPTION');
  });
  it('postponed without a new date: no button; .ics TENTATIVE "Postponed: new date to be confirmed"', () => {
    const e = { ...race, status: 'postponed', starts_at: '2027-01-10T10:00:00Z', original_starts_at: null };
    expect(calendarEntry(e).button).toBe(false);
    const ics = raceIcs(e, now);
    expect(ics).toContain('STATUS:TENTATIVE');
    expect(ics).not.toContain('STATUS:CONFIRMED');
    expect(ics).toContain('DESCRIPTION:Postponed: new date to be confirmed');
    expect(ics).toContain('SUMMARY:Savannah 5K (postponed)');
  });
  it('rescheduled (postponed with a new date): button, CONFIRMED on the new date', () => {
    const e = { ...race, status: 'postponed', starts_at: '2027-02-14T10:00:00Z', original_starts_at: '2027-01-10T10:00:00Z' };
    expect(calendarEntry(e)).toEqual({ button: true, status: 'CONFIRMED', note: null });
    const ics = raceIcs(e, now);
    expect(ics).toContain('DTSTART:20270214T100000Z');
    expect(ics).toContain('STATUS:CONFIRMED');
  });
  it('restored (published again): button, CONFIRMED', () => {
    const e = { ...race, status: 'published', starts_at: '2027-01-10T10:00:00Z', original_starts_at: null };
    expect(raceIcs(e, now)).toContain('STATUS:CONFIRMED');
    expect(calendarEntry(e).button).toBe(true);
  });
  it('cancelled: unchanged (button kept, STATUS:CANCELLED)', () => {
    const e = { ...race, status: 'cancelled', starts_at: '2027-01-10T10:00:00Z', original_starts_at: null };
    expect(calendarEntry(e)).toEqual({ button: true, status: 'CANCELLED', note: null });
    expect(raceIcs(e, now)).toContain('STATUS:CANCELLED');
  });
  it('lines end in CRLF and the file is well formed', () => {
    const ics = raceIcs({ ...race, status: 'published', starts_at: '2027-01-10T10:00:00Z' }, now);
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain('DTSTAMP:20261221T120000Z');
  });
});
