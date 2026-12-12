# Calories and run stats (owner message 2026-12-12-03 §2d)

## Formula: ACSM metabolic equations
RunLime uses the walking and running equations from the American College of Sports Medicine (ACSM), *ACSM's
Guidelines for Exercise Testing and Prescription*, chapter on metabolic calculations. Many exercise apps and
treadmills use the same equations.

| | Oxygen use (VO2, ml per kg per minute) |
|---|---|
| Walking | 0.1 × S + 1.8 × S × G + 3.5 |
| Running | 0.2 × S + 0.9 × S × G + 3.5 |

- **S** = average speed in metres per minute, over **moving time**.
- **G** = grade (slope). RunLime uses 0 (level ground) for now: see "Elevation" below.
- **Walking or running:** the walking equation below **8 km/h** (ACSM: running above about 134 m/min); the running
  equation at 8 km/h and above (`RUNNING_FROM_KMH`).
- **Calories:** kcal per minute = VO2 × body weight (kg) ÷ 1000 × 5 (about 5 kcal per litre of oxygen), times moving
  minutes. This is gross energy (it includes the body's resting use), which is what exercise apps usually show.

Code: `packages/shared/src/runs/index.ts` (`acsmVo2`, `estimateCalories`). Unit tests with reference values:
`packages/shared/test/runs.test.ts` (ACSM worked values: walking 80 m/min → 11.5; running 200 m/min → 43.5).

## Body weight
- The weight the runner enters on Start run is used. It stays **on the phone only** and is never uploaded.
- **No weight entered:** like other apps, RunLime still shows a number, using the default weight in the setting
  `runs.default_weight_kg` (70 kg). The ⓘ says it uses a standard body weight and that adding a weight gives a closer
  estimate.
- Age, sex and height: **not used.** The ACSM walking and running equations don't use them (they matter for resting-rate
  formulas, not these). Not collected, so nothing more is stored on the phone.

## Presentation
- Stats grid on the run summary and the saved run page: **Distance, Moving time, Total time, Avg pace, Avg speed,
  Calories**, then **Splits**. Units are km, km/h and min/km.
- Calories show as a plain number ("Calories 92"). The small ⓘ opens: "Estimated from your weight, pace and distance.
  Not a medical measurement." (or the standard-weight wording). No claim of medical accuracy.
- Runs saved by older app versions with no calorie value get an estimate at display time (standard weight, labelled).

## Elevation: left out for now
The app doesn't record altitude yet. Phone GPS altitude is typically off by 10–20 m and jumps around, so adding up
climbs from it overstates elevation gain badly on flat routes. Proper elevation needs smoothing or a barometer, or a
terrain model (a third-party service that would need a register entry). It's planned for after the pilot. Until then,
grade G = 0, which slightly **under**estimates calories on hilly routes.

## Owner's walk, 12 Dec 2026: RunLime vs MapMyRunner (172 kcal)

| | Value |
|---|---|
| RunLime distance / moving time | 1.64 km / 28:13 (MapMyRunner moving time; RunLime's own was similar) |
| Average speed | 58 m/min (3.5 km/h), a slow walk; MapMyRunner showed 2.36 mph (3.8 km/h) on its 1.79 km |
| Old RunLime formula (MET table) | about 135 kcal (MET 3.5 "brisk walk" × 70 kg × hours) |
| **New ACSM formula, 70 kg** | **about 92 kcal** on RunLime's distance; about 97 kcal on MapMyRunner's distance (1.79 km in 28:13) |
| MapMyRunner | 172 kcal |

**Why MapMyRunner is higher (my reading; confidence medium):**
1. **Weight.** MapMyRunner uses the weight in its own profile. If that's above 70 kg, its number scales up with it. For
   172 kcal at this pace with the ACSM equation, the weight would have to be well above 70 kg. Owner: which weight is in
   your MapMyRunner profile?
2. **Formula.** MapMyRunner doesn't publish its formula. A MET table with a walking MET around 4–5 over the total time
   (30:45) gives about 145–180 kcal at 70 kg. MET tables for walking are usually higher than ACSM at slow speeds.
3. **Distance.** MapMyRunner measured 9% more distance (1.79 vs 1.64 km), so its speed and calories come out higher too.

ACSM is the standard the owner asked for. It's conservative at slow walking speeds, and nobody should read the number as
exact.

## Effort
About half a day: formula, setting, stats grid, tests and this note. It's in the next APK.
