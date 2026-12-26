import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { coachRules, moduleById, timerPlan } from '@runlime/shared/training';
import SessionTimer from '../app/(app)/session-timer';

// Message 2026-12-21-11 §3 and review disposition CX-35 (map C-42): voice timing with transcript, stop and skip.
const mockSpeak = jest.fn();
const mockStopSpeech = jest.fn();
jest.mock('expo-speech', () => ({ speak: (t: string) => mockSpeak(t), stop: () => mockStopSpeech() }));
const mockAwake = jest.fn(async (_tag: string) => undefined);
const mockSleep = jest.fn();
jest.mock('expo-keep-awake', () => ({ activateKeepAwakeAsync: (t: string) => mockAwake(t), deactivateKeepAwake: (t: string) => mockSleep(t) }));
let mockParams: Record<string, string> = {};
const mockBack = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ back: mockBack, push: jest.fn() }), useLocalSearchParams: () => mockParams }));
jest.mock('@/state/session', () => ({ useSession: () => ({ session: { user: { id: 'alice' } } }) }));
const mockFinish = jest.fn(async (..._a: unknown[]) => undefined);
const mockTold = jest.fn();
jest.mock('@/lib/coachStore', () => ({ saveTold: (_u: string, save: () => Promise<unknown>, pain?: boolean) => { mockTold(pain); void save(); }, finishTimerSession: (...a: unknown[]) => mockFinish(...a), painPaused: (d: { painAt?: number }) => d.painAt !== undefined, asksLevel: () => false, clearCoach: jest.fn(), CoachUnreadable: class extends Error {} }));
let mockCoach: { painAt?: number } = {};
const mockUpdate = jest.fn();
jest.mock('@/lib/useCoach', () => ({ useCoach: () => ({ data: mockCoach, update: mockUpdate, check: async () => mockNow() }) }));
const mockNow = jest.fn(() => 'ready');
/** Start asks the phone once more about a pain pause (IR12-02), then the clock runs. */
const pressStart = () => act(async () => { fireEvent.press(screen.getByTestId('timer-start')); });

const plan = timerPlan(moduleById('whole-body')!, 1, 3);
const seconds = (s: number) => act(() => { jest.advanceTimersByTime(s * 1000); });

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2027-07-05T15:00:00Z') });
  jest.clearAllMocks();
  mockCoach = {};
  mockParams = { module: 'whole-body', level: '1', seed: '3', coach: '2027-07-05' };
});
afterEach(() => jest.useRealTimers());

describe('circuit timer', () => {
  it('plays nothing until Start (no autoplay) and shows the stop signs first', () => {
    render(<SessionTimer />);
    expect(screen.getByText(moduleById('whole-body')!.levels[0].stopIf)).toBeTruthy();
    seconds(30);
    expect(mockSpeak).not.toHaveBeenCalled();
    expect(mockAwake).not.toHaveBeenCalled();
  });

  it('BR-1: after "Pain or unwell" the timer waits, whatever opened it; Resume is offered', () => {
    mockCoach = { painAt: 1 };
    render(<SessionTimer />);
    expect(screen.getByTestId('pain-pause')).toBeTruthy();
    expect(screen.queryByTestId('timer-start')).toBeNull();
    expect(screen.getByText('Resume Coach')).toBeTruthy();
  });

  it('speaks each cue at its second, once, writes it in the transcript, and keeps the screen on while running', async () => {
    render(<SessionTimer />);
    await pressStart();
    seconds(1);
    expect(mockSpeak).toHaveBeenNthCalledWith(1, plan.cues[0]!.text);
    expect(mockAwake).toHaveBeenCalledWith('runlime-session-timer');
    const second = plan.cues[1]!;
    seconds(second.at - 2);
    expect(mockSpeak).toHaveBeenCalledTimes(1); // not early
    seconds(2);
    expect(mockSpeak).toHaveBeenLastCalledWith(second.text);
    expect(mockSpeak).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('timer-transcript')).toHaveTextContent(new RegExp(second.text.replace(/[.?]/g, '.')));
    expect(screen.getByTestId('timer-title')).toHaveTextContent(plan.items[second.item]!.title);
  });

  it('Voice off: cues still appear in the transcript but are not spoken', async () => {
    render(<SessionTimer />);
    await pressStart();
    seconds(1);
    fireEvent.press(screen.getByTestId('timer-voice'));
    seconds(plan.cues[1]!.at);
    expect(mockSpeak).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('timer-transcript')).toHaveTextContent(plan.cues[1]!.text.slice(0, 10), { exact: false });
  });

  it('Skip moves to the next part and says only its start cue; Pause stops the clock and lets the screen sleep', async () => {
    render(<SessionTimer />);
    await pressStart();
    seconds(1);
    fireEvent.press(screen.getByTestId('timer-skip'));
    seconds(1);
    expect(screen.getByTestId('timer-title')).toHaveTextContent(plan.items[1]!.title);
    const spoken = mockSpeak.mock.calls.map((c) => c[0]);
    expect(spoken).toEqual([plan.cues[0]!.text, plan.cues.find((q) => q.item === 1 && q.at === plan.items[0]!.seconds)!.text]);
    fireEvent.press(screen.getByTestId('timer-pause'));
    expect(mockSleep).toHaveBeenCalledWith('runlime-session-timer');
    const left = screen.getByTestId('timer-left').props.children;
    seconds(60);
    expect(screen.getByTestId('timer-left').props.children).toBe(left);
  });

  it('Stop asks first and leaves without recording anything', async () => {
    const alert = jest.spyOn(Alert, 'alert');
    render(<SessionTimer />);
    await pressStart();
    fireEvent.press(screen.getByTestId('timer-stop'));
    const buttons = alert.mock.calls[0]![2]!;
    act(() => buttons.find((b) => b.text === 'Stop')!.onPress!());
    expect(mockBack).toHaveBeenCalled();
    expect(mockFinish).not.toHaveBeenCalled();
  });

  it('at the end: the finish cue, then "How did that feel?"; the answer is saved to the Coach day; pain shows 811 (or 990)', async () => {
    render(<SessionTimer />);
    await pressStart();
    seconds(plan.totalS + 1);
    expect(mockSpeak).toHaveBeenLastCalledWith(plan.cues.at(-1)!.text);
    expect(screen.getByTestId('timer-finished')).toBeTruthy();
    fireEvent.press(screen.getByText(coachRules.wording.feelOptions.pain));
    expect(mockFinish).toHaveBeenCalledWith('alice', '2027-07-05', 'pain', undefined, { module: 'whole-body', kind: 'strength', minutes: Math.round(plan.totalS / 60) });
    expect(screen.getByText(coachRules.wording.pain)).toBeTruthy();
  });

  it('an indoor rain-day session is saved as the indoor swap for that day', async () => {
    mockParams = { module: 'indoor-circuit', level: '1', coach: '2027-07-05', indoor: '1' };
    render(<SessionTimer />);
    await pressStart();
    seconds(timerPlan(moduleById('indoor-circuit')!, 1).totalS + 1);
    fireEvent.press(screen.getByText(coachRules.wording.feelOptions.easy));
    expect(mockFinish).toHaveBeenCalledWith('alice', '2027-07-05', 'easy', 'indoor-circuit', expect.objectContaining({ module: 'indoor-circuit', kind: 'other' }));
  });

  it('after the phone slept, only the latest cue is spoken (no burst), all are in the transcript', async () => {
    render(<SessionTimer />);
    await pressStart();
    seconds(1);
    const n = plan.cues.filter((q) => q.at > 0 && q.at <= 200).length;
    act(() => { jest.setSystemTime(new Date(Date.now() + 199_000)); jest.advanceTimersByTime(250); });
    expect(mockSpeak).toHaveBeenCalledTimes(2);
    expect(n).toBeGreaterThan(1);
    expect(screen.getAllByText(/^\d+:\d\d · /)).toHaveLength(n + 1);
  });
});
