import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';
import FeedbackScreen from '../app/(app)/feedback';
import SurveyScreen from '../app/(app)/survey';
import { cleanAnswers, deviceModel, sendFeedback } from '@/lib/feedback';

const mockRpc = jest.fn();
const mockCall = jest.fn();
const mockBack = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: (...a: unknown[]) => mockRpc(...a), auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock('@/lib/edgeFunctions', () => ({ callFunction: (...a: unknown[]) => mockCall(...a) }));
jest.mock('expo-router', () => ({ Stack: { Screen: () => null }, useRouter: () => ({ back: mockBack }), useFocusEffect: jest.fn() }));
jest.mock('expo-constants', () => ({ expoConfig: { version: '1.2.3' } }));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn(async () => ({ canceled: false, assets: [{ uri: 'file:///big.png', width: 1080, height: 2400 }] })) }));
jest.mock('expo-image-manipulator', () => ({ SaveFormat: { JPEG: 'jpeg' }, manipulateAsync: jest.fn(async () => ({ uri: 'file:///small.jpg', width: 720, height: 1600 })) }));
jest.mock('@/lib/usage', () => ({ countUsage: jest.fn(), screenBefore: () => 'race/[id]' }));

const SURVEY = {
  id: 's1',
  title: 'RunLime pilot survey',
  intro: 'Every question is optional.',
  closes_at: null,
  questions: [
    { id: 'ease', kind: 'single', text: 'How easy was RunLime to use?', options: ['Easy', 'Hard'] },
    { id: 'used', kind: 'multi', text: 'Which parts did you use?', options: ['Run tracker', 'Chat'] },
    { id: 'other', kind: 'text', text: 'Anything else?' },
  ],
};

beforeEach(() => {
  mockRpc.mockReset();
  mockCall.mockReset();
  Object.defineProperty(Platform, 'constants', { value: { Brand: 'Xiaomi', Model: 'Redmi Note 13' }, configurable: true });
});

describe('6.29 feedback', () => {
  it('phone model is brand + model only', () => {
    expect(deviceModel()).toBe('Xiaomi Redmi Note 13');
  });

  it('without a screenshot it goes straight to the database with the screen, version and phone model', async () => {
    mockRpc.mockResolvedValue({ data: { id: 'f1', path: null }, error: null });
    const r = await sendFeedback({ category: 'bug', message: '  Map froze  ', screen: 'race/[id]', screenshot: null });
    expect(r).toEqual({ ok: true, data: { screenshotSaved: false } });
    expect(mockRpc).toHaveBeenCalledWith('submit_feedback', expect.objectContaining({
      p_category: 'bug', p_message: 'Map froze', p_screen: 'race/[id]', p_app_version: '1.2.3', p_device_model: 'Xiaomi Redmi Note 13', p_with_screenshot: false,
    }));
    expect(mockCall).not.toHaveBeenCalled();
  });

  it('with a screenshot it goes through the feedback Edge Function', async () => {
    mockCall.mockResolvedValue({ ok: true, json: async () => ({ ok: true, id: 'f1', screenshot: true }) });
    const r = await sendFeedback({ category: 'idea', message: 'Dark map please', screen: null, screenshot: { uri: 'file:///s.jpg', width: 10, height: 20 } });
    expect(r).toEqual({ ok: true, data: { screenshotSaved: true } });
    expect(mockCall.mock.calls[0][0]).toBe('feedback');
    expect(mockCall.mock.calls[0][1].body).toBeInstanceOf(FormData);
  });

  it('screen: category and message required; shows what is sent; sends', async () => {
    mockRpc.mockResolvedValue({ data: { id: 'f1', path: null }, error: null });
    render(<FeedbackScreen />);
    expect(screen.getByText('Screen: race/[id]')).toBeTruthy();
    expect(screen.getByText(/Never your location/)).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Send feedback' }));
    expect(await screen.findByText('Choose what your feedback is about.')).toBeTruthy();
    fireEvent.press(screen.getByText('An idea'));
    fireEvent.changeText(screen.getByLabelText('Your feedback'), 'A dark map style');
    fireEvent(screen.getByLabelText('Include the screen name'), 'valueChange', false);
    fireEvent.press(screen.getByRole('button', { name: 'Send feedback' }));
    expect(await screen.findByText('Thank you. Your feedback was sent.')).toBeTruthy();
    expect(mockRpc).toHaveBeenCalledWith('submit_feedback', expect.objectContaining({ p_category: 'idea', p_screen: null }));
  });

  it('screen: a screenshot can be added, previewed and removed', async () => {
    render(<FeedbackScreen />);
    fireEvent.press(screen.getByRole('button', { name: 'Add a screenshot' }));
    expect(await screen.findByLabelText('Your screenshot')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Remove screenshot' }));
    expect(screen.queryByLabelText('Your screenshot')).toBeNull();
  });
});

describe('6.29 pilot survey', () => {
  it('empty answers are dropped and text is trimmed', () => {
    expect(cleanAnswers(SURVEY.questions as never, { ease: '', used: [], other: '  Great  ', x: 'y' })).toEqual({ other: 'Great' });
  });

  it('shows the open survey and sends the answers', async () => {
    mockRpc.mockImplementation(async (fn: string) => (fn === 'my_open_survey' ? { data: [SURVEY], error: null } : { data: null, error: null }));
    render(<SurveyScreen />);
    expect(await screen.findByText('RunLime pilot survey')).toBeTruthy();
    expect(screen.getByText(/unlinked from your account/)).toBeTruthy();
    fireEvent.press(screen.getByText('Easy'));
    fireEvent.press(screen.getByText('Run tracker'));
    fireEvent.press(screen.getByLabelText('Chat'));
    expect(screen.getByText('✓ Chat')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Chat')); // tap again to unselect
    fireEvent.press(screen.getByRole('button', { name: 'Send answers' }));
    expect(await screen.findByText('Thank you. Your answers were sent.')).toBeTruthy();
    expect(mockRpc).toHaveBeenCalledWith('submit_survey_response', { p_survey: 's1', p_answers: { ease: 'Easy', used: ['Run tracker'] } });
  });

  it('says so when no survey is open', async () => {
    mockRpc.mockResolvedValue({ data: [], error: null });
    render(<SurveyScreen />);
    await waitFor(() => expect(screen.getByText(/no survey to answer right now/)).toBeTruthy());
  });
});
