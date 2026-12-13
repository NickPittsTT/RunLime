-- Calories without a body weight (owner message 2026-12-12-03 §2d): like other exercise apps, show an estimate with a
-- standard body weight and say that adding a weight makes it closer. The app reads this when a run starts.
insert into public.app_settings (key, value, is_public, description) values
  ('runs.default_weight_kg', '70', true,
   'Body weight in kg used for calorie estimates when the runner has not entered one (labelled as a general estimate). Applies from the next run started.')
on conflict (key) do nothing;
