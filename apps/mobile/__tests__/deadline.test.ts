import { deadline, stopOverdue } from '@/lib/deadline';

/** BR-5: whichever clock is first, the timer or a position, the request is ended once. */
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('ended by a position: the timer does not end it a second time', () => {
  const stop = jest.fn();
  deadline(5_000, stop);
  stopOverdue(Date.now() + 6_000);
  jest.advanceTimersByTime(10_000);
  expect(stop).toHaveBeenCalledTimes(1);
});
it('ended by the timer: a position does not end it again; done in time: never', () => {
  const stop = jest.fn();
  deadline(5_000, stop);
  jest.advanceTimersByTime(5_000);
  stopOverdue(Date.now() + 60_000);
  expect(stop).toHaveBeenCalledTimes(1);
  const other = jest.fn();
  deadline(5_000, other)();
  jest.advanceTimersByTime(10_000);
  stopOverdue(Date.now() + 60_000);
  expect(other).not.toHaveBeenCalled();
});
