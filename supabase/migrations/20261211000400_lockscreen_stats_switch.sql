-- Off switch for lock-screen stats (owner message 2026-12-12-02): default on. The app reads it when a run starts;
-- false restores the normal recording notification (no live time/distance) without a new APK.
insert into public.app_settings (key, value, is_public, description) values
  ('tracker.lockscreen_stats_enabled', 'true', true,
   'Lock-screen stats: when true, the Android recording notification shows live time and distance while the screen is off. Set false to switch it off without a new app (applies from the next run started).')
on conflict (key) do nothing;
