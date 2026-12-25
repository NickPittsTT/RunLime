/** Q26: build 12 has no live location for followers. What build 11 left open is closed, and nothing can start it again. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { closeOldSharing } from '@/lib/oldLiveSharing';

const mockState: Record<string, unknown> = {};
const mockKept: Record<string, unknown> = {};
jest.mock('@/lib/runDb', () => ({
  getState: (k: string) => mockState[k] ?? null, setState: (k: string, v: unknown) => void (mockState[k] = v),
  getKept: (k: string) => mockKept[k] ?? null, setKept: (k: string, v: unknown) => void (mockKept[k] = v),
}));
let mockUser: string | null = 'me';
const mockRpc = jest.fn(async (..._: unknown[]) => ({ error: null as unknown }));
jest.mock('@/lib/supabase', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: mockUser ? { user: { id: mockUser } } : null } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
const mockCancel = jest.fn(async (_: string) => undefined);
const mockDrop = jest.fn(async (_: string) => undefined);
jest.mock('expo-notifications', () => ({ cancelScheduledNotificationAsync: (id: string) => mockCancel(id), deleteNotificationChannelAsync: (id: string) => mockDrop(id) }));
jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));

const share = (over = {}) => ({ id: 'a', owner: 'me', run: 'r', expires: Date.now() + 3600_000, sent: 0, until: 0, ttl: 45_000, interval: 12_000, ...over });
beforeEach(() => {
  jest.clearAllMocks();
  mockRpc.mockImplementation(async () => ({ error: null }));
  for (const o of [mockState, mockKept]) for (const k of Object.keys(o)) delete o[k];
  mockUser = 'me';
});

it('a share that was on at the update is closed on the server, and everything kept for it goes', async () => {
  mockState.share = share();
  mockKept.share_people = { owner: 'me', ids: ['f1'] };
  await expect(closeOldSharing()).resolves.toBe(true);
  expect(mockRpc.mock.calls).toEqual([['close_live', { p_id: 'a' }]]);
  expect(mockState.share).toBeNull();
  expect(mockKept.live_closing).toEqual([]);
  expect(mockKept.share_people).toBeNull();
  expect(mockCancel).toHaveBeenCalledWith('runlime-live-no-signal');
  expect(mockDrop).toHaveBeenCalledWith('live-sharing');
});
it('without a connection it stays on the list, and is closed later', async () => {
  mockState.share = share();
  mockRpc.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ error: { message: 'busy' } });
  await expect(closeOldSharing()).resolves.toBe(false);
  await expect(closeOldSharing()).resolves.toBe(false);
  await expect(closeOldSharing()).resolves.toBe(true);
});
it('another account never closes it; past its own end nothing is needed', async () => {
  mockState.share = share();
  mockUser = 'other';
  await expect(closeOldSharing()).resolves.toBe(false);
  expect(mockRpc).not.toHaveBeenCalled();
  mockKept.live_closing = [share({ expires: Date.now() - 1 })];
  await expect(closeOldSharing()).resolves.toBe(true);
  expect(mockRpc).not.toHaveBeenCalled();
});
it('nothing in the app can open a live share, send a position to one or read one', () => {
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : /\.tsx?$/.test(f.name) ? [join(dir, f.name)] : []));
  const all = [join(__dirname, '../src'), join(__dirname, '../app')].flatMap(files);
  expect(all.length).toBeGreaterThan(100);
  const found = all.filter((f) => /['"](open_live|live_fix|read_live)['"]|Share live position|location with followers/.test(readFileSync(f, 'utf8')));
  expect(found).toEqual([]);
});
