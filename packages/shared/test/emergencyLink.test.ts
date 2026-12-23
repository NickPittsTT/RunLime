import { describe, expect, it } from 'vitest';
import { describeLink, emergencyLink, emergencyToken, withEmergencyLink } from '../src/location';

const token = 'ab'.repeat(32);
const NOW = Date.parse('2026-12-23T12:00:00Z');
const iso = (minAgo: number) => new Date(NOW - minAgo * 60_000).toISOString();
const on = { state: 'on' as const, lat: 10.66, lng: -61.51, accuracy: 12, at: iso(0), street: 'Maraval Road', street_at: iso(0), until: iso(-300) };
const text = (d: ReturnType<typeof describeLink>) => [d.lead, ...d.lines].join(' ');

describe('emergency link', () => {
  it('the secret stands after #, which browsers never send to the website', () => {
    const url = new URL(emergencyLink('https://runlime.example/', token));
    expect(url.pathname + url.search).toBe('/where');
    expect(emergencyToken(url.hash)).toBe(token);
    for (const bad of ['', '#', '#abc', `#${token}a`, `#${token.toUpperCase()}`]) expect(emergencyToken(bad)).toBeNull();
    expect(withEmergencyLink('Emergency. I am near X.', url.href)).toMatch(/^Emergency\. I am near X\.\n\nSee where I am now/);
  });
  it('the street leads, coordinates are only in the map link', () => {
    const d = describeLink(on, NOW);
    expect(d.lead).toBe('Near Maraval Road');
    expect(text(d)).not.toMatch(/10\.66|61\.51/);
    expect(d.map).toContain('10.66');
    expect(d.old).toBe(false);
  });
  it('an old position never reads as now, and an old street never as the present one', () => {
    const old = describeLink({ ...on, at: iso(20), street_at: iso(20) }, NOW);
    expect(old.lead).toBe('Last known place: near Maraval Road');
    expect(text(old)).toMatch(/20 min ago.*may have no signal or no power/);
    const moved = describeLink({ ...on, street_at: iso(9) }, NOW);
    expect(moved.lead).toBe('Open the map to see the place');
    expect(moved.lines[0]).toBe('Last known street, 9 min ago: Maraval Road');
  });
  it('no position yet, and after the end', () => {
    expect(describeLink({ ...on, lat: null, lng: null, at: null, street: null, street_at: null }, NOW)).toMatchObject({ lead: 'Waiting for the first position…', map: null });
    const end = describeLink({ state: 'ended', street: 'Maraval Road', street_at: iso(60), until: iso(-600) }, NOW);
    expect(end).toMatchObject({ lead: 'Last known street: Maraval Road', map: null });
    expect(text(end)).toMatch(/1 h 0 min ago/);
  });
});
