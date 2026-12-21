import { AppState, Platform } from 'react-native';
import { healthReader, healthStatus, RETURN_GRACE_MS } from '@/lib/healthReader';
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

describe('a Health Connect request that never answers (emulator run 50676032513)',()=>{
  const listeners = new Set<(state:string)=>void>();
  const emit = (state:string) => listeners.forEach(l => l(state));
  beforeEach(()=>{
    listeners.clear();
    jest.useFakeTimers();
    jest.spyOn(AppState,'addEventListener').mockImplementation(((_:string,l:(state:string)=>void)=>{
      listeners.add(l); return { remove:()=>{ listeners.delete(l); } };
    }) as unknown as typeof AppState.addEventListener);
    device('android',34);
  });
  afterEach(()=>{ jest.useRealTimers(); jest.restoreAllMocks(); });
  it('settles from what is granted once RunLime has been back on screen for a few seconds',async ()=>{
    mockRequest.mockReturnValueOnce(new Promise(()=>undefined));
    mockGranted.mockResolvedValueOnce(['STEPS']);
    let result:unknown = 'pending';
    void healthReader('steps',true).then(r => { result = r; });
    await jest.advanceTimersByTimeAsync(0);
    emit('background');
    await jest.advanceTimersByTimeAsync(60000);
    expect(result).toBe('pending');
    emit('active');
    await jest.advanceTimersByTimeAsync(RETURN_GRACE_MS - 1);
    expect(result).toBe('pending');
    await jest.advanceTimersByTimeAsync(1);
    expect(result).toBeInstanceOf(Object);
    expect(listeners.size).toBe(0);
  });
  it('a refusal that never answers settles as denied',async ()=>{
    mockRequest.mockReturnValueOnce(new Promise(()=>undefined));
    mockGranted.mockResolvedValueOnce([]);
    const answer = healthReader('steps',true);
    await jest.advanceTimersByTimeAsync(0);
    emit('background'); emit('active');
    await jest.advanceTimersByTimeAsync(RETURN_GRACE_MS);
    expect(await answer).toBe('denied');
  });
  it('a real answer wins and leaves no listener behind',async ()=>{
    mockRequest.mockResolvedValueOnce(['STEPS']);
    expect(await healthReader('steps',true)).toBeInstanceOf(Object);
    expect(listeners.size).toBe(0);
    expect(mockGranted).not.toHaveBeenCalled();
  });
});
it('MR7-06: heart rate is asked for only with the separate heart-rate option, never with daily steps or plain workouts', async () => {
  device('android', 34);
  await healthReader('steps', true);
  await healthReader('workouts', true);
  await healthReader('withHeart', true);
  const asked = mockRequest.mock.calls.map(c => c[0] as string[]);
  expect(asked).toEqual([['STEPS'], ['EXERCISE', 'DISTANCE'], ['EXERCISE', 'DISTANCE', 'HEART_RATE']]);
  // The steps screen never uses the heart-rate request.
  const steps = require('fs').readFileSync(require('path').join(__dirname, '../app/(app)/steps.tsx'), 'utf8') as string; // eslint-disable-line @typescript-eslint/no-require-imports
  expect(steps).not.toMatch(/withHeart|HEART_RATE/);
});
