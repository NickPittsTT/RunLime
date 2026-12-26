import { Modal, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Area } from '@/lib/regions';
import { DISTANCE_CHOICES } from '@/lib/preferences';
import { useTheme } from '@/lib/theme';
import { Fold } from './FoldHeader';
import { Button, Chip, RevealContext, T, TextButton, useReveal } from './ui';

export interface RaceFilters {
  regionIds: string[];
  distanceKm: number[];
  freeOnly: boolean;
  cause: boolean;
  walkFriendly: boolean;
}

export const NO_FILTERS: RaceFilters = { regionIds: [], distanceKm: [], freeOnly: false, cause: false, walkFriendly: false };

export function activeFilterCount(f: RaceFilters): number {
  return f.regionIds.length + f.distanceKm.length + Number(f.freeOnly) + Number(f.cause) + Number(f.walkFriendly);
}

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/** Section title with "Select all" / "Clear all" (item 6). `folded`: a fold heading above it says the title already. */
export function SectionHeader({ title, onAll, onNone, folded }: { title: string; onAll: () => void; onNone: () => void; folded?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
      {folded ? null : <T variant="title" style={{ flex: 1 }}>
        {title}
      </T>}
      <TextButton label="Select all" accessibilityHint={`Selects every ${title.toLowerCase()}`} onPress={onAll} />
      <TextButton label="Clear all" accessibilityHint={`Clears ${title.toLowerCase()}`} onPress={onNone} />
    </View>
  );
}

/** Short summary of active filters, e.g. "Port of Spain, 5K, Free entry". Empty string when none. */
export function filterSummary(f: RaceFilters, areas: Area[] | null): string {
  const parts = [
    ...f.regionIds.map((id) => areas?.find((a) => a.id === id)?.name).filter((x): x is string => Boolean(x)),
    ...DISTANCE_CHOICES.filter((d) => f.distanceKm.includes(d.km)).map((d) => d.label),
    ...(f.freeOnly ? ['Free entry'] : []),
    ...(f.cause ? ['For a cause'] : []),
    ...(f.walkFriendly ? ['Walkers welcome'] : []),
  ];
  return parts.join(', ');
}

/** M14: race filters (area, distance, price, cause, walk-friendly). */
export function FilterSheet({
  open,
  value,
  areas,
  onChange,
  onClose,
}: {
  open: boolean;
  value: RaceFilters;
  areas: Area[] | null;
  onChange: (f: RaceFilters) => void;
  onClose: () => void;
}) {
  const { c, spacing } = useTheme();
  const { reveal, contentRef, scrollProps } = useReveal();
  const row = { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: spacing.sm };
  return (
    <Modal visible={open} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.background }}>
        <RevealContext.Provider value={reveal}>
        <ScrollView {...scrollProps}>
          <View ref={contentRef} collapsable={false} style={{ padding: spacing.lg, gap: spacing.lg }}>
          <T variant="headline">Filters</T>
          {/* Owner, 26 Dec 2026: Areas folds. The choices are kept by the calendar, so closing it loses nothing. */}
          {areas?.length ? <Fold title="Areas" detail={`${value.regionIds.length} chosen`} testID="fold-areas">
          <SectionHeader
            title="Areas"
            folded
            onAll={() => onChange({ ...value, regionIds: (areas ?? []).map((a) => a.id) })}
            onNone={() => onChange({ ...value, regionIds: [] })}
          />
          <View style={row}>
            {(areas ?? []).map((a) => (
              <Chip key={a.id} label={a.name} selected={value.regionIds.includes(a.id)} onPress={() => onChange({ ...value, regionIds: toggle(value.regionIds, a.id) })} />
            ))}
          </View>
          </Fold> : null}
          <SectionHeader
            title="Distances"
            onAll={() => onChange({ ...value, distanceKm: DISTANCE_CHOICES.map((d) => d.km) })}
            onNone={() => onChange({ ...value, distanceKm: [] })}
          />
          <View style={row}>
            {DISTANCE_CHOICES.map((d) => (
              <Chip key={d.km} label={d.label} selected={value.distanceKm.includes(d.km)} onPress={() => onChange({ ...value, distanceKm: toggle(value.distanceKm, d.km) })} />
            ))}
          </View>
          <T variant="title">More</T>
          <View style={row}>
            <Chip label="Free entry" selected={value.freeOnly} onPress={() => onChange({ ...value, freeOnly: !value.freeOnly })} />
            <Chip label="For a cause" selected={value.cause} onPress={() => onChange({ ...value, cause: !value.cause })} />
            <Chip label="Walkers welcome" selected={value.walkFriendly} onPress={() => onChange({ ...value, walkFriendly: !value.walkFriendly })} />
          </View>
          </View>
        </ScrollView>
        </RevealContext.Provider>
        <View style={{ flexDirection: 'row', gap: spacing.md, padding: spacing.lg, borderTopWidth: 1, borderColor: c.border }}>
          <View style={{ flex: 1 }}>
            <Button label="Clear all" variant="secondary" onPress={() => onChange(NO_FILTERS)} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label="Show races" onPress={onClose} />
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}
