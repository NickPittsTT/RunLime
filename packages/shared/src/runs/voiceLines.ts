/**
 * Voice coach motivation lines (slice 6.28, owner message 2026-12-13-06 §2). Original RunLime lines with some
 * Trinidad and Tobago flavour: no quotes, no song lyrics, no medical or weight-loss claims. Listed for the owner in
 * docs/phase-6/VOICE-LINES.md (keep the two in step; a unit test checks the count and the rules).
 * `for`: lines that only fit one activity; the rest suit a run or a walk.
 */
export type VoiceLineCategory = 'first_km' | 'km' | 'halfway' | 'last_500' | 'pb_pace' | 'finish';
export interface VoiceLine {
  id: string;
  cat: VoiceLineCategory;
  text: string;
  for?: 'run' | 'walk';
}

export const VOICE_LINES: readonly VoiceLine[] = [
  { id: 'f1', cat: 'first_km', text: "First kilometre done. Nice and easy, you're warmed up now." },
  { id: 'f2', cat: 'first_km', text: 'One down. Settle in and find your rhythm.' },
  { id: 'f3', cat: 'first_km', text: 'First kilometre in the bag. Plenty more road to enjoy.' },
  { id: 'f4', cat: 'first_km', text: "That's the first one. Shoulders loose, breathe easy." },
  { id: 'f5', cat: 'first_km', text: 'Good start. Steady like a Sunday morning round the Savannah.' },
  { id: 'f6', cat: 'first_km', text: 'First kilometre done. Keep it comfortable, no rush.' },

  { id: 'k1', cat: 'km', text: 'Another one done. Keep that steady rhythm.' },
  { id: 'k2', cat: 'km', text: 'Looking good. Light feet, relaxed arms.' },
  { id: 'k3', cat: 'km', text: 'Nice work. Stay smooth, stay steady.' },
  { id: 'k4', cat: 'km', text: "Kilometre done. You're moving well today." },
  { id: 'k5', cat: 'km', text: 'Keep it rolling, nice and even.' },
  { id: 'k6', cat: 'km', text: 'Good going. Take a sip of water when you can.' },
  { id: 'k7', cat: 'km', text: 'Strong and steady. Lime green energy all the way.' },
  { id: 'k8', cat: 'km', text: 'Feel that breeze? Use it, and keep going.' },
  { id: 'k9', cat: 'km', text: 'Another one ticked off. Keep it coming.' },
  { id: 'k10', cat: 'km', text: 'Lovely. Head up, enjoy the view.' },
  { id: 'k11', cat: 'km', text: "You're doing the work. Keep showing up for yourself." },
  { id: 'k12', cat: 'km', text: 'One more done. Proud of you.' },
  { id: 'k13', cat: 'km', text: 'Smooth and easy, like pan on a Sunday afternoon. Keep going.' },
  { id: 'k14', cat: 'km', text: 'Steady now. Go at your own pace.' },
  { id: 'k15', cat: 'km', text: 'Nice and relaxed. Every step counts.', for: 'walk' },
  { id: 'k16', cat: 'km', text: 'Quick check: shoulders down, hands loose. Carry on.', for: 'run' },

  { id: 'h1', cat: 'halfway', text: 'Halfway there. Everything from here is bringing you home.' },
  { id: 'h2', cat: 'halfway', text: "That's half. Check in with your breathing, then carry on." },
  { id: 'h3', cat: 'halfway', text: "Halfway. Same steady effort, you've got this." },
  { id: 'h4', cat: 'halfway', text: 'Half done. The road home starts now.' },
  { id: 'h5', cat: 'halfway', text: 'Halfway point. Nice and relaxed into the second half.' },
  { id: 'h6', cat: 'halfway', text: 'Half the distance done. Keep the rhythm going.' },

  { id: 'l1', cat: 'last_500', text: 'Last 500 metres. Bring it home.' },
  { id: 'l2', cat: 'last_500', text: "Five hundred to go. Lift your head, you're nearly there." },
  { id: 'l3', cat: 'last_500', text: 'Final stretch. Finish strong, finish smiling.' },
  { id: 'l4', cat: 'last_500', text: 'Almost there. Whatever you have left, enjoy it.' },
  { id: 'l5', cat: 'last_500', text: 'Last bit now. The finish is calling.' },
  { id: 'l6', cat: 'last_500', text: 'Five hundred metres. Like the last stretch round the Savannah.' },

  { id: 'p1', cat: 'pb_pace', text: "You're on your best average pace so far. Lovely, keep it comfortable." },
  { id: 'p2', cat: 'pb_pace', text: 'This is quicker than your best tracked pace. Only push if it feels good.' },
  { id: 'p3', cat: 'pb_pace', text: 'Personal best pace right now. Nice and steady, no need to force it.' },
  { id: 'p4', cat: 'pb_pace', text: "You're ahead of your best tracked pace. Enjoy it, stay relaxed." },

  { id: 'e1', cat: 'finish', text: 'Well done for getting out there today.' },
  { id: 'e2', cat: 'finish', text: "That's a wrap. Take a moment, you earned it." },
  { id: 'e3', cat: 'finish', text: 'Great effort. See you on the next one.' },
  { id: 'e4', cat: 'finish', text: 'All done. Ease down gently and have some water.' },
  { id: 'e5', cat: 'finish', text: 'Another one for the books.' },
  { id: 'e6', cat: 'finish', text: 'Done and dusted. Proud of that effort.' },
];
