import { PermissionsAndroid, Platform } from 'react-native';
import { healthReader } from '@/lib/healthReader';
const mockAuthorise = jest.fn();
jest.mock('expo',()=>({requireOptionalNativeModule:()=>({authorise:mockAuthorise,readWorkouts:jest.fn()})}));
const os=Object.getOwnPropertyDescriptor(Platform,'OS')!;
const version=Object.getOwnPropertyDescriptor(Platform,'Version')!;
function device(name:string,level:number) {
  Object.defineProperty(Platform,'OS',{configurable:true,value:name});
  Object.defineProperty(Platform,'Version',{configurable:true,value:level});
}
afterEach(()=>{
  Object.defineProperty(Platform,'OS',os);
  Object.defineProperty(Platform,'Version',version);
  jest.restoreAllMocks();
});
it('Android requests only steps and rechecks revocation without a prompt',async ()=>{
  device('android',33);
  expect(await healthReader('steps',true)).toBe('unsupported');
  device('android',34);
  const ask=jest.spyOn(PermissionsAndroid,'requestMultiple').mockResolvedValue({} as Awaited<ReturnType<typeof PermissionsAndroid.requestMultiple>>);
  jest.spyOn(PermissionsAndroid,'check').mockResolvedValueOnce(true).mockResolvedValue(false);
  expect(await healthReader('steps',true)).toBeInstanceOf(Object);
  expect(ask).toHaveBeenCalledWith(['android.permission.health.READ_STEPS']);
  expect(await healthReader('steps',false)).toBe('denied');
  expect(ask).toHaveBeenCalledTimes(1);
});
it('iOS separates workout and step authorisation and does not prompt on resume',async ()=>{
  device('ios',17);
  mockAuthorise.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  expect(await healthReader('steps',true)).toBe('unsupported');
  await healthReader('workouts',true);
  await healthReader('steps',false);
  expect(mockAuthorise.mock.calls).toEqual([['steps'],['workouts']]);
});
it.each(['android','ios'])('%s keeps heart rate out of the default workout request',async osName=>{
  device(osName,osName==='ios'?17:34);
  mockAuthorise.mockClear().mockResolvedValue(true);
  const ask=jest.spyOn(PermissionsAndroid,'requestMultiple').mockResolvedValue({} as Awaited<ReturnType<typeof PermissionsAndroid.requestMultiple>>);
  jest.spyOn(PermissionsAndroid,'check').mockImplementation(async p=>!p.endsWith('HEART_RATE'));
  expect(await healthReader('workouts',true)).toBeInstanceOf(Object);
  if (osName==='android') {
    expect(ask).toHaveBeenCalledWith(['android.permission.health.READ_EXERCISE','android.permission.health.READ_DISTANCE']);
    expect(await healthReader('withHeart',true)).toBe('denied');
    expect(await healthReader('workouts',false)).toBeInstanceOf(Object);
  } else {
    await healthReader('withHeart',true);
    expect(mockAuthorise.mock.calls).toEqual([['workouts'],['withHeart']]);
  }
});
