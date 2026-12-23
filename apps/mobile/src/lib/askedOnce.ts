/**
 * FA-08: which accounts need no more asking about a notice for now. One answer per account, never one for the whole
 * phone, and only for a short time, so that a new version of the text is asked for without restarting the app.
 */
export const ASK_AGAIN_MS = 10 * 60_000;

export function askedOnce() {
  const done = new Map<string, number>();
  return {
    settled: (user: string | undefined, now = Date.now()) => {
      const at = user ? done.get(user) : undefined;
      return at !== undefined && now >= at && now - at < ASK_AGAIN_MS;
    },
    settle: (user: string | undefined, now = Date.now()) => {
      if (user) done.set(user, now);
    },
    reset: () => done.clear(),
  };
}
