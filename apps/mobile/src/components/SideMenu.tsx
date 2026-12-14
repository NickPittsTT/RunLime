import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState, type ComponentProps } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/lib/theme';
import { Avatar } from './Avatar';
import { BRAND_PANEL, BrandLogo } from './BrandLogo';
import { T } from './ui';

export interface MenuItem {
  key: string;
  label: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  /** Undefined = not built yet ("Coming soon", not tappable). */
  onPress?: () => void;
  danger?: boolean;
  /** Unread count shown after the label (chat, 6.27); hidden at 0. */
  badge?: number;
}

/** Slice 6.14: a heading that opens to show its items (one group open at a time; all closed when the menu opens). */
export interface MenuGroup {
  key: string;
  title: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  items: MenuItem[];
}

export { initials } from './Avatar';

/** OBS-01 (owner, 11 Dec): taps in the first moment after the menu opens are ignored (the opening tap can land on it). */
export const MENU_TAP_GUARD_MS = 300;

/**
 * N2: side menu. Header (avatar, name, nickname, quick stat) with a small "View profile" link (OBS-01). Slice 6.14:
 * the most-used items stay one tap away at the top; everything else sits in about five groups that open and close, so
 * the closed menu fits a typical phone without scrolling. The hamburger menu stays (owner, 12 Dec: no bottom tabs).
 */
export function SideMenu({
  open,
  onClose,
  name,
  nickname,
  avatarPath,
  stat,
  onProfile,
  items,
  groups = [],
}: {
  open: boolean;
  onClose: () => void;
  name: string;
  nickname: string | null;
  avatarPath?: string | null;
  stat: string;
  onProfile: () => void;
  items: MenuItem[];
  groups?: MenuGroup[];
}) {
  const { c, minTouchTarget, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const openedAt = useRef(0);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  useEffect(() => {
    if (open) openedAt.current = Date.now();
  }, [open]);
  // Groups are closed again next time: every way out of the menu goes through here.
  const close = () => {
    setOpenGroup(null);
    onClose();
  };
  const settled = useCallback(() => Date.now() - openedAt.current >= MENU_TAP_GUARD_MS, []);
  const row = (it: MenuItem, indent = false) => (
    <Pressable
      key={it.key}
      accessibilityRole="button"
      accessibilityLabel={!it.onPress ? `${it.label}, coming soon` : it.badge ? `${it.label}, ${it.badge} unread` : it.label}
      accessibilityState={{ disabled: !it.onPress }}
      disabled={!it.onPress}
      onPress={() => {
        if (!settled()) return;
        close();
        it.onPress?.();
      }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        minHeight: minTouchTarget + 4,
        paddingLeft: indent ? spacing.lg + spacing.xl : spacing.lg,
        paddingRight: spacing.lg,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Ionicons name={it.icon} size={22} color={it.danger ? c.danger : it.onPress ? c.ink : c.inkMuted} />
      <T style={{ flex: 1, color: it.danger ? c.danger : it.onPress ? c.ink : c.inkMuted, fontWeight: '600' }}>{it.label}</T>
      {it.badge ? (
        <View testID={`menu-badge-${it.key}`} style={{ minWidth: 24, paddingHorizontal: 6, height: 24, borderRadius: 12, backgroundColor: c.leaf, alignItems: 'center', justifyContent: 'center' }}>
          <T style={{ color: c.onLeaf, fontWeight: '800', fontSize: 13 }}>{it.badge > 99 ? '99+' : String(it.badge)}</T>
        </View>
      ) : null}
      {!it.onPress ? <T variant="caption">Coming soon</T> : null}
    </Pressable>
  );
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <View
          accessibilityViewIsModal
          style={{ width: '82%', maxWidth: 360, backgroundColor: c.background, paddingTop: insets.top, paddingBottom: insets.bottom }}
        >
          <View style={{ backgroundColor: BRAND_PANEL, alignItems: 'center', paddingVertical: spacing.sm }}>
            <BrandLogo size={88} />
          </View>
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
            onPress={() => {
              if (!settled()) return;
              setOpenGroup(null);
              onProfile();
            }}
            hitSlop={8}
            style={({ pressed }) => ({ alignSelf: 'flex-start', minHeight: 36, justifyContent: 'center', paddingHorizontal: spacing.lg, opacity: pressed ? 0.7 : 1 })}
          >
            <T style={{ color: c.leaf, fontWeight: '800', textDecorationLine: 'underline' }}>View profile</T>
          </Pressable>
          <ScrollView>
            {items.map((it) => row(it))}
            {groups.map((g) => {
              const expanded = openGroup === g.key;
              return (
                <View key={g.key} testID={`menu-group-${g.key}`} style={{ borderTopWidth: 1, borderColor: c.border }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={g.title}
                    accessibilityState={{ expanded }}
                    onPress={() => settled() && setOpenGroup(expanded ? null : g.key)}
                    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: minTouchTarget + 4, paddingHorizontal: spacing.lg, opacity: pressed ? 0.7 : 1 })}
                  >
                    <Ionicons name={g.icon} size={22} color={c.ink} />
                    <T style={{ flex: 1, fontWeight: '800' }}>{g.title}</T>
                    <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={20} color={c.inkMuted} />
                  </Pressable>
                  {expanded ? g.items.map((it) => row(it, true)) : null}
                </View>
              );
            })}
          </ScrollView>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Close menu" onPress={close} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }} />
      </View>
    </Modal>
  );
}
