-- Slice 6.15 heat and humidity pace guide (owner message 2026-12-13-06 §1.2): on/off switch and the guidance bands,
-- both readable by the app. Bands: sum of air temperature and dew point in °F (inclusive upper bound) → how much
-- slower to aim for (percentage range); hardRunning false adds "think twice about a hard run today".
-- General guidance, not medical advice. The app falls back to the same values if the setting can't be read.
insert into public.app_settings (key, value, is_public, description) values
  ('heat_guide.enabled', 'true', true,
   'Heat guide (slice 6.15): when false the app shows "not available" and sends nothing to the weather service.'),
  ('heat_guide.bands',
   '[{"upTo":100,"minPct":0,"maxPct":0,"hardRunning":true},{"upTo":110,"minPct":0,"maxPct":1,"hardRunning":true},{"upTo":120,"minPct":1,"maxPct":2,"hardRunning":true},{"upTo":130,"minPct":2,"maxPct":3,"hardRunning":true},{"upTo":140,"minPct":3,"maxPct":4.5,"hardRunning":true},{"upTo":150,"minPct":4.5,"maxPct":6,"hardRunning":true},{"upTo":160,"minPct":6,"maxPct":8,"hardRunning":true},{"upTo":170,"minPct":8,"maxPct":10,"hardRunning":true},{"upTo":180,"minPct":10,"maxPct":12,"hardRunning":false},{"upTo":999,"minPct":12,"maxPct":15,"hardRunning":false}]',
   true,
   'Heat guide bands (slice 6.15): temperature + dew point (°F) → percent slower; general guidance, not medical advice.')
on conflict (key) do nothing;
