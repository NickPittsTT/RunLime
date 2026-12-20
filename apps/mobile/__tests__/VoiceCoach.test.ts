import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CoachConfig } from '@runlime/shared/runs';
import { coachOnFixes, coachOnStop, HOLD_MS, resetCoach } from '@/lib/voiceCoach';
import { clearRunPrefs, getVoicePrefs } from '@/lib/runPrefs';

const mockSpeak = jest.fn();
const mockStop = jest.fn();
let mockSpeaking = false;
jest.mock('expo-speech', () => ({
  speak: (t: string) => mockSpeak(t),
  stop: () => mockStop(),
  isSpeakingAsync: async () => mockSpeaking,
}));

const cfg: CoachConfig = { mode: 'updates', every: 'km', timeEveryMin: 0, goalM: null, bestPaceS: null, activity: 'run' };
const tick = (distanceM: number, movingS: number, extra: object = {}) => ({ distanceM, movingS, elapsedS: movingS, avgPaceSPerKm: movingS / (distanceM / 1000), paused: false, autoPaused: false, ...extra });

beforeEach(() => {
  resetCoach();
  mockSpeak.mockClear();
  mockStop.mockClear();
  mockSpeaking = false;
});

describe('voice coach on the phone (slice 6.28)', () => {
  it('Off says nothing', async () => {
    expect(await coachOnFixes('r', { ...cfg, mode: 'off' }, tick(1010, 300), 0)).toBeNull();
    expect(mockSpeak).not.toHaveBeenCalled();
  });

  it('says each km once, never in the first 30 s', async () => {
    await coachOnFixes('r', cfg, tick(100, 20), 0);
    expect(mockSpeak).not.toHaveBeenCalled();
    const said = await coachOnFixes('r', cfg, tick(1005, 300), 1000);
    expect(said).toMatch(/1 kilometre/);
    expect(await coachOnFixes('r', cfg, tick(1100, 330), 2000)).toBeNull();
    expect(mockSpeak).toHaveBeenCalledTimes(1);
  });

  it('never over another message: waits while speaking, drops it after the hold time', async () => {
    await coachOnFixes('r', cfg, tick(100, 40), 0);
    mockSpeaking = true;
    expect(await coachOnFixes('r', cfg, tick(1005, 300), 1000)).toBeNull();
    mockSpeaking = false;
    expect(await coachOnFixes('r', cfg, tick(1050, 315), 5000)).toMatch(/1 kilometre/);
    // A second message held too long is dropped, not said late.
    mockSpeaking = true;
    await coachOnFixes('r', cfg, tick(2005, 600), 10000);
    mockSpeaking = false;
    expect(await coachOnFixes('r', cfg, tick(2050, 615), 10000 + HOLD_MS + 1)).toBeNull();
    expect(mockSpeak).toHaveBeenCalledTimes(1);
  });

  it('silent while paused or auto-paused', async () => {
    await coachOnFixes('r', cfg, tick(100, 40), 0);
    expect(await coachOnFixes('r', cfg, tick(1005, 300, { paused: true }), 1000)).toBeNull();
    expect(await coachOnFixes('r', cfg, tick(1006, 300, { autoPaused: true }), 2000)).toBeNull();
    expect(mockSpeak).not.toHaveBeenCalled();
  });

  it('reopened part-way through a run: no burst of old announcements', async () => {
    expect(await coachOnFixes('r2', cfg, tick(4200, 1300), 0)).toBeNull();
    expect(await coachOnFixes('r2', cfg, tick(5003, 1550), 1000)).toMatch(/5 kilometres/);
  });

  it('Stop stops current speech, then says the finish', () => {
    const said = coachOnStop(cfg, { distanceM: 5010, movingS: 1500, avgPaceSPerKm: 299 });
    expect(mockStop).toHaveBeenCalled();
    expect(said).toMatch(/^Run finished/);
    expect(mockSpeak).toHaveBeenCalledWith(said);
    expect(coachOnStop(undefined, { distanceM: 1, movingS: 1, avgPaceSPerKm: null })).toBeNull();
  });

  it('speech errors never reach the run', async () => {
    mockSpeak.mockImplementationOnce(() => {
      throw new Error('tts');
    });
    await coachOnFixes('r', cfg, tick(100, 40), 0);
    await expect(coachOnFixes('r', cfg, tick(1005, 300), 1000)).resolves.toMatch(/kilometre/);
  });
});

describe('voice settings defaults (owner message 2026-12-13-06 §2)', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });
  it('new user: Updates + motivation, every km', async () => {
    expect(await getVoicePrefs()).toEqual({ mode: 'coach', every: 'km', timeEveryMin: 0 });
  });
  it('existing user (run settings saved before): Off', async () => {
    await AsyncStorage.setItem('runlime.autoPause.v1', 'on');
    expect((await getVoicePrefs()).mode).toBe('off');
  });
  it('6.16 spoken updates every ½ km carry over as Updates only, every ½ km', async () => {
    await AsyncStorage.setItem('runlime.voice.v1', 'half');
    expect(await getVoicePrefs()).toEqual({ mode: 'updates', every: 'half', timeEveryMin: 0 });
  });
  it('the first answer is saved; sign-out clears it', async () => {
    await getVoicePrefs();
    await AsyncStorage.setItem('runlime.weightKg.v1', '70');
    expect((await getVoicePrefs()).mode).toBe('coach');
    await clearRunPrefs();
    expect(await AsyncStorage.getItem('runlime.voiceMode.v2')).toBeNull();
  });
});

it('uses a current workout cue ahead of a distance update and drops queued stale steps', async () => {
  expect(await coachOnFixes('w',cfg,tick(12,10),1000,{ index:0,text:'Early' })).toBeNull();
  mockSpeaking = true;
  expect(await coachOnFixes('w',cfg,tick(1001,300),2000,{ index:1,text:'Run' })).toBeNull();
  mockSpeaking = false;
  expect(await coachOnFixes('w',cfg,tick(1002,301),2100,{ index:2 })).toBeNull();
  expect(await coachOnFixes('w',cfg,tick(2001,600),3000,{ index:3,text:'Walk' })).toBe('Walk');
  expect(await coachOnFixes('w',cfg,tick(2001,600,{ paused:true }),3100,{ index:3,text:'Paused' })).toBeNull();
});
