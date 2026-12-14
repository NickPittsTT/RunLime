import { manipulateAsync } from 'expo-image-manipulator';
import { pickChatImage } from '@/lib/chat';

// Owner, 14 Dec: photos and chat images are compressed harder for the free storage plan (settings, default 1280 px, 0.7).
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/edgeFunctions', () => ({ callFunction: jest.fn() }));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn(async () => ({ canceled: false, assets: [{ uri: 'file:///p.jpg', width: 4000, height: 3000 }] })) }));
jest.mock('expo-image-manipulator', () => ({ SaveFormat: { JPEG: 'jpeg' }, manipulateAsync: jest.fn(async () => ({ uri: 'file:///s.jpg', width: 1280, height: 960 })) }));

it('chat photos: resized to the longest side and quality from settings', async () => {
  await pickChatImage();
  expect(manipulateAsync).toHaveBeenLastCalledWith('file:///p.jpg', [{ resize: { width: 1280 } }], { compress: 0.7, format: 'jpeg' });
  await pickChatImage(1024, 0.6);
  expect(manipulateAsync).toHaveBeenLastCalledWith('file:///p.jpg', [{ resize: { width: 1024 } }], { compress: 0.6, format: 'jpeg' });
});
