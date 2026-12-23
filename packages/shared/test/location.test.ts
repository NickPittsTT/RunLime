import { describe, expect, it } from 'vitest';
import { describeWhere, distanceM, emergencyShareMessage, googleSatelliteUrl, locationMessage, nominatimReverseUrl, nominatimSearchUrl, OLD_PLACE_MS, parseNominatim, parseNominatimReverse, pinFarFromAddress, precisionOf, SAY_THE_STREET } from '../src/location';

describe('distance (same formula as the database)', () => {
  it('0.002° of latitude ≈ 222 m', () => {
    expect(Math.round(distanceM(10.67, -61.51, 10.672, -61.51))).toBe(222);
  });
});

describe('venue search (Nominatim usage policy)', () => {
  it('builds a search URL limited to the country, 5 results, no type-ahead parameters', () => {
    const u = new URL(nominatimSearchUrl("  Queen's Park Savannah "));
    expect(u.origin).toBe('https://nominatim.openstreetmap.org');
    expect(u.searchParams.get('q')).toBe("Queen's Park Savannah");
    expect(u.searchParams.get('countrycodes')).toBe('tt');
    expect(u.searchParams.get('limit')).toBe('5');
  });
  it('labels precision: a place is exact, a road is street only, a town forces manual placement', () => {
    expect(precisionOf({ category: 'leisure', type: 'park', addresstype: 'leisure' })).toBe('exact');
    expect(precisionOf({ category: 'highway', type: 'primary', addresstype: 'road' })).toBe('street');
    expect(precisionOf({ category: 'place', type: 'town', addresstype: 'town' })).toBe('town');
    expect(precisionOf({ category: 'boundary', type: 'administrative', addresstype: 'city' })).toBe('town');
  });
  it('parses results and drops broken entries', () => {
    const r = parseNominatim([
      { lat: '10.6718', lon: '-61.5146', display_name: "Queen's Park Savannah, Port of Spain", category: 'leisure', type: 'park', addresstype: 'leisure' },
      { lat: 'x', lon: '1', display_name: 'broken' },
    ]);
    expect(r).toEqual([{ label: "Queen's Park Savannah, Port of Spain", lat: 10.6718, lng: -61.5146, precision: 'exact' }]);
    expect(parseNominatim({ error: 'x' })).toEqual([]);
  });
  it('warns when the pin is more than 1 km from the address found', () => {
    expect(pinFarFromAddress({ lat: 10.67, lng: -61.51 }, { lat: 10.68, lng: -61.51 })).toBe(true); // 1.1 km
    expect(pinFarFromAddress({ lat: 10.67, lng: -61.51 }, { lat: 10.675, lng: -61.51 })).toBe(false); // 556 m
  });
});

describe('Google Maps satellite link (keyless Maps URL)', () => {
  it('centres on the pin with the satellite basemap and carries nothing else', () => {
    const u = new URL(googleSatelliteUrl(10.6701234, -61.5100987));
    expect(u.origin + u.pathname).toBe('https://www.google.com/maps/@');
    expect(Object.fromEntries(u.searchParams)).toEqual({ api: '1', map_action: 'map', center: '10.670123,-61.510099', zoom: '19', basemap: 'satellite' });
    expect(u.toString()).not.toMatch(/key=/);
  });
});

describe('where am I (21-12, Emergency screen)', () => {
  it('asks for the place at a point and sends nothing but the position', () => {
    const u = new URL(nominatimReverseUrl(10.671234, -61.514567));
    expect(u.pathname).toBe('/reverse');
    expect(Object.fromEntries(u.searchParams)).toEqual({ lat: '10.67123', lon: '-61.51457', format: 'jsonv2', zoom: '18', addressdetails: '0', 'accept-language': 'en' });
  });
  it('keeps the useful part of the address', () => {
    expect(parseNominatimReverse({ display_name: 'Whitehall, Maraval Road, St Clair, Port of Spain, 190130, Trinidad and Tobago' })).toBe('Whitehall, Maraval Road, St Clair, Port of Spain');
    for (const bad of [null, {}, { error: 'Unable to geocode' }, { display_name: 'Trinidad and Tobago' }]) expect(parseNominatimReverse(bad)).toBeNull();
  });
});

describe('where am I, in words (FA-04)', () => {
  const at = new Date(2026, 11, 23, 10, 42).getTime();
  const p = { lat: 10.65, lng: -61.5, accuracyM: 12, at };
  const found = { text: 'Maraval Road, Port of Spain', lat: 10.65, lng: -61.5, at };
  const map = 'https://www.google.com/maps/search/?api=1&query=10.65000%2C-61.50000';
  const words = (m: string) => m.replace(/https:\/\/\S+/g, ''); // what a person reads, without the links
  it('now, at this street: the street leads, with the time and accuracy; the coordinates are only in the map link', () => {
    expect(describeWhere(p, found, at + 5000)).toMatchObject({ old: false, lead: 'Near Maraval Road, Port of Spain', last: null });
    const m = locationMessage(p, found, at + 5000);
    expect(m).toMatch(/^Emergency\. I am near Maraval Road, Port of Spain \(10:42.*, within about 10 m\)\.\nMap: /);
    expect(m.endsWith(map)).toBe(true);
    expect(words(m)).not.toMatch(/\d+\.\d{3}|North|West/);
  });
  it('an old position is never "I am here": screen and message give its age and time', () => {
    const now = at + 8 * 60_000;
    expect(describeWhere(p, found, at + OLD_PLACE_MS).old).toBe(false);
    expect(describeWhere(p, found, now)).toMatchObject({ old: true, lead: 'Last known place, 8 min ago: near Maraval Road, Port of Spain' });
    expect(describeWhere(p, found, now).detail).toMatch(/^Old position, from 10:42.*\(8 min ago\) · within about 10 m$/);
    const m = locationMessage(p, found, now);
    expect(m).toContain('My last known place, 8 min ago (10:42');
    expect(m).not.toMatch(/I am near|where I am/);
    expect(describeWhere(p, found, at + 125 * 60_000).lead).toContain('2 h 5 min ago');
  });
  it('a street found for another spot never labels this one: it is only the last known street, with its age', () => {
    const moved = { ...p, lat: 10.6512, at: at + 60_000 }; // about 130 m on
    const d = describeWhere(moved, found, at + 60_000);
    expect(d.lead).toBe(SAY_THE_STREET);
    expect(d.last).toBe('Last known street, 1 min ago: Maraval Road, Port of Spain');
    const m = locationMessage(moved, found, at + 60_000);
    expect(m).not.toContain('I am near');
    expect(m).toContain('Last known street, 1 min ago: Maraval Road, Port of Spain.');
    expect(describeWhere({ ...p, lat: 10.6505 }, found, at).lead).toContain('Near Maraval Road'); // about 55 m: same place
  });
  it('no address: says what to say, and the message points to the map', () => {
    expect(describeWhere(p, null, at)).toMatchObject({ lead: 'Say the street, junction or landmark you can see.', street: null, last: null });
    expect(words(locationMessage(p, null, at))).toMatch(/could not get the street name\. The map shows where I am \(10:42/);
    expect(words(locationMessage(p, null, at + 10 * 60_000))).toContain('my last known place, 10 min ago');
  });
  it('MR7-11: one message with the street, the map link and the live link; without a position it says so', () => {
    const link = 'https://run.example/live/abc';
    const m = emergencyShareMessage(p, found, at, link);
    expect(m).toContain('I am near Maraval Road, Port of Spain');
    expect(m).toContain(map);
    expect(m.endsWith(link)).toBe(true);
    const none = emergencyShareMessage(null, null, at, link);
    expect(none).toContain('My position is not known yet');
    expect(none).toContain(link);
  });
});
