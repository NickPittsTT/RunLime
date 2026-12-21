import { useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';

/**
 * Light status-bar content (clock and icons) while a dark-header screen is in front (the dark Profile title bar,
 * owner messages 2026-12-21-13 and 21-16 §1), automatic again after.
 *
 * 21-16 §1: a one-off setStatusBarStyle('light') was overridden by the app's always-mounted <StatusBar style="auto" />
 * (on the 360 dp screenshot the clock stayed dark on dark). A mounted <StatusBar> is applied on top of the root one for
 * as long as it is mounted, so this renders one only while the screen is focused.
 */
export function LightStatusBar() {
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  return focused ? <StatusBar style="light" /> : null;
}
