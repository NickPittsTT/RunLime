/** An in-memory stand-in for expo-file-system: jest.mock('expo-file-system', () => jest.requireActual('../test-utils/fakeFiles')). */
export const disk = new Map<string, string>();
const path = (parts: unknown[]) => parts.map((p) => (p && typeof p === 'object' && 'uri' in p ? String((p as { uri: string }).uri) : String(p)).replace(/\/$/, '')).join('/');

export class File {
  uri: string;
  constructor(...parts: unknown[]) {
    this.uri = path(parts);
  }
  get name() {
    return this.uri.slice(this.uri.lastIndexOf('/') + 1);
  }
  get exists() {
    return disk.has(this.uri);
  }
  create() {
    disk.set(this.uri, '');
  }
  write(text: string) {
    disk.set(this.uri, text);
  }
  delete() {
    if (!disk.delete(this.uri)) throw new Error('no such file');
  }
  static downloadFileAsync = async (url: string, to: File) => {
    to.write(`downloaded ${url}`);
    return to;
  };
}
export class Directory {
  uri: string;
  constructor(...parts: unknown[]) {
    this.uri = path(parts);
  }
  get exists() {
    return this.uri === 'file:///cache' || [...disk.keys()].some((k) => k.startsWith(`${this.uri}/`));
  }
  create() {}
  delete() {
    for (const k of [...disk.keys()]) if (k.startsWith(`${this.uri}/`)) disk.delete(k);
  }
  list() {
    return [...disk.keys()].filter((k) => k.startsWith(`${this.uri}/`) && !k.slice(this.uri.length + 1).includes('/')).map((k) => new File(k));
  }
}
export const Paths = { cache: new Directory('file:///cache') };
