# Voice coach lines (slice 6.28): for owner approval

Owner message 2026-12-13-06 §2. Status: **draft, waiting for the owner's approval.** Nothing here ships to the pilot until approved; the owner may strike, reword or add lines.

**Owner, 14 Dec 2026: still under review; keep as draft, do not ship until approved.** Enforced by the setting `voice.motivation_lines_approved` (default `false`, migration `20261214000900`): while it is false the app offers only Off and Updates only, and a saved "Updates + motivation" choice speaks as Updates only. After approval: apply the owner's edits to the lines here and in `packages/shared/src/runs/coach.ts`, then set the setting to `true` (with the owner's permission for that change). Defaults: Off for existing users, "Updates + motivation" for new users (effective once approved).

Rules the lines follow (a unit test in `packages/shared/test/coach.test.ts` checks the count and the banned words):

- Original RunLime lines. No quotes from anyone, no song lyrics, no medical, health-benefit or weight-loss claims.
- Some Trinidad and Tobago flavour (places and everyday sayings), never mocking anyone.
- Never the same line twice in a row; walk-only and run-only lines are marked.
- Motivation lines are spoken only in "Updates + motivation" mode, after the distance/time update, never in the first 30 s, never over another message and never while paused.
- "Ahead of your best pace" only after 2 km, compared with your own best tracked run pace, at most once a run, and never on a walk.

Total: 44 lines (the owner asked for at least 40).

## First kilometre (6)

| ID | Line | Only for |
|---|---|---|
| f1 | First kilometre done. Nice and easy, you're warmed up now. |  |
| f2 | One down. Settle in and find your rhythm. |  |
| f3 | First kilometre in the bag. Plenty more road to enjoy. |  |
| f4 | That's the first one. Shoulders loose, breathe easy. |  |
| f5 | Good start. Steady like a Sunday morning round the Savannah. |  |
| f6 | First kilometre done. Keep it comfortable, no rush. |  |

## Each kilometre (16)

| ID | Line | Only for |
|---|---|---|
| k1 | Another one done. Keep that steady rhythm. |  |
| k2 | Looking good. Light feet, relaxed arms. |  |
| k3 | Nice work. Stay smooth, stay steady. |  |
| k4 | Kilometre done. You're moving well today. |  |
| k5 | Keep it rolling, nice and even. |  |
| k6 | Good going. Take a sip of water when you can. |  |
| k7 | Strong and steady. Lime green energy all the way. |  |
| k8 | Feel that breeze? Use it, and keep going. |  |
| k9 | Another one ticked off. Keep it coming. |  |
| k10 | Lovely. Head up, enjoy the view. |  |
| k11 | You're doing the work. Keep showing up for yourself. |  |
| k12 | One more done. Proud of you. |  |
| k13 | Smooth and easy, like pan on a Sunday afternoon. Keep going. |  |
| k14 | Steady now. Go at your own pace. |  |
| k15 | Nice and relaxed. Every step counts. | walk |
| k16 | Quick check: shoulders down, hands loose. Carry on. | run |

## Halfway to your goal (6)

| ID | Line | Only for |
|---|---|---|
| h1 | Halfway there. Everything from here is bringing you home. |  |
| h2 | That's half. Check in with your breathing, then carry on. |  |
| h3 | Halfway. Same steady effort, you've got this. |  |
| h4 | Half done. The road home starts now. |  |
| h5 | Halfway point. Nice and relaxed into the second half. |  |
| h6 | Half the distance done. Keep the rhythm going. |  |

## Last 500 m of your goal (6)

| ID | Line | Only for |
|---|---|---|
| l1 | Last 500 metres. Bring it home. |  |
| l2 | Five hundred to go. Lift your head, you're nearly there. |  |
| l3 | Final stretch. Finish strong, finish smiling. |  |
| l4 | Almost there. Whatever you have left, enjoy it. |  |
| l5 | Last bit now. The finish is calling. |  |
| l6 | Five hundred metres. Like the last stretch round the Savannah. |  |

## Ahead of your best tracked pace (said gently) (4)

| ID | Line | Only for |
|---|---|---|
| p1 | You're on your best average pace so far. Lovely, keep it comfortable. |  |
| p2 | This is quicker than your best tracked pace. Only push if it feels good. |  |
| p3 | Personal best pace right now. Nice and steady, no need to force it. |  |
| p4 | You're ahead of your best tracked pace. Enjoy it, stay relaxed. |  |

## Finish (after the summary) (6)

| ID | Line | Only for |
|---|---|---|
| e1 | Well done for getting out there today. |  |
| e2 | That's a wrap. Take a moment, you earned it. |  |
| e3 | Great effort. See you on the next one. |  |
| e4 | All done. Ease down gently and have some water. |  |
| e5 | Another one for the books. |  |
| e6 | Done and dusted. Proud of that effort. |  |

## What the spoken updates say (not motivation; always on in both voice modes)

- Distance: "2 kilometres. Time 11 minutes 2 seconds. Average pace 5 minutes 31 seconds per kilometre." (every 1 km or 0.5 km)
- Time (optional, every 5 or 10 minutes): "Time 10 minutes. 1.8 kilometres." Merged into the distance update when both are due.
- Finish: "Run finished. 5.0 kilometres in 25 minutes. Average pace 4 minutes 59 seconds per kilometre." ("Walk finished" for a walk)
