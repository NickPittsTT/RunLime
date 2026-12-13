// Owner 2026-12-12-03 §2c R4 / §2d: every run shows calories in the stats grid, including runs saved by older app
// versions without a calorie value (estimate with the standard weight, labelled in the ⓘ).
import { fireEvent, render, screen } from '@testing-library/react-native';
import { RunStats } from '@/components/RunStats';

const base = { distance_m: 1640, moving_seconds: 1693, elapsed_seconds: 1845, avg_pace_sec_per_km: 1032, splits: [1010] };

beforeAll(() => {
  render(<RunStats run={{ ...base, calories_est: 92, calories_basis: 'weight' }} />);
}, 60_000);

describe('run stats grid', () => {
  it('shows the stats like other exercise apps (km, km/h), calories with its ⓘ', () => {
    render(<RunStats run={{ ...base, calories_est: 92, calories_basis: 'weight' }} />);
    expect(screen.getByText('1.64 km')).toBeTruthy();
    expect(screen.getByText('28:13')).toBeTruthy();
    expect(screen.getByText('30:45')).toBeTruthy();
    expect(screen.getByText('17:12 /km')).toBeTruthy();
    expect(screen.getByText('3.5 km/h')).toBeTruthy();
    expect(screen.getByText('92')).toBeTruthy();
    expect(screen.getByText('Km 1: 16:50 /km')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'About the calorie estimate' }));
    expect(screen.getByTestId('calories-info')).toHaveTextContent(/your weight, pace and distance/);
  });
  it('older run with no calories saved: estimated with the standard weight and labelled', () => {
    render(<RunStats run={{ ...base, calories_est: null, calories_basis: null }} />);
    expect(screen.getByText('92')).toBeTruthy(); // ACSM walking, 70 kg
    fireEvent.press(screen.getByRole('button', { name: 'About the calorie estimate' }));
    expect(screen.getByTestId('calories-info')).toHaveTextContent(/standard body weight/);
  });
});
