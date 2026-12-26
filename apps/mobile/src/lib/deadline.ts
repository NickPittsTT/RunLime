/**
 * BR-5: a time limit that also works with the screen off. JavaScript's timers stand still while RunLime is in the background and
 * the phone sleeps (React Native pauses them between location batches), so a request that hangs, as when the phone changes
 * network, could block the emergency link's next positions for minutes. The clock is therefore also read at every position
 * (tracker.ts), which is when the phone is awake.
 */
const waiting = new Set<{ at: number; end: () => void }>();

/** Calls `stop` after `ms`, by the timer or by the first position after that. Returns "it is done". */
export function deadline(ms: number, stop: () => void): () => void {
  const done = () => {
    clearTimeout(timer);
    waiting.delete(item);
  };
  const end = () => {
    done(); // first: whichever clock comes second finds nothing left to end
    stop();
  };
  const item = { at: Date.now() + ms, end };
  const timer = setTimeout(end, ms);
  waiting.add(item);
  return done;
}
/** Ends everything past its time. */
export function stopOverdue(now = Date.now()): void {
  for (const item of [...waiting]) if (now >= item.at) item.end();
}
/** Waits for `job`, but no longer than `ms` (undefined then; the job itself goes on). The timer never outlives the job. */
export async function atMost<T>(job: Promise<T>, ms: number): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([job, new Promise<undefined>((r) => { timer = setTimeout(() => r(undefined), ms); })]);
  } finally {
    clearTimeout(timer);
  }
}
