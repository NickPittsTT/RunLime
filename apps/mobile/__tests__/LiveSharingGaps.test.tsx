/** MR7-01 (owner messages 2026-12-21-04/-05): gaps make live sharing stale, never end it. */
import { act, render, screen } from '@testing-library/react-native';
import { AppState } from 'react-native';
import Live from '../app/(app)/live';
import { beginSharing, checkSignal, currentShare, sendPosition, shareFresh } from '@/lib/livePosition';
import { NO_SIGNAL, SIGNAL_BACK, lastUpdate } from '@/lib/liveAlerts';

const mockState: Record<string,unknown> = {};
const mockRpc = jest.fn();
const mockAlert = jest.fn();
jest.mock('expo-router', () => ({ useLocalSearchParams:() => ({ id:'d62a53f8-1e52-4676-9673-c68f4f023c16' }) }));
jest.mock('@/components/RaceMap', () => ({ RaceMap:({ label }:{ label:string }) => { const { Text } = jest.requireActual('react-native'); return <Text>{'map: '+label}</Text>; } }));
jest.mock('@/lib/supabase', () => ({ supabase:{ auth:{ getSession:async () => ({ data:{ session:{ user:{ id:'runner' } } } }) }, rpc:(...a:unknown[]) => mockRpc(...a) } }));
jest.mock('@/lib/settings', () => ({ usePublicSettings:() => ({}), settingNumber:(_:unknown,__:string,d:number) => d, readPublicSetting:async (_:string,d:unknown) => d }));
jest.mock('@/lib/runDb', () => ({ getState:(k:string) => mockState[k], setState:(k:string,v:unknown) => { mockState[k]=v; }, runOwner:() => 'runner', getKept:(k:string) => mockState['kept.'+k] ?? null, setKept:(k:string,v:unknown) => { mockState['kept.'+k]=v; } }));
// Notifications unavailable here (booking fails), so the app's own fallback warning is tested; the booked warning
// (MR7-05) is tested in LiveNoSignalBooked.test.ts.
jest.mock('@/lib/liveAlerts', () => ({ ...jest.requireActual('@/lib/liveAlerts'), liveAlert:(m:unknown) => mockAlert(m), armNoSignal:async () => false, disarmNoSignal:async () => undefined }));

const id = 'd62a53f8-1e52-4676-9673-c68f4f023c16';
let clock = Date.parse('2026-12-21T10:00:00Z');
const fixAt = (t:number) => ({ timestamp:t, coords:{ latitude:10.5, longitude:-61.4 } });
beforeEach(async () => {
  clock = Date.parse('2026-12-21T10:00:00Z');
  jest.spyOn(Date,'now').mockImplementation(() => clock);
  mockRpc.mockReset();
  mockAlert.mockReset();
  mockState.active = { id:'run' };
  mockState.share = null;
  mockRpc.mockResolvedValueOnce({ data:{ id, expires:new Date(clock + 4*3600000).toISOString() }, error:null });
  await beginSharing('run',['friend']);
});
afterEach(() => jest.restoreAllMocks());

it('a network gap keeps sharing open (no close), marks it stale, and the next accepted fix resumes it', async () => {
  mockRpc.mockResolvedValueOnce({ data:true, error:null });
  await sendPosition('run',fixAt(clock));
  expect(shareFresh(currentShare()!)).toBe(true);
  // 90 s of failed sends (dead spot).
  for (let i = 1; i <= 6; i++) {
    clock += 15000;
    mockRpc.mockResolvedValueOnce({ data:null, error:{ message:'offline' } });
    await sendPosition('run',fixAt(clock));
  }
  expect(currentShare()?.id).toBe(id);
  expect(shareFresh(currentShare()!)).toBe(false);
  expect(mockRpc).not.toHaveBeenCalledWith('close_live',expect.anything());
  clock += 15000;
  mockRpc.mockResolvedValueOnce({ data:true, error:null });
  await sendPosition('run',fixAt(clock));
  expect(shareFresh(currentShare()!)).toBe(true);
});

it('tells the runner once after 2 minutes without an accepted fix, and again when it resumes', async () => {
  clock += 119000;
  await checkSignal();
  expect(mockAlert).not.toHaveBeenCalled();
  clock += 2000;
  await checkSignal();
  await checkSignal();
  expect(mockAlert).toHaveBeenCalledTimes(1);
  expect(mockAlert).toHaveBeenCalledWith(NO_SIGNAL);
  expect(JSON.stringify(NO_SIGNAL)).not.toMatch(/\d+\.\d+/);
  mockRpc.mockResolvedValueOnce({ data:true, error:null });
  await sendPosition('run',fixAt(clock));
  expect(mockAlert).toHaveBeenLastCalledWith(SIGNAL_BACK);
  expect(currentShare()?.noSignal).toBe(false);
});

it('a GPS gap (no fixes at all) is noticed when fixes come back, before the send interval', async () => {
  mockRpc.mockResolvedValueOnce({ data:true, error:null });
  await sendPosition('run',fixAt(clock));
  clock += 150000;
  mockRpc.mockResolvedValueOnce({ data:true, error:null });
  await sendPosition('run',fixAt(clock));
  expect(mockAlert.mock.calls.map(c => c[0])).toEqual([NO_SIGNAL,SIGNAL_BACK]);
});

it('expiry still ends sharing and closes the link', async () => {
  clock += 4*3600000;
  mockRpc.mockResolvedValue({ data:null, error:null });
  await sendPosition('run',fixAt(clock));
  expect(currentShare()).toBeNull();
  expect(mockRpc).toHaveBeenLastCalledWith('close_live',{ p_id:id });
});

it('lastUpdate: nothing while fresh, seconds then minutes once stale', () => {
  const now = Date.parse('2026-12-21T10:10:00Z');
  expect(lastUpdate(new Date(now-30000).toISOString(),now,45)).toBeUndefined();
  expect(lastUpdate(new Date(now-50000).toISOString(),now,45)).toBe('Last update 50 s ago');
  expect(lastUpdate(new Date(now-3*60000).toISOString(),now,45)).toBe('Last update 3 min ago');
});

describe('follower view', () => {
  beforeEach(() => { mockRpc.mockReset(); AppState.currentState = 'active'; });
  it('after a gap shows the last known position with "Last update N min ago" in a warning', async () => {
    mockRpc.mockResolvedValue({ data:{ lat:10.5, lng:-61.4, at:new Date(clock-3*60000).toISOString(), stale:true, remaining:3600 }, error:null });
    render(<Live />);
    expect(await screen.findByText(/Last update 3 min ago/)).toBeTruthy();
    expect(screen.getByText('map: Latest shared position')).toBeTruthy();
    expect(screen.getByText('This is not an emergency service.')).toBeTruthy();
  });
  it('a fresh position shows its time without a warning', async () => {
    mockRpc.mockResolvedValue({ data:{ lat:10.5, lng:-61.4, at:new Date(clock-5000).toISOString(), stale:false, remaining:3600 }, error:null });
    render(<Live />);
    expect(await screen.findByText(/Last position at/)).toBeTruthy();
    expect(screen.queryByText(/Last update/)).toBeNull();
  });
  it('an open link with no fix yet says it is waiting for the first position', async () => {
    mockRpc.mockResolvedValue({ data:{ lat:null, lng:null, at:null, stale:true, remaining:3600 }, error:null });
    render(<Live />);
    expect(await screen.findByText(/Waiting for the first position/)).toBeTruthy();
  });
  it('a closed or expired link shows nothing', async () => {
    mockRpc.mockResolvedValue({ data:null, error:null });
    render(<Live />);
    expect(await screen.findByText(/This link may have expired/)).toBeTruthy();
    await act(async () => undefined);
  });
});
