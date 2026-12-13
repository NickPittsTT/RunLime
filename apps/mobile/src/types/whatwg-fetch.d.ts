// whatwg-fetch 3.6 ships no TypeScript types; it exports a standard fetch built on XMLHttpRequest.
declare module 'whatwg-fetch' {
  export const fetch: typeof globalThis.fetch;
}
