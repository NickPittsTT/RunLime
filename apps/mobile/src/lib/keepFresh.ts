import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { AppState } from 'react-native';

type NotificationsModule = typeof import('expo-notifications');
const notifications = () => require('expo-notifications') as NotificationsModule; // eslint-disable-line @typescript-eslint/no-require-imports

/** With phone notifications off nothing tells the open app that a notice came, so it also looks once a minute. */
export const KEEP_FRESH_MS = 60_000;

/**
 * IR-N03: runs `refresh` when the screen is shown, when RunLime comes to the front, when a notice arrives while it is open,
 * and once a minute, only while the screen is the one shown.
 */
export function useKeepFresh(refresh: () => void): void {
  useFocusEffect(
    useCallback(() => {
      refresh();
      let arrived: { remove: () => void } | undefined;
      try {
        arrived = notifications().addNotificationReceivedListener(() => refresh());
      } catch {
        // No notification support in this build: the other ways remain.
      }
      const front = AppState.addEventListener('change', (s) => s === 'active' && refresh());
      const timer = setInterval(() => AppState.currentState !== 'background' && refresh(), KEEP_FRESH_MS);
      return () => {
        arrived?.remove();
        front.remove();
        clearInterval(timer);
      };
    }, [refresh]),
  );
}
