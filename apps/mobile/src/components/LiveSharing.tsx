import { liveLink } from '@runlime/shared/community';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Share, View } from 'react-native';
import { config } from '@/lib/config';
import { fetchConnections, type Person } from '@/lib/social';
import { beginSharing, checkSignal, currentShare, shareFresh, stopSharing } from '@/lib/livePosition';
import { SharingNotice } from './SharingNotice';
import { Button, Chip, LinkRow, Notice, T } from './ui';

export function LiveSharing({ run }: { run:string }) {
  const router = useRouter();
  const [contacts,setContacts] = useState<Person[]>();
  const [requests,setRequests] = useState(0);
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
      id = await beginSharing(run,ids,contacts?.filter(p => ids.includes(p.id)).map(p => p.display_name));
      setContacts(undefined); setIds([]);
      if (id) {
        const result = await send(id);
        if (result.action === Share.dismissedAction) await stopSharing(id);
      }
    } catch { if (id) await stopSharing(id); setNote('Sharing did not start. Check your connection and the followers you chose.'); }
    finally { setBusy(false); }
  };
  if (s?.run === run) return <>
    <Notice tone={now >= s.expires || shareFresh(s,now) ? 'info' : 'danger'}>{(now >= s.expires ? 'Sharing expired'
      : shareFresh(s,now) ? 'Live position sharing is on'
        : 'Live sharing has no signal. Followers see your last position and its time; it resumes when your phone reconnects') + (s.names?.length ? ` · ${s.names.join(', ')}` : '')}</Notice>
    <T>Latest possible end {new Date(s.expires).toLocaleTimeString()}. Stop sharing to close the link now.</T>
    <Button variant="danger" label="Stop sharing" onPress={() => {
      setContacts(undefined); setIds([]); setNote('');
      void stopSharing(s.id).catch(() => undefined); // SharingNotice says when the link is really closed
    }} />
    {!!note && <T>{note}</T>}
    <Button variant="secondary" label="Send link again" onPress={() => void send(s.id).catch(() => setNote('Could not send link.'))} />
  </>;
  const open = () => void fetchConnections().then(c => { setNote(''); setRequests(c.requests?.length ?? 0); setContacts(c.followers); }).catch(() => setNote('Could not load your followers. Check your connection.'));
  return <>
    <SharingNotice />
    {!!note && <Notice tone="danger">{note}</Notice>}
    {!contacts ? <Button variant="secondary" label="Share live position" onPress={open} /> :
      <View testID="share-step" style={{ gap:12 }}>
        <Notice tone="info"><T style={{ fontWeight:'800' }}>Sharing has NOT started. Nobody can see your position.</T></Notice>
        {contacts.length ? <>
          <T>Choose who can see you, then press Start. Only they can open the link, in RunLime. Sharing continues during pauses until you stop it, the run ends or the link expires. It needs a connection. This is not an emergency service.</T>
          {contacts.map(p => <Chip key={p.id} label={p.display_name} selected={ids.includes(p.id)} onPress={() => setIds(ids.includes(p.id) ? ids.filter(x => x !== p.id) : [...ids,p.id])} />)}
          {!ids.length && <T variant="muted">Choose at least one follower to start.</T>}
          <Button disabled={busy || !ids.length} label="Start sharing and send link" onPress={() => void begin()} />
        </> : requests ? <>
          <T>{`You have no approved followers yet, but ${requests === 1 ? '1 request is waiting: approve it' : `${requests} requests are waiting: approve them`} to share with that person.`}</T>
          <LinkRow label={requests === 1 ? 'See the request' : 'See the requests'} onPress={() => router.push({ pathname:'/people',params:{ tab:'requests' } })} />
        </> : <T>You have no followers yet, and no requests waiting. Live sharing only works with people who follow you. Ask the person to open RunLime, find you by name under Followers and press Follow; then approve the request. People you follow cannot see you unless they follow you too.</T>}
        <Button disabled={busy} variant="secondary" label="Cancel" onPress={() => { setContacts(undefined); setIds([]); }} />
      </View>}
  </>;
}
