import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert, Linking, Modal } from 'react-native';
import ChatListScreen from '../app/(app)/chat/index';
import ChatScreen from '../app/(app)/chat/[id]';
import ChatReportScreen from '../app/(app)/chat/report';
import ChatSettingsScreen from '../app/(app)/chat/settings';
import { ActionSheet } from '@/components/ActionSheet';
import { canDeleteForEveryone, CHAT_HELP, linkParts, openLinkWithWarning, previewText, type ChatMessage, type InboxItem } from '@/lib/chat';
import { friendlyError } from '@/lib/errors';
import { notificationTarget } from '@/lib/notifications';

const mockRpc = jest.fn();
const mockPush = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    useFocusEffect: (cb: () => void) => useEffect(cb, [cb]),
    useRouter: () => ({ push: mockPush, back: mockBack, replace: mockPush }),
    useLocalSearchParams: () => mockParams,
    Stack: { Screen: () => null },
  };
});
jest.mock('@/lib/supabase', () => {
  const channel = { on: () => channel, subscribe: () => channel };
  return { supabase: { rpc: (...a: unknown[]) => mockRpc(...a), channel: () => channel, removeChannel: () => Promise.resolve(), storage: { from: () => ({ createSignedUrls: () => Promise.resolve({ data: [] }) }) } } };
});
jest.mock('@/lib/edgeFunctions', () => ({ callFunction: jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true }) })) }));

const settings = { enabled: true, who_can_message: 'mutual', notifications: true, suspended_until: null, max_group_members: 25, delete_for_everyone_minutes: 15, max_chars: 2000 };
const item = (over: Partial<InboxItem> = {}): InboxItem => ({
  id: 'c1', kind: 'direct', muted: false, status: 'active', role: 'member', title: 'Cara', other_user_id: 'u2', other_avatar_path: null,
  member_count: 2, last_message_at: '2026-12-14T10:00:00Z', last: { body: 'See you at 5:30', image: false, deleted: false, mine: false, sender: 'Cara', at: '2026-12-14T10:00:00Z' },
  unread: 2, ...over,
});
const msg = (over: Partial<ChatMessage> = {}): ChatMessage => ({
  id: 'm1', sender_id: 'u2', sender: 'Cara', mine: false, body: 'Hello', image_path: null, image_width: null, image_height: null,
  deleted: false, removed: false, at: '2026-12-14T10:00:00Z', status: null, ...over,
});
const thread = (over: Record<string, unknown> = {}, messages: ChatMessage[] = [msg()]) => ({
  conversation: { id: 'c1', kind: 'direct', status: 'active', role: 'member', muted: false, title: 'Cara', other_user_id: 'u2', members: null, can_send: true, ...over },
  messages,
});

function rpcWith(map: Record<string, unknown>) {
  mockRpc.mockImplementation((fn: string) => Promise.resolve(fn in map ? { data: map[fn], error: null } : { data: null, error: null }));
}

beforeAll(async () => {
  rpcWith({ chat_inbox: [], chat_unread_count: { chats: 0, requests: 0 } });
  render(<ChatListScreen />); // warm-up render (RN lazy requires)
  await screen.findByText(/No chats yet/);
});
beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
});

describe('chat helpers (6.27)', () => {
  it('finds web links so they can open behind a warning', () => {
    expect(linkParts('Route: https://example.org/loop. See you')).toEqual([
      { text: 'Route: ' },
      { text: 'https://example.org/loop', url: 'https://example.org/loop' },
      { text: '. See you' },
    ]);
    expect(linkParts('www.example.org')).toEqual([{ text: 'www.example.org', url: 'https://www.example.org' }]);
    expect(linkParts('no links here')).toEqual([{ text: 'no links here' }]);
  });
  it('list previews: who wrote it, photos and deleted messages', () => {
    expect(previewText(item())).toBe('See you at 5:30');
    expect(previewText(item({ last: { body: null, image: true, deleted: false, mine: true, sender: 'Ana', at: '' } }))).toBe('You: Photo');
    expect(previewText(item({ kind: 'group', last: { body: 'Hi all', image: false, deleted: false, mine: false, sender: 'Ben', at: '' } }))).toBe('Ben: Hi all');
    expect(previewText(item({ last: { body: null, image: false, deleted: true, mine: false, sender: 'Cara', at: '' } }))).toBe('Message deleted');
  });
  it('delete for everyone only for your own message, within the time limit', () => {
    const now = new Date('2026-12-14T10:10:00Z').getTime();
    expect(canDeleteForEveryone(msg({ mine: true }), 15, now)).toBe(true);
    expect(canDeleteForEveryone(msg({ mine: true }), 5, now)).toBe(false);
    expect(canDeleteForEveryone(msg({ mine: false }), 15, now)).toBe(false);
  });
  it('chat refusals from the server are shown as written', () => {
    expect(friendlyError({ code: '42501', message: 'You can\'t message this person', hint: 'chat_refused' })).toBe('You can\'t message this person');
    expect(friendlyError({ code: 'P0001', message: 'Chat is turned off at the moment', hint: 'chat_off' })).toBe('Chat is turned off at the moment');
    expect(friendlyError({ code: '42501', message: 'permission denied for table x' })).toBe('You don\'t have permission to do that.');
  });
  it('says plainly that chat is not end-to-end encrypted', () => {
    expect(CHAT_HELP).toContain('not end-to-end encrypted');
  });
  it('a chat notification opens the chat', () => {
    expect(notificationTarget({ id: '', kind: 'chat_message', title: '', body: '', data: { conversation_id: 'c9' }, created_at: '', read_at: null })).toEqual({ pathname: '/chat/[id]', params: { id: 'c9' } });
  });
  it('links ask before leaving RunLime', () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    openLinkWithWarning('https://example.org/x');
    expect(alert.mock.calls[0]?.[0]).toBe('You are leaving RunLime');
    expect(open).not.toHaveBeenCalled();
    const buttons = alert.mock.calls[0]?.[2] as { text: string; onPress?: () => void }[];
    buttons.find((b) => b.text === 'Open link')?.onPress?.();
    expect(open).toHaveBeenCalledWith('https://example.org/x');
  });
});

describe('chat list', () => {
  it('shows chats with unread counts, and requests in their own tab', async () => {
    rpcWith({ chat_inbox: [item()], chat_unread_count: { chats: 1, requests: 3 } });
    render(<ChatListScreen />);
    expect(await screen.findByText('Cara')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getByText('Requests (3)')).toBeTruthy();
    fireEvent.press(screen.getByText('Requests (3)'));
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('chat_inbox', { p_requests: true }));
    expect(screen.getByText(/no notification/)).toBeTruthy();
  });
});

describe('a chat', () => {
  it('a message request offers Accept, Delete request, Block and Report; no box to reply before accepting', async () => {
    mockParams = { id: 'c1' };
    rpcWith({ chat_messages: thread({ status: 'request' }), my_chat_settings: settings });
    render(<ChatScreen />);
    expect(await screen.findByText('Cara wants to message you.')).toBeTruthy();
    expect(screen.queryByTestId('chat-input')).toBeNull();
    fireEvent.press(screen.getByText('Accept'));
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('answer_chat_request', { p_conversation: 'c1', p_accept: true }));
    expect(screen.getByText('Block')).toBeTruthy();
    expect(screen.getByText('Report')).toBeTruthy();
  });

  it('sends a message; shows Sent / Delivered on your own messages', async () => {
    mockParams = { id: 'c1' };
    rpcWith({ chat_messages: thread({}, [msg(), msg({ id: 'm2', mine: true, sender: 'Ana', body: 'On my way', status: 'delivered' })]), my_chat_settings: settings, send_chat_message: 'm3' });
    render(<ChatScreen />);
    expect(await screen.findByText(/Delivered/)).toBeTruthy();
    fireEvent.changeText(screen.getByTestId('chat-input'), '  Running late  ');
    fireEvent.press(screen.getByText('Send'));
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('send_chat_message', { p_conversation: 'c1', p_body: 'Running late' }));
  });

  it('removed and deleted messages show no text', async () => {
    mockParams = { id: 'c1' };
    rpcWith({ chat_messages: thread({}, [msg({ removed: true, body: null }), msg({ id: 'm2', deleted: true, body: null })]), my_chat_settings: settings });
    render(<ChatScreen />);
    expect(await screen.findByText('Removed by RunLime moderators')).toBeTruthy();
    expect(screen.getByText('Message deleted')).toBeTruthy();
  });

  it('long-press menu: every action shows (Android alerts drop all but three buttons, so chat uses its own sheet)', async () => {
    mockParams = { id: 'c1' };
    rpcWith({ chat_messages: thread({}, [msg()]), my_chat_settings: settings });
    render(<ChatScreen />);
    fireEvent(await screen.findByTestId('chat-message-m1'), 'longPress');
    expect(screen.getByText('Delete for me')).toBeTruthy();
    expect(screen.getByText('Report this message')).toBeTruthy();
    fireEvent.press(screen.getByText('Delete for me'));
    await waitFor(() => expect(screen.queryByText('Report this message')).toBeNull());
  });

  it('suspended or removed: no box to send', async () => {
    mockParams = { id: 'c1' };
    rpcWith({ chat_messages: thread({ can_send: false }), my_chat_settings: settings });
    render(<ChatScreen />);
    expect(await screen.findByText(/can't send messages in this chat/)).toBeTruthy();
    expect(screen.queryByTestId('chat-input')).toBeNull();
  });
});

describe('report and settings', () => {
  it('report a message: choose a reason; "May involve a minor" gets the child-safety answer', async () => {
    mockParams = { conversationId: 'c1', messageId: 'm1' };
    rpcWith({ report_chat: 'r1' });
    render(<ChatReportScreen />);
    expect(screen.getByText(/up to 20 messages before it/)).toBeTruthy();
    fireEvent.press(screen.getByText('Send report'));
    expect(await screen.findByText('Choose a reason.')).toBeTruthy();
    fireEvent.press(screen.getByText('May involve a minor'));
    fireEvent.press(screen.getByText('Send report'));
    await waitFor(() =>
      expect(mockRpc).toHaveBeenCalledWith('report_chat', { p_category: 'minor_involved', p_message: 'm1', p_conversation: null, p_details: '' }),
    );
    expect(await screen.findByText(/call the police on 999/)).toBeTruthy();
  });

  it('who can message you: four choices, people who follow each other by default', async () => {
    rpcWith({ my_chat_settings: settings });
    render(<ChatSettingsScreen />);
    expect(await screen.findByText('People who follow each other (default)')).toBeTruthy();
    fireEvent.press(screen.getByText('Nobody'));
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('set_chat_privacy', { p_who: 'nobody' }));
    expect(await screen.findByText(/No one can start a new chat with you/)).toBeTruthy();
  });
});

describe('action sheet', () => {
  it('shows every action and Cancel; Back closes it', () => {
    const onClose = jest.fn();
    const onPress = jest.fn();
    const names = ['Mute', 'Report this chat', 'Block', 'Delete chat', 'Leave group'];
    render(<ActionSheet open title="Cara" actions={names.map((text) => ({ text, onPress }))} onClose={onClose} />);
    for (const n of [...names, 'Cancel']) expect(screen.getByText(n)).toBeTruthy();
    fireEvent.press(screen.getByText('Leave group'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent(screen.UNSAFE_getByType(Modal), 'requestClose');
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
