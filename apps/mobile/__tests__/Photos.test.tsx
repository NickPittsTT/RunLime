import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import NewPhotoScreen from '../app/(app)/photos/new';
import PhotoScreen from '../app/(app)/photos/[id]';
import { RaceGallery } from '@/components/RaceGallery';

const SETTINGS = [
  { key: 'photos.disclaimer_text', value: 'I took this photo or have the right to share it.' },
  { key: 'photos.disclaimer_note', value: 'Photos are shared at your own risk.' },
  { key: 'photos.disclaimer_version', value: 'upload-2026-12-11-draft1' },
];
const mockRpc = jest.fn();
let mockLiked = false;
let mockSettings: { key: string; value: unknown }[] = SETTINGS;
jest.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: (...a: unknown[]) => mockRpc(...a),
    from: () => ({ select: async () => ({ data: mockSettings, error: null }) }),
    storage: { from: () => ({ createSignedUrls: async (paths: string[]) => ({ data: paths.map((p) => ({ path: p, signedUrl: `https://signed/${p}`, error: null })) }) }) },
    auth: { getSession: async () => ({ data: { session: { access_token: 't' } } }) },
  },
}));
const mockPush = jest.fn();
const mockReplace = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: jest.fn() }),
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (cb: () => void) => {
    const { useEffect } = jest.requireActual<typeof import('react')>('react');
    useEffect(cb, [cb]);
  },
  Stack: { Screen: () => null },
}));
const mockShare = jest.fn(async () => undefined);
const mockDownload = jest.fn(async (_url: string, f: { uri: string }) => f);
jest.mock('expo-sharing', () => ({ shareAsync: (...a: unknown[]) => mockShare(...(a as [])) }));
jest.mock('expo-file-system', () => {
  class File {
    uri: string;
    exists = false;
    constructor(_dir: unknown, name: string) {
      this.uri = `file:///cache/${name}`;
    }
    delete() {}
    static downloadFileAsync = (url: string, f: { uri: string }) => mockDownload(url, f);
  }
  return { File, Paths: { cache: '/cache' } };
});
jest.mock('@/lib/social', () => ({ blockUser: jest.fn(async () => undefined) }));
jest.mock('@/components/Avatar', () => ({ Avatar: () => null }));
const mockPick = jest.fn();
const mockPost = jest.fn();
jest.mock('@/lib/photos', () => ({
  ...jest.requireActual('@/lib/photos'),
  pickPhoto: (...a: unknown[]) => mockPick(...a),
  postPhoto: (...a: unknown[]) => mockPost(...a),
}));

const card = (over: object = {}) => ({
  id: 'p1', user_id: 'u2', name: 'Ana', avatar_path: null, event_id: 'e1', event_name: 'Savannah 5K', path: 'u2/p1.jpg', thumb_path: 'u2/p1_t.jpg',
  width: 1600, height: 1200, caption: 'Finish line', comments_enabled: true, created_at: '2026-12-11T12:00:00Z', like_count: 2, liked: false,
  comment_count: 0, is_mine: false, hidden: null, event_starts_at: '2027-02-01T10:30:00Z', event_timezone: 'America/Port_of_Spain', ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockSettings = SETTINGS;
});

describe('photos (6.7)', () => {
  it('post: the statement starts unticked and Post stays off until it is ticked; the version is sent', async () => {
    mockParams = { eventId: 'e1', name: 'Savannah 5K' };
    mockPick.mockResolvedValue({ photoUri: 'file:///p.jpg', thumbUri: 'file:///t.jpg', width: 1600, height: 1200 });
    mockPost.mockResolvedValue({ ok: true, data: 'p9' });
    render(<NewPhotoScreen />);
    const statement = await screen.findByRole('checkbox', { name: 'I took this photo or have the right to share it.' });
    expect(statement.props.accessibilityState).toEqual({ checked: false });
    fireEvent.press(screen.getByRole('button', { name: 'Choose a photo' }));
    await screen.findByLabelText('The photo you chose');
    expect(screen.getByRole('button', { name: 'Share' }).props.accessibilityState).toMatchObject({ disabled: true });
    fireEvent.press(statement);
    fireEvent.press(screen.getByRole('button', { name: 'Share' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledWith(expect.anything(), { eventId: 'e1', caption: '', disclaimerVersion: 'upload-2026-12-11-draft1' }));
    expect(mockReplace).toHaveBeenCalledWith({ pathname: '/photos/[id]', params: { id: 'p9' } });
  });

  it('photo: cheer, comment, report photo and comment, never a reporter-supplied person', async () => {
    mockParams = { id: 'p1' };
    mockRpc.mockImplementation(async (fn: string) => {
      if (fn === 'photo_detail') return { data: { ...card(), comments: [{ id: 'c1', user_id: 'u3', name: 'Ben', body: 'Nice!', created_at: '2026-12-11T13:00:00Z', is_mine: false }] }, error: null };
      if (fn === 'like_photo') return { data: mockLiked ? 3 : 2, error: null };
      return { data: 'c2', error: null };
    });
    render(<PhotoScreen />);
    mockLiked = true;
    fireEvent.press(await screen.findByRole('button', { name: 'Cheer. 2 cheers.' }));
    const cheered = await screen.findByRole('button', { name: 'Cheered. You and 2 others.' });
    expect(cheered.props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByText('Cheered · 3')).toBeTruthy();
    expect(mockRpc).toHaveBeenCalledWith('like_photo', { p_photo: 'p1', p_like: true });
    expect(screen.queryByText(/like/i)).toBeNull();
    mockLiked = false;
    fireEvent.press(cheered);
    expect(await screen.findByRole('button', { name: 'Cheer. 2 cheers.' })).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Report photo' }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/report', params: { kind: 'photo', ref: 'p1', name: 'Ana' } });
    fireEvent.press(screen.getByText('Report'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/report', params: { kind: 'comment', ref: 'c1', name: 'Ben' } });
    fireEvent.changeText(screen.getByLabelText(/Add a comment/), 'Well run');
    fireEvent.press(screen.getByRole('button', { name: 'Post comment' }));
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('add_photo_comment', { p_photo: 'p1', p_body: 'Well run' }));
  });

  it('cheer: hidden when photos.reactions_enabled is off; never says Like', async () => {
    mockSettings = [...SETTINGS, { key: 'photos.reactions_enabled', value: false }];
    mockParams = { id: 'p1' };
    mockRpc.mockImplementation(async (fn: string) => (fn === 'photo_detail' ? { data: { ...card(), comments: [] }, error: null } : { data: null, error: null }));
    render(<PhotoScreen />);
    await screen.findByText('Finish line');
    await waitFor(() => expect(screen.queryByTestId('reaction-button')).toBeNull());
    expect(screen.queryByText(/like/i)).toBeNull();
  });

  it('own hidden photo: explains it is hidden while reviewed; offers delete, not report', async () => {
    mockParams = { id: 'p1' };
    mockRpc.mockResolvedValue({ data: { ...card({ is_mine: true, hidden: true }), comments: [] }, error: null });
    render(<PhotoScreen />);
    expect(await screen.findByText(/Hidden from everyone while a moderator reviews/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Delete photo' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Report photo' })).toBeNull();
  });

  it('6.11: own photo waiting for approval says so (not the report wording)', async () => {
    mockParams = { id: 'p1' };
    mockRpc.mockResolvedValue({ data: { ...card({ is_mine: true, hidden: true, awaiting_approval: true }), comments: [] }, error: null });
    render(<PhotoScreen />);
    expect(await screen.findByText(/Waiting for approval/)).toBeTruthy();
    expect(screen.queryByText(/Hidden from everyone while a moderator reviews/)).toBeNull();
  });

  it('sharing (6.5): only your own photo has Share; it shares the stored file through the share sheet', async () => {
    mockParams = { id: 'p1' };
    mockRpc.mockResolvedValue({ data: { ...card({ is_mine: true }), comments: [] }, error: null });
    const { unmount } = render(<PhotoScreen />);
    fireEvent.press(await screen.findByRole('button', { name: 'Share photo' }));
    await waitFor(() => expect(mockShare).toHaveBeenCalledWith('file:///cache/runlime-photo-p1.jpg', expect.objectContaining({ mimeType: 'image/jpeg' })));
    expect(mockDownload).toHaveBeenCalledWith('https://signed/u2/p1.jpg', expect.anything());
    unmount();
    mockRpc.mockResolvedValue({ data: { ...card(), comments: [] }, error: null });
    render(<PhotoScreen />);
    await screen.findByRole('button', { name: 'Report photo' });
    expect(screen.queryByRole('button', { name: 'Share photo' })).toBeNull();
  });

  it('race-centred (owner 12 Dec): the photo page shows a race card that opens the race', async () => {
    mockParams = { id: 'p1' };
    mockRpc.mockResolvedValue({ data: { ...card(), comments: [] }, error: null });
    render(<PhotoScreen />);
    const raceCard = await screen.findByTestId('photo-race-card');
    expect(raceCard.props.accessibilityLabel).toBe('Race: Savannah 5K, Mon, 1 Feb 2027. View race');
    fireEvent.press(raceCard);
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/race/[id]', params: { id: 'e1' } });
  });

  it('race gallery: posting only after a check-in', async () => {
    mockRpc.mockResolvedValue({ data: { can_post: false, photos: [card()] }, error: null });
    const { unmount } = render(<RaceGallery eventId="e1" name="Savannah 5K" />);
    expect(await screen.findByText('Runners who checked in at this race can share photos here.')).toBeTruthy();
    expect(screen.getByLabelText(/^Photo by Ana, Savannah 5K, .+: Finish line$/)).toBeTruthy();
    unmount();
    mockRpc.mockResolvedValue({ data: { can_post: true, photos: [] }, error: null });
    render(<RaceGallery eventId="e1" name="Savannah 5K" />);
    fireEvent.press(await screen.findByRole('button', { name: 'Share your photo from this race' }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/photos/new', params: { eventId: 'e1', name: 'Savannah 5K' } });
  });
});
