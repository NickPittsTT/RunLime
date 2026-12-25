import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AppState, Platform } from 'react-native';
import Steps from '../app/(app)/steps';
import { loadSteps,saveSteps,forgetSteps } from '@/lib/stepPrefs';
import { stepWindow } from '@runlime/shared/training';

/** Today in Trinidad: the screen shows only recent days, so a fixed date would fail as the calendar moves on. */
const TODAY = new Date(Date.now()-4*3600_000).toISOString().slice(0,10);
let mockUser='alice';
const mockStore = new Map<string,string>();
const mockWrite = jest.fn();
const mockRead = jest.fn();
const mockReader = jest.fn();
jest.mock('@/state/session',()=>({useSession:()=>({profile:{id:mockUser},session:{user:{id:mockUser}}})}));
jest.mock('@/lib/settings',()=>({usePublicSettings:()=>({}),settingNumber:()=>14}));
jest.mock('expo-router',()=>({useFocusEffect:(callback:()=>void)=>{
  const React=jest.requireActual('react');
  React.useEffect(callback,[callback]);
}}));
jest.mock('expo-secure-store',()=>({
  getItemAsync:async (key:string)=>mockStore.get(key),
  setItemAsync:async (key:string,value:string)=>{ await mockWrite(); mockStore.set(key,value); },
  deleteItemAsync:async (key:string)=>mockStore.delete(key),
}));
const mockStatus = jest.fn();
const mockStore2 = jest.fn();
jest.mock('@/lib/healthReader',()=>({provider:'Apple Health',healthReader:(...args:unknown[])=>mockReader(...args),
  healthStatus:()=>mockStatus(),openHealthConnectStore:()=>mockStore2()}));
const mockHasSensor = jest.fn();
const mockAllowed = jest.fn();
const mockHistory = jest.fn();
const mockStart = jest.fn();
const mockStop = jest.fn();
jest.mock('@/lib/stepSensor',()=>({SENSOR_LABEL:'this phone’s step sensor',BATTERY_NOTE:'Battery: about every 15 minutes',
  hasStepSensor:()=>mockHasSensor(),sensorAllowed:(p:boolean)=>mockAllowed(p),sensorHistory:(...a:unknown[])=>mockHistory(...a),
  startSensor:(o:string)=>mockStart(o),stopSensor:(o:string)=>mockStop(o),samplingStatus:()=>mockSampling(),
  stoppedHelp:()=>'Background step readings have stopped. Some help.',
  readingsStopped:(st:{at:number|null;result:string|null}|null,now:number)=>
    jest.requireActual('@/lib/stepSensor').readingsStopped(st,now)}));
const mockSampling = jest.fn();
beforeEach(()=>{
  mockStore.clear();
  mockWrite.mockReset();
  mockUser='alice';
  AppState.currentState='active';
  mockReader.mockReset().mockResolvedValue({steps:mockRead});
  mockRead.mockReset().mockResolvedValue([]);
  mockStatus.mockReset().mockResolvedValue('available');
  mockStore2.mockReset();
  mockHasSensor.mockReset().mockResolvedValue(true);
  mockAllowed.mockReset().mockResolvedValue(true);
  mockHistory.mockReset().mockResolvedValue({rows:[],partial:[]});
  mockStart.mockReset().mockResolvedValue(undefined);
  mockStop.mockReset().mockResolvedValue(undefined);
  mockSampling.mockReset().mockResolvedValue(null);
});
const mockAppListeners = new Set<(state:string)=>void>();
function mockAppStateEmit(state:string) { mockAppListeners.forEach(l=>l(state)); }
beforeEach(()=>{
  mockAppListeners.clear();
  jest.spyOn(AppState,'addEventListener').mockImplementation(((_:string,l:(state:string)=>void)=>{
    mockAppListeners.add(l); return { remove:()=>{ mockAppListeners.delete(l); } };
  }) as unknown as typeof AppState.addEventListener);
});
async function allow() {
  fireEvent.press(screen.getByText('Allow step access'));
  fireEvent.press(await screen.findByText('Continue'));
}
it('restores only this account’s preferences and clears a queued save on sign-out',async ()=>{
  const prefs={goal:25,connected:true};
  await saveSteps('alice',prefs);
  expect(await loadSteps('alice')).toEqual(prefs);
  expect(await loadSteps('bob')).toEqual({connected:false});
  await Promise.all([saveSteps('alice',prefs),forgetSteps('alice')]);
  expect(await loadSteps('alice')).toEqual({connected:false});
});
it('keeps the answer when the Health Connect screen sends the app to the background',async ()=>{
  let answer:(v:unknown)=>void = ()=>undefined;
  mockReader.mockImplementationOnce(()=>new Promise(r=>{ answer=r; }));
  render(<Steps/>);
  await allow();
  await waitFor(()=>expect(mockReader).toHaveBeenCalledWith('steps',true));
  // Android reports the covered app as background, then active again when the system screen closes.
  act(()=>{ AppState.currentState='background'; mockAppStateEmit('background'); });
  act(()=>{ AppState.currentState='active'; mockAppStateEmit('active'); });
  await act(async ()=>{ answer('denied'); });
  expect(await screen.findByText(/denied or revoked/)).toBeTruthy();
});
it('saves the connection after allowing even though the app was in the background',async ()=>{
  let answer:(v:unknown)=>void = ()=>undefined;
  mockReader.mockImplementationOnce(()=>new Promise(r=>{ answer=r; }));
  mockRead.mockResolvedValue([{date:TODAY,count:1234}]);
  render(<Steps/>);
  await allow();
  await waitFor(()=>expect(mockReader).toHaveBeenCalledWith('steps',true));
  act(()=>{ AppState.currentState='background'; mockAppStateEmit('background'); });
  await act(async ()=>{ answer({steps:mockRead}); });
  act(()=>{ AppState.currentState='active'; mockAppStateEmit('active'); });
  await waitFor(async ()=>expect(await loadSteps('alice')).toEqual({connected:true,source:'health'}));
});
it('D-6: connected with no step records today says so in words, not as an error',async ()=>{
  mockRead.mockResolvedValue([]);
  render(<Steps/>);
  await allow();
  expect(await screen.findByText('No steps recorded today in Apple Health')).toBeTruthy();
  expect(screen.queryByText('Today unavailable')).toBeNull();
  expect(screen.queryByText('0 steps today')).toBeNull();
});
it('21-01: a sensor reading stopped by the phone shows the battery help and the way to the settings',async ()=>{
  await saveSteps('alice',{connected:true,source:'sensor'});
  mockSampling.mockResolvedValue({at:Date.now()-2*60*60*1000,result:'sample'});
  render(<Steps/>);
  expect(await screen.findByText(/Background step readings have stopped/)).toBeTruthy();
  expect(screen.getByRole('button',{name:'Open RunLime’s phone settings'})).toBeTruthy();
});
it('21-01: recent background readings show no guidance',async ()=>{
  await saveSteps('alice',{connected:true,source:'sensor'});
  mockSampling.mockResolvedValue({at:Date.now()-10*60*1000,result:'sample'});
  render(<Steps/>);
  await waitFor(()=>expect(mockHistory).toHaveBeenCalled());
  await waitFor(()=>expect(mockSampling).toHaveBeenCalled());
  expect(screen.queryByText(/Background step readings have stopped/)).toBeNull();
});
it('21-01: Health Connect with no steps today offers the phone’s step sensor on Android',async ()=>{
  const os=Object.getOwnPropertyDescriptor(Platform,'OS')!;
  Object.defineProperty(Platform,'OS',{configurable:true,value:'android'});
  try {
    mockRead.mockResolvedValue([]);
    render(<Steps/>);
    await allow();
    expect(await screen.findByText('Use this phone’s step sensor instead')).toBeTruthy();
  } finally { Object.defineProperty(Platform,'OS',os); }
});
it('keeps denied and unsupported separate from zero',async ()=>{
  mockReader.mockResolvedValueOnce('denied').mockResolvedValueOnce('unsupported');
  render(<Steps/>);
  expect(mockReader).not.toHaveBeenCalled();
  await allow();
  expect(await screen.findByText(/denied or revoked/)).toBeTruthy();
  await allow();
  expect(await screen.findByText(/Unavailable on this iPhone|unavailable on this phone/)).toBeTruthy();
  expect(mockRead).not.toHaveBeenCalled();
});
it('displays genuine zero, drops stale results on failure and isolates a switched account',async ()=>{
  const date=stepWindow(new Date().toISOString(),1)[0];
  mockRead.mockResolvedValueOnce([{date,count:0}]).mockRejectedValueOnce(new Error('offline'));
  await saveSteps('alice',{goal:23,connected:true});
  const view=render(<Steps/>);
  expect(await screen.findByText('0 steps today')).toBeTruthy();
  expect(screen.getByText('0% of goal · 23 steps remaining')).toBeTruthy();
  expect(mockReader).toHaveBeenCalledWith('steps',false);
  expect(JSON.stringify([...mockStore.values()])).not.toContain('count');
  fireEvent.press(screen.getByText('Refresh steps'));
  expect(await screen.findByText(/Could not refresh/)).toBeTruthy();
  expect(screen.queryByText('0 steps today')).toBeNull();
  mockUser='bob';
  view.rerender(<Steps/>);
  await waitFor(()=>expect(screen.getByText('Allow step access')).toBeTruthy());
  expect(screen.queryByText(/Daily goal · 23/)).toBeNull();
  expect(mockRead).toHaveBeenCalledTimes(2);
});
it('CX-27 disconnect invalidates a late health reply before it can reconnect',async()=>{
  await saveSteps('alice',{goal:100,connected:false});
  let finish!:(rows:unknown[])=>void;
  mockRead.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}));
  render(<Steps/>);
  await screen.findByText('Daily goal · 100');
  await allow();
  await waitFor(()=>expect(mockRead).toHaveBeenCalled());
  fireEvent.press(screen.getByText('Turn steps off and clear'));
  await screen.findByText(/Steps are off and cleared/);
  await act(async()=>finish([{date:stepWindow(new Date().toISOString(),1)[0],count:999}]));
  expect(await loadSteps('alice')).toEqual({connected:false});
  expect(screen.queryByText(/999 steps/)).toBeNull();
});
it('CX-27 a queued goal write finishing after disconnect cannot restore the goal',async()=>{
  await saveSteps('alice',{goal:150,connected:false});
  let finish!:()=>void;
  mockWrite.mockImplementationOnce(()=>new Promise<void>(done=>{finish=done;}));
  render(<Steps/>);
  await screen.findByText('Daily goal · 150');
  fireEvent.changeText(screen.getByLabelText('Steps per day'),'200');
  fireEvent.press(screen.getByText('Save goal'));
  await waitFor(()=>expect(mockWrite).toHaveBeenCalledTimes(2));
  fireEvent.press(screen.getByText('Turn steps off and clear'));
  await act(async()=>finish());
  await screen.findByText(/Steps are off and cleared/);
  expect(await loadSteps('alice')).toEqual({connected:false});
  expect(screen.queryByText('Daily goal · 200')).toBeNull();
});

it('explains before any system prompt, and Not now asks nothing',async ()=>{
  render(<Steps/>);
  fireEvent.press(screen.getByText('Allow step access'));
  expect(await screen.findByText(/reads your daily step totals from Apple Health/)).toBeTruthy();
  expect(mockReader).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText('Not now'));
  expect(screen.getByText('Allow step access')).toBeTruthy();
  expect(mockReader).not.toHaveBeenCalled();
});
it('refused Health Connect offers the step sensor; its screen shows the battery note; partial days are marked',async ()=>{
  const dates=stepWindow(new Date().toISOString(),2);
  mockReader.mockResolvedValueOnce('denied');
  mockHistory.mockResolvedValueOnce({rows:[{date:dates[0],count:4321},{date:dates[1],count:8000}],partial:[dates[0],dates[1]]});
  render(<Steps/>);
  await allow();
  fireEvent.press(await screen.findByText('Use this phone’s step sensor instead'));
  expect(await screen.findByText(/Battery: about every 15 minutes/)).toBeTruthy();
  expect(mockAllowed).not.toHaveBeenCalledWith(true);
  fireEvent.press(screen.getByText('Continue'));
  expect(await screen.findByText('4321 steps today')).toBeTruthy();
  expect(mockAllowed).toHaveBeenCalledWith(true);
  expect(mockStart).toHaveBeenCalledWith('alice');
  expect(await loadSteps('alice')).toEqual({connected:true,source:'sensor'});
  expect(screen.getByText('From this phone’s step sensor')).toBeTruthy();
  expect(screen.queryByText('8000 · partial')).toBeNull(); // Q24: the history is closed at first; today and the goal are not
  expect(screen.getByText('Save goal')).toBeTruthy();
  fireEvent.press(screen.getByTestId('steps-history'));
  expect(screen.getByText('8000 · partial')).toBeTruthy();
});
it('missing Health Connect offers the free app or the sensor',async ()=>{
  mockStatus.mockResolvedValueOnce('install');
  render(<Steps/>);
  fireEvent.press(screen.getByText('Allow step access'));
  fireEvent.press(await screen.findByText('Install Apple Health'));
  expect(mockStore2).toHaveBeenCalled();
  expect(mockReader).not.toHaveBeenCalled();
});
it('missing Health Connect on a phone without a step sensor offers only the free app',async ()=>{
  mockStatus.mockResolvedValueOnce('install');
  mockHasSensor.mockResolvedValueOnce(false);
  render(<Steps/>);
  fireEvent.press(screen.getByText('Allow step access'));
  expect(await screen.findByText('Install Apple Health')).toBeTruthy();
  expect(screen.queryByText('Use this phone’s step sensor')).toBeNull();
  expect(screen.getByText(/install it from Google Play/)).toBeTruthy();
});
it('a refused Physical activity permission leaves steps off and starts nothing',async ()=>{
  mockStatus.mockResolvedValueOnce('unsupported');
  mockAllowed.mockResolvedValueOnce(false);
  render(<Steps/>);
  fireEvent.press(screen.getByText('Allow step access'));
  fireEvent.press(await screen.findByText('Continue'));
  expect(await screen.findByText(/Physical activity access was refused/)).toBeTruthy();
  expect(mockStart).not.toHaveBeenCalled();
  expect(await loadSteps('alice')).toEqual({connected:false});
});
it('the off switch stops the 15-minute reading at once and clears the account',async ()=>{
  await saveSteps('alice',{connected:true,source:'sensor',goal:5000});
  render(<Steps/>);
  fireEvent.press(await screen.findByText('Turn steps off and clear'));
  await screen.findByText(/Steps are off and cleared/);
  expect(mockStop).toHaveBeenCalledWith('alice');
  expect(await loadSteps('alice')).toEqual({connected:false});
});
it('no phone with neither source says so plainly',async ()=>{
  mockStatus.mockResolvedValueOnce('unsupported');
  mockHasSensor.mockResolvedValueOnce(false);
  render(<Steps/>);
  fireEvent.press(screen.getByText('Allow step access'));
  expect(await screen.findByText(/aren’t available on this phone/)).toBeTruthy();
});

it('FA-10: turning steps off while the sensor is starting leaves them off',async ()=>{
  let started!:()=>void;
  mockStart.mockImplementationOnce(()=>new Promise<void>(r=>{started=r;}));
  mockReader.mockResolvedValueOnce('denied');
  await saveSteps('alice',{goal:100,connected:false});
  render(<Steps/>);
  await allow();
  fireEvent.press(await screen.findByText(/Use this phone/));
  fireEvent.press(await screen.findByText('Continue'));
  await waitFor(()=>expect(mockStart).toHaveBeenCalled());
  expect((await loadSteps('alice')).connected).toBe(true); // the choice is stored before the first reading
  fireEvent.press(screen.getByText('Turn steps off and clear'));
  await screen.findByText(/Steps are off and cleared/);
  expect(mockStop).toHaveBeenCalledTimes(1);
  await act(async()=>started());
  await waitFor(()=>expect(mockStop).toHaveBeenCalledTimes(2)); // the phone's start may have come after the stop
  expect(await loadSteps('alice')).toEqual({connected:false});
});
it('FA-10: when the phone cannot stop the readings, the screen says so and the button stays',async ()=>{
  await saveSteps('alice',{connected:true,source:'sensor',goal:5000});
  render(<Steps/>);
  mockStop.mockRejectedValueOnce(new Error('disk'));
  fireEvent.press(await screen.findByText('Turn steps off and clear'));
  await screen.findByText(/could not be turned off completely/);
  expect(await loadSteps('alice')).toEqual({connected:false}); // the choice itself is off
  fireEvent.press(screen.getByText('Turn steps off and clear'));
  await screen.findByText(/Steps are off and cleared/);
  expect(mockStop).toHaveBeenCalledTimes(2);
});
