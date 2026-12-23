import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/**
 * FA-12: files made only to be shared (my data, Coach export, run file, pictures). They live in one cache folder that
 * is never backed up. RunLime's copy goes a minute after the share window closes, because some apps still read the file
 * just after it; at once when sharing fails; and at the next opening or sign-out if the app was closed before that.
 */
const FOLDER = 'runlime-share';
export const KEEP_SHARED_MS = 60_000;
type Options = { mimeType: string; dialogTitle: string; UTI?: string };

const folder = () => new Directory(Paths.cache, FOLDER);
/** An empty file to write to. */
export function exportFile(name: string): File {
  const dir = folder();
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const file = new File(dir, name);
  if (file.exists) file.delete();
  return file;
}
const drop = (file: File) => {
  try {
    if (file.exists) file.delete();
  } catch {
    // dropExports() at the next opening takes it
  }
};
/** Shares a file and then deletes it. Rejects when it could not be shared (the file is gone by then). */
export async function shareAndDrop(file: File, options: Options): Promise<void> {
  try {
    await Sharing.shareAsync(file.uri, options);
  } catch (e) {
    drop(file);
    throw e;
  }
  setTimeout(() => drop(file), KEEP_SHARED_MS);
}
/** App opening, sign-out and account change: nothing made for sharing stays, also files of older app versions. */
export async function dropExports(): Promise<void> {
  const dir = folder();
  if (dir.exists) dir.delete();
  for (const f of Paths.cache.list()) {
    if (f instanceof File && /^(runlime-(my-data|coach|run-|photo-)|ReactNative-snapshot-image)/.test(f.name)) f.delete();
  }
}
