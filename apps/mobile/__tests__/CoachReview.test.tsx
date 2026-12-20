import { fireEvent,render,screen,waitFor,act } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { CoachReview } from '@/components/CoachReview';
import { coachSource } from '@/lib/coachSource';

let mockOwner='alice';
const mockRace = jest.fn();
const mockFetch = jest.fn();
const mockSelect = jest.fn();
const mockEq = jest.fn();
jest.mock('@/state/session',()=>({useSession:()=>({session:{user:{id:mockOwner}},profile:{id:mockOwner}})}));
jest.mock('@/lib/planStore',()=>({raceTakesPriority:(...args:unknown[])=>mockRace(...args)}));
jest.mock('@/lib/supabase',()=>({supabase:{
  auth:{getSession:async()=>({data:{session:{user:{id:mockOwner}}}})},
  from:()=>({select:mockSelect}),
}}));
const os=Object.getOwnPropertyDescriptor(Platform,'OS')!;
beforeEach(()=>{
  mockOwner='alice';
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
  render(<CoachReview/>);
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
  render(<CoachReview/>); fill();
  fireEvent.press(screen.getByText('Use synced outings once'));
  expect(await screen.findByText(/takes priority/)).toBeTruthy();
  expect(mockFetch).not.toHaveBeenCalled();
});
it.each(['switch','withdraw'])('ignores a late reply on %s',async change=>{
  let done!:(value:unknown)=>void;
  mockFetch.mockImplementation(()=>new Promise(resolve=>{done=resolve;}));
  const view=render(<CoachReview/>); fill();
  fireEvent.press(screen.getByText('Use synced outings once'));
  await waitFor(()=>expect(mockFetch).toHaveBeenCalled());
  if (change==='switch') {
    mockOwner='bob'; view.rerender(<CoachReview/>);
    expect(screen.getByLabelText('Minutes available per outing').props.value).toBe('');
  } else fireEvent.press(screen.getByText('Clear preview and withdraw history access'));
  expect(mockFetch.mock.calls[0][0].aborted).toBe(true);
  await act(async()=>done({data:[],count:0}));
  expect(screen.queryByText(/active goal days/)).toBeNull();
});
it('refuses partial history and foreign sessions',async()=>{
  mockFetch.mockResolvedValue({data:[],count:2});
  for (const id of ['bob','alice']) {
    const result=await coachSource(id,new Date().toISOString(),new AbortController().signal);
    expect(result.complete).toBe(false);
  }
  expect(mockFetch).toHaveBeenCalledTimes(1);
});
