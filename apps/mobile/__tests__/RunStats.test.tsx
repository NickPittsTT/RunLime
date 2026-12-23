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
  it('short walk (Phase 6 carry-over): pace shows from 0.05 km, also for walks saved without a pace; under 50 m it shows –:–', () => {
    const short = { distance_m: 60, moving_seconds: 48, elapsed_seconds: 50, splits: [], calories_est: 3, calories_basis: 'general' as const };
    render(<RunStats run={{ ...short, avg_pace_sec_per_km: 800 }} />);
    expect(screen.getByText('13:20 /km')).toBeTruthy();
    render(<RunStats run={{ ...short, avg_pace_sec_per_km: null }} />);
    expect(screen.getByText('13:20 /km')).toBeTruthy();
    render(<RunStats run={{ ...short, distance_m: 40, moving_seconds: 32, avg_pace_sec_per_km: null }} />);
    expect(screen.getByText('–:– /km')).toBeTruthy();
  });
  it('T-5: says how long there was no position and why Moving time is shorter; nothing when none was missing or it is not known', () => {
    const { rerender } = render(<RunStats run={{ ...base, elapsed_seconds: 3900, missing_seconds: 1440, calories_est: 92, calories_basis: 'weight' }} />);
    expect(screen.getByText('1:05:00')).toBeTruthy();
    expect(screen.getByTestId('missing-time')).toHaveTextContent('No position for 24 min. Distance may be too short. That time counts in Total time, but not in Moving time or pace.');
    for (const missing_seconds of [0, null, undefined]) {
      rerender(<RunStats run={{ ...base, missing_seconds, calories_est: 92, calories_basis: 'weight' }} />);
      expect(screen.queryByTestId('missing-time')).toBeNull();
    }
  });
});
