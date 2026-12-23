/** MR7-05 (owner message 2026-12-21-13): the "no signal" warning is booked 2 minutes ahead and re-booked at each
 *  accepted fix, so it fires even if GPS stops or the phone pauses RunLime. */
import { beginSharing, checkSignal, currentShare, sendPosition, stopSharing } from '@/lib/livePosition';
import { NO_SIGNAL, NO_SIGNAL_ID, NO_SIGNAL_MS } from '@/lib/liveAlerts';

const mockState: Record<string, unknown> = {};
const mockRpc = jest.fn();
const mockAlert = jest.fn();
const mockSchedule = jest.fn(async () => 'id');
const mockCancel = jest.fn(async () => undefined);
jest.mock('expo-notifications', () => ({
  scheduleNotificationAsync: (...a: unknown[]) => mockSchedule(...(a as [])),
  cancelScheduledNotificationAsync: (...a: unknown[]) => mockCancel(...(a as [])),
  setNotificationChannelAsync: async () => null,
  AndroidImportance: { HIGH: 4 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));
jest.mock('@/lib/supabase', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: 'runner' } } } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock('@/lib/settings', () => ({ readPublicSetting: async (_: string, d: unknown) => d }));
jest.mock('@/lib/runDb', () => ({ getState: (k: string) => mockState[k], setState: (k: string, v: unknown) => { mockState[k] = v; }, runOwner:() => 'runner', getKept:(k:string) => mockState['kept.'+k] ?? null, setKept:(k:string,v:unknown) => { mockState['kept.'+k]=v; } }));
jest.mock('@/lib/liveAlerts', () => ({ ...jest.requireActual('@/lib/liveAlerts'), liveAlert: (m: unknown) => mockAlert(m) }));

const id = 'd62a53f8-1e52-4676-9673-c68f4f023c16';
const start = Date.parse('2026-12-21T10:00:00Z');
let clock = start;
const fixAt = (t: number) => ({ timestamp: t, coords: { latitude: 10.5, longitude: -61.4 } });
const booked = () => mockSchedule.mock.calls.map((c) => {
  const req = (c as unknown as [{ identifier: string; content: { title: string }; trigger: { date: Date } }])[0];
  return { id: req.identifier, title: req.content.title, at: req.trigger.date.getTime() };
});

async function open(hours = 4) {
  mockRpc.mockResolvedValueOnce({ data: { id, expires: new Date(clock + hours * 3600000).toISOString() }, error: null });
  await beginSharing('run', ['friend']);
}
beforeEach(() => {
  clock = start;
  jest.spyOn(Date, 'now').mockImplementation(() => clock);
  for (const m of [mockRpc, mockAlert, mockSchedule, mockCancel]) m.mockClear();
  mockRpc.mockReset();
  mockState.active = { id: 'run' };
  mockState.share = null;
});
afterEach(() => jest.restoreAllMocks());

it('books the warning for 2 minutes after sharing starts, with no position in it', async () => {
  await open();
  expect(booked()).toEqual([{ id: NO_SIGNAL_ID, title: NO_SIGNAL.title, at: start + NO_SIGNAL_MS }]);
  expect(JSON.stringify(mockSchedule.mock.calls)).not.toMatch(/10\.5|61\.4/);
  expect(currentShare()?.armed).toBe(true);
});

it('each accepted fix replaces the booking (cancel, then 2 minutes after that fix): only ever one', async () => {
  await open();
  clock += 30000;
  mockRpc.mockResolvedValueOnce({ data: true, error: null });
  await sendPosition('run', fixAt(clock));
  expect(mockCancel).toHaveBeenCalledWith(NO_SIGNAL_ID);
  expect(booked().at(-1)).toEqual({ id: NO_SIGNAL_ID, title: NO_SIGNAL.title, at: clock + NO_SIGNAL_MS });
  expect(new Set(booked().map((b) => b.id)).size).toBe(1);
});

it('a refused or failed send does not move the booking (the warning still fires 2 minutes after the last accepted fix)', async () => {
  await open();
  const before = mockSchedule.mock.calls.length;
  clock += 30000;
  mockRpc.mockResolvedValueOnce({ data: null, error: { message: 'offline' } });
  await sendPosition('run', fixAt(clock));
  expect(mockSchedule.mock.calls.length).toBe(before);
});

it('when booked, the app does not post a second warning itself after 2 minutes', async () => {
  await open();
  clock += NO_SIGNAL_MS + 1000;
  await checkSignal();
  expect(currentShare()?.noSignal).toBe(true);
  expect(mockAlert).not.toHaveBeenCalled();
});

it('if booking fails (notifications off), the app warns itself when it next runs', async () => {
  mockSchedule.mockRejectedValueOnce(new Error('notifications off'));
  await open();
  expect(currentShare()?.armed).toBe(false);
  clock += NO_SIGNAL_MS + 1000;
  await checkSignal();
  expect(mockAlert).toHaveBeenCalledWith(NO_SIGNAL);
});

it('stopping sharing cancels the booking; nothing is booked past the link\'s expiry', async () => {
  await open();
  mockRpc.mockResolvedValueOnce({ data: true, error: null });
  await stopSharing(id);
  expect(mockCancel).toHaveBeenLastCalledWith(NO_SIGNAL_ID);
  mockSchedule.mockClear();
  mockState.share = null;
  await open(1 / 60); // a link that expires in 1 minute
  expect(mockSchedule).not.toHaveBeenCalled();
});
