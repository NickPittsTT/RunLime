import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { dismissLinkClosed, keepLink, linkNotice, onLinkChange, stopLink } from '@/lib/emergencyLink';
import { Button, Notice, T } from './ui';

const clock = (at: number) => new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

/** The notice about the emergency link, kept up to date: at every change and every 15 seconds while there is one. */
export function useLinkNotice() {
  // A new object each time: two changes in the same millisecond must both be drawn.
  const [tick, setTick] = useState(() => ({ now: Date.now() }));
  const n = linkNotice(tick.now);
  const some = !!n;
  useEffect(() => onLinkChange(() => setTick({ now: Date.now() })), []);
  useEffect(() => {
    if (!some) return;
    const timer = setInterval(() => setTick({ now: Date.now() }), 15_000);
    return () => clearInterval(timer);
  }, [some]);
  return n;
}

/** Build 11, item 9: on every screen while the emergency link is on, being closed, or ended with its last street left. */
export function EmergencyLinkNotice() {
  const n = useLinkNotice();
  if (!n) return null;
  const l = n.link;
  const stop = <Button testID="stop-link" label="Stop sharing" accessibilityLabel="Stop sharing. Ends your emergency link" variant="danger" onPress={() => void stopLink()} />;
  return (
    <View style={{ gap: 8 }}>
      {l?.state === 'on' ? (
        <Notice tone="danger" testID="link-on">
          <View style={{ gap: 8 }}>
            <T style={{ fontWeight: '700' }}>{`You are sharing where you are. Anyone who has your emergency link can see it until ${clock(l.expires)}.`}</T>
            {l.quietSince ? <T>{`Your phone has not been able to send your place since ${clock(l.quietSince)}. The link shows your last one, with its time.`}</T> : null}
            {l.ending ? <T>{`It ends at ${clock(l.expires)}. If you still need it then, start a new link on the Emergency screen.`}</T> : l.ask ? <T>Do you still need it?</T> : null}
            {l.ask && !l.ending ? <Button label="Yes, still needed" accessibilityHint={`It still ends at ${clock(l.expires)}`} variant="secondary" onPress={keepLink} /> : null}
            {stop}
          </View>
        </Notice>
      ) : null}
      {l?.state === 'ended' ? (
        <Notice tone="info" testID="link-over">
          <View style={{ gap: 8 }}>
            <T>{`Your emergency link ended at ${clock(l.expires)}. It no longer shows your position.${l.street ? ` People who have it can still see your last known street and its time until ${clock(l.until)} tomorrow at the latest.` : ''} You can start a new link on the Emergency screen.`}</T>
            <Button label={l.street ? 'Remove it now' : 'OK'} variant="secondary" onPress={() => void stopLink()} />
          </View>
        </Notice>
      ) : null}
      {n.closing ? (
        <Notice tone={n.closing === 'waiting' ? 'danger' : 'info'} testID={`link-${n.closing}`}>
          {n.closing === 'trying'
            ? 'Your phone stopped sharing. Closing the emergency link…'
            : 'Your phone stopped sharing, but the emergency link is not closed yet. People who have it can still see your last place. RunLime needs a connection to close it: keep RunLime open, or open it again when you have one.'}
        </Notice>
      ) : null}
      {n.closed && !l ? (
        <Notice tone="success" testID="link-closed">
          <View style={{ gap: 8 }}>
            <T style={{ fontWeight: '700' }}>Your emergency link is closed. It no longer shows where you are.</T>
            <Button label="OK" variant="secondary" onPress={dismissLinkClosed} />
          </View>
        </Notice>
      ) : null}
    </View>
  );
}
