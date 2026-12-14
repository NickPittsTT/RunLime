import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { OfficialResults } from '@/components/OfficialResults';

const mockRpc = jest.fn();
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: (...a: unknown[]) => mockRpc(...a) } }));

const rows = Array.from({ length: 12 }, (_, i) => ({ id: `r${i + 1}`, place: i + 1, bib: String(100 + i), name: i === 1 ? 'Ana Ramdeen' : `Runner ${i + 1}`, category: null, distance: null, time_s: 1080 + i * 30, is_me: false }));
const data = (over: Partial<(typeof rows)[number]>[] = []) => ({ imported_at: '2027-01-25T12:00:00Z', source_note: 'Official sheet', rows: rows.map((r, i) => ({ ...r, ...(over[i] ?? {}) })) });

beforeAll(async () => {
  mockRpc.mockResolvedValue({ data: data(), error: null });
  render(<OfficialResults eventId="e1" />); // warm-up render (RN lazy requires)
  await screen.findByText(/^Official results from/);
});
beforeEach(() => jest.clearAllMocks());

describe('official results (6.21)', () => {
  it('shows the top 10, apart from RunLime times; no matching until the runner searches and opts in', async () => {
    mockRpc.mockResolvedValue({ data: data(), error: null });
    render(<OfficialResults eventId="e1" />);
    expect(await screen.findByText('1. Runner 1 · 18:00')).toBeTruthy();
    expect(screen.getByText('Official results from the race organiser')).toBeTruthy();
    expect(screen.getByText(/counts for leaderboards and badges once you tap/)).toBeTruthy();
    expect(screen.getByText('Top 10 of 12. Search to find anyone else.')).toBeTruthy();
    expect(screen.queryByText('This is me')).toBeNull();
    expect(screen.queryByText('Report')).toBeNull();
    fireEvent.changeText(screen.getByTestId('results-search'), 'ramdeen');
    fireEvent.press(screen.getByText('This is me'));
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('claim_result', { p_result: 'r2', p_claim: true }));
  });

  it('labelled with the organiser; any line can be reported (wrong details, or a name to take down)', async () => {
    mockRpc.mockResolvedValue({ data: { ...data(), from: 'Savannah Striders' }, error: null });
    render(<OfficialResults eventId="e1" />);
    expect(await screen.findByText('Official results from Savannah Striders')).toBeTruthy();
    fireEvent.changeText(screen.getByTestId('results-search'), 'ramdeen');
    fireEvent.press(screen.getByText('Report'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/report', params: { kind: 'result', ref: 'r2', name: 'Ana Ramdeen' } });
  });

  it('your own line is shown with an undo', async () => {
    mockRpc.mockResolvedValue({ data: data([{}, { is_me: true }]), error: null });
    render(<OfficialResults eventId="e1" />);
    expect(await screen.findByText('Your result: 2. Ana Ramdeen · 18:30')).toBeTruthy();
    fireEvent.press(screen.getByText("This isn't me"));
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('claim_result', { p_result: 'r2', p_claim: false }));
  });

  it('visitors without an account can read but not claim; no results = no section', async () => {
    mockRpc.mockResolvedValue({ data: data(), error: null });
    render(<OfficialResults eventId="e1" guest />);
    fireEvent.changeText(await screen.findByTestId('results-search'), 'ramdeen');
    expect(screen.getByText('2. Ana Ramdeen · 18:30')).toBeTruthy();
    expect(screen.queryByText('This is me')).toBeNull();
    expect(screen.queryByText('Report')).toBeNull();
    mockRpc.mockResolvedValue({ data: null, error: null });
    const { toJSON } = render(<OfficialResults eventId="e2" />);
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('event_results', { p_event: 'e2' }));
    expect(toJSON()).toBeNull();
  });
});
