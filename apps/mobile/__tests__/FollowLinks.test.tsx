import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import LegalScreen from '../app/(app)/legal';

// Slice 6.5: "Follow RunLime" links in Help & legal. URLs are settings; hidden while empty; https only.
let mockRows: { key: string; value: unknown }[] = [];
jest.mock('@/lib/supabase', () => ({ supabase: { from: () => ({ select: async () => ({ data: mockRows, error: null }) }) } }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('@/lib/legalLinks', () => ({ LEGAL_PAGES: [], openWebPage: jest.fn() }));

beforeAll(() => {
  render(<LegalScreen />).unmount();
});

describe('Follow RunLime (6.5)', () => {
  it('shows only the links that are set', async () => {
    mockRows = [
      { key: 'social.link_instagram', value: 'https://instagram.com/runlime' },
      { key: 'social.link_x', value: '' },
      { key: 'social.link_tiktok', value: 'http://not-https.example' },
    ];
    const spy = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    render(<LegalScreen />);
    fireEvent.press(await screen.findByRole('button', { name: 'Follow RunLime' })); // folded at first
    fireEvent.press(screen.getByRole('button', { name: 'RunLime on Instagram' }));
    expect(spy).toHaveBeenCalledWith('https://instagram.com/runlime');
    expect(screen.queryByRole('button', { name: 'RunLime on X' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'RunLime on TikTok' })).toBeNull();
  });

  it('hides the section while no link is set', async () => {
    mockRows = [];
    render(<LegalScreen />);
    await screen.findByRole('button', { name: 'Contact support' });
    expect(screen.queryByText('Follow RunLime')).toBeNull();
  });
});
