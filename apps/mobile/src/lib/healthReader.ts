import { requireOptionalNativeModule } from 'expo';
import { PermissionsAndroid, Platform, type Permission } from 'react-native';

interface Reader {
  authorise(activity:'steps'|'workouts'|'withHeart'):Promise<boolean>;
  steps(dates:string[]):Promise<unknown>;
  readWorkouts(days:number,heart:boolean):Promise<unknown>;
}
export const provider = Platform.OS === 'ios' ? 'Apple Health' : 'Health Connect';

export async function healthReader(activity:'steps'|'workouts'|'withHeart',prompt:boolean) {
  const native = requireOptionalNativeModule<Reader>('RunLimeHealth');
  if (!native || (activity!=='steps' && typeof native.readWorkouts!=='function')) return 'unsupported';
  if (Platform.OS === 'ios') {
    if (Number.parseInt(String(Platform.Version)) < 16) return 'unsupported';
    if (prompt && !await native.authorise(activity)) return 'unsupported';
    return native;
  }
  if (Platform.OS !== 'android' || Number(Platform.Version)<34) return 'unsupported';
  const kinds = activity === 'steps' ? ['STEPS'] : activity==='withHeart' ? ['EXERCISE','DISTANCE','HEART_RATE'] : ['EXERCISE','DISTANCE'];
  const permissions = kinds.map(p => ('android.permission.health.READ_'+p) as Permission);
  if (prompt) await PermissionsAndroid.requestMultiple(permissions);
  for (const permission of permissions) if (!await PermissionsAndroid.check(permission)) return 'denied';
  return native;
}
