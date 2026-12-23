import { File, disk } from '../test-utils/fakeFiles';
import { dropExports, exportFile, KEEP_SHARED_MS, shareAndDrop } from '@/lib/exportFile';

// FA-12: files made for sharing never stay on the phone.
jest.mock('expo-file-system', () => jest.requireActual('../test-utils/fakeFiles'));
const mockShare = jest.fn(async (..._a: unknown[]) => undefined);
jest.mock('expo-sharing', () => ({ shareAsync: (...a: unknown[]) => mockShare(...a) }));
const options = { mimeType: 'application/json', dialogTitle: 'Save' };
beforeEach(() => {
  disk.clear();
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

it('deletes a minute after the share window closes, so the other app can read it first', async () => {
  const file = exportFile('runlime-my-data.json');
  file.write('{}');
  await shareAndDrop(file, options);
  expect(disk.size).toBe(1);
  jest.advanceTimersByTime(KEEP_SHARED_MS);
  expect(disk.size).toBe(0);
});
it('deletes at once when sharing fails', async () => {
  mockShare.mockRejectedValueOnce(new Error('no app'));
  const file = exportFile('runlime-my-data.json');
  file.write('{}');
  await expect(shareAndDrop(file, options)).rejects.toThrow('no app');
  expect(disk.size).toBe(0);
});
it('the next opening removes what an app closed too early left, also from older versions, and nothing else', async () => {
  exportFile('runlime-coach.json').write('{}');
  for (const old of ['runlime-my-data.json', 'runlime-coach.json', 'runlime-run-2026-12-23-abc.gpx', 'runlime-photo-p1.jpg', 'ReactNative-snapshot-image12.png', 'map-tiles.db']) {
    new File('file:///cache', old).write('x');
  }
  await dropExports();
  expect([...disk.keys()]).toEqual(['file:///cache/map-tiles.db']);
});
it('no screen shares a file in any other way', () => {
  const fs = jest.requireActual<typeof import('node:fs')>('node:fs');
  const root = jest.requireActual<typeof import('node:path')>('node:path').join(__dirname, '..');
  const files = ['app', 'src'].flatMap((d) => (fs.readdirSync(`${root}/${d}`, { recursive: true }) as string[]).map((f) => `${root}/${d}/${f}`)).filter((f) => /\.tsx?$/.test(f));
  expect(files.filter((f) => /shareAsync\(/.test(fs.readFileSync(f, 'utf8'))).map((f) => f.slice(root.length + 1))).toEqual(['src/lib/exportFile.ts']);
});
