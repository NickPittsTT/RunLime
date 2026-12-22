'use client';
import 'maplibre-gl/dist/maplibre-gl.css'; // here, not in MapView: see the note there
import Link from 'next/link';
import { gpxStartPin, parseGpx } from '@runlime/shared/events';
import dynamic from 'next/dynamic';
import { useActionState, useMemo, useState } from 'react';
import { Button, Field, Input, Notice, Select, Textarea } from '@/components/ui';
import { saveEventAction } from '@/lib/events/actions';
import { useBrowserValue } from '@/lib/ageGate';
import type { MapPin } from '@/components/map/MapView';
import type { EventFormValues } from './eventValues';
import { SatelliteLink } from './SatelliteLink';
import { locationErrorMessage, NO_GEOLOCATION } from '@/lib/geo';
import { VenueSearch, type FoundVenue } from './VenueSearch';

export type { EventFormValues } from './eventValues';

const MapView = dynamic(() => import('@/components/map/MapView'), {
  ssr: false,
  loading: () => <div className="h-80 rounded-lg border border-line bg-surface grid place-items-center text-ink-muted">Loading map…</div>,
});

const PRESETS = [
  { km: 5, label: '5K' },
  { km: 10, label: '10K' },
  { km: 2, label: '2K fun walk' },
  { km: 21.1, label: 'Half marathon' },
];

interface Props {
  initial: EventFormValues;
  areas: { id: string; name: string }[];
  organisations?: { id: string; name: string }[];
  back: string;
  /** Admin: creating from a race suggestion marks it converted. */
  suggestionId?: string;
  /** C3: a live race's moved start pin waiting for "Confirm the new pin"; shown on the map beside the live pin. */
  pendingPin?: { lat: number; lng: number } | null;
}

const isBrowser = () => true;

export function EventForm({ initial, areas, organisations, back, suggestionId, pendingPin = null }: Props) {
  const [state, action, pending] = useActionState(saveEventAction, {});
  // Fields stay locked until the page is interactive: text typed before then was silently reset to the old value
  // on the next render and the old value saved (CI run 49282594002, moved start pin).
  const hydrated = useBrowserValue(isBrowser) === true;
  const [v, setV] = useState<EventFormValues>(initial);
  // Start pin from this device's location (owner retest R9, 12 Dec: make a test race where you stand, from a phone).
  // Read once in the browser; only the pin coordinates go into the form.
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const fillMyLocation = () => {
    setLocError(null);
    if (!('geolocation' in navigator)) return setLocError(NO_GEOLOCATION);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLocating(false);
        setV((st) => ({ ...st, startLat: Number(p.coords.latitude.toFixed(6)), startLng: Number(p.coords.longitude.toFixed(6)) }));
      },
      (err) => {
        setLocating(false);
        setLocError(locationErrorMessage(err.code));
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    );
  };
  const [mapMode, setMapMode] = useState<'pin' | 'route'>('pin');
  const [gpxNote, setGpxNote] = useState<string | null>(null);
  const [found, setFound] = useState<FoundVenue | null>(null);
  const isListing = v.listingSource === 'runlime';
  const set = <K extends keyof EventFormValues>(k: K, value: EventFormValues[K]) => setV((s) => ({ ...s, [k]: value }));

  const payload = JSON.stringify({
    ...v,
    startLat: v.startLat ?? undefined,
    startLng: v.startLng ?? undefined,
    feeMax: v.feeMax ?? undefined,
    route: v.route && v.route.length > 1 ? v.route : undefined,
    organisationId: isListing ? undefined : v.organisationId,
    geocode: found ? { precision: found.precision, lat: found.lat, lng: found.lng } : null,
  });

  const onMapClick = (lng: number, lat: number) => {
    const r = (n: number) => Math.round(n * 1e6) / 1e6;
    if (mapMode === 'pin') setV((s) => ({ ...s, startLat: r(lat), startLng: r(lng) }));
    else setV((s) => ({ ...s, route: [...(s.route ?? []), [r(lng), r(lat)]] }));
  };

  // B11: the same array while the pin hasn't moved, so typing in other fields doesn't rebuild the map markers.
  // C3: the new pin waiting for confirmation is a second, labelled marker, joined to the live pin by a dashed line.
  const startPins = useMemo<MapPin[]>(
    () => [
      ...(v.startLat !== null && v.startLng !== null ? [{ id: 'start', lat: v.startLat, lng: v.startLng, label: 'Start' }] : []),
      ...(pendingPin ? [{ id: 'pending', lat: pendingPin.lat, lng: pendingPin.lng, label: 'New pin (waiting for confirmation)', variant: 'pending' as const }] : []),
    ],
    [v.startLat, v.startLng, pendingPin],
  );
  const pendingLink = useMemo<[[number, number], [number, number]] | null>(
    () => (pendingPin && v.startLat !== null && v.startLng !== null ? [[v.startLng, v.startLat], [pendingPin.lng, pendingPin.lat]] : null),
    [pendingPin, v.startLat, v.startLng],
  );

  const onGpx = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 5_000_000) return setGpxNote('That file is too large (5 MB max).');
    const pts = parseGpx(await file.text());
    if (pts.length < 2) return setGpxNote('No track points found in that file.');
    // B11 (message 2026-12-12-03 §2f): the start pin is taken from the GPX only when neither coordinate is set.
    setV((s) => ({ ...s, route: pts, ...(gpxStartPin({ lat: s.startLat, lng: s.startLng }, pts) ?? {}) }));
    setGpxNote(`Route loaded: ${pts.length} points.`);
  };

  return (
    <form action={action} className="max-w-2xl">
      <fieldset disabled={!hydrated} className="contents">
      {v.id && <input type="hidden" name="id" value={v.id} />}
      <input type="hidden" name="back" value={back} />
      {suggestionId && <input type="hidden" name="suggestion" value={suggestionId} />}
      <input type="hidden" name="payload" value={payload} />
      {state.error && <Notice tone="danger">{state.error}</Notice>}

      {isListing && (
        <Notice tone="info">
          <strong>RunLime listing.</strong> Enter public facts only: name, date and start time, distance, venue and start pin, and the official registration
          link. To show the organiser&apos;s flyer, logo or sponsors, save the listing first, then tick the permission box on its page. Runners will see the &quot;not affiliated, check with the organiser&quot; notice.
        </Notice>
      )}

      <h2 className="text-xl font-bold mt-2 mb-4">Basics</h2>
      {!isListing && organisations && organisations.length === 0 && (
        <Notice tone="warning">
          <strong>No organisations to choose yet.</strong> Only <em>verified</em> organisations appear here. Approve an organiser&apos;s application in{' '}
          <Link href="/admin/organisers">Organisers</Link>, or create one with <Link href="/admin/organisers/new">Add organisation</Link>. For a race you found
          yourself, use a <Link href="/admin/events/new?type=runlime">RunLime listing</Link> instead.
        </Notice>
      )}
      {!isListing && organisations && (
        <Field label="Organisation" htmlFor="ev-org" hint="Only verified organisations are listed.">
          <Select id="ev-org" value={v.organisationId ?? ''} onChange={(e) => set('organisationId', e.target.value)} required disabled={Boolean(v.id)}>
            <option value="">Choose…</option>
            {organisations.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <Field label="Race name" htmlFor="ev-name">
        <Input id="ev-name" value={v.name} onChange={(e) => set('name', e.target.value)} required maxLength={140} />
      </Field>
      <Field label="Date and start time (Trinidad and Tobago time)" htmlFor="ev-start">
        <Input id="ev-start" type="datetime-local" value={v.startsLocal} onChange={(e) => set('startsLocal', e.target.value)} required />
      </Field>
      <fieldset className="mb-5">
        <legend className="font-semibold mb-2">Distances</legend>
        {v.distances.map((d, i) => (
          <div key={i} className="flex gap-2 mb-2 items-center">
            <label className="sr-only" htmlFor={`ev-d-km-${i}`}>
              Distance {i + 1} in km
            </label>
            <Input
              id={`ev-d-km-${i}`}
              type="number"
              step="0.1"
              min="0.1"
              max="100"
              className="max-w-28"
              value={d.km}
              onChange={(e) => set('distances', v.distances.map((x, j) => (j === i ? { ...x, km: Number(e.target.value) } : x)))}
            />
            <span>km</span>
            <label className="sr-only" htmlFor={`ev-d-label-${i}`}>
              Distance {i + 1} label
            </label>
            <Input
              id={`ev-d-label-${i}`}
              value={d.label}
              maxLength={30}
              onChange={(e) => set('distances', v.distances.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
            />
            {v.distances.length > 1 && (
              <Button type="button" variant="secondary" onClick={() => set('distances', v.distances.filter((_, j) => j !== i))} aria-label={`Remove ${d.label}`}>
                ✕
              </Button>
            )}
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          {PRESETS.filter((p) => !v.distances.some((d) => d.label === p.label)).map((p) => (
            <Button key={p.label} type="button" variant="secondary" onClick={() => set('distances', [...v.distances, p])}>
              + {p.label}
            </Button>
          ))}
        </div>
      </fieldset>
      {!isListing && (
        <Field label="Description (optional)" htmlFor="ev-desc">
          <Textarea id="ev-desc" rows={4} value={v.description} onChange={(e) => set('description', e.target.value)} maxLength={5000} />
        </Field>
      )}

      <h2 className="text-xl font-bold mt-8 mb-4">Location</h2>
      <Field label="Area" htmlFor="ev-area">
        <Select id="ev-area" value={v.regionId} onChange={(e) => set('regionId', e.target.value)} required>
          <option value="">Choose…</option>
          {areas.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Venue / start location" htmlFor="ev-venue">
        <Input id="ev-venue" value={v.venueName} onChange={(e) => set('venueName', e.target.value)} required maxLength={200} />
      </Field>
      <div className="mb-2 flex flex-wrap gap-2" role="group" aria-label="Map tool">
        <Button type="button" variant={mapMode === 'pin' ? 'primary' : 'secondary'} onClick={() => setMapMode('pin')} aria-pressed={mapMode === 'pin'}>
          Place start pin
        </Button>
        <Button type="button" variant={mapMode === 'route' ? 'primary' : 'secondary'} onClick={() => setMapMode('route')} aria-pressed={mapMode === 'route'}>
          Draw route (optional)
        </Button>
        {v.route && v.route.length > 0 && (
          <>
            <Button type="button" variant="secondary" onClick={() => set('route', v.route!.slice(0, -1))}>
              Undo point
            </Button>
            <Button type="button" variant="secondary" onClick={() => set('route', null)}>
              Clear route
            </Button>
          </>
        )}
      </div>
      <p className="text-sm text-ink-muted mb-2">
        {mapMode === 'pin' ? 'Tap the map where the race starts. GPS check-in uses this point.' : 'Tap points along the course in order, or upload a GPX file.'}
      </p>
      <VenueSearch
        pin={v.startLat !== null && v.startLng !== null ? { lat: v.startLat, lng: v.startLng } : null}
        found={found}
        onFound={setFound}
        onPin={(lat, lng) => setV((s) => ({ ...s, startLat: lat, startLng: lng }))}
      />
      <MapView
        label="Event location map"
        onMapClick={onMapClick}
        pins={startPins}
        dashedLink={pendingLink}
        route={v.route}
        fit={false}
        height={360}
      />
      <div className="grid grid-cols-2 gap-4 mt-3">
        <Field label="Start latitude" htmlFor="ev-lat" hint="Filled in when you tap the map, or type it.">
          <Input
            id="ev-lat"
            type="number"
            step="any"
            inputMode="decimal"
            value={v.startLat ?? ''}
            onChange={(e) => set('startLat', e.target.value === '' ? null : Number(e.target.value))}
          />
        </Field>
        <Field label="Start longitude" htmlFor="ev-lng" hint="Trinidad and Tobago longitudes are negative (about −60.5 to −62).">
          <Input
            id="ev-lng"
            type="number"
            step="any"
            inputMode="decimal"
            value={v.startLng ?? ''}
            onChange={(e) => set('startLng', e.target.value === '' ? null : Number(e.target.value))}
          />
        </Field>
      </div>
      <div className="mt-3">
        <Button type="button" variant="secondary" onClick={fillMyLocation} disabled={locating}>
          {locating ? 'Finding your location…' : 'Use my current location'}
        </Button>
        {locError ? <Notice tone="danger">{locError}</Notice> : null}
      </div>
      <p className="text-sm mt-2 mb-3" aria-live="polite">
        {v.startLat !== null && v.startLng !== null ? `Start pin: ${v.startLat.toFixed(5)}, ${v.startLng.toFixed(5)}` : 'No start pin yet.'}
        {v.route && v.route.length > 1 ? ` · Route: ${v.route.length} points` : ''}
        {pendingPin ? ` · New pin waiting: ${pendingPin.lat.toFixed(5)}, ${pendingPin.lng.toFixed(5)} (check-in uses the start pin until it is confirmed)` : ''}
      </p>
      <div className="mb-3">
        <SatelliteLink lat={v.startLat} lng={v.startLng} />
      </div>
      <Field label="Route from a GPX file (optional)" htmlFor="ev-gpx" hint={gpxNote ?? undefined}>
        <input id="ev-gpx" type="file" accept=".gpx,application/gpx+xml" onChange={(e) => void onGpx(e.target.files?.[0])} />
      </Field>

      <h2 className="text-xl font-bold mt-8 mb-4">Registration</h2>
      <Field
        label={isListing ? 'Official registration link (required)' : 'Registration link (optional)'}
        htmlFor="ev-reg"
        hint="RunLime doesn't take registrations or payments; runners register with the organiser."
      >
        <Input id="ev-reg" type="url" value={v.registrationUrl} onChange={(e) => set('registrationUrl', e.target.value)} required={isListing} placeholder="https://" />
      </Field>
      <label className="flex gap-3 items-center mb-5">
        <input type="checkbox" className="w-5 h-5" checked={v.walkFriendly} onChange={(e) => set('walkFriendly', e.target.checked)} />
        Walkers welcome
      </label>
      {!isListing && (
        <>
          <Field label="How to register (optional)" htmlFor="ev-reg-instr">
            <Textarea id="ev-reg-instr" rows={2} value={v.registrationInstructions} onChange={(e) => set('registrationInstructions', e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Entry fee from (TT$)" htmlFor="ev-fee-min">
              <Input id="ev-fee-min" type="number" min="0" step="0.01" value={v.feeMin} onChange={(e) => set('feeMin', Number(e.target.value))} />
            </Field>
            <Field label="Entry fee up to (TT$, optional)" htmlFor="ev-fee-max">
              <Input
                id="ev-fee-max"
                type="number"
                min="0"
                step="0.01"
                value={v.feeMax ?? ''}
                onChange={(e) => set('feeMax', e.target.value === '' ? null : Number(e.target.value))}
              />
            </Field>
          </div>
          <Field label="Race-pack collection (optional)" htmlFor="ev-pack">
            <Textarea id="ev-pack" rows={2} value={v.packageCollection} onChange={(e) => set('packageCollection', e.target.value)} />
          </Field>
          <Field label="Parking (optional)" htmlFor="ev-parking">
            <Textarea id="ev-parking" rows={2} value={v.parking} onChange={(e) => set('parking', e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Contact email (optional)" htmlFor="ev-email">
              <Input id="ev-email" type="email" value={v.contactEmail} onChange={(e) => set('contactEmail', e.target.value)} />
            </Field>
            <Field label="Contact phone (optional)" htmlFor="ev-phone">
              <Input id="ev-phone" value={v.contactPhone} onChange={(e) => set('contactPhone', e.target.value)} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Cause (optional)" htmlFor="ev-cause">
              <Input id="ev-cause" value={v.cause} onChange={(e) => set('cause', e.target.value)} maxLength={200} />
            </Field>
            <Field label="Charity name (optional)" htmlFor="ev-charity">
              <Input id="ev-charity" value={v.charityName} onChange={(e) => set('charityName', e.target.value)} maxLength={200} />
            </Field>
          </div>
        </>
      )}

      <div className="mt-6">
        <Button type="submit" disabled={pending}>
          {v.id ? 'Save changes' : isListing ? 'Save listing' : 'Save draft'}
        </Button>
      </div>
      </fieldset>
    </form>
  );
}
