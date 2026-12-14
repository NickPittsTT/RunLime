import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { FinisherCard } from '@/components/FinisherCard';
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));

// Slice 6.5: finisher card. Race, date, distance, branding; time off by default (D10); never a route or map.
const mockCapture = jest.fn(async () => 'file:///cache/card.png');
const mockShare = jest.fn(async () => undefined);
jest.mock('react-native-view-shot', () => ({ captureRef: (...a: unknown[]) => mockCapture(...(a as [])) }));
jest.mock('expo-sharing', () => ({ shareAsync: (...a: unknown[]) => mockShare(...(a as [])) }));
const mockRpc = jest.fn(async (..._a: unknown[]) => ({ data: null as unknown, error: null }));
jest.mock('@/lib/supabase', () => ({
  supabase: { from: () => ({ select: async () => ({ data: [{ key: 'share.hashtag', value: '#RunLimeTT' }], error: null }) }), rpc: (...a: unknown[]) => mockRpc(...a) },
}));

const props = { raceName: 'Savannah 5K', date: 'Sun 1 Feb 2027', distanceM: 5020, movingSeconds: 1745 };

beforeAll(() => {
  render(<FinisherCard {...props} />).unmount();
});

describe('finisher card (6.5)', () => {
  it('shows race, date, distance and hashtag; time is off until the runner switches it on', async () => {
    render(<FinisherCard {...props} />);
    expect(screen.getByText('Savannah 5K')).toBeTruthy();
    expect(screen.getByText('Sun 1 Feb 2027')).toBeTruthy();
    expect(screen.getByText('5.02 km')).toBeTruthy();
    expect(await screen.findByText('#RunLimeTT')).toBeTruthy();
    expect(screen.queryByText(/^Time /)).toBeNull();
    fireEvent(screen.getByLabelText('Show my time on the card'), 'valueChange', true);
    expect(screen.getByText('Time 29:05 (Tracked)')).toBeTruthy();
  });

  it('shares the card as an image through the share sheet', async () => {
    render(<FinisherCard {...props} />);
    fireEvent.press(screen.getByRole('button', { name: 'Share finisher card' }));
    await waitFor(() => expect(mockShare).toHaveBeenCalledWith('file:///cache/card.png', expect.objectContaining({ mimeType: 'image/png' })));
    expect(mockCapture).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ format: 'png' }));
  });

  it('says so when sharing fails', async () => {
    mockCapture.mockRejectedValueOnce(new Error('no'));
    render(<FinisherCard {...props} />);
    fireEvent.press(screen.getByRole('button', { name: 'Share finisher card' }));
    expect(await screen.findByText('The card could not be shared. Please try again.')).toBeTruthy();
  });

  it('6.18: square by default (1080×1080); tall gives 1080×1920; no third-party story wording', async () => {
    render(<FinisherCard {...props} />);
    expect(screen.getByTestId('finisher-card-square')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Share finisher card' }));
    await waitFor(() => expect(mockCapture).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ width: 1080, height: 1080 })));
    fireEvent.press(screen.getByText('Tall'));
    expect(screen.getByTestId('finisher-card-tall')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Share finisher card' }));
    await waitFor(() => expect(mockCapture).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ width: 1080, height: 1920 })));
    expect(screen.queryByText(/Stories|Reels|Instagram/)).toBeNull();
  });

  it('6.23: a race sponsor appears only when the server returns one (switch on); never without an event', async () => {
    mockRpc.mockResolvedValueOnce({ data: { name: 'Lime Juice Co', line: 'Proud supporter', logo_path: null }, error: null });
    render(<FinisherCard {...props} eventId="e1" />);
    expect(await screen.findByText('Lime Juice Co')).toBeTruthy();
    expect(screen.getByText('Sponsored by')).toBeTruthy();
    expect(mockRpc).toHaveBeenCalledWith('finisher_sponsor', { p_event: 'e1' });
    mockRpc.mockClear();
    render(<FinisherCard {...props} />);
    expect(mockRpc).not.toHaveBeenCalled();
  });
});
