/** The basic tracker is permanently free, including offline. */
export async function loadEntitlements(): Promise<Record<string, boolean>> {
  return { tracker: true };
}
export function useEntitlement(feature: 'tracker'): boolean {
  return feature === 'tracker';
}
