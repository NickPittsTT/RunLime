import { accuracyRing, splitRoute } from '@runlime/shared/runs';
import { Camera, GeoJSONSource, Layer, Map, Marker, type CameraRef, type InitialViewState } from '@maplibre/maplibre-react-native';
import { useEffect, useRef, useState } from 'react';
import { MAP_ATTRIBUTION_LINKS, MAP_STYLES, TT_CENTER, type MapStyleId } from '@runlime/shared/events';
import { Linking, Pressable, Text, View } from 'react-native';
import { Segmented } from '@/components/ui';
import { useMapStyle } from '@/lib/mapStyle';
import { useTheme } from '@/lib/theme';

export interface MapPin {
  id: string;
  lat: number;
  lng: number;
  label: string;
}

/** "You are here": the newest position. `stale` = no new position for a while (the dot turns grey). */
export interface MapPosition {
  lat: number;
  lng: number;
  accuracyM?: number | null;
  stale?: boolean;
}
/** Street level, for a moving person. */
export const FOLLOW_ZOOM = 16;
const ZOOM_RANGE = [8, 19] as const;

/** Initial camera: one point -> zoom 14 on it; several -> fit them; none -> Trinidad and Tobago. */
export function viewFor(points: [number, number][]): InitialViewState {
  if (points.length === 0) return { center: [TT_CENTER.lng, TT_CENTER.lat], zoom: 8 };
  if (points.length === 1) return { center: points[0]!, zoom: 14 };
  const lngs = points.map((p) => p[0]);
  const lats = points.map((p) => p[1]);
  return { bounds: [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)], padding: { top: 48, right: 48, bottom: 48, left: 48 } };
}

/** MapLibre + OpenFreeMap tiles (free, no key). */
export function RaceMap({
  pins = [],
  route,
  onPinPress,
  height,
  label,
  interactive = true,
  showLabels = true,
  me,
  meLabel = 'You are here',
  breaks,
  mapSwitch,
}: {
  pins?: MapPin[];
  route?: [number, number][] | null;
  /** IR-04: indexes into `route` where a new line starts (after a pause or a recording gap); none = one line. */
  breaks?: number[] | null;
  onPinPress?: (id: string) => void;
  height?: number;
  label: string;
  interactive?: boolean;
  /** Race name above each pin (on by default). */
  showLabels?: boolean;
  /**
   * Owner queue Q1: a dot with an accuracy ring on this position. The map follows it at street level until the person
   * drags or pinches; "Recentre" follows again. null = not known yet (the map waits for it); undefined = no dot.
   * The map itself is never re-created (external review T2, message 2026-12-12-03 §2e): the dot, the line and the
   * camera move in place.
   */
  me?: MapPosition | null;
  /** Said by screen readers; on the live-sharing map the dot is the runner. */
  meLabel?: string;
  /** 21-07: Outdoors / Light / Dark under the map (run screen and run detail). Other maps stay on Outdoors. */
  mapSwitch?: boolean;
}) {
  const { c, radius } = useTheme();
  const [chosen, choose] = useMapStyle();
  const style = MAP_STYLES[mapSwitch ? chosen : 'outdoors'];
  const points: [number, number][] = [...pins.map((p) => [p.lng, p.lat] as [number, number]), ...(route ?? [])];
  const camera = useRef<CameraRef>(null);
  const [following, setFollowing] = useState(true);
  const zoom = useRef(FOLLOW_ZOOM);
  const placed = useRef(false);
  const lat = me?.lat;
  const lng = me?.lng;
  useEffect(() => {
    if (!following || lat == null || lng == null) return;
    // The first position jumps there; later ones glide.
    if (placed.current) camera.current?.easeTo({ center: [lng, lat], zoom: zoom.current, duration: 600 });
    else camera.current?.jumpTo({ center: [lng, lat], zoom: zoom.current });
    placed.current = true;
  }, [following, lat, lng]);
  const zoomBy = (step: number) => {
    zoom.current = Math.min(ZOOM_RANGE[1], Math.max(ZOOM_RANGE[0], Math.round(zoom.current) + step));
    camera.current?.zoomTo(zoom.current, { duration: 250 });
  };
  const recentre = () => {
    zoom.current = Math.max(zoom.current, FOLLOW_ZOOM);
    setFollowing(true);
  };
  const map = (
    <View accessible={false} accessibilityLabel={me ? `${label}. ${meLabel}.` : label} style={[{ overflow: 'hidden', borderRadius: radius.md, borderWidth: 1, borderColor: c.border }, height ? { height } : { flex: 1 }]}>
      <Map
        style={{ flex: 1 }}
        mapStyle={style.url}
        logo={false}
        attribution={false}
        compass={false}
        dragPan={interactive}
        touchZoom={interactive}
        doubleTapZoom={interactive}
        touchRotate={false}
        touchPitch={false}
        {...(me === undefined ? {} : {
          // A drag or pinch stops following; moves made by the app itself do not.
          // All three events: the first one can be lost when the app was moving the map at that moment.
          onRegionWillChange: (e) => { if (e.nativeEvent.userInteraction) setFollowing(false); },
          ...(following ? { onRegionIsChanging: (e) => { if (e.nativeEvent.userInteraction) setFollowing(false); } } : {}),
          onRegionDidChange: (e) => {
            if (!e.nativeEvent.userInteraction) return;
            zoom.current = e.nativeEvent.zoom;
            setFollowing(false);
          },
        })}
      >
        <Camera ref={camera} initialViewState={me ? { center: [me.lng, me.lat], zoom: FOLLOW_ZOOM } : viewFor(points)} />
        {route && route.length > 1 ? (
          <GeoJSONSource id="route" data={{ type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: splitRoute(route, breaks).filter((l) => l.length > 1) } }}>
            <Layer id="route-line" type="line" paint={{ 'line-color': style.line, 'line-width': 4 }} layout={{ 'line-cap': 'round', 'line-join': 'round' }} />
          </GeoJSONSource>
        ) : null}
        {me ? (
          <GeoJSONSource id="me" data={{ type: 'FeatureCollection', features: [
            ...(me.accuracyM ? [{ type: 'Feature' as const, properties: { part: 'ring' }, geometry: { type: 'Polygon' as const, coordinates: [accuracyRing(me, me.accuracyM)] } }] : []),
            { type: 'Feature' as const, properties: { part: 'dot' }, geometry: { type: 'Point' as const, coordinates: [me.lng, me.lat] } },
          ] }}>
            <Layer id="me-ring" type="fill" filter={['==', ['get', 'part'], 'ring']} paint={{ 'fill-color': me.stale ? STALE : BLUE, 'fill-opacity': 0.15 }} />
            <Layer id="me-dot" type="circle" filter={['==', ['get', 'part'], 'dot']} paint={{ 'circle-radius': 8, 'circle-color': me.stale ? STALE : BLUE, 'circle-stroke-width': 3, 'circle-stroke-color': '#FFFFFF' }} />
          </GeoJSONSource>
        ) : null}
        {pins.map((p) => (
          <Marker key={p.id} id={p.id} lngLat={[p.lng, p.lat]} anchor="bottom" onPress={() => onPinPress?.(p.id)}>
            <Pressable accessibilityRole="button" accessibilityLabel={p.label} onPress={() => onPinPress?.(p.id)} hitSlop={12} style={{ alignItems: 'center' }}>
              {showLabels ? (
                <View style={{ backgroundColor: '#FFFFFF', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, marginBottom: 2, maxWidth: 160, borderWidth: 1, borderColor: '#D9E3CC' }}>
                  <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>
                    {p.label}
                  </Text>
                </View>
              ) : null}
              <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: '#14532D', borderWidth: 3, borderColor: '#FFFFFF' }} />
            </Pressable>
          </Marker>
        ))}
      </Map>
      <MapCredit />
      {me ? (
        <View style={{ position: 'absolute', right: 8, top: 8, gap: 8, alignItems: 'flex-end' }}>
          <MapButton label="Zoom in" text="+" onPress={() => zoomBy(1)} />
          <MapButton label="Zoom out" text="−" onPress={() => zoomBy(-1)} />
        </View>
      ) : null}
      {me && !following ? (
        <View style={{ position: 'absolute', left: 8, top: 8 }}>
          <MapButton label="Recentre the map and follow" text="Recentre" onPress={recentre} />
        </View>
      ) : null}
    </View>
  );
  if (!mapSwitch) return map;
  return (
    <View style={{ gap: 6 }}>
      {map}
      <Segmented label="Map view" stretch value={chosen} onChange={choose} options={(Object.keys(MAP_STYLES) as MapStyleId[]).map((value) => ({ value, label: MAP_STYLES[value].label }))} />
    </View>
  );
}

const BLUE = '#1D4ED8';
const STALE = '#64748B';
function MapButton({ label, text, onPress }: { label: string; text: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ minWidth: 48, minHeight: 48, paddingHorizontal: 12, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? '#E2E8F0' : '#FFFFFF', borderWidth: 1, borderColor: '#94A3B8' })}>
      <Text style={{ fontSize: text.length > 1 ? 15 : 24, fontWeight: '700', color: '#0F172A' }}>{text}</Text>
    </Pressable>
  );
}

/** Map credit (OSM licence): always-visible text with links, replacing the native "i" button. */
export function MapCredit() {
  return (
    <View testID="map-attribution" style={{ position: 'absolute', right: 0, bottom: 0, backgroundColor: 'rgba(255,255,255,0.9)', paddingHorizontal: 6, paddingVertical: 2, borderTopLeftRadius: 6 }}>
      <Text style={{ fontSize: 11, color: '#0F172A' }}>
        {MAP_ATTRIBUTION_LINKS.map((l, i) => (
          <Text key={l.url}>
            {i > 0 ? ' · ' : ''}
            <Text accessibilityRole="link" onPress={() => void Linking.openURL(l.url)} style={{ textDecorationLine: 'underline' }}>
              {l.label}
            </Text>
          </Text>
        ))}
      </Text>
    </View>
  );
}
