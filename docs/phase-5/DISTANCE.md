# Distance: why RunLime read 8% low on the owner's walk (message 2026-12-12-03 §2b)

Owner's walk on APK d0b6bcf8 (Redmi, auto-pause off): RunLime **1.64 km**, MapMyRunner **1.79 km** (150 m, 8% less).

## How RunLime measures distance (unchanged since 11 Dec)

| Rule | Value | Effect on a walk |
|---|---|---|
| Sampling | one fix every 2 s (`SAMPLING`), High accuracy, Android foreground service | about 2–3 m between fixes when walking |
| Bad-point rule | drop a fix with accuracy worse than 30 m, or one that needs more than 12 m/s from the last kept fix | removes GPS jumps; a dropped fix means a straight line between its neighbours |
| Route step | keep a fix only when it is at least 5 m from the last kept one (`MIN_STEP_M`) | stops standing-still jitter adding distance; cuts curves very slightly (about 1% in a street-grid simulation) |
| **Gap rule** (owner, 31 Oct; kept 11 Dec) | more than 30 s with no fix counts as a pause: **no distance across it** and no time | **each gap loses all the distance walked during it** |
| Smoothing | none | n/a |
| Stop / recovery | a recovered run ends at its last fix, or when Stop was confirmed (since e47ca51) | anything walked after recording stopped is not counted |

## Most likely cause: recording gaps (confidence 0.6)

At walking pace (about 1 m/s), a 45 s gap loses about 45 m. **Three such gaps lose about 135 m, which is the 8% the
walk was short.** The owner also saw the live timer freeze with auto-pause off. In the APK he tested, that timer
stopped 3 s after the last fix the phone delivered. A frozen timer therefore means fixes were arriving late or in
batches. Late or batched fixes are what cause these gaps (MIUI battery management is the usual suspect).

Other causes are smaller:
- the 5 m step on curves: about 1%;
- dropped bad fixes: a straight line instead of the curve, usually a few metres each;
- the end of the walk after Stop was confirmed: the owner reports Stop took long, so a little distance may be missing at the end.

MapMyRunner may also read high: GPS apps commonly differ by 2–5% on the same walk.

**Not settled without data.** Next step: please send both GPX files (RunLime: My runs → the walk → Export GPX;
MapMyRunner: its export). RunLime's GPX holds the kept route points. A long straight line between two points shows
where a gap was. Comparing both against the street length on a map tells which app is closer.

## Fixed already (rides on the next APK)
- **Live timer:** wall clock (start, pauses, now), refreshed every second whatever the GPS does (R3). It no longer
  freezes, but it also no longer *shows* that fixes stopped arriving.

## Owner decision: what to do with gaps (the gap rule is the owner's 31 Oct rule, so it is not changed without approval)

| Option | Distance | Risk |
|---|---|---|
| A. Keep as is | a gap counts no distance | walks and runs under MIUI read low whenever fixes stall |
| **B. Bridge short gaps (recommended)** | a gap of up to 5 min counts the straight line across it, if that line needs no more than 4 m/s (normal walking/running; faster still counts nothing) | a straight line is shorter than a curved street, so still slightly low, never inflated; a bridged stretch is never faster than 4:10 /km, so it can't trip the 3:00 /km speed checks |
| C. Raise the gap limit to 60 s | gaps of 30–60 s count normally | longer gaps are still lost |

Effort for B or C: about 2 hours including tests. It can ride on the next APK if approved before the build;
otherwise it goes on the one after.

Separately, for the retest: set RunLime's battery saver to **No restrictions** on the Redmi
(Settings → Apps → RunLime → Battery saver; the Start run screen's "Open RunLime's phone settings" button opens the RunLime page).
