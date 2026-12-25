import { expect, it } from 'vitest';
import { access, candidates, pilotLabel, protectedFeatures } from '../../src/training';
it('keeps every candidate accessible in pilot and enforces the live setting afterwards', () => {
  for (const feature of candidates) {
    if (feature==='featured') {
      expect(access({ 'premium.enabled':true,'premium.features.featured':'premium' },feature).allowed).toBe(true);
      continue;
    }
    expect(access(null,feature).allowed).toBe(true);
    expect(access({ 'premium.enabled':true },feature).allowed).toBe(false);
    const key = 'premium.features.' + feature;
    const settings = { [key]: 'premium', 'premium.enabled': true };
    expect(access({ [key]: 'premium' }, feature)).toEqual({ allowed: true, label: pilotLabel });
    expect(access(settings, feature).allowed).toBe(false);
    expect(access(settings, feature, true).allowed).toBe(true);
    expect(access({ ...settings, [key]: 'free' }, feature).allowed).toBe(true);
  }
});
it('ignores paywall attempts for all protected functions', () => {
  for (const id of protectedFeatures) {
    expect(access({ 'premium.enabled': true, ['premium.features.' + id]: 'premium' }, id))
      .toEqual({ allowed: true, label: null });
  }
});
it('emergency features are on the never-paywalled list (owner, 2026-12-21-12)', () => expect(protectedFeatures).toContain('emergency'));
it('new-race alerts and deadline reminders stay free when Premium is on (owner, 25 Dec 2026)', () => {
  for (const value of [undefined, 'premium', 'free']) {
    expect(access({ 'premium.enabled': true, ...(value ? { 'premium.features.smart_alerts': value } : {}) }, 'smart_alerts')).toEqual({ allowed: true, label: null });
  }
});
