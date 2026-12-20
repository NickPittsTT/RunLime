import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { stepHistory, stepGoal, stepProgress, stepWindow } from '@runlime/shared/training';
import { Button, Row, Screen, Segmented, T, TextField } from '@/components/ui';
import { healthReader, provider } from '@/lib/healthReader';
import { forgetSteps, loadSteps, saveSteps } from '@/lib/stepPrefs';
import { usePublicSettings, settingNumber } from '@/lib/settings';
import { useSession } from '@/state/session';

type History = ReturnType<typeof stepHistory>;
export default function Steps() {
  const { session,profile } = useSession();
  return profile && session?.user.id === profile.id ? <Daily key={profile.id} owner={profile.id} /> : null;
}

function Daily({ owner }: { owner:string }) {
  const [goal,setGoal] = useState<number>();
  const [input,setInput] = useState('');
  const [connected,setConnected] = useState(false);
  const [result,setResult] = useState<History>();
  const [period,setPeriod] = useState<'daily'|'weekly'|'monthly'>('daily');
  const [status,setStatus] = useState('');
  const [notice,setNotice] = useState('');
  const version = useRef(0);
  const prompting = useRef(false);
  const settings = usePublicSettings();
  const days = Math.min(30,Math.max(1,Math.floor(settingNumber(settings,'steps.history_days',30))));
  const refreshMs = settingNumber(settings,'steps.refresh_seconds',300)*1000;
  const refresh = useCallback(async (prompt=false) => {
    if (prompting.current) return;
    prompting.current = prompt;
    const token = ++version.current;
    const current = () => token === version.current && AppState.currentState !== 'background';
    try {
      const prefs = await loadSteps(owner);
      if (!current()) return;
      setGoal(prefs.goal);
      setConnected(prefs.connected);
      if (!prefs.connected && !prompt) { setResult(undefined); return; }
      setResult(undefined);
      setStatus('Checking '+provider+'…');
      const native = await healthReader('steps',prompt);
      if (!current()) return;
      if (native === 'unsupported') return setStatus('Unavailable. Use Android 14+ with Health Connect or an iPhone with a HealthKit-enabled build.');
      if (native === 'denied') return setStatus('Step access denied or revoked. Review Health Connect permissions.');
      const now = new Date().toISOString();
      const dates = stepWindow(now,days);
      const raw = await native.steps(dates);
      if (!current()) return;
      const next = stepHistory(raw,dates,new Date().toISOString());
      if (next.stale) return setStatus('Stale data after midnight. Refresh again.');
      if (prompt && !prefs.connected) await saveSteps(owner,{ ...prefs, connected:true });
      if (!current()) return;
      setConnected(true);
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
    function clear() { version.current++; clearTimeout(timer); setResult(undefined); setStatus(''); }
    update();
    const sub=AppState.addEventListener('change',state => {
      if (state === 'active') update();
      else if (state === 'background') clear();
    });
    return () => { sub.remove(); clear(); };
  },[refresh,refreshMs]));
  const total = result?.daily[0]?.count;
  const progress = goal && total != null ? stepProgress(total,goal) : undefined;
  const save = async () => {
    if (prompting.current) return setNotice('Finish connecting first.');
    const token = ++version.current;
    const n = stepGoal.safeParse(/^\d+$/.test(input.trim()) ? Number(input) : null);
    if (!n.success) return setNotice('Choose a positive whole number.');
    try {
      await saveSteps(owner,{ goal:n.data,connected });
      if (token!==version.current) return;
      setGoal(n.data); setNotice('Goal saved on this phone.');
    } catch { if (token===version.current) setNotice('Could not save your goal.'); }
  };
  const disconnect = async () => {
    version.current++;
    setResult(undefined); setGoal(undefined); setConnected(false); setInput(''); setStatus('');
    try { await forgetSteps(owner); setNotice('Cleared. Manage device permissions in '+provider+'.'); }
    catch { setNotice('Could not remove preferences. Revoke access in '+provider+'.'); }
  };
  return <Screen>
    <T variant="headline">Daily steps</T>
    <T>Read this phone’s {provider} totals for the last {days} days, including today. Only connect your own device. Source priority and coverage depend on your device and watch.</T>
    <T>Private to this screen. No GPS workout needed. Refreshes while open and on return. Your choice and goal stay on this device until cleared or signed out.</T>
    <Button label={connected ? 'Refresh steps' : 'Allow step access'} onPress={() => void refresh(!connected)} />
    {connected && <Button variant="secondary" label="Review step access" onPress={() => void refresh(true)} />}
    {!!status && <T>{status}</T>}
    {result && <>
      <T variant="headline">{total == null ? 'Today unavailable' : total+' steps today'}</T>
      {progress && <T>{progress.percent}% of goal · {progress.remaining} steps remaining</T>}
      <T>Today is partial. Missing days are unknown.{Platform.OS==='ios' ? ' Apple Health hides whether access was denied.' : ''}</T>
    </>}
    <T variant="title">{goal ? 'Daily goal · '+goal : 'Choose your own goal'}</T>
    <TextField label="Steps per day" keyboardType="number-pad" value={input} onChangeText={setInput} />
    <Button label="Save goal" onPress={() => void save()} />
    {!!notice && <T>{notice}</T>}
    {(connected || goal) && <Button variant="secondary" label="Disconnect and clear goal" onPress={() => void disconnect()} />}
    {result && <>
      <T variant="title">History</T>
      <T>Trinidad and Tobago time. Weeks start on Monday. Partial totals include available days only.</T>
      <Segmented label="Period" value={period} onChange={setPeriod} options={[{ value:'daily',label:'Day' },{ value:'weekly',label:'Week' },{ value:'monthly',label:'Month' }]} />
      {result[period].map(row => <Row key={row.date} label={row.date} value={row.count == null ? 'Unavailable' : String(row.count)+(('partial' in row ? row.partial : row.date===result.daily[0]?.date) ? ' · partial' : '')} />)}
    </>}
  </Screen>;
}
