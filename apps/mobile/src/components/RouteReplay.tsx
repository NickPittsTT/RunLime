import { Camera, GeoJSONSource, Layer, Map, type CameraRef } from '@maplibre/maplibre-react-native';
import { MAP_STYLES } from '@runlime/shared/events';
import { formatDuration, replayFrame, replayPlan, turnTowards } from '@runlime/shared/runs';
import { Stack } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MapCredit, viewFor } from '@/components/RaceMap';
import { Button, T } from '@/components/ui';
import { useTheme } from '@/lib/theme';

/** Redraws per second × 10: light enough for a low-end phone. */
export const TICK_MS = 100;
/** Without a map after this long (no signal), the route plays on a plain background. */
export const MAP_WAIT_MS = 5000;
const TILT = 60;
const PLAIN = { version: 8 as const, sources: {}, layers: [{ id: 'plain', type: 'background' as const, paint: { 'background-color': '#E7EFE0' } }] };

/**
 * Owner message 2026-12-21-07: the route draws itself while a tilted camera follows. From the route saved on the phone;
 * nothing is sent anywhere except the map tiles every map asks for. Only opened from the runner's own run.
 */
export function RouteReplay({ route, breaks, run, onClose }: { route: [number, number][]; breaks?: number[] | null; run: { distance_m: number; moving_seconds: number }; onClose: () => void }) {
  const { c, spacing, fontSize } = useTheme();
  const insets = useSafeAreaInsets();
  const plan = useMemo(() => replayPlan(route, breaks), [route, breaks]);
  const camera = useRef<CameraRef>(null);
  const bearing = useRef<number | null>(null);
  const [map, setMap] = useState<'waiting' | 'on' | 'plain'>('waiting');
  const [t, setT] = useState(0);
  const [round, setRound] = useState(0);
  const playing = map !== 'waiting' && t < 1;

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => (onClose(), true));
    return () => back.remove();
  }, [onClose]);
  // "Remove animations" on the phone: show the finished route straight away. "Play again" still plays it.
  useEffect(() => {
    let on = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((still) => {
      if (on && still) setT(1);
    });
    return () => {
      on = false;
    };
  }, []);
  useEffect(() => {
    if (map !== 'waiting') return;
    const wait = setTimeout(() => setMap('plain'), MAP_WAIT_MS);
    return () => clearTimeout(wait);
  }, [map]);
  useEffect(() => {
    if (!playing || !plan) return;
    const from = Date.now();
    const tick = setInterval(() => setT(Math.min(1, (Date.now() - from) / plan.ms)), TICK_MS);
    return () => clearInterval(tick);
  }, [playing, plan, round]);

  const frame = plan ? replayFrame(plan, t) : null;
  const finished = t >= 1;
  useEffect(() => {
    if (!plan || !frame) return;
    if (finished) {
      const view = viewFor(route);
      if ('bounds' in view && view.bounds) camera.current?.fitBounds(view.bounds, { padding: view.padding, pitch: 45, bearing: 0, duration: 1200 });
      return;
    }
    bearing.current = bearing.current === null ? frame.bearing : turnTowards(bearing.current, frame.bearing);
    camera.current?.easeTo({ center: frame.head, zoom: plan.zoom, pitch: TILT, bearing: bearing.current, duration: TICK_MS, easing: 'linear' });
  }, [t, map]); // eslint-disable-line react-hooks/exhaustive-deps -- once per drawn frame, and again when the map appears

  if (!plan || !frame) return null;
  const share = frame.done / plan.total;
  return (
    <View testID="route-replay" style={{ flex: 1, backgroundColor: c.background }}>
      <Stack.Screen options={{ title: 'Route replay', headerBackVisible: false }} />
      <View style={{ flex: 1 }} accessible accessibilityLabel={finished ? 'Your whole route on the map' : 'Your route, drawing itself on the map'}>
        <Map
          style={{ flex: 1 }}
          mapStyle={map === 'plain' ? PLAIN : MAP_STYLES.outdoors.url}
          logo={false}
          attribution={false}
          compass={false}
          dragPan={finished}
          touchZoom={finished}
          doubleTapZoom={finished}
          touchRotate={finished}
          touchPitch={false}
          onDidFinishLoadingStyle={() => setMap((m) => (m === 'waiting' ? 'on' : m))}
          onDidFailLoadingMap={() => setMap((m) => (m === 'waiting' ? 'plain' : m))}
        >
          <Camera ref={camera} initialViewState={{ center: route[0]!, zoom: plan.zoom, pitch: TILT, bearing: replayFrame(plan, 0).bearing }} />
          <GeoJSONSource id="replay" data={{ type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: frame.lines } }}>
            <Layer id="replay-edge" type="line" paint={{ 'line-color': '#FFFFFF', 'line-width': 9 }} layout={{ 'line-cap': 'round', 'line-join': 'round' }} />
            <Layer id="replay-line" type="line" paint={{ 'line-color': '#3F7D0F', 'line-width': 5 }} layout={{ 'line-cap': 'round', 'line-join': 'round' }} />
          </GeoJSONSource>
          <GeoJSONSource id="replay-head" data={{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: frame.head } }}>
            <Layer id="replay-dot" type="circle" paint={{ 'circle-radius': 8, 'circle-color': '#14532D', 'circle-stroke-width': 3, 'circle-stroke-color': '#FFFFFF' }} />
          </GeoJSONSource>
        </Map>
        <MapCredit />
      </View>
      <View style={{ padding: spacing.md, paddingBottom: spacing.md + insets.bottom, gap: spacing.sm }}>
        <T testID="replay-distance" style={{ fontSize: fontSize.headline, fontWeight: '800' }}>
          {`${((run.distance_m * share) / 1000).toFixed(2)} km${finished ? ` · ${formatDuration(run.moving_seconds)}` : ''}`}
        </T>
        {map === 'plain' ? <T variant="muted">No map without a connection. Your route is saved on this phone.</T> : null}
        <T variant="caption">Only you can see this route.</T>
        {finished ? (
          <Button
            label="Play again"
            variant="secondary"
            onPress={() => {
              bearing.current = null;
              setT(0);
              setRound(round + 1);
            }}
          />
        ) : (
          <Button label="Skip" variant="secondary" onPress={() => setT(1)} />
        )}
        <Button label="Close" onPress={onClose} />
      </View>
    </View>
  );
}
