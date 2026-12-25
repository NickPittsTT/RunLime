import Training from '../app/(app)/training';
import Advanced from '../app/(app)/advanced';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { Music } from '@/components/Music';
import { ProfileStyle } from '@/components/ProfileStyle';
import { ClubTools } from '@/components/ClubTools';
import { plannedWorkout, chooseWorkout, programme, takeWorkout } from '@/lib/guided';
import { importWatch } from '@/lib/watch';
import { beginSharing, sendPosition, stopSharing } from '@/lib/livePosition';

let mockOwner='runner';
const mockState: Record<string,unknown> = {};
const mockRpc = jest.fn();
const mockSettings: Record<string,unknown> = {};
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter:() => ({ push:mockPush }), useFocusEffect:() => undefined }));
jest.mock('@/state/session', () => ({ useSession:() => ({ session:{ user:{ id:mockOwner } } }) }));
jest.mock('@/lib/supabase', () => ({ supabase:{ auth:{getSession:async () => ({data:{session:{user:{id:mockOwner}}}})}, rpc:(...a:unknown[]) => mockRpc(...a) } }));
jest.mock('@/lib/settings', () => ({ usePublicSettings:() => mockSettings,readPublicSetting:async (_:string,d:unknown) => d }));
jest.mock('@/lib/runDb', () => ({ getState:(k:string) => mockState[k],setState:(k:string,v:unknown) => { mockState[k]=v; }, runOwner:() => mockOwner, getKept:(k:string) => mockState['kept.'+k] ?? null, setKept:(k:string,v:unknown) => { mockState['kept.'+k]=v; } }));
beforeEach(() => {
  mockOwner='runner';
  mockRpc.mockReset().mockResolvedValue({ data:null,error:null });
  mockSettings['premium.enabled'] = false;
  mockState.active = { id:'run' };
  mockState.share = null;
});
it('selects a single timed outing and clears it after one use', () => {
  chooseWorkout(programme(8,2));
  expect(takeWorkout()?.workout.steps.at(-1)).toMatchObject({ type:'cool-down' });
  expect(takeWorkout()).toBeUndefined();
  expect(programme(9,0)).toBeUndefined();
});
it('deduplicates exact sessions and counts heart samples on zone boundaries', () => {
  const data = { start:1,end:100,metres:231,type:'walk',samples:[80,100,105,140] };
  const rows = importWatch([data,data],[100,140]);
  expect(rows).toHaveLength(1);
  expect(rows[0]?.bands.map(b => b.count)).toEqual([1,2,1]);
  expect(rows[0]).not.toHaveProperty('samples');
  expect(() => importWatch([{ ...data,end:0 }],[100])).toThrow();
});
it('shares a single current fix only for the right run and closes on stop', async () => {
  const now=Date.now();
  const id='d62a53f8-1e52-4676-9673-c68f4f023c16';
  mockRpc.mockResolvedValueOnce({ data:{ id,expires:new Date(now+300000).toISOString() } }).mockResolvedValue({ data:true });
  await beginSharing('run',['friend']);
  const fix = { timestamp:now,coords:{ latitude:10.5,longitude:-61.4 } };
  await sendPosition('other',fix);
  expect(mockRpc).toHaveBeenCalledTimes(1);
  await sendPosition('run',fix);
  await sendPosition('run',fix);
  expect(mockRpc).toHaveBeenCalledTimes(2);
  expect(mockRpc).toHaveBeenCalledWith('live_fix',{ p_id:id,p_lat:10.5,p_lng:-61.4,p_at:new Date(now).toISOString() });
  await stopSharing();
  await sendPosition('run',fix);
  expect(mockRpc).toHaveBeenLastCalledWith('close_live',{ p_id:id });
  expect(mockState.share).toBeNull();
});
it('expires locally without sending another position', async () => {
  mockState.share={ owner:mockOwner,run:'run',id:'old',sent:0,until:1,expires:2,interval:10 };
  await sendPosition('run',{ timestamp:100,coords:{ latitude:1,longitude:2 } });
  expect(mockRpc).toHaveBeenCalledWith('close_live',{ p_id:'old' });
  expect(mockState.share).toBeNull();
});
it('labels a pilot music candidate and opens only the chosen app', async () => {
  mockSettings['premium.features.music']='premium';
  const link=jest.spyOn(Linking,'openURL').mockResolvedValue(true);
  render(<Music />);
  expect(screen.getByText('Premium (free during the pilot)')).toBeTruthy();
  fireEvent.press(screen.getByText('Open music'));
  fireEvent.press(screen.getByText('Spotify'));
  await waitFor(() => expect(link).toHaveBeenCalledWith('spotify:'));
  link.mockRestore();
});
it('shows an approved earned badge only when returned for the viewer', async () => {
  mockRpc.mockResolvedValue({ data:{ theme:'forest',badge:'first_stride' } });
  render(<ProfileStyle id="member" mine={false} />);
  expect(await screen.findByText('Showcase · First Stride')).toBeTruthy();
  expect(screen.queryByText('Save showcase')).toBeNull();
});
it('shows the showcase badge only: no tagline, no theme panel or picker (C-03)', async () => {
  mockRpc.mockResolvedValue({ data:{ theme:'night',badge:null } });
  render(<ProfileStyle id="member" mine={false} />);
  await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('profile_style',{ p_user:'member' }));
  expect(screen.queryByText(/Run • Discover • Belong/)).toBeNull();
  expect(screen.queryByText(/Showcase/)).toBeNull();
  expect(screen.queryByText('Profile theme')).toBeNull();
});
it('shows aggregate club totals without send controls to a member', async () => {
  mockRpc.mockResolvedValue({ data:{ entry_floor:5,km_floor:30,race_floor:0 } });
  render(<ClubTools id="club" team={false} leader={false} />);
  expect(await screen.findByText('0–4 races · 5–9 entries · 30 to under 35 km')).toBeTruthy();
  expect(screen.queryByText('Send announcement')).toBeNull();
});

jest.mock('@/lib/trainingHistory', () => ({ useHistory:() => ({ history:[], offline:true }) }));
it('opens week two during the pilot and carries its outing to the tracker', () => {
  mockSettings['premium.features.first5k']='premium';
  render(<Training />);
  expect(screen.queryByText('Next week')).toBeNull(); // Q24: closed at first
  fireEvent.press(screen.getByTestId('training-open-workouts'));
  expect(screen.getByText(/Each workout includes a five-minute walk/)).toBeTruthy();
  fireEvent.press(screen.getByTestId('training-open-first5k'));
  expect(screen.queryByText(/Each workout includes a five-minute walk/)).toBeNull(); // one open at a time
  fireEvent.press(screen.getByText('Next week'));
  expect(screen.getByText('Week 2 of 9')).toBeTruthy();
  fireEvent.press(screen.getByText('Choose outing 3'));
  expect(mockPush).toHaveBeenCalledWith('/run');
  expect(takeWorkout()?.workout.steps[1]).toEqual({ type:'run',durationS:75 });
});
it('explains gaps in private statistics without inventing estimates', () => {
  render(<Advanced />);
  expect(screen.getByText(/only outings available/)).toBeTruthy();
  expect(screen.getByText(/Record at least three runs/)).toBeTruthy();
  expect(screen.getAllByText('Unavailable').length).toBeGreaterThan(0);
});

it('preserves the time budget and distinguishes tempo, intervals and easy dates', () => {
  const steps=plannedWorkout('intervals',1201).steps;
  expect(steps.map(s => s.type)).toEqual(['warm-up','run','recover','run','recover','run','cool-down']);
  expect(steps.reduce((sum,s)=>sum+('durationS' in s?s.durationS:0),0)).toBe(1201);
  expect(plannedWorkout('tempo',900).steps.map(s=>s.type)).toEqual(['warm-up','run','cool-down']);
  expect(plannedWorkout('easy',900).steps).toEqual([{type:'run',durationS:900}]);
});
it('rejects unsorted or repeated bands, invalid readings and overlapping watch sessions', () => {
  const session={ start:1,end:100,type:'run',metres:20,samples:[98] };
  expect(importWatch([session,{...session,start:2,end:90}],[100])).toHaveLength(1);
  expect(() => importWatch([session],[100,100])).toThrow();
  expect(() => importWatch([session],[140,100])).toThrow();
  expect(() => importWatch([{...session,samples:[-1]}],[100])).toThrow();
});
const link={id:'d62a53f8-1e52-4676-9673-c68f4f023c16',expires:'2035-01-01T00:00:00Z'};
it('serialises opens and revokes an open completed after stop',async () => {
  let resolve!: (result:unknown)=>void;
  mockRpc.mockImplementationOnce(() => new Promise(r=>{resolve=r;}));
  const started=beginSharing('run',['friend']);
  await expect(beginSharing('run',['friend'])).rejects.toThrow();
  await waitFor(()=>expect(mockRpc).toHaveBeenCalled());
  await stopSharing();
  resolve({data:link});
  expect(await started).toBeUndefined();
  expect(mockRpc).toHaveBeenLastCalledWith('close_live',{p_id:link.id});
  expect(mockState.share).toBeNull();
});
it('does not send a fix across accounts',async () => {
  mockRpc.mockResolvedValueOnce({data:link});
  await beginSharing('run',['friend']);
  mockOwner='other';
  await sendPosition('run',{timestamp:Date.now(),coords:{latitude:10,longitude:1}});
  expect(mockRpc).not.toHaveBeenCalledWith('live_fix',expect.anything());
  expect(mockState.share).toBeNull();
});
it('does not restore a share after stop during a fix',async () => {
  mockRpc.mockResolvedValueOnce({data:link});
  await beginSharing('run',['friend']);
  let resolve!: (result:unknown)=>void;
  mockRpc.mockImplementationOnce(() => new Promise(r=>{resolve=r;}));
  const update=sendPosition('run',{timestamp:Date.now(),coords:{latitude:10,longitude:1}});
  await waitFor(()=>expect(mockRpc).toHaveBeenCalledTimes(2));
  await stopSharing();
  resolve({data:true});
  await update;
  expect(mockState.share).toBeNull();
});

it('CX-04 can shorten and repeat a week without changing the original schedule',()=>{
  render(<Training/>);
  fireEvent.press(screen.getByTestId('training-open-first5k'));
  fireEvent.press(screen.getByText('Next week'));
  fireEvent.press(screen.getByText('Repeat previous week'));
  fireEvent.press(screen.getByText('Shorten by one run and its walk'));
  fireEvent.press(screen.getByText('Choose outing 2'));
  const short=takeWorkout();
  expect(short?.workout.steps.filter(s=>s.type==='run')).toHaveLength(6);
  expect(short?.workout.steps.at(-1)?.type).toBe('cool-down');
  fireEvent.press(screen.getByText('Restore the last run'));
  fireEvent.press(screen.getByText('Choose outing 2'));
  expect(takeWorkout()?.workout.steps.filter(s=>s.type==='run')).toHaveLength(7);
});
it('CX-11 drops stale coordinates locally and clears sharing even when close is offline',async()=>{
  mockRpc.mockResolvedValueOnce({data:link});
  await beginSharing('run',['friend']);
  for (const timestamp of [Date.now()-60000,Date.now()+30000,NaN]) {
    await sendPosition('run',{timestamp,coords:{latitude:10,longitude:1}});
  }
  expect(mockRpc).not.toHaveBeenCalledWith('live_fix',expect.anything());
  mockRpc.mockRejectedValueOnce(new Error('offline'));
  expect(await stopSharing()).toBe(false);
  expect(mockState.share).toBeNull();
});
it('CX-25 clears the previous club on change and rejects legacy exact totals',async()=>{
  mockRpc.mockResolvedValueOnce({data:{entry_floor:5,race_floor:0,km_floor:30}})
    .mockResolvedValueOnce({data:{entries:6,races:1,km:31}});
  const view=render(<ClubTools id="first" team={false} leader={false}/>);
  await screen.findByText(/30 to under 35 km/);
  view.rerender(<ClubTools id="second" team={false} leader={false}/>);
  await waitFor(()=>expect(mockRpc).toHaveBeenCalledTimes(2));
  expect(screen.queryByText(/30 to under 35 km|31 km/)).toBeNull();
  expect(screen.getByText(/Totals need enough/)).toBeTruthy();
});
