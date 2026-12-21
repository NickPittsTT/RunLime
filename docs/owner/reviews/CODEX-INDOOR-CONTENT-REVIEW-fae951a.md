# Main Reviewer: Codex indoor run content (brief 2), commit fae951a (21 Dec 2026)

Verdict: PASS for integration.

Checked: only 4 files changed against its base fb54745 (indoor-run.json, indoor-run-cues.json, INDOOR-RUN.md, README Brief 2 section); 6 modules in 4 families (stairs, on-the-spot intervals with marching option, treadmill easy/interval/incline, mixed sessions for 20/30/45 min), 18 levels, 4 cue scripts with 94 alternatives; hydration line on every module; handrail/footing, treadmill clip and straddle-to-stop safety; no banned wording found; Codex reports test:content 15/15 (Claude Code reruns on the integrated revision). The lightning safety note in INDOOR-RUN.md is good and is adopted.

## Dispositions of Codex's schema requests
1. Treadmill equipment: ACCEPT. Add a `treadmill` equipment value. Offer treadmill modules only to people who say they have treadmill or gym access (one optional Coach set-up question, changeable later). NEVER offer a powered treadmill while a thunderstorm/lightning alert is active.
2. Weather copy: ACCEPT. Add a weather-copy kind with a safe forecast-time placeholder and primary/alternative variants for rain, morning notification and thunderstorm, plus the lightning safety note; move the drafts from INDOOR-RUN.md into JSON. If no reliable forecast time, use the morning wording without a time. Lock-screen notification text shows no training details.
3. Swaps: ACCEPT. Indoor swaps are matched by planned duration and effort, never by distance or calories; user confirmation and rest always win; indoor sessions use the circuit/timer cues (ascent/descent and transitions as written); distance is not tracked indoors. Build iOS-ready.
4. Source rows: ACCEPT. Claude Code moves the five rows from INDOOR-RUN.md into SOURCES.md.

## Trainer hold
Codex asks to keep energy estimates and activation on hold until trainer approval. DECLINED per the owner's standing decision: Coach is ON for the pilot, the trainer tests it as a pilot user, and calories stay labelled estimates. The trainer pack includes these modules.
