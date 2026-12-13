import { View } from 'react-native';
import { Notice, Screen, T } from '@/components/ui';
import { noticeSchema } from '@/lib/pilot';
import { usePublicSettings } from '@/lib/settings';

/** Slice 6.14: read the pilot notice again from Settings (read-only; accepting happens on the gate screen). */
export default function PilotNoticeView() {
  const settings = usePublicSettings();
  const parsed = noticeSchema.safeParse(settings?.['pilot.notice']);
  if (!settings) return <Screen><T variant="muted">Loading…</T></Screen>;
  if (!parsed.success) return <Screen><Notice tone="info">The pilot notice isn’t available right now.</Notice></Screen>;
  const n = parsed.data;
  return (
    <Screen testID="pilot-notice-view">
      <T variant="title">{n.title}</T>
      <T>{n.intro}</T>
      {n.points.map((p) => (
        <View key={p} style={{ flexDirection: 'row', gap: 8 }}>
          <T>•</T>
          <T style={{ flex: 1 }}>{p}</T>
        </View>
      ))}
    </Screen>
  );
}
