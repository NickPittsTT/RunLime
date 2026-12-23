import { moduleWorkout, sessionMode, type CoachModule } from '@runlime/shared/training';
import { chooseWorkout } from './guided';

type Router = { push: (href: string | { pathname: string; params: Record<string, string> }) => void };

/** Open a library session: walks and runs on the run screen as guided steps; circuits on the timer; pool sessions have
 *  no guided audio (CX-33) and return false. Shared by the library, seasons and plans (21-11 §3, §8). */
export function openModule(router: Router, m: CoachModule, level: 1 | 2 | 3, seed: number, coachDate?: string): boolean {
  const mode = sessionMode(m);
  if (mode === 'route') {
    chooseWorkout({ title: `${m.name} · level ${level}`, workout: moduleWorkout(m, level, seed), activity: m.type === 'run' ? 'run' : 'walk', askFeel: true, ...(coachDate ? { coach: { date: coachDate } } : {}) });
    router.push('/run');
    return true;
  }
  if (mode === 'timer') {
    router.push({ pathname: '/session-timer', params: { module: m.id, level: String(level), seed: String(seed), ...(coachDate ? { coach: coachDate } : {}) } });
    return true;
  }
  return false;
}
