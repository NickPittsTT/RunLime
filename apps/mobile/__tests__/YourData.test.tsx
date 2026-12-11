import { render, screen } from '@testing-library/react-native';

jest.mock('expo-file-system', () => ({ File: jest.fn(), Paths: { cache: '/cache' } }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('@/lib/edgeFunctions', () => ({ callFunction: jest.fn() }));

// eslint-disable-next-line import/first
import YourDataScreen from '../app/(app)/your-data';

describe('Your data (M46, owner test B4.5)', () => {
  it('says the download is a JSON file other apps can read, and that it includes check-ins and runs', () => {
    render(<YourDataScreen />);
    expect(screen.getByText('Your data downloads as a JSON file (a standard format other apps can read).')).toBeTruthy();
    expect(screen.getByText(/check-ins and runs/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Download my data' })).toBeTruthy();
  });
});
