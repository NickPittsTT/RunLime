import { Modal, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/lib/theme';
import { T } from './ui';

export interface SheetAction {
  text: string;
  destructive?: boolean;
  onPress: () => void;
}

/**
 * A menu of actions with Cancel. Used instead of Alert.alert when there can be more than three choices:
 * Android's Alert shows at most three buttons and silently drops the rest (found on the 6.27 chat screenshots).
 * Back and a tap outside close it.
 */
export function ActionSheet({ open, title, message, actions, onClose }: { open: boolean; title: string; message?: string; actions: SheetAction[]; onClose: () => void }) {
  const { c, spacing, minTouchTarget } = useTheme();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close menu" onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }}>
        <Pressable onPress={() => undefined} accessible={false}>
          <SafeAreaView edges={['bottom']} style={{ backgroundColor: c.background, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: spacing.lg, gap: spacing.xs }}>
            <T variant="title" accessibilityRole="header">
              {title}
            </T>
            {message ? <T variant="muted">{message}</T> : null}
            <View style={{ marginTop: spacing.sm }}>
              {actions.map((a) => (
                <Pressable
                  key={a.text}
                  accessibilityRole="button"
                  onPress={() => {
                    onClose();
                    a.onPress();
                  }}
                  style={{ minHeight: minTouchTarget, justifyContent: 'center', borderBottomWidth: 1, borderColor: c.border }}
                >
                  <T style={{ color: a.destructive ? c.danger : c.leaf, fontWeight: '700' }}>{a.text}</T>
                </Pressable>
              ))}
              <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: minTouchTarget, justifyContent: 'center' }}>
                <T style={{ fontWeight: '700' }}>Cancel</T>
              </Pressable>
            </View>
          </SafeAreaView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
