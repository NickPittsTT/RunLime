import { Platform } from 'react-native';
import { healthReader, healthStatus } from '@/lib/healthReader';
const mockAuthorise = jest.fn();
const mockStatus = jest.fn();
const mockGranted = jest.fn();
const mockRequest = jest.fn();
jest.mock('expo',()=>({requireOptionalNativeModule:()=>({authorise:mockAuthorise,readWorkouts:jest.fn(),steps:jest.fn(),
  sdkStatus:mockStatus,grantedHealth:mockGranted,requestHealth:mockRequest})}));
const os=Object.getOwnPropertyDescriptor(Platform,'OS')!;
const version=Object.getOwnPropertyDescriptor(Platform,'Version')!;
function device(name:string,level:number) {
  Object.defineProperty(Platform,'OS',{configurable:true,value:name});
  Object.defineProperty(Platform,'Version',{configurable:true,value:level});
}
beforeEach(()=>{
  mockStatus.mockReset().mockResolvedValue('available');
  mockGranted.mockReset().mockResolvedValue([]);
  mockRequest.mockReset().mockResolvedValue([]);
  mockAuthorise.mockReset();
});
afterEach(()=>{
  Object.defineProperty(Platform,'OS',os);
  Object.defineProperty(Platform,'Version',version);
});
it('Android 9 to 13 now works through Health Connect (owner message 2026-12-20-02 §4)',async ()=>{
  for (const level of [28,30,33,34]) {
    device('android',level);
    mockRequest.mockResolvedValueOnce(['STEPS']);
    expect(await healthReader('steps',true)).toBeInstanceOf(Object);
  }
  expect(mockRequest).toHaveBeenCalledWith(['STEPS']);
});
it('missing or outdated Health Connect offers installing; Android 8 and below is unsupported',async ()=>{
  device('android',30);
  mockStatus.mockResolvedValueOnce('unavailable').mockResolvedValueOnce('update_required').mockResolvedValueOnce('unsupported');
  expect(await healthReader('steps',true)).toBe('install');
  expect(await healthStatus()).toBe('install');
  expect(await healthReader('steps',true)).toBe('unsupported');
  expect(mockRequest).not.toHaveBeenCalled();
});
it('Android requests only steps, and rechecks revocation on resume without a prompt',async ()=>{
  device('android',33);
  mockRequest.mockResolvedValueOnce(['STEPS']);
  expect(await healthReader('steps',true)).toBeInstanceOf(Object);
  mockGranted.mockResolvedValueOnce([]);
  expect(await healthReader('steps',false)).toBe('denied');
  expect(mockRequest).toHaveBeenCalledTimes(1);
  expect(mockGranted).toHaveBeenCalledTimes(1);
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
  device(osName,osName==='ios'?17:30);
  mockAuthorise.mockResolvedValue(true);
  mockRequest.mockImplementation(async (kinds:string[])=>kinds.filter(k=>k!=='HEART_RATE'));
  mockGranted.mockResolvedValue(['EXERCISE','DISTANCE']);
  expect(await healthReader('workouts',true)).toBeInstanceOf(Object);
  if (osName==='android') {
    expect(mockRequest).toHaveBeenCalledWith(['EXERCISE','DISTANCE']);
    expect(await healthReader('withHeart',true)).toBe('denied');
    expect(await healthReader('workouts',false)).toBeInstanceOf(Object);
  } else {
    await healthReader('withHeart',true);
    expect(mockAuthorise.mock.calls).toEqual([['workouts'],['withHeart']]);
  }
});
