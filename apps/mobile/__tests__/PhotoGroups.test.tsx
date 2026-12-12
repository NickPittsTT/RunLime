import { fireEvent, render, screen } from '@testing-library/react-native';
import { RacePhotoGroups } from '@/components/PhotoGrid';
import { groupPhotosByRace } from '@/lib/photoGroups';
import type { PhotoCard } from '@/lib/photos';

// Race-centred photos (owner message 2026-12-12-01 §2): grouped by race and race day, race name and date on each photo.
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('@/lib/profilePhoto', () => ({ useSignedUri: () => null }));

const p = (id: string, over: Partial<PhotoCard> = {}): PhotoCard => ({
  id, user_id: 'u', name: 'Ana', avatar_path: null, event_id: 'e1', event_name: 'Savannah 5K', event_starts_at: '2027-02-01T10:30:00Z',
  event_timezone: 'America/Port_of_Spain', path: `${id}.jpg`, thumb_path: `${id}_t.jpg`, width: 800, height: 600, caption: null,
  comments_enabled: true, created_at: '2027-02-01T12:00:00Z', like_count: 0, liked: false, comment_count: 0, is_mine: false, hidden: null, ...over,
});

beforeAll(() => {
  render(<RacePhotoGroups photos={[]} />).unmount();
});

describe('race photo groups', () => {
  it('groups by race in order of the newest photo; photos without a race go under "Other photos" by posting day', () => {
    const groups = groupPhotosByRace([
      p('a', { event_id: 'e2', event_name: 'Port of Spain 10K', event_starts_at: '2027-03-07T10:00:00Z' }),
      p('b'),
      p('c', { event_id: 'e2', event_name: 'Port of Spain 10K', event_starts_at: '2027-03-07T10:00:00Z' }),
      p('d', { event_id: null, event_name: null, event_starts_at: null, created_at: '2027-01-20T15:00:00Z' }),
    ]);
    expect(groups.map((g) => [g.title, g.date, g.photos.map((x) => x.id).join('')])).toEqual([
      ['Port of Spain 10K', 'Sun, 7 Mar 2027', 'ac'],
      ['Savannah 5K', 'Mon, 1 Feb 2027', 'b'],
      ['Other photos', 'Posted Wed, 20 Jan 2027', 'd'],
    ]);
  });

  it('each photo carries the race name and date; the group links to the race page', () => {
    render(<RacePhotoGroups photos={[p('a'), p('b')]} />);
    expect(screen.getByLabelText('Savannah 5K, Mon, 1 Feb 2027, 2 photos')).toBeTruthy();
    expect(screen.getAllByText('Savannah 5K').length).toBe(3); // the group heading and both photo strips
    expect(screen.getAllByText('Mon, 1 Feb 2027').length).toBe(2);
    fireEvent.press(screen.getByRole('button', { name: 'View race' }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/race/[id]', params: { id: 'e1' } });
  });
});
