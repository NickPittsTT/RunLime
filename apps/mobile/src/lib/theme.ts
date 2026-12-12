import { colors, darkColors, fontSize, minTouchTarget, radius, spacing } from '@runlime/ui-tokens';
import { useColorScheme } from 'react-native';

export function useTheme() {
  const scheme = useColorScheme();
  return { c: scheme === 'dark' ? darkColors : colors, fontSize, spacing, radius, minTouchTarget };
}

/**
 * Stack header colours from the theme roles (IR-15): the old static forest tint was 2.08:1 on the dark background.
 * Tint = action colour (leaf), title = ink, header background = the screen background, in light and dark mode.
 */
export function headerOptionsFor(c: { leaf: string; background: string; ink: string }) {
  return {
    headerTintColor: c.leaf,
    headerStyle: { backgroundColor: c.background },
    headerTitleStyle: { color: c.ink, fontWeight: '700' as const },
  };
}

export function useHeaderOptions() {
  return headerOptionsFor(useTheme().c);
}
