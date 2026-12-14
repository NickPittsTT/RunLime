import { useEffect, useState } from 'react';
import { Share } from 'react-native';
import { fetchConnections, type Person } from '@/lib/social';
import { beginSharing, currentShare, stopSharing } from '@/lib/livePosition';
import { Button, Chip, Notice, T } from './ui';

export function LiveSharing({ run }: { run:string }) {
  const [contacts,setContacts] = useState<Person[]>();
  const [ids,setIds] = useState<string[]>([]);
  const [busy,setBusy] = useState(false);
  const [note,setNote] = useState('');
  const [now,setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()),1000);
    return () => clearInterval(timer);
  },[]);
  const s = currentShare();
  const send = (id:string) => Share.share({ message:'See my current run position in RunLime. Only selected followers can open this link. runlime://live?id=' + id });
  const begin = async () => {
    setBusy(true);
    try {
      const id = await beginSharing(run,ids);
      if (id) {
        const result = await send(id);
        if (result.action === Share.dismissedAction) stopSharing();
      }
    } catch { stopSharing(); setNote('Could not share. Check your connection and chosen followers.'); }
    finally { setBusy(false); }
  };
  if (s?.run === run) return <>
    <Notice>{now < Math.min(s.expires,s.until) ? 'Live position sharing is on' : 'Sharing expired or offline'} · {ids.length || 'Selected'} contacts</Notice>
    <T>Latest possible end {new Date(s.expires).toLocaleTimeString()}. Stop sharing to close the link now.</T>
    <Button variant="danger" label="Stop sharing" onPress={() => { stopSharing(); setContacts(undefined); setIds([]); setNote('Sharing stopped here. If offline, the last fix expires automatically.'); }} />
    {!!note && <T>{note}</T>}
    <Button variant="secondary" label="Send link again" onPress={() => void send(s.id).catch(() => setNote('Could not send link.'))} />
  </>;
  return <>
    {note && <T>{note}</T>}
    {!contacts ? <Button variant="secondary" label="Share live position" onPress={() => void fetchConnections().then(c => setContacts(c.followers)).catch(() => setNote('Could not load your followers.'))} /> :
      <>
        <T>Only the followers you select can open the link in RunLime. Sharing continues during pauses until you stop, the run ends or the link expires. It needs a connection. This is not an emergency service.</T>
        {!contacts.length && <T>No approved followers yet.</T>}
        {contacts.map(p => <Chip key={p.id} label={p.display_name} selected={ids.includes(p.id)} onPress={() => setIds(ids.includes(p.id) ? ids.filter(x => x !== p.id) : [...ids,p.id])} />)}
        <Button disabled={busy || !ids.length} label="Start sharing and send link" onPress={() => void begin()} />
        <Button disabled={busy} variant="secondary" label="Cancel" onPress={() => { setContacts(undefined); setIds([]); }} />
      </>}
  </>;
}
