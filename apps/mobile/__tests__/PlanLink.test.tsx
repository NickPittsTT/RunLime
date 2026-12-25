import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import Preparation from '../app/(app)/race-training';
import { savedPlan, writePlan, loadPlan, linkRun, raceTakesPriority, clearPlans } from '@/lib/planStore';
import { takeWorkout } from '@/lib/guided';
import { reportPain } from '@/lib/coachStore';

const mockStore = new Map<string,string>();
const mockPush=jest.fn();
const mockHistory={history:[],recordings:[] as unknown[],incomplete:false};
jest.mock('expo-secure-store',()=>({
  getItemAsync:async (key:string)=>mockStore.get(key) ?? null,
  setItemAsync:async (key:string,value:string)=>mockStore.set(key,value),
  deleteItemAsync:async (key:string)=>mockStore.delete(key),
}));
const mockSession={user:{id:'alice'}};
jest.mock('expo-crypto',()=>({randomUUID:()=>'new'}));
jest.mock('expo-router',()=>({
  useRouter:()=>({push:mockPush}),
  useLocalSearchParams:()=>({id:'event'}),
  useFocusEffect:(fn:()=>void)=>jest.requireActual('react').useEffect(fn,[fn]),
}));
jest.mock('@/state/session',()=>({useSession:()=>({profile:{id:'alice'},session:mockSession})}));
jest.mock('@/lib/raceDetail',()=>({useRace:()=>({race:{
  id:'event',name:'Test race',status:'published',starts_at:'2024-03-31T12:00:00Z',
  distances:[{distance_km:5}],route:[[-61,10],[-61,10.045]],
}})}));
jest.mock('@/lib/settings',()=>({usePublicSettings:()=>({'premium.enabled':false})}));
jest.mock('@/lib/trainingHistory',()=>({useHistory:()=>mockHistory}));

const key='plan.alice.event.2024-03-31';
const date='2024-03-04';
const plan=savedPlan.parse({today:date,level:'beginner',runsPerWeek:2,distanceKm:5});
const slot={owner:'alice',key,date,revision:plan.revision};
beforeEach(async ()=>{
  jest.useFakeTimers().setSystemTime(new Date('2024-03-04T14:00:00Z'));
  mockStore.clear();
  mockHistory.recordings=[];
  await writePlan('alice',key,plan);
});
afterEach(()=>{jest.useRealTimers();});
it('FA-01: a pain answer anywhere holds the race plan too, until Resume',async ()=>{
  await reportPain('alice');
  render(<Preparation/>);
  expect(await screen.findByTestId('pain-pause')).toBeTruthy();
  await waitFor(()=>expect(screen.getByText(/Week 1 of/)).toBeTruthy());
  expect(screen.queryByText(/^Start /)).toBeNull();
});
it('carries the right saved plan and slot into the guided run',async ()=>{
  render(<Preparation/>);
  fireEvent.press(await screen.findByText(/^Start 2024-03-04/));
  expect(mockPush).toHaveBeenCalledWith('/run');
  expect(takeWorkout()?.plan).toEqual(slot);
});
it('allows a manual link and removal while counting actual time once',async ()=>{
  mockHistory.recordings=[{id:'one',type:'run',distanceM:100,date:'2024-03-04T11:00:00Z',endedAt:'2024-03-04T11:03:00Z',movingS:90,elapsedS:180}];
  render(<Preparation/>);
  fireEvent.press(await screen.findByText('Link saved run to '+date));
  fireEvent.press(screen.getByText(/TT · 1:30/));
  expect(await screen.findByText('Recorded 1:30 on '+date)).toBeTruthy();
  expect(screen.getByText(/Recorded moving time · 1:30 · unlinked 0:00/)).toBeTruthy();
  expect(screen.queryByText(/^Start 2024-03-04/)).toBeNull();
  fireEvent.press(screen.getByText('Unlink run for '+date));
  await waitFor(()=>expect(screen.getByText(/unlinked 1:30/)).toBeTruthy());
});
it('prevents duplicate links, account crossover and stale saves after replace and sign-out',async ()=>{
  await Promise.all([linkRun(slot,'one'),linkRun({...slot,date:'2024-03-07'},'one')]);
  expect((await loadPlan('alice',key))?.links).toEqual({[date]:'one'});
  expect(await loadPlan('bob',key)).toBeUndefined();
  await writePlan('alice',key,{...plan,revision:'replacement'});
  expect(await linkRun(slot,'two')).toBeUndefined();
  await clearPlans('alice');
  expect(await linkRun({...slot,revision:'replacement'},'three')).toBeUndefined();
  expect(await loadPlan('alice',key)).toBeUndefined();
});
it('CX-05 displays target, heat and the missing-height fallback',async ()=>{
  render(<Preparation/>);
  await screen.findByText(/^Start 2024-03-04/);
  fireEvent.changeText(screen.getByLabelText('Target (mm:ss or h:mm:ss)'),'30:00');
  fireEvent.changeText(screen.getByLabelText('Extra time from the heat guide (%)'),'10');
  fireEvent.press(screen.getByText('Calculate splits'));
  expect(screen.getByText('Your finish target')).toBeTruthy();
  expect(screen.getByText('Before heat · 30:00 · Heat +10%')).toBeTruthy();
  expect(screen.getByText(/Planned finish · 33:00/)).toBeTruthy();
  expect(screen.getByText(/No complete elevation/)).toBeTruthy();
});
it('gives a current race precedence only for its owner',async()=>{
  await writePlan('alice',key,plan);
  expect(await raceTakesPriority('alice','2024-03-31')).toBe(true);
  expect(await raceTakesPriority('bob','2024-03-31')).toBe(false);
  expect(await raceTakesPriority('alice','2024-04-01')).toBe(false);
});
it('CX-02 shows unknown for an unlinked past session with conflicting evidence',async()=>{
  jest.setSystemTime(new Date('2024-03-08T12:00:00Z'));
  const r={id:'one',type:'run',distanceM:100,date:'2024-03-04T11:00:00Z',endedAt:'2024-03-04T11:03:00Z',movingS:90,elapsedS:180};
  mockHistory.recordings=[r,{...r,movingS:120}];
  render(<Preparation/>);
  expect(await screen.findByText(/^2024-03-04 .*unknown$/)).toBeTruthy();
  expect(screen.queryByText(/ · missed$/)).toBeNull();
});
