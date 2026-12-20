import { useEffect, useState } from 'react';
import { z } from 'zod';
import { supabase } from '@/lib/supabase';
import { loadClubBoard, type ClubRow } from '@/lib/leaderboards';
import { Button, Row, Segmented, T, TextField } from './ui';
import { Feature } from './Feature';

const floor = z.int().nonnegative().multipleOf(5);
const totals = z.object({ race_floor:floor,entry_floor:floor,km_floor:floor });
const range = (lower:number) => lower+'–'+(lower+4);
function Dashboard({ id, team }: { id:string; team:boolean }) {
  const [summary,setSummary] = useState<z.infer<typeof totals>>();
  const [rows,setRows] = useState<ClubRow[]>();
  const [basis,setBasis] = useState<'total'|'per_member'>('total');
  useEffect(() => {
    let mounted = true;
    void supabase.rpc('club_snapshot',{ p_club:id }).then(({ data }) => {
      const parsed = totals.safeParse(data);
      if (mounted) setSummary(parsed.success ? parsed.data : undefined);
    });
    if (team) void loadClubBoard('km','year',basis,'team').then(data => { if (mounted) setRows(data ?? []); });
    return () => { mounted = false; };
  },[id,team,basis]);
  return <>
    <T variant="title">{team ? 'Workplace league' : 'Club dashboard'} · this year</T>
    <T>{summary ? range(summary.race_floor)+' races · '+range(summary.entry_floor)+' entries · '+summary.km_floor+' to under '+(summary.km_floor+5)+' km' : 'Totals need enough opted-in race participants.'}</T>
    <T variant="caption">Race activity only, from approved members who opted in. No prizes.</T>
    {team && <>
      <Segmented label="Compare teams" value={basis} onChange={setBasis} options={[{value:'total',label:'Total'},{value:'per_member',label:'Per member'}]} />
      {rows?.map(r => <Row key={r.club_id} label={r.rank+' · '+r.club_name} value={r.value.toFixed(1)+' km'} />)}
    </>}
  </>;
}
export function ClubTools({ id, team, leader }: { id:string; team:boolean; leader:boolean }) {
  const [text,setText] = useState('');
  const [note,setNote] = useState('');
  const [busy,setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    const { error } = await supabase.rpc('announce_club',{ p_club:id,p_text:text });
    if (!error) setText('');
    setNote(error ? 'Could not send. Check the wording or wait before trying again.' : 'Sent to members with club alerts on.');
    setBusy(false);
  };
  return <>
    <Feature id={team ? 'workplace':'club_dashboard'} title="Dashboard"><Dashboard key={id} id={id} team={team} /></Feature>
    {leader && <Feature id="announcements" title="Announcements">
      <TextField label="Announcement to approved members" value={text} onChangeText={setText} multiline />
      <Button label="Send announcement" busy={busy} disabled={!text.trim()} onPress={() => void send()} />
      {!!note && <T>{note}</T>}
    </Feature>}
  </>;
}
