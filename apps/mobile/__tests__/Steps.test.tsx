import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AppState } from 'react-native';
import Steps from '../app/(app)/steps';
import { loadSteps,saveSteps,forgetSteps } from '@/lib/stepPrefs';
import { stepWindow } from '@runlime/shared/training';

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
jest.mock('@/lib/healthReader',()=>({provider:'Apple Health',healthReader:(...args:unknown[])=>mockReader(...args)}));
beforeEach(()=>{
  mockStore.clear();
  mockWrite.mockReset();
  mockUser='alice';
  AppState.currentState='active';
  mockReader.mockReset().mockResolvedValue({steps:mockRead});
  mockRead.mockReset().mockResolvedValue([]);
});
it('restores only this account’s preferences and clears a queued save on sign-out',async ()=>{
  const prefs={goal:25,connected:true};
  await saveSteps('alice',prefs);
  expect(await loadSteps('alice')).toEqual(prefs);
  expect(await loadSteps('bob')).toEqual({connected:false});
  await Promise.all([saveSteps('alice',prefs),forgetSteps('alice')]);
  expect(await loadSteps('alice')).toEqual({connected:false});
});
it('keeps denied and unsupported separate from zero',async ()=>{
  mockReader.mockResolvedValueOnce('denied').mockResolvedValueOnce('unsupported');
  render(<Steps/>);
  expect(mockReader).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText('Allow step access'));
  expect(await screen.findByText(/denied or revoked/)).toBeTruthy();
  fireEvent.press(screen.getByText('Allow step access'));
  expect(await screen.findByText(/Unavailable. Use Android/)).toBeTruthy();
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
  fireEvent.press(screen.getByText('Allow step access'));
  await waitFor(()=>expect(mockRead).toHaveBeenCalled());
  fireEvent.press(screen.getByText('Disconnect and clear goal'));
  await screen.findByText(/Cleared. Manage/);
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
  fireEvent.press(screen.getByText('Disconnect and clear goal'));
  await act(async()=>finish());
  await screen.findByText(/Cleared. Manage/);
  expect(await loadSteps('alice')).toEqual({connected:false});
  expect(screen.queryByText('Daily goal · 200')).toBeNull();
});
