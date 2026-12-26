import { asksLevel, CoachUnreadable, painPaused, type CoachData } from './coachStore';

/**
 * IR12-02 (owner, 25 Dec 2026): may a guided or Coach workout start? One check for every screen. Only `ready` lets one start:
 * until the phone's Coach data has been read, nobody knows whether this person is paused for pain. Ordinary runs and walks
 * never ask. `failed` = the phone could not read it (try again); `unreadable` = it is there but cannot be understood.
 * `level` = the race plan asks its level question again after 14 days off; nothing guided starts until it is answered.
 */
export type CoachFailure = 'failed' | 'unreadable';
export type StartState = CoachFailure | 'checking' | 'paused' | 'level' | 'ready';
export const startState = ({ data, failed }: { data: CoachData | null; failed?: CoachFailure }): StartState =>
  failed ?? (!data ? 'checking' : painPaused(data) ? 'paused' : asksLevel(data) ? 'level' : 'ready');
export const coachFailure = (e: unknown): CoachFailure => (e instanceof CoachUnreadable ? 'unreadable' : 'failed');
