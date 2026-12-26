import { fireEvent, render, screen } from '@testing-library/react-native';
import LegalScreen from '../app/(app)/legal';
import { openWebPage } from '@/lib/legalLinks';

// Owner, 26 Dec 2026 (Part 2, item 4): the ways to get help stay in view, the policies fold together, Follow RunLime by itself.
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/settings', () => ({ usePublicSettings: () => ({ 'social.link_instagram': 'https://instagram.com/runlime' }) }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('@/lib/legalLinks', () => ({ ...jest.requireActual('@/lib/legalLinks'), openWebPage: jest.fn() }));

const POLICIES = ['Privacy Policy', 'Terms of Use', 'Health Disclaimer', 'Moderation Policy', 'Child Safety Policy', 'Community Times'];
it('policies and Follow RunLime fold separately; support and safety stay in view', () => {
  render(<LegalScreen />);
  const help = ['Contact support', 'Report a safety concern', 'Help & support'];
  help.forEach((name) => expect(screen.getByRole('button', { name })).toBeTruthy());
  [...POLICIES, 'RunLime on Instagram'].forEach((name) => expect(screen.queryByRole('button', { name })).toBeNull());
  fireEvent.press(screen.getByRole('button', { name: 'Policies' }));
  POLICIES.forEach((name) => expect(screen.getByRole('button', { name })).toBeTruthy());
  expect(screen.queryByRole('button', { name: 'RunLime on Instagram' })).toBeNull();
  fireEvent.press(screen.getByRole('button', { name: 'Follow RunLime' }));
  expect(screen.getByRole('button', { name: 'RunLime on Instagram' })).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Privacy Policy' }));
  expect(openWebPage).toHaveBeenCalledWith('/legal/privacy');
  help.forEach((name) => expect(screen.getByRole('button', { name })).toBeTruthy());
});
