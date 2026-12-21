import { liveLink } from '@runlime/shared/community';
import { useEffect, useState } from 'react';
import { Share } from 'react-native';
import { config } from '@/lib/config';
import { fetchConnections, type Person } from '@/lib/social';
import { beginSharing, checkSignal, currentShare, shareFresh, stopSharing } from '@/lib/livePosition';
import { Button, Chip, Notice, T } from './ui';

export function LiveSharing({ run }: { run:string }) {
  const [contacts,setContacts] = useState<Person[]>();
  const [ids,setIds] = useState<string[]>([]);
  const [busy,setBusy] = useState(false);
  const [note,setNote] = useState('');
  const [now,setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => { setNow(Date.now()); void checkSignal(); },1000);
    return () => clearInterval(timer);
  },[]);
  const s = currentShare();
  const send = (id:string) => Share.share({ message:'See my current run position in RunLime. Only selected followers can open this link. ' + liveLink(config.webUrl,id) });
  const begin = async () => {
    setBusy(true);
    let id:string|undefined;
    try {
      id = await beginSharing(run,ids);
      if (id) {
        const result = await send(id);
        if (result.action === Share.dismissedAction) await stopSharing(id);
      }
    } catch { if (id) await stopSharing(id); setNote('Could not share. Check your connection and chosen followers.'); }
    finally { setBusy(false); }
  };
  if (s?.run === run) return <>
    <Notice tone={now >= s.expires || shareFresh(s,now) ? 'info' : 'danger'}>{now >= s.expires ? 'Sharing expired' : shareFresh(s,now) ? 'Live position sharing is on' : 'Live sharing has no signal. Followers see your last position and its time; it resumes when your phone reconnects'} · {ids.length || 'Selected'} contacts</Notice>
    <T>Latest possible end {new Date(s.expires).toLocaleTimeString()}. Stop sharing to close the link now.</T>
    <Button variant="danger" label="Stop sharing" onPress={() => {
      setContacts(undefined); setIds([]);
      setNote('Sharing stopped here. Closing link…');
      void stopSharing(s.id).then(closed => setNote(closed ? 'Link closed.' : 'Closure unconfirmed. The last fix expires automatically.')).catch(() => setNote('Could not confirm stop. Check your connection.'));
    }} />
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
