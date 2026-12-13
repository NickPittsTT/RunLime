import { useColorScheme, type ImageSourcePropType } from 'react-native';

/**
 * Slice 6.26 asset slots (messages 2026-12-13-03 §3 and 2026-12-13-04). Every screen asks for a named slot; the files
 * behind them are the owner-approved graphics from design commit 5271011, copied by scripts/import-approved-graphics.mjs
 * (hashes in assets/graphics/HASHES.csv). Swapping art is a file swap plus screenshots, never a code change.
 * PNG with @2x/@3x densities (the app's existing approach; React Native picks the density). Light and dark versions.
 * Names and initials are always real text next to the art, never baked into it.
 * Interim until the redrawn shoe passes review (MR-23): badges/first-stride*, empty/no-runs, header/landscape.
 */
export const GRAPHIC_SLOTS = ['badges/century-club', 'badges/century-club-locked', 'badges/first-stride', 'badges/first-stride-locked', 'badges/long-run-21k', 'badges/long-run-21k-locked', 'badges/race-regular', 'badges/race-regular-locked', 'badges/road-regular', 'badges/road-regular-locked', 'medals/rank-1', 'medals/rank-2', 'medals/rank-3', 'icons/club', 'icons/leaderboard', 'icons/personal-bests', 'icons/races-attended', 'icons/runs-recorded', 'icons/total-distance', 'empty/empty-leaderboard', 'empty/no-badges', 'empty/no-club', 'empty/no-runs', 'avatar/initials-background', 'header/landscape'] as const;
export type GraphicSlot = (typeof GRAPHIC_SLOTS)[number];

const light: Record<GraphicSlot, ImageSourcePropType> = {
  'badges/century-club': require('../../assets/graphics/light/badges/century-club.png') as ImageSourcePropType,
  'badges/century-club-locked': require('../../assets/graphics/light/badges/century-club-locked.png') as ImageSourcePropType,
  'badges/first-stride': require('../../assets/graphics/light/badges/first-stride.png') as ImageSourcePropType,
  'badges/first-stride-locked': require('../../assets/graphics/light/badges/first-stride-locked.png') as ImageSourcePropType,
  'badges/long-run-21k': require('../../assets/graphics/light/badges/long-run-21k.png') as ImageSourcePropType,
  'badges/long-run-21k-locked': require('../../assets/graphics/light/badges/long-run-21k-locked.png') as ImageSourcePropType,
  'badges/race-regular': require('../../assets/graphics/light/badges/race-regular.png') as ImageSourcePropType,
  'badges/race-regular-locked': require('../../assets/graphics/light/badges/race-regular-locked.png') as ImageSourcePropType,
  'badges/road-regular': require('../../assets/graphics/light/badges/road-regular.png') as ImageSourcePropType,
  'badges/road-regular-locked': require('../../assets/graphics/light/badges/road-regular-locked.png') as ImageSourcePropType,
  'medals/rank-1': require('../../assets/graphics/light/medals/rank-1.png') as ImageSourcePropType,
  'medals/rank-2': require('../../assets/graphics/light/medals/rank-2.png') as ImageSourcePropType,
  'medals/rank-3': require('../../assets/graphics/light/medals/rank-3.png') as ImageSourcePropType,
  'icons/club': require('../../assets/graphics/light/icons/club.png') as ImageSourcePropType,
  'icons/leaderboard': require('../../assets/graphics/light/icons/leaderboard.png') as ImageSourcePropType,
  'icons/personal-bests': require('../../assets/graphics/light/icons/personal-bests.png') as ImageSourcePropType,
  'icons/races-attended': require('../../assets/graphics/light/icons/races-attended.png') as ImageSourcePropType,
  'icons/runs-recorded': require('../../assets/graphics/light/icons/runs-recorded.png') as ImageSourcePropType,
  'icons/total-distance': require('../../assets/graphics/light/icons/total-distance.png') as ImageSourcePropType,
  'empty/empty-leaderboard': require('../../assets/graphics/light/empty/empty-leaderboard.png') as ImageSourcePropType,
  'empty/no-badges': require('../../assets/graphics/light/empty/no-badges.png') as ImageSourcePropType,
  'empty/no-club': require('../../assets/graphics/light/empty/no-club.png') as ImageSourcePropType,
  'empty/no-runs': require('../../assets/graphics/light/empty/no-runs.png') as ImageSourcePropType,
  'avatar/initials-background': require('../../assets/graphics/light/avatar/initials-background.png') as ImageSourcePropType,
  'header/landscape': require('../../assets/graphics/light/header/landscape.png') as ImageSourcePropType,
};
const dark: Record<GraphicSlot, ImageSourcePropType> = {
  'badges/century-club': require('../../assets/graphics/dark/badges/century-club.png') as ImageSourcePropType,
  'badges/century-club-locked': require('../../assets/graphics/dark/badges/century-club-locked.png') as ImageSourcePropType,
  'badges/first-stride': require('../../assets/graphics/dark/badges/first-stride.png') as ImageSourcePropType,
  'badges/first-stride-locked': require('../../assets/graphics/dark/badges/first-stride-locked.png') as ImageSourcePropType,
  'badges/long-run-21k': require('../../assets/graphics/dark/badges/long-run-21k.png') as ImageSourcePropType,
  'badges/long-run-21k-locked': require('../../assets/graphics/dark/badges/long-run-21k-locked.png') as ImageSourcePropType,
  'badges/race-regular': require('../../assets/graphics/dark/badges/race-regular.png') as ImageSourcePropType,
  'badges/race-regular-locked': require('../../assets/graphics/dark/badges/race-regular-locked.png') as ImageSourcePropType,
  'badges/road-regular': require('../../assets/graphics/dark/badges/road-regular.png') as ImageSourcePropType,
  'badges/road-regular-locked': require('../../assets/graphics/dark/badges/road-regular-locked.png') as ImageSourcePropType,
  'medals/rank-1': require('../../assets/graphics/dark/medals/rank-1.png') as ImageSourcePropType,
  'medals/rank-2': require('../../assets/graphics/dark/medals/rank-2.png') as ImageSourcePropType,
  'medals/rank-3': require('../../assets/graphics/dark/medals/rank-3.png') as ImageSourcePropType,
  'icons/club': require('../../assets/graphics/dark/icons/club.png') as ImageSourcePropType,
  'icons/leaderboard': require('../../assets/graphics/dark/icons/leaderboard.png') as ImageSourcePropType,
  'icons/personal-bests': require('../../assets/graphics/dark/icons/personal-bests.png') as ImageSourcePropType,
  'icons/races-attended': require('../../assets/graphics/dark/icons/races-attended.png') as ImageSourcePropType,
  'icons/runs-recorded': require('../../assets/graphics/dark/icons/runs-recorded.png') as ImageSourcePropType,
  'icons/total-distance': require('../../assets/graphics/dark/icons/total-distance.png') as ImageSourcePropType,
  'empty/empty-leaderboard': require('../../assets/graphics/dark/empty/empty-leaderboard.png') as ImageSourcePropType,
  'empty/no-badges': require('../../assets/graphics/dark/empty/no-badges.png') as ImageSourcePropType,
  'empty/no-club': require('../../assets/graphics/dark/empty/no-club.png') as ImageSourcePropType,
  'empty/no-runs': require('../../assets/graphics/dark/empty/no-runs.png') as ImageSourcePropType,
  'avatar/initials-background': require('../../assets/graphics/dark/avatar/initials-background.png') as ImageSourcePropType,
  'header/landscape': require('../../assets/graphics/dark/header/landscape.png') as ImageSourcePropType,
};

export function graphicFor(slot: GraphicSlot, scheme: string | null | undefined): ImageSourcePropType {
  return (scheme === 'dark' ? dark : light)[slot];
}

/** The slot's art for the phone's current light or dark mode. */
export function useGraphic(slot: GraphicSlot): ImageSourcePropType {
  return graphicFor(slot, useColorScheme());
}
