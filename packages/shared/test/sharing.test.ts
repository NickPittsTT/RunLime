import { describe, expect, it } from 'vitest';
import { followLinks, raceShareText } from '../src/community';

describe('sharing (6.5)', () => {
  it('share text: name, date, hashtag, link', () => {
    expect(raceShareText({ name: 'Savannah 5K', date: 'Sun 1 Feb', url: 'https://x.example/e/savannah', hashtag: '#RunLimeTT' })).toBe(
      'Savannah 5K, Sun 1 Feb #RunLimeTT\nhttps://x.example/e/savannah',
    );
  });
  it('drops a malformed or empty hashtag', () => {
    expect(raceShareText({ name: 'A', date: 'B', url: 'https://u', hashtag: 'not a tag' })).toBe('A, B\nhttps://u');
    expect(raceShareText({ name: 'A', date: 'B', url: 'https://u', hashtag: '' })).toBe('A, B\nhttps://u');
  });
  it('follow links: only https links that are set, in order', () => {
    expect(
      followLinks({ 'social.link_x': 'https://x.com/runlime', 'social.link_instagram': 'https://instagram.com/runlime', 'social.link_facebook': '', 'social.link_tiktok': 'http://insecure' }),
    ).toEqual([
      { label: 'Instagram', url: 'https://instagram.com/runlime' },
      { label: 'X', url: 'https://x.com/runlime' },
    ]);
    expect(followLinks(null)).toEqual([]);
  });
});
