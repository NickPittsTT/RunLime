import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, type ComponentProps } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/lib/theme';
import { Avatar } from './Avatar';
import { T } from './ui';

export interface MenuItem {
  key: string;
  label: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  /** Undefined = not built yet ("Coming soon", not tappable). */
  onPress?: () => void;
  danger?: boolean;
}

export { initials } from './Avatar';

/** OBS-01 (owner, 11 Dec): taps in the first moment after the menu opens are ignored (the opening tap can land on it). */
export const MENU_TAP_GUARD_MS = 300;

/** N2: side menu. Header (avatar, name, nickname, quick stat) with a small "View profile" link (OBS-01). */
export function SideMenu({
  open,
  onClose,
  name,
  nickname,
  avatarPath,
  stat,
  onProfile,
  items,
}: {
  open: boolean;
  onClose: () => void;
  name: string;
  nickname: string | null;
  avatarPath?: string | null;
  stat: string;
  onProfile: () => void;
  items: MenuItem[];
}) {
  const { c, minTouchTarget, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const openedAt = useRef(0);
  useEffect(() => {
    if (open) openedAt.current = Date.now();
  }, [open]);
  const settled = () => Date.now() - openedAt.current >= MENU_TAP_GUARD_MS;
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <View
          accessibilityViewIsModal
          style={{ width: '82%', maxWidth: 360, backgroundColor: c.background, paddingTop: insets.top, paddingBottom: insets.bottom }}
        >
          <View
            accessible
            accessibilityLabel={`${name}${nickname ? `, ${nickname}` : ''}${stat ? `. ${stat}` : ''}`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, backgroundColor: c.surface, borderBottomWidth: 1, borderColor: c.border }}
          >
            <Avatar name={name} path={avatarPath} />
            <View style={{ flex: 1 }}>
              <T style={{ fontWeight: '800' }} numberOfLines={1}>
                {name}
              </T>
              {nickname ? (
                <T variant="muted" numberOfLines={1}>
                  {nickname}
                </T>
              ) : null}
              {stat ? <T variant="caption">{stat}</T> : null}
            </View>
          </View>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel="View profile"
            onPress={() => settled() && onProfile()}
            hitSlop={8}
            style={({ pressed }) => ({ alignSelf: 'flex-start', minHeight: 36, justifyContent: 'center', paddingHorizontal: spacing.lg, opacity: pressed ? 0.7 : 1 })}
          >
            <T style={{ color: c.leaf, fontWeight: '800', textDecorationLine: 'underline' }}>View profile</T>
          </Pressable>
          <ScrollView>
            {items.map((it) => (
              <Pressable
                key={it.key}
                accessibilityRole="button"
                accessibilityLabel={it.onPress ? it.label : `${it.label}, coming soon`}
                accessibilityState={{ disabled: !it.onPress }}
                disabled={!it.onPress}
                onPress={() => {
                  if (!settled()) return;
                  onClose();
                  it.onPress?.();
                }}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.md,
                  minHeight: minTouchTarget + 4,
                  paddingHorizontal: spacing.lg,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <Ionicons name={it.icon} size={22} color={it.danger ? c.danger : it.onPress ? c.ink : c.inkMuted} />
                <T style={{ flex: 1, color: it.danger ? c.danger : it.onPress ? c.ink : c.inkMuted, fontWeight: '600' }}>{it.label}</T>
                {!it.onPress ? <T variant="caption">Coming soon</T> : null}
              </Pressable>
            ))}
          </ScrollView>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Close menu" onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }} />
      </View>
    </Modal>
  );
}
