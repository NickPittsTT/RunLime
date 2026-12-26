import { Ionicons } from '@expo/vector-icons';
import { useContext, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '@/lib/theme';
import { RevealContext, T } from './ui';

/** The small green number next to a menu row or a closed group (unread chats). */
export function CountBadge({ count, testID }: { count: number; testID?: string }) {
  const { c } = useTheme();
  return (
    <View testID={testID} style={{ minWidth: 24, paddingHorizontal: 6, height: 24, borderRadius: 12, backgroundColor: c.leaf, alignItems: 'center', justifyContent: 'center' }}>
      <T style={{ color: c.onLeaf, fontWeight: '800', fontSize: 13 }}>{count > 99 ? '99+' : String(count)}</T>
    </View>
  );
}

/** The heading of a group that opens and closes. One look for the side menu (6.14) and the workout library (Q14). */
export function FoldHeader({ title, icon, expanded, onPress, badge = 0, badgeTestID, detail, inset = 0, testID }: {
  title: string;
  icon?: ComponentProps<typeof Ionicons>['name'];
  expanded: boolean;
  onPress: () => void;
  /** Unread items inside; shown while the group is closed. */
  badge?: number;
  badgeTestID?: string;
  /** Said and shown after the title ("12 workouts"). */
  detail?: string;
  inset?: number;
  testID?: string;
}) {
  const { c, minTouchTarget, spacing } = useTheme();
  const count = expanded ? 0 : badge;
  // Opening a group closes the open one. When that one is above, everything moves up and the new group's first rows
  // would be off the top of the screen (emulator run 51365934947), so its heading is brought back into view.
  const reveal = useContext(RevealContext);
  const head = useRef<View>(null);
  useEffect(() => {
    if (expanded) reveal?.(head.current);
  }, [expanded, reveal]);
  return (
    <Pressable
      ref={head}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={[title, detail, count ? `${count} unread` : ''].filter(Boolean).join(', ')}
      accessibilityState={{ expanded }}
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: minTouchTarget + 4, paddingHorizontal: inset, opacity: pressed ? 0.7 : 1 })}
    >
      {icon ? <Ionicons name={icon} size={22} color={c.ink} /> : null}
      <T style={{ flex: 1, fontWeight: '800' }}>{title}</T>
      {detail ? <T variant="caption">{detail}</T> : null}
      {count ? <CountBadge count={count} testID={badgeTestID} /> : null}
      <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={20} color={c.inkMuted} />
    </Pressable>
  );
}

/** "3 races": the count beside a folded heading. */
export const countOf = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** One part of a screen that folds by itself (owner, 26 Dec 2026). Until it is tapped it follows `startOpen`. */
export function Fold({ title, detail, startOpen = false, testID, children }: { title: string; detail?: string; startOpen?: boolean; testID: string; children: ReactNode }) {
  const { c } = useTheme();
  const [picked, setPicked] = useState<boolean>();
  const open = picked ?? startOpen;
  return (
    <View style={{ gap: 10, borderTopWidth: 1, borderColor: c.border }}>
      <FoldHeader testID={testID} title={title} detail={detail} expanded={open} onPress={() => setPicked(!open)} />
      {open ? children : null}
    </View>
  );
}
