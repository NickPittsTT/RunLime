// Owner, 14 Dec: motivation lines stay a draft until approved (setting voice.motivation_lines_approved, default false).
jest.mock('@react-native-async-storage/async-storage', () => ({}));
// eslint-disable-next-line import/first
import { effectiveVoiceMode, voiceModesOffered } from '@/lib/runPrefs';

describe('voice motivation gate', () => {
  it('not approved: "Updates + motivation" is not offered and a saved coach choice speaks updates only', () => {
    expect(voiceModesOffered(false)).toEqual(['off', 'updates']);
    expect(effectiveVoiceMode('coach', false)).toBe('updates');
    expect(effectiveVoiceMode('updates', false)).toBe('updates');
    expect(effectiveVoiceMode('off', false)).toBe('off');
  });
  it('approved: all three, and the new-user default (coach) becomes Updates + motivation', () => {
    expect(voiceModesOffered(true)).toEqual(['off', 'updates', 'coach']);
    expect(effectiveVoiceMode('coach', true)).toBe('coach');
    expect(effectiveVoiceMode('off', true)).toBe('off');
  });
});
