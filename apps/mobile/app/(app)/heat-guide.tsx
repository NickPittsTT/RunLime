import {
  DEFAULT_HEAT_BANDS,
  formatPace,
  heatBandsSchema,
  heatGuide,
  HEAT_PLACES,
  openMeteoCurrentSchema,
  openMeteoUrl,
  parseClock,
  slowedPace,
  type HeatBand,
  type OpenMeteoCurrent,
} from '@runlime/shared/runs';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button, Chip, Notice, Screen, T, TextField } from '@/components/ui';
import { getNearMe } from '@/lib/location';
import { readPublicSetting } from '@/lib/settings';
import { useTheme } from '@/lib/theme';

const LEVEL_LABEL = { none: 'No change needed', mild: 'A little slower', moderate: 'Slower', high: 'Much slower', very_high: 'Very hot: take it easy' } as const;
const NEAR_ME = 'near-me';
const FETCH_TIMEOUT_MS = 8_000;

/**
 * Slice 6.15: heat and humidity pace guide (owner message 2026-12-13-06 §1.2). Weather from Open-Meteo (no key).
 * Only an approximate position is sent: a town's rounded centre by default, or the phone's position rounded to 0.1°
 * (about 11 km) if the runner taps "Near me". Nothing is stored. General guidance, not medical advice.
 */
export default function HeatGuideScreen() {
  const { c, radius, fontSize } = useTheme();
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [bands, setBands] = useState<HeatBand[]>(DEFAULT_HEAT_BANDS);
  const [place, setPlace] = useState<string>(HEAT_PLACES[0]!.name);
  const [weather, setWeather] = useState<OpenMeteoCurrent | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error' | 'denied'>('loading');
  const [pace, setPace] = useState('6:00');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    void (async () => {
      setEnabled((await readPublicSetting('heat_guide.enabled', true)) !== false);
      const b = heatBandsSchema.safeParse(await readPublicSetting('heat_guide.bands', DEFAULT_HEAT_BANDS));
      if (b.success) setBands(b.data);
    })();
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    void (async () => {
      setState('loading');
      let lat: number;
      let lon: number;
      if (place === NEAR_ME) {
        const me = await getNearMe();
        if (me.status !== 'ok') {
          if (live) setState('denied');
          return;
        }
        lat = me.lat;
        lon = me.lng;
      } else {
        const p = HEAT_PLACES.find((x) => x.name === place) ?? HEAT_PLACES[0]!;
        lat = p.lat;
        lon = p.lon;
      }
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
      try {
        const res = await fetch(openMeteoUrl(lat, lon), { signal: ctrl.signal });
        const parsed = openMeteoCurrentSchema.safeParse(await res.json());
        if (!live) return;
        if (!res.ok || !parsed.success) throw new Error('bad reply');
        setWeather(parsed.data.current);
        setState('ok');
      } catch {
        if (live) setState('error');
      } finally {
        clearTimeout(timer);
      }
    })();
    return () => {
      live = false;
    };
  }, [place, enabled, attempt]);

  if (enabled === false) {
    return (
      <Screen testID="heat-guide">
        <Notice>The heat guide isn&apos;t available right now.</Notice>
      </Screen>
    );
  }

  const g = weather ? heatGuide(weather.temperature_2m, weather.dew_point_2m, bands) : null;
  const paceS = parseClock(pace);
  const range = (pct: number) => (paceS ? formatPace(slowedPace(paceS, pct)) : '–');

  return (
    <Screen testID="heat-guide">
      <T variant="muted">How much to slow down in today&apos;s heat and humidity, from the weather near you.</T>
      <T variant="caption" style={{ fontWeight: '700' }}>Where</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {HEAT_PLACES.map((p) => (
          <Chip key={p.name} label={p.name} selected={place === p.name} onPress={() => setPlace(p.name)} />
        ))}
        <Chip label="Near me (approximate)" selected={place === NEAR_ME} onPress={() => setPlace(NEAR_ME)} accessibilityHint="Uses your location rounded to about 11 km" />
      </View>
      <T variant="caption">
        Weather from Open-Meteo. We send only {place === NEAR_ME ? 'your position rounded to about 11 km' : 'the town centre'}, never your account, and keep nothing.
      </T>

      {state === 'loading' ? <T variant="muted">Getting the weather…</T> : null}
      {state === 'error' ? (
        <Notice tone="danger">The weather couldn&apos;t be loaded. Check your connection and try again.</Notice>
      ) : null}
      {state === 'denied' ? <Notice>Location is off for RunLime, so pick a town instead.</Notice> : null}
      {state === 'error' ? <Button label="Try again" variant="secondary" onPress={() => setAttempt((n) => n + 1)} /> : null}

      {state === 'ok' && weather && g ? (
        <View testID="heat-result" style={{ gap: 8, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}>
          <T>{`${Math.round(weather.temperature_2m)} °C · humidity ${Math.round(weather.relative_humidity_2m)}% · dew point ${Math.round(weather.dew_point_2m)} °C`}</T>
          <T style={{ fontSize: fontSize.title, fontWeight: '800', color: c.ink }}>{LEVEL_LABEL[g.level]}</T>
          {g.band.maxPct > 0 ? (
            <T>{`Aim for about ${g.band.minPct === g.band.maxPct ? `${g.band.maxPct}` : `${g.band.minPct}–${g.band.maxPct}`}% slower than usual.`}</T>
          ) : (
            <T>Run at your usual pace.</T>
          )}
          {!g.band.hardRunning ? <T>Think twice about a hard run or a race effort today. An easy run, early or late, is a better choice.</T> : null}
          <T testID="heat-hydration">{g.hydration}</T>
        </View>
      ) : null}

      {state === 'ok' && g && g.band.maxPct > 0 ? (
        <View style={{ gap: 6 }}>
          <TextField label="Your usual pace (min:sec per km)" value={pace} onChangeText={setPace} keyboardType="numbers-and-punctuation" testID="heat-pace" />
          <T testID="heat-adjusted">{paceS ? `Today: about ${range(g.band.minPct)}–${range(g.band.maxPct)} /km` : 'Type a pace like 6:00.'}</T>
        </View>
      ) : null}

      <T variant="caption" testID="heat-disclaimer">
        General guidance, not medical advice. Everyone handles heat differently. Slow down or stop if you feel dizzy, sick, confused or unwell, and get help if it doesn&apos;t pass.
      </T>
    </Screen>
  );
}
