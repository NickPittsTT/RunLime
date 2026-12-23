import AsyncStorage from '@react-native-async-storage/async-storage';
import { _pendingUsage, _resetUsageForTests, countScreen, countUsage, flushUsage, screenBefore, screenPattern, setUsageCountsOn } from '@/lib/usage';

const mockRpc = jest.fn();
let mockSession: object | null = { access_token: 't' };
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: (...a: unknown[]) => mockRpc(...a), auth: { getSession: async () => ({ data: { session: mockSession } }) } } }));

beforeEach(async () => {
  _resetUsageForTests();
  mockRpc.mockReset().mockResolvedValue({ data: 1, error: null });
  mockSession = { access_token: 't' };
  await AsyncStorage.clear();
});

describe('6.29 usage counts', () => {
  it('screen names are route patterns, never ids; groups dropped; home is index', () => {
    expect(screenPattern(['(app)', 'race', '[id]'])).toBe('race/[id]');
    expect(screenPattern(['(app)'])).toBe('index');
    expect(screenPattern(['(app)', 'Photos', 'new'])).toBe('photos/new');
  });

  it('counts screens and features and sends only totals', async () => {
    countScreen(['(app)']);
    countScreen(['(app)', 'race', '[id]']);
    countScreen(['(app)', 'race', '[id]']); // same screen again is not a new visit
    countUsage('run.start.walk');
    countUsage('Not A Key!');
    expect(_pendingUsage()).toEqual({ 'screen:index': 1, 'screen:race/[id]': 1, 'run.start.walk': 1 });
    await flushUsage();
    expect(mockRpc).toHaveBeenCalledWith('record_usage', { p_counts: { 'screen:index': 1, 'screen:race/[id]': 1, 'run.start.walk': 1 } });
    expect(JSON.stringify(mockRpc.mock.calls)).not.toMatch(/user|device|lat|lng/);
    expect(_pendingUsage()).toEqual({});
  });

  it('remembers the screen before Send feedback', () => {
    countScreen(['(app)', 'runs', '[id]']);
    countScreen(['(app)', 'feedback']);
    expect(screenBefore()).toBe('runs/[id]');
  });

  it('turned off in Settings: nothing is counted or sent', async () => {
    await setUsageCountsOn(false);
    countUsage('photo.post');
    await flushUsage();
    expect(mockRpc).not.toHaveBeenCalled();
    expect(await AsyncStorage.getItem('runlime.usageCounts.v1')).toBe('off');
  });

  it('a failed send keeps the counts for the next try; signed out sends nothing', async () => {
    mockRpc.mockResolvedValueOnce({ data: null, error: { message: 'offline' } });
    countUsage('chat.send');
    await flushUsage();
    expect(_pendingUsage()).toEqual({ 'chat.send': 1 });
    mockSession = null;
    await flushUsage();
    expect(mockRpc).toHaveBeenCalledTimes(1);
  });

  it('FA-21: a send that fails after counts were turned off does not bring them back', async () => {
    let fail!: (v: unknown) => void;
    mockRpc.mockImplementationOnce(() => new Promise((r) => { fail = r; }));
    countUsage('chat.send');
    const sending = flushUsage();
    await new Promise((r) => setTimeout(r, 0));
    expect(mockRpc).toHaveBeenCalledTimes(1);
    await setUsageCountsOn(false);
    fail({ data: null, error: { message: 'offline' } });
    await sending;
    expect(_pendingUsage()).toEqual({});
    await setUsageCountsOn(true);
    await flushUsage();
    expect(mockRpc).toHaveBeenCalledTimes(1);
  });
});
