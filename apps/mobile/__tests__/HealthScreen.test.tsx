import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AppState } from 'react-native';
import Health from '../app/(app)/health';

const mockReader = jest.fn();
jest.mock('@/state/session', () => ({ useSession:() => ({ profile:{ id:'alice' }, session:{ user:{ id:'alice' } } }) }));
jest.mock('expo-router', () => ({ useRouter:() => ({ push:jest.fn() }) }));
jest.mock('@/components/Feature', () => ({ Feature:({ children }:{ children:unknown }) => children }));
jest.mock('@/lib/settings', () => ({ usePublicSettings:() => ({}), settingNumber:(_:unknown, __:string, d:number) => d }));
jest.mock('@/lib/healthReader', () => ({
  provider:'Health Connect', openHealthConnectStore:jest.fn(), healthReader:(...a:unknown[]) => mockReader(...a),
}));

const listeners = new Set<(state:string)=>void>();
const emit = (state:string) => { AppState.currentState = state as typeof AppState.currentState; listeners.forEach(l => l(state)); };
beforeEach(() => {
  listeners.clear();
  AppState.currentState = 'active';
  mockReader.mockReset();
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_:string, l:(state:string)=>void) => {
    listeners.add(l); return { remove:() => { listeners.delete(l); } };
  }) as unknown as typeof AppState.addEventListener);
});

it('keeps the answer when the Health Connect screen sends the app to the background (emulator run 50673135997)', async () => {
  let answer:(v:unknown)=>void = () => undefined;
  mockReader.mockImplementationOnce(() => new Promise(r => { answer = r; }));
  render(<Health />);
  fireEvent.press(screen.getByText('View workouts without heart rate'));
  await waitFor(() => expect(mockReader).toHaveBeenCalledWith('workouts', true));
  act(() => { emit('background'); });
  act(() => { emit('active'); });
  await act(async () => { answer('denied'); });
  expect(await screen.findByText(/Import cancelled/)).toBeTruthy();
});
it('still clears results when the app really goes to the background', async () => {
  mockReader.mockResolvedValueOnce({ readWorkouts:async () => [{ type:'run', start:Date.parse('2026-12-19T10:00:00Z'), end:Date.parse('2026-12-19T10:30:00Z'), metres:5000, samples:[] }] });
  render(<Health />);
  fireEvent.press(screen.getByText('View workouts without heart rate'));
  expect(await screen.findByText('Clear results')).toBeTruthy();
  act(() => { emit('background'); });
  await waitFor(() => expect(screen.queryByText('Clear results')).toBeNull());
});
