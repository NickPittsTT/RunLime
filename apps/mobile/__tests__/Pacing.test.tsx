import { fireEvent, render, screen } from '@testing-library/react-native';
import PacingScreen from '../app/(app)/pacing';

beforeAll(async () => {
  render(<PacingScreen />); // warm-up render (RN lazy requires)
  await screen.findByText('Km splits');
});

describe('pacing calculator (6.19)', () => {
  it('works out pace from distance and time, with splits; presets fill the distance', () => {
    render(<PacingScreen />);
    expect(screen.getByText('6:00 /km')).toBeTruthy();
    expect(screen.getByText('Km 5')).toBeTruthy();
    fireEvent.press(screen.getByText('10K'));
    expect(screen.getByText('3:00 /km')).toBeTruthy();
  });
  it('works out finish time from distance and pace', () => {
    render(<PacingScreen />);
    fireEvent.press(screen.getByText('Finish time'));
    fireEvent.press(screen.getByText('Half'));
    fireEvent.changeText(screen.getByTestId('pace-pace'), '6:00');
    expect(screen.getByText(/Finish \(21.098 km\)/)).toBeTruthy();
  });
  it('IR-07: 250 km shows the first 200 km, the finish and "Showing the first 200 km"', () => {
    render(<PacingScreen />);
    fireEvent.press(screen.getByText('Finish time'));
    fireEvent.changeText(screen.getByTestId('pace-distance'), '250');
    fireEvent.changeText(screen.getByTestId('pace-pace'), '6:00');
    expect(screen.getByText('Km 200')).toBeTruthy();
    expect(screen.queryByText('Km 201')).toBeNull();
    expect(screen.getByText('Finish (250 km)')).toBeTruthy();
    expect(screen.getByTestId('pace-rows-note').props.children).toBe('Showing the first 200 km');
  });
  it('asks for two values when one is unreadable', () => {
    render(<PacingScreen />);
    fireEvent.changeText(screen.getByTestId('pace-time'), 'abc');
    expect(screen.getByText(/Enter two of the three/)).toBeTruthy();
  });
});
