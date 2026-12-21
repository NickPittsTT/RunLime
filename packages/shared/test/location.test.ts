import { describe, expect, it } from 'vitest';
import { distanceM, emergencyShareMessage, googleSatelliteUrl, locationMessage, nominatimReverseUrl, nominatimSearchUrl, parseNominatim, parseNominatimReverse, pinFarFromAddress, precisionOf, spokenCoordinates } from '../src/location';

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
  it('coordinates can be read out, and the message carries them with a map link', () => {
    expect(spokenCoordinates(10.65, -61.5)).toBe('10.65000 North, 61.50000 West');
    expect(locationMessage({ lat: 10.65, lng: -61.5, address: null })).toBe('Emergency: this is where I am. 10.65000 North, 61.50000 West. https://www.google.com/maps/search/?api=1&query=10.65000%2C-61.50000');
    expect(locationMessage({ lat: 10.65, lng: -61.5, address: 'Main Road, Chaguanas' })).toContain('Near Main Road, Chaguanas.');
  });
});

describe('emergency share message (MR7-11)', () => {
  const link = 'https://run.example/live/abc';
  it('has the address, the coordinates, a map link and the live link', () => {
    const m = emergencyShareMessage({ lat: 10.65, lng: -61.5, address: 'Maraval Road, Port of Spain' }, link);
    expect(m).toContain('Near Maraval Road, Port of Spain. 10.65000 North, 61.50000 West');
    expect(m).toContain('https://www.google.com/maps/search/?api=1&query=10.65000%2C-61.50000');
    expect(m.endsWith(link)).toBe(true);
  });
  it('without an address keeps the coordinates; without a position says so', () => {
    expect(emergencyShareMessage({ lat: 10.65, lng: -61.5, address: null }, link)).toContain('10.65000 North');
    const none = emergencyShareMessage(null, link);
    expect(none).toContain('My position is not known yet');
    expect(none).toContain(link);
  });
});
