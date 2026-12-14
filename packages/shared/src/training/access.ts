export const protectedFeatures = ['leaderboards', 'badges', 'tracker', 'safety', 'live_location',
  'download', 'lock_screen', 'basic_alerts', 'privacy', 'delete_account', 'basic_voice'] as const;
export const candidates = ['plans', 'workouts', 'first5k', 'race_pace', 'stats', 'health', 'cards', 'themes',
  'showcase', 'smart_alerts', 'club_dashboard', 'announcements', 'organiser_analytics', 'featured',
  'workplace', 'music', 'history_full', 'analysis', 'reminders_unlimited', 'gpx_export', 'sponsor_free'] as const;
export type Feature = typeof candidates[number] | typeof protectedFeatures[number];
export const pilotLabel = 'Premium (free during the pilot)';
export function access(settings: Record<string, unknown> | null, id: Feature, active = false) {
  const enabled = settings?.['premium.enabled'] === true || settings?.['premium.enabled'] === 'true';
  const premium = candidates.some(key => key === id) && settings?.['premium.features.' + id] === 'premium';
  return { allowed: !enabled || !premium || active, label: premium ? enabled ? 'Premium' : pilotLabel : null };
}
