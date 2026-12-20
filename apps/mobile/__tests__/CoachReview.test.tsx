import { fireEvent,render,screen,waitFor,act } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { CoachReview } from '@/components/CoachReview';
import { coachSource, type ReviewCoverage } from '@/lib/coachSource';

let mockOwner='alice';
const mockRace = jest.fn();
const mockLocal = new Set<(owner:string)=>void>();
const listeners = new Set<()=>void>();
let state:ReturnType<ReviewCoverage['snapshot']>;
const coverage:ReviewCoverage={
  snapshot:()=>state,
  subscribe:fn=>{ listeners.add(fn); return ()=>{listeners.delete(fn);}; },
};
function updateSecondDevice(change:Partial<typeof state>) {
  state={...state,...change,revision:state.revision+1};
  act(()=>listeners.forEach(fn=>fn()));
}
const mockFetch = jest.fn();
const mockSelect = jest.fn();
const mockEq = jest.fn();
jest.mock('@/state/session',()=>({useSession:()=>({session:{user:{id:mockOwner}},profile:{id:mockOwner}})}));
jest.mock('@/lib/planStore',()=>({
  onRaceChange:(fn:(id:string)=>void)=>{ mockLocal.add(fn); return ()=>{mockLocal.delete(fn);}; },
  raceTakesPriority:(...args:unknown[])=>mockRace(...args)}));
jest.mock('@/lib/supabase',()=>({supabase:{
  auth:{getSession:async()=>({data:{session:{user:{id:mockOwner}}}})},
  from:()=>({select:mockSelect}),
}}));
const os=Object.getOwnPropertyDescriptor(Platform,'OS')!;
beforeEach(()=>{
  mockOwner='alice';
  state={owner:'alice',revision:1,race:'clear',history:'verified',
    from:'2020-01-01T00:00:00Z',through:'2099-01-01T00:00:00Z'};
  mockRace.mockReset().mockResolvedValue(false);
  mockFetch.mockReset().mockResolvedValue({data:[],count:0});
  mockSelect.mockReset().mockReturnValue({eq:mockEq});
  mockEq.mockReset().mockReturnValue({gte:()=>({lte:()=>({limit:()=>({abortSignal:mockFetch})})})});
});
afterEach(()=>Object.defineProperty(Platform,'OS',os));
function fill() {
  fireEvent.changeText(screen.getByLabelText('Usual walk minutes per week'),'60');
  fireEvent.changeText(screen.getByLabelText('Minutes available per outing'),'20');
  fireEvent.press(screen.getByText('Sunday'));
}
it.each(['android','ios'])('offers the same manual, pause and withdrawal controls on %s',async name=>{
  Object.defineProperty(Platform,'OS',{configurable:true,value:name});
  render(<CoachReview coverage={coverage}/>);
  fill();
  fireEvent.press(screen.getByText('Preview without history'));
  expect(await screen.findByText('planned · 20 min')).toBeTruthy();
  expect(mockSelect).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText('Shorten Sunday'));
  expect(screen.getByText('planned · 10 min')).toBeTruthy();
  fireEvent.press(screen.getByText('Pause'));
  fireEvent.press(screen.getByText('Resume planning'));
  expect(screen.getByLabelText('Usual walk minutes per week').props.value).toBe('');
  fireEvent.changeText(screen.getByLabelText('Usual walk minutes per week'),'60');
  fireEvent.changeText(screen.getByLabelText('Minutes available per outing'),'20');
  fireEvent.press(screen.getByText('Use synced outings once'));
  expect(await screen.findByText(/0 active goal days/)).toBeTruthy();
  expect(mockEq).toHaveBeenCalledWith('user_id','alice');
  expect(mockSelect.mock.calls[0][0]).toBe('id,user_id,activity_type,started_at,ended_at,moving_seconds,elapsed_seconds,speed_status');
  fireEvent.press(screen.getByText('Clear preview and withdraw history access'));
  expect(screen.queryByText(/active goal days/)).toBeNull();
  fireEvent.press(screen.getByText('Leave and clear Coach'));
  expect(screen.getByLabelText('Minutes available per outing').props.value).toBe('');
});
it('does not query history when a race has priority',async()=>{
  mockRace.mockResolvedValue(true);
  render(<CoachReview coverage={coverage}/>); fill();
  fireEvent.press(screen.getByText('Use synced outings once'));
  expect(await screen.findByText(/takes priority/)).toBeTruthy();
  expect(mockFetch).not.toHaveBeenCalled();
});
it.each(['switch','withdraw'])('ignores a late reply on %s',async change=>{
  let done!:(value:unknown)=>void;
  mockFetch.mockImplementation(()=>new Promise(resolve=>{done=resolve;}));
  const view=render(<CoachReview coverage={coverage}/>); fill();
  fireEvent.press(screen.getByText('Use synced outings once'));
  await waitFor(()=>expect(mockFetch).toHaveBeenCalled());
  if (change==='switch') {
    mockOwner='bob'; view.rerender(<CoachReview coverage={coverage}/>);
    expect(screen.getByLabelText('Minutes available per outing').props.value).toBe('');
  } else fireEvent.press(screen.getByText('Clear preview and withdraw history access'));
  expect(mockFetch.mock.calls[0][0].aborted).toBe(true);
  await act(async()=>done({data:[],count:0}));
  expect(screen.queryByText(/active goal days/)).toBeNull();
});
it('refuses partial history and foreign sessions',async()=>{
  mockFetch.mockResolvedValue({data:[],count:2});
  for (const id of ['bob','alice']) {
    const result=await coachSource(id,new Date().toISOString(),new AbortController().signal,coverage);
    expect(result.complete).toBe(false);
  }
  expect(mockFetch).toHaveBeenCalledTimes(1);
});
it('CX-30 no provider means no schedule or history request',async()=>{
  render(<CoachReview/>); fill();
  fireEvent.press(screen.getByText('Use synced outings once'));
  expect(await screen.findByText(/Race plan status unavailable/)).toBeTruthy();
  expect(mockSelect).not.toHaveBeenCalled();
});
it('CX-30 stale or incomplete device coverage cannot be replaced by a matching count',async()=>{
  for (const change of [{history:'pending' as const},{history:'unknown' as const},
    {through:'2020-01-01T00:00:00Z'},{from:'2099-01-01T00:00:00Z'}]) {
    const stale={...coverage,snapshot:()=>({...state,...change})};
    expect((await coachSource('alice',new Date().toISOString(),new AbortController().signal,stale)).complete).toBe(false);
  }
  expect(mockSelect).not.toHaveBeenCalled();
});
it('CX-30 another device deleting an outing clears the snapshot and requires fresh consent',async()=>{
  render(<CoachReview coverage={coverage}/>); fill();
  fireEvent.press(screen.getByText('Use synced outings once'));
  expect(await screen.findByText(/0 active goal days/)).toBeTruthy();
  updateSecondDevice({history:'pending'});
  expect(screen.queryByText(/active goal days/)).toBeNull();
  fireEvent.press(screen.getByText('Use synced outings once'));
  await screen.findByText(/coverage uncertain/);
  updateSecondDevice({history:'verified'});
  expect(mockFetch).toHaveBeenCalledTimes(1);
  fireEvent.press(screen.getByText('Use synced outings once'));
  expect(await screen.findByText(/0 active goal days/)).toBeTruthy();
  expect(mockFetch).toHaveBeenCalledTimes(2);
});
it('CX-30 invalidates manual review for local and remote race changes',async()=>{
  render(<CoachReview coverage={coverage}/>); fill();
  fireEvent.press(screen.getByText('Preview without history'));
  await screen.findByText('planned · 20 min');
  act(()=>mockLocal.forEach(fn=>fn('bob')));
  expect(screen.getByText('planned · 20 min')).toBeTruthy();
  act(()=>mockLocal.forEach(fn=>fn('alice')));
  expect(screen.queryByText('planned · 20 min')).toBeNull();
  fireEvent.press(screen.getByText('Preview without history'));
  await screen.findByText('planned · 20 min');
  updateSecondDevice({race:'active'});
  expect(screen.queryByText('planned · 20 min')).toBeNull();
  fireEvent.press(screen.getByText('Preview without history'));
  await screen.findByText(/race plan takes priority/);
  expect(mockSelect).not.toHaveBeenCalled();
});
it('CX-30 rejects an intervening revision even before its notification arrives',async()=>{
  mockFetch.mockImplementationOnce(async()=>{
    state={...state,revision:2};
    return {data:[],count:0};
  });
  expect(await coachSource('alice',new Date().toISOString(),new AbortController().signal,coverage))
    .toEqual({owner:'alice',complete:false,rows:[]});
});
it('CX-30 holds edits on a stale preview even before the remote notification',async()=>{
  render(<CoachReview coverage={coverage}/>); fill();
  fireEvent.press(screen.getByText('Preview without history'));
  await screen.findByText('planned · 20 min');
  state={...state,revision:2,race:'active'};
  fireEvent.press(screen.getByText('Shorten Sunday'));
  expect(screen.queryByText(/planned ·/)).toBeNull();
  expect(screen.getByText(/Plans or outings changed/)).toBeTruthy();
});
it('CX-31 Sunday confirmation cannot carry to another TT week',async()=>{
  jest.useFakeTimers().setSystemTime(new Date('2026-12-14T12:00:00Z'));
  try {
    render(<CoachReview coverage={coverage}/>); fill();
    fireEvent.press(screen.getByText('Monday'));
    fireEvent.press(screen.getByText('Last Sunday was a rest day'));
    jest.setSystemTime(new Date('2026-12-21T04:00:00Z'));
    fireEvent.press(screen.getByText('Preview without history'));
    await screen.findByText(/Monday is reserved/);
    expect(screen.queryByText('Shorten Monday')).toBeNull();
  } finally { jest.useRealTimers(); }
});
