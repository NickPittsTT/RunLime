import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState, Linking, Platform, View } from 'react-native';
import { stepHistory, stepGoal, stepProgress, stepWindow } from '@runlime/shared/training';
import { FoldHeader } from '@/components/FoldHeader';
import { Button, Notice, Row, Screen, Segmented, T, TextField } from '@/components/ui';
import { healthReader, healthStatus, openHealthConnectStore, provider } from '@/lib/healthReader';
import { BATTERY_NOTE, SENSOR_LABEL, hasStepSensor, readingsStopped, samplingStatus, sensorAllowed, sensorHistory, startSensor, stopSensor, stoppedHelp } from '@/lib/stepSensor';
import { forgetSteps, loadSteps, saveSteps } from '@/lib/stepPrefs';
import { usePublicSettings, settingNumber } from '@/lib/settings';
import { useSession } from '@/state/session';

type History = ReturnType<typeof stepHistory>;
type Ask = 'health'|'install'|'sensor'|null;

export default function Steps() {
  const { session,profile } = useSession();
  return profile && session?.user.id === profile.id ? <Daily key={profile.id} owner={profile.id} /> : null;
}

/** A day, week or month is partial when its own data says so or (step sensor) when any day inside it is partial. */
function isPartial(period:'daily'|'weekly'|'monthly',row:{ date:string; partial?:boolean },today:string|undefined,days:string[]) {
  if (period === 'daily') return row.date === today || days.includes(row.date);
  if (row.partial) return true;
  if (period === 'monthly') return days.some(d => d.startsWith(row.date));
  const start = Date.parse(row.date);
  return days.some(d => Date.parse(d) >= start && Date.parse(d) < start + 7*86400000);
}

function Daily({ owner }: { owner:string }) {
  const [goal,setGoal] = useState<number>();
  const [input,setInput] = useState('');
  const [connected,setConnected] = useState(false);
  const [source,setSource] = useState<'health'|'sensor'>();
  const [result,setResult] = useState<History>();
  const [partial,setPartial] = useState<string[]>([]);
  const [period,setPeriod] = useState<'daily'|'weekly'|'monthly'>('daily');
  const [historyOpen,setHistoryOpen] = useState(false); // Q24 (owner, 24 Dec): up to 30 rows, closed at first
  const [status,setStatus] = useState('');
  const [notice,setNotice] = useState('');
  const [ask,setAsk] = useState<Ask>(null);
  const [sensorOffered,setSensorOffered] = useState(false);
  const [sensorHere,setSensorHere] = useState(false);
  const [stopped,setStopped] = useState(false);
  const [offFailed,setOffFailed] = useState(false);
  const version = useRef(0);
  const prompting = useRef(false);
  const settings = usePublicSettings();
  const days = Math.min(30,Math.max(1,Math.floor(settingNumber(settings,'steps.history_days',30))));
  const refreshMs = settingNumber(settings,'steps.refresh_seconds',300)*1000;
  const refresh = useCallback(async (prompt=false) => {
    if (prompting.current) return;
    prompting.current = prompt;
    const token = ++version.current;
    // A system permission screen (Health Connect) covers the app, and Android reports that as "background". While a
    // prompt is open that must not cancel this request, or the answer is lost (emulator run 50673135997).
    const current = () => token === version.current && (prompting.current || AppState.currentState !== 'background');
    try {
      const prefs = await loadSteps(owner);
      if (!current()) return;
      setGoal(prefs.goal);
      setConnected(prefs.connected);
      setSource(prefs.source);
      if (!prefs.connected && !prompt) { setResult(undefined); return; }
      setResult(undefined);
      const now = new Date().toISOString();
      const dates = stepWindow(now,days);
      if (prefs.source === 'sensor') {
        setStatus('Checking '+SENSOR_LABEL+'…');
        if (!await sensorAllowed(false)) {
          if (current()) setStatus('Physical activity access is off for RunLime. Turn it on in Android settings, or turn steps off.');
          return;
        }
        const counted = await sensorHistory(owner,dates,now);
        const background = await samplingStatus();
        if (!current()) return;
        setStopped(readingsStopped(background,Date.now()));
        setPartial(counted.partial);
        setResult(stepHistory(counted.rows,dates,now));
        setStatus('Last checked '+new Date().toLocaleTimeString('en-TT',{ timeZone:'America/Port_of_Spain' })+' TT. Days marked partial are incomplete.');
        return;
      }
      setStatus('Checking '+provider+'…');
      const native = await healthReader('steps',prompt);
      if (!current()) return;
      if (native === 'install') {
        setSensorHere(await hasStepSensor());
        if (!current()) return;
        setStatus(provider+' is missing or needs an update on this phone.');
        setAsk('install');
        return;
      }
      if (native === 'unsupported') {
        setStatus(Platform.OS === 'ios' ? 'Unavailable on this iPhone.' : provider+' is unavailable on this phone.');
        if (await hasStepSensor()) setSensorOffered(true);
        return;
      }
      if (native === 'denied') {
        setStatus('Step access denied or revoked. Review '+provider+' permissions.');
        if (await hasStepSensor()) setSensorOffered(true);
        return;
      }
      const raw = await native.steps(dates);
      if (!current()) return;
      const next = stepHistory(raw,dates,new Date().toISOString());
      if (next.stale) return setStatus('Stale data after midnight. Refresh again.');
      // Health Connect is there but nothing writes steps into it today: offer the phone's own sensor (21-01, Redmi).
      if (next.daily[0]?.count == null && Platform.OS === 'android' && await hasStepSensor()) setSensorOffered(true);
      if (!current()) return;
      if (prompt && (!prefs.connected || prefs.source !== 'health')) await saveSteps(owner,{ ...prefs, connected:true, source:'health' });
      if (!current()) return;
      setConnected(true);
      setSource('health');
      setPartial([]);
      setResult(next);
      setStatus('Last checked '+new Date().toLocaleTimeString('en-TT',{ timeZone:'America/Port_of_Spain' })+' TT. Sources may sync late or be offline.');
    } catch {
      if (current()) { setResult(undefined); setStatus('Could not refresh. Data may be stale. Check access and device support.'); }
    } finally { prompting.current = false; }
  },[owner,days]);
  useFocusEffect(useCallback(() => {
    let timer:ReturnType<typeof setTimeout>;
    function update() {
      clearTimeout(timer);
      if (AppState.currentState !== 'active') return;
      void refresh();
      const tomorrow = Date.parse(stepWindow(new Date().toISOString(),1)[0]+'T04:00:00Z')+86400000;
      timer=setTimeout(update,Math.max(1,Math.min(refreshMs,tomorrow-Date.now())));
    }
    function clear() { clearTimeout(timer); if (prompting.current) return; version.current++; setResult(undefined); setStatus(''); }
    update();
    const sub=AppState.addEventListener('change',state => {
      if (state === 'active') update();
      else if (state === 'background') clear();
    });
    return () => { sub.remove(); clear(); };
  },[refresh,refreshMs]));

  /** In context: explain first, then the system prompt (owner messages 2026-12-18-01 §2, 2026-12-20-02 §4). */
  const begin = async () => {
    setNotice(''); setSensorOffered(false);
    const health = await healthStatus();
    if (health === 'available') return setAsk('health');
    const sensor = await hasStepSensor();
    setSensorHere(sensor);
    if (health === 'install') return setAsk('install');
    if (sensor) return setAsk('sensor');
    setStatus('Steps aren’t available on this phone: no '+provider+' and no step sensor.');
  };
  const connectSensor = async () => {
    if (prompting.current) return;
    setAsk(null);
    const token = ++version.current;
    prompting.current = true;
    let started = false;
    try {
      if (!await sensorAllowed(true)) {
        if (token === version.current) setStatus('Physical activity access was refused, so steps stay off. You can allow it later in Android settings.');
        return;
      }
      // FA-10: the choice is saved before the first reading, and steps turned off meanwhile stay off.
      const prefs = await loadSteps(owner);
      if (token !== version.current) return;
      await saveSteps(owner,{ ...prefs, connected:true, source:'sensor' });
      if (token !== version.current) return;
      try { await startSensor(owner); }
      catch (e) { if (token === version.current) await saveSteps(owner,prefs); throw e; }
      if (token !== version.current) {
        // Turned off or signed out while the first reading was taken: stop again, the start may have come after the stop.
        if (!(await loadSteps(owner)).connected) await stopSensor(owner);
        return;
      }
      setConnected(true); setSource('sensor');
      started = true;
    } catch {
      if (token === version.current) setStatus('Could not start the step sensor.');
    } finally { prompting.current = false; }
    if (started) await refresh();
  };

  const total = result?.daily[0]?.count;
  const progress = goal && total != null ? stepProgress(total,goal) : undefined;
  const save = async () => {
    if (prompting.current) return setNotice('Finish connecting first.');
    const token = ++version.current;
    const n = stepGoal.safeParse(/^\d+$/.test(input.trim()) ? Number(input) : null);
    if (!n.success) return setNotice('Choose a positive whole number.');
    try {
      await saveSteps(owner,{ goal:n.data,connected,...(source ? { source } : {}) });
      if (token!==version.current) return;
      setGoal(n.data); setNotice('Goal saved on this phone.');
    } catch { if (token===version.current) setNotice('Could not save your goal.'); }
  };
  const disconnect = async () => {
    version.current++;
    const where = source === 'sensor' ? 'Android settings (Physical activity)' : provider;
    setNotice('Turning steps off…'); setResult(undefined); setStatus(''); setAsk(null);
    try {
      await forgetSteps(owner);
      setGoal(undefined); setConnected(false); setSource(undefined); setInput(''); setPartial([]); setStopped(false); setOffFailed(false);
      setNotice('Steps are off and cleared from this phone. Manage device permissions in '+where+'.');
    } catch {
      // Still offered: the button stays until it worked.
      setOffFailed(true);
      setNotice('Steps could not be turned off completely. This phone may still take step readings. Try again, or take away RunLime’s access in '+where+'.');
    }
  };
  const from = source === 'sensor' ? 'From '+SENSOR_LABEL : 'From '+provider;
  return <Screen>
    <T variant="headline">Daily steps</T>
    <T>Your daily steps for the last {days} days, including today, from {provider} or {SENSOR_LABEL}. Private to you: nothing is uploaded, steps are never on your profile, and they never count on leaderboards or badges.</T>
    {ask === 'health' && <Notice tone="info">
      <T>RunLime reads your daily step totals from {provider} to show them, your goal and your history on this phone. Nothing is uploaded.</T>
      <Button label="Continue" onPress={() => { setAsk(null); void refresh(true); }} />
      <Button variant="secondary" label="Not now" onPress={() => setAsk(null)} />
    </Notice>}
    {ask === 'install' && <Notice tone="info">
      <T>{provider} is a free Google app that keeps your step totals. It isn’t installed on this phone, or it needs an update. {sensorHere ? 'You can install it, or use '+SENSOR_LABEL+' instead.' : 'You can install it from Google Play.'}</T>
      <Button label={'Install '+provider} onPress={() => { setAsk(null); void openHealthConnectStore(); }} />
      {sensorHere && <Button variant="secondary" label="Use this phone’s step sensor" onPress={() => setAsk('sensor')} />}
      <Button variant="secondary" label="Not now" onPress={() => setAsk(null)} />
    </Notice>}
    {ask === 'sensor' && <Notice tone="info">
      <T>RunLime uses {SENSOR_LABEL} to count your daily steps. Android will ask for “Physical activity” access. Steps stay on this phone.</T>
      <T>{BATTERY_NOTE}</T>
      <Button label="Continue" onPress={() => void connectSensor()} />
      <Button variant="secondary" label="Not now" onPress={() => setAsk(null)} />
    </Notice>}
    {!ask && <Button label={connected ? 'Refresh steps' : 'Allow step access'} onPress={() => void (connected ? refresh() : begin())} />}
    {!ask && connected && source !== 'sensor' && <Button variant="secondary" label="Review step access" onPress={() => void refresh(true)} />}
    {!ask && sensorOffered && <Button variant="secondary" label="Use this phone’s step sensor instead" onPress={() => { setSensorOffered(false); setAsk('sensor'); }} />}
    {!!status && <T>{status}</T>}
    {connected && source === 'sensor' && stopped && <Notice tone="info" testID="steps-stopped"><View style={{ gap:8 }}><T>{stoppedHelp()}</T><Button label="Open RunLime’s phone settings" variant="secondary" onPress={() => void Linking.openSettings()} /></View></Notice>}
    {connected && source === 'sensor' && <T variant="caption">{BATTERY_NOTE}</T>}
    {result && <>
      <T variant="headline">{total == null ? (source === 'sensor' ? 'Today unavailable' : 'No steps recorded today in '+provider) : total+' steps today'}</T>
      <T variant="caption">{from}</T>
      {progress && <T>{progress.percent}% of goal · {progress.remaining} steps remaining</T>}
      <T>Today is partial. Missing days are unknown.{Platform.OS==='ios' ? ' Apple Health hides whether access was denied.' : ''}{source === 'sensor' ? ' The step sensor counts from when you turned steps on, and a phone restart can lose some steps.' : ''}</T>
    </>}
    <T variant="title">{goal ? 'Daily goal · '+goal : 'Choose your own goal'}</T>
    <TextField label="Steps per day" keyboardType="number-pad" value={input} onChangeText={setInput} />
    <Button label="Save goal" onPress={() => void save()} />
    {!!notice && <T>{notice}</T>}
    {(connected || goal || offFailed) && <Button variant="secondary" label="Turn steps off and clear" onPress={() => void disconnect()} />}
    {result && <FoldHeader testID="steps-history" title="History" detail={days+' days'} expanded={historyOpen} onPress={() => setHistoryOpen(!historyOpen)} />}
    {result && historyOpen && <>
      <T>Trinidad and Tobago time. Weeks start on Monday. Partial totals include available days only.</T>
      <Segmented label="Period" value={period} onChange={setPeriod} options={[{ value:'daily',label:'Day' },{ value:'weekly',label:'Week' },{ value:'monthly',label:'Month' }]} />
      {result[period].map(row => <Row key={row.date} label={row.date} value={row.count == null ? 'Unavailable' : String(row.count)+(isPartial(period,row,result.daily[0]?.date,partial) ? ' · partial' : '')} />)}
    </>}
  </Screen>;
}
