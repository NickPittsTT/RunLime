import { splitRoute } from '@runlime/shared/runs';
import { Camera, GeoJSONSource, Layer, Map, Marker, type CameraRef, type InitialViewState } from '@maplibre/maplibre-react-native';
import { useEffect, useRef } from 'react';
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
  followPin,
  refitEvery,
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
   * Live run: re-fit the camera to the route each time it grows by this many points. The map itself is never
   * re-created (external review T2, message 2026-12-12-03 §2e: a changing `key` destroyed and rebuilt the native map
   * every ~3 minutes, which can stall a low-end phone); the route line updates in place.
   */
  followPin?: boolean;
  refitEvery?: number;
  /** 21-07: Outdoors / Light / Dark under the map (run screen and run detail). Other maps stay on Outdoors. */
  mapSwitch?: boolean;
}) {
  const { c, radius } = useTheme();
  const [chosen, choose] = useMapStyle();
  const style = MAP_STYLES[mapSwitch ? chosen : 'outdoors'];
  const points: [number, number][] = [...pins.map((p) => [p.lng, p.lat] as [number, number]), ...(route ?? [])];
  const camera = useRef<CameraRef>(null);
  const lat = pins[0]?.lat;
  const lng = pins[0]?.lng;
  useEffect(() => {
    if (followPin && lat != null && lng != null) camera.current?.jumpTo({ center:[lng,lat] });
  },[followPin,lat,lng]);
  const refitStep = refitEvery ? Math.floor((route?.length ?? 0) / refitEvery) : 0;
  useEffect(() => {
    if (!refitEvery || refitStep === 0 || !route || route.length < 2) return;
    const view = viewFor(route);
    if ('bounds' in view && view.bounds) camera.current?.fitBounds(view.bounds, { padding: view.padding, duration: 0 });
  }, [refitStep]); // eslint-disable-line react-hooks/exhaustive-deps -- only when the route has grown by refitEvery points
  const map = (
    <View accessible={false} accessibilityLabel={label} style={[{ overflow: 'hidden', borderRadius: radius.md, borderWidth: 1, borderColor: c.border }, height ? { height } : { flex: 1 }]}>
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
      >
        <Camera ref={camera} initialViewState={viewFor(points)} />
        {route && route.length > 1 ? (
          <GeoJSONSource id="route" data={{ type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: splitRoute(route, breaks).filter((l) => l.length > 1) } }}>
            <Layer id="route-line" type="line" paint={{ 'line-color': style.line, 'line-width': 4 }} layout={{ 'line-cap': 'round', 'line-join': 'round' }} />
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
