import { deleteQueuedFiles, deleteStoredFiles } from '../../../supabase/functions/_shared/files';

// FA-13: the helper behind all four file functions (plain fetch, so it runs here too).
type Call = [string, unknown];
const service = (answers: Record<string, () => Response | Promise<Response>>) => {
  const calls: Call[] = [];
  return { calls, fn: async (path: string, init?: RequestInit) => (calls.push([path, JSON.parse(String(init?.body))]), answers[path]!()) };
};
const reply = (ok: boolean, body: unknown = null) => () => ({ ok, status: ok ? 200 : 500, json: async () => body }) as Response;
const DELETE = '/storage/v1/object/photos';
const QUEUE = '/rest/v1/rpc/queue_file_deletions';
beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => undefined));

it('a refused delete and an unreachable store are both written down', async () => {
  for (const answer of [reply(false), () => Promise.reject(new Error('down'))]) {
    const s = service({ [DELETE]: answer, [QUEUE]: reply(true) });
    expect(await deleteStoredFiles(s.fn, 'photos', ['a', null, 'b'])).toBe(false);
    expect(s.calls).toEqual([[DELETE, { prefixes: ['a', 'b'] }], [QUEUE, { p_bucket: 'photos', p_paths: ['a', 'b'] }]]);
  }
});
it('a delete that works writes nothing down; no files, no calls', async () => {
  const s = service({ [DELETE]: reply(true) });
  expect(await deleteStoredFiles(s.fn, 'photos', ['a'])).toBe(true);
  expect(await deleteStoredFiles(s.fn, 'photos', [null])).toBe(true);
  expect(s.calls).toHaveLength(1);
});
it('the daily purge tries each store again', async () => {
  const s = service({
    '/rest/v1/rpc/due_file_deletions': reply(true, [{ bucket: 'photos', path: 'a' }, { bucket: 'avatars', path: 'b' }]),
    [DELETE]: reply(true), '/storage/v1/object/avatars': reply(false), [QUEUE]: reply(true),
  });
  expect(await deleteQueuedFiles(s.fn)).toBe(1);
});
