import { PermissionsAndroid, Platform } from 'react-native';
import { BATTERY_NOTE, STOPPED_HELP, hasStepSensor, sensorAllowed, sensorHistory, startSensor } from '@/lib/stepSensor';
import { forgetSteps, saveSteps, loadSteps } from '@/lib/stepPrefs';
import '@/lib/healthReader';
// jest.mock calls below are hoisted above these imports.

// Steps stay on the phone (owner message 2026-12-20-02 §4): loading any part of the steps path must never load the
// server client.
const mockServer = jest.fn();
jest.mock('@/lib/supabase',()=>{ mockServer(); return { supabase:{} }; });
const mockNative = {
  hasStepSensor:jest.fn(), sampleSteps:jest.fn(), stepSamples:jest.fn(), startStepSampling:jest.fn(),
  stopStepSampling:jest.fn(), samplingStatus:jest.fn(), steps:jest.fn(), readWorkouts:jest.fn(),
};
jest.mock('expo',()=>({requireOptionalNativeModule:()=>mockNative}));
const mockStore = new Map<string,string>();
jest.mock('expo-secure-store',()=>({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY:1,
  getItemAsync:async (k:string)=>mockStore.get(k),
  setItemAsync:async (k:string,v:string)=>{ mockStore.set(k,v); },
  deleteItemAsync:async (k:string)=>{ mockStore.delete(k); },
}));

const os=Object.getOwnPropertyDescriptor(Platform,'OS')!;
const version=Object.getOwnPropertyDescriptor(Platform,'Version')!;
function device(name:string,level:number) {
  Object.defineProperty(Platform,'OS',{configurable:true,value:name});
  Object.defineProperty(Platform,'Version',{configurable:true,value:level});
}
beforeEach(()=>{ Object.values(mockNative).forEach(f=>f.mockReset()); mockStore.clear(); device('android',33); });
afterEach(()=>{ Object.defineProperty(Platform,'OS',os); Object.defineProperty(Platform,'Version',version); jest.restoreAllMocks(); });

it('never loads the server client anywhere in the steps path',()=>{
  expect(mockServer).not.toHaveBeenCalled();
});
it('takes a reading while the screen is open, then turns readings into TT days',async ()=>{
  const boot=Date.parse('2026-12-01T00:00:00Z');
  mockNative.sampleSteps.mockResolvedValue(null);
  mockNative.stepSamples.mockResolvedValue([
    { at:Date.parse('2026-12-18T12:00:00Z'),counter:100,boot },
    { at:Date.parse('2026-12-18T20:00:00Z'),counter:2100,boot },
  ]);
  const r=await sensorHistory('alice',['2026-12-18'],'2026-12-18T21:00:00Z');
  expect(mockNative.sampleSteps).toHaveBeenCalledWith('alice');
  expect(r).toEqual({ rows:[{date:'2026-12-18',count:2000}], partial:['2026-12-18'] });
});
it('a failed reading still shows the readings already on the phone',async ()=>{
  mockNative.sampleSteps.mockRejectedValue(new Error('no event'));
  mockNative.stepSamples.mockResolvedValue([]);
  expect(await sensorHistory('alice',['2026-12-18'],'2026-12-18T21:00:00Z')).toEqual({rows:[],partial:[]});
});
it('asks for Physical activity only on Android 10+, and only when prompting',async ()=>{
  const check=jest.spyOn(PermissionsAndroid,'check').mockResolvedValue(false);
  const ask=jest.spyOn(PermissionsAndroid,'request').mockResolvedValue(PermissionsAndroid.RESULTS.GRANTED);
  expect(await sensorAllowed(false)).toBe(false);
  expect(ask).not.toHaveBeenCalled();
  expect(await sensorAllowed(true)).toBe(true);
  expect(ask).toHaveBeenCalledWith(PermissionsAndroid.PERMISSIONS.ACTIVITY_RECOGNITION);
  device('android',28);
  check.mockClear();
  expect(await sensorAllowed(false)).toBe(true);
  expect(check).not.toHaveBeenCalled();
  device('ios',17);
  expect(await sensorAllowed(true)).toBe(false);
});
it('the sensor exists only on Android, and the battery note names the 15 minutes',async ()=>{
  mockNative.hasStepSensor.mockResolvedValue(true);
  expect(await hasStepSensor()).toBe(true);
  device('ios',17);
  expect(await hasStepSensor()).toBe(false);
  expect(BATTERY_NOTE).toMatch(/about every 15 minutes/);
  expect(BATTERY_NOTE).toMatch(/no location/);
});
it('turning steps off, signing out or switching account stops the reading and deletes the readings',async ()=>{
  await startSensor('alice');
  expect(mockNative.startStepSampling).toHaveBeenCalledWith('alice');
  await saveSteps('alice',{connected:true,source:'sensor'});
  await forgetSteps('alice');
  expect(mockNative.stopStepSampling).toHaveBeenCalledWith('alice',true);
  expect(await loadSteps('alice')).toEqual({connected:false});
});

describe('readingsStopped (owner 2026-12-21-01, HyperOS)',()=>{
  const { readingsStopped, STOPPED_AFTER_MS } = jest.requireActual('@/lib/stepSensor') as typeof import('@/lib/stepSensor');
  const now = Date.parse('2026-12-21T12:00:00Z');
  it('nothing to judge before the first background status',()=>{
    expect(readingsStopped(null,now)).toBe(false);
    expect(readingsStopped({at:null,result:null},now)).toBe(false);
  });
  it('stopped after three missed readings, or when Android withholds the sensor',()=>{
    expect(readingsStopped({at:now-STOPPED_AFTER_MS,result:'started'},now)).toBe(false);
    expect(readingsStopped({at:now-STOPPED_AFTER_MS-1,result:'started'},now)).toBe(true);
    expect(readingsStopped({at:now-60000,result:'no-event'},now)).toBe(true);
    expect(readingsStopped({at:now-60000,result:'sample'},now)).toBe(false);
  });
});
it('build 12: the Xiaomi help names the real place of Autostart (Apps › Permissions, not the RunLime page)',()=>{
  expect(STOPPED_HELP).toContain('Settings › Apps › Permissions › Background autostart');
  expect(STOPPED_HELP).toContain('Settings › Apps › RunLime, set Battery saver to “No restrictions”');
});
