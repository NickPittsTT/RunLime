export const protectedFeatures = ['leaderboards', 'badges', 'tracker', 'safety', 'live_location',
  'download', 'lock_screen', 'basic_alerts', 'privacy', 'delete_account', 'basic_voice', 'emergency', 'daily_steps', 'step_goal', 'step_history', 'smart_alerts'] as const;
export const candidates = ['plans', 'workouts', 'first5k', 'race_pace', 'stats', 'health', 'cards', 'themes',
  'showcase', 'club_dashboard', 'announcements', 'organiser_analytics', 'featured',
  'workplace', 'music', 'history_full', 'analysis', 'reminders_unlimited', 'gpx_export', 'sponsor_free', 'coach'] as const;
export type Feature = typeof candidates[number] | typeof protectedFeatures[number];
export const pilotLabel = 'Premium (free during the pilot)';
export function access(settings: Record<string, unknown> | null, id: Feature, active = false) {
  const enabled = settings?.['premium.enabled'] === true || settings?.['premium.enabled'] === 'true';
  const value = settings?.['premium.features.'+id];
  const premium = candidates.some(key => key === id) && id !== 'featured' &&
    (value === 'premium' || (enabled && value !== 'free'));
  return { allowed: !enabled || !premium || active, label: premium ? enabled ? 'Premium' : pilotLabel : null };
}
