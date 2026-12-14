import { useState } from 'react';
import { Linking } from 'react-native';
import { Feature } from './Feature';
import { Button, LinkRow, T } from './ui';

export const players = { 'Spotify':'spotify:', 'Apple Music':'music:', 'YouTube Music':'youtubemusic://' } as const;

export function Music() {
  const [open,setOpen] = useState(false);
  const [message,setMessage] = useState('');
  return <Feature id="music" title="Music">
    <Button label="Open music" variant="secondary" onPress={() => setOpen(!open)} />
    {open && Object.entries(players).map(([name,url]) => <LinkRow key={name} label={name} onPress={() => {
      setMessage('');
      void Linking.openURL(url).then(() => setOpen(false)).catch(() => setMessage('Could not open this player. Try another app.'));
    }} />)}
    {!!message && <T>{message}</T>}
  </Feature>;
}
