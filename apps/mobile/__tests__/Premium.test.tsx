import { canUse, premiumEnabled } from '@/lib/premium';

describe('Premium groundwork (6.24)', () => {
  it('off for the pilot: every feature is open, nobody needs Premium', () => {
    expect(premiumEnabled({ 'premium.enabled': false })).toBe(false);
    expect(premiumEnabled(null)).toBe(false);
    expect(canUse({ 'premium.enabled': false })).toBe(true);
    expect(canUse(null)).toBe(true);
  });
  it('when switched on later, only an active entitlement opens Premium features', () => {
    expect(canUse({ 'premium.enabled': true })).toBe(false);
    expect(canUse({ 'premium.enabled': 'true' }, { active: true })).toBe(true);
  });
});
