import { Platform } from 'react-native';
import { usePublicSettings } from './settings';

/**
 * Slice 6.24 Premium groundwork. `premium.enabled` is off for the pilot: nobody is Premium and nothing is locked, so
 * every caller treats every feature as free. Store subscriptions (and `active`) arrive in Phase 7.
 */
export function premiumEnabled(settings: Record<string, unknown> | null): boolean {
  const v = settings?.['premium.enabled'];
  return v === true || v === 'true';
}

/** Whether a feature is open to this person. While Premium is off (pilot), always true. */
export function canUse(settings: Record<string, unknown> | null, entitlement: { active: boolean } = { active: false }): boolean {
  return !premiumEnabled(settings) || entitlement.active;
}

export function usePremiumEnabled(): boolean {
  return premiumEnabled(usePublicSettings());
}

/** Google Play's own subscription page for RunLime: one tap, no retention screen (CLAUDE.md, Phase 7 rule). */
export const MANAGE_SUBSCRIPTION_URL = Platform.OS === 'ios' ? 'https://apps.apple.com/account/subscriptions' : 'https://play.google.com/store/account/subscriptions?package=tt.runlime.app';
