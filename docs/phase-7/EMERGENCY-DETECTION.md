# Knowing there is an emergency when the runner cannot act

Proposal only, 22 Dec 2026, answering owner message 2026-12-22-02. Nothing here is built.

## 1. Recommendation: "Run Guard"

**A phone cannot know that someone collapsed. It can know that someone stopped answering.** So RunLime
should notice silence, ask, and tell people if nobody answers. Three layers, each covering the one before:

| Layer | What happens | Covers |
|---|---|---|
| **1. The phone asks** | No steps and no movement for 3 minutes in a run that is not paused: vibration, voice and a loud "Are you OK?" for 2 minutes | Collapse with a working phone. Contacts told about 5 minutes after |
| **2. The phone calls for help nearby** | No answer: a siren every minute, and on the lock screen "This runner may need help. Call 811", the street, and a button to call the contact | Passers-by. Works with no signal, and is the fastest real help |
| **3. The server watches the clock** | At Start the runner confirms a "back by" time (filled in for them). If they are not back and do not answer, **the server** tells the contacts | Dead phone, no signal, HyperOS closing the app |

**Where I differ from the Main Reviewer's idea.** Asking, then alerting contacts, is right. I would change four things:
- **Impact is the wrong main signal.** Many collapses are a slow slump. One real-world study had 0.56 false alarms an hour
  ([study](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7697900/); body sensor, not runners). Add impact later, only to ask sooner.
- **It needs the phone to survive.** A flat, broken or closed phone tells no one. Layer 3 does.
- **It forgets passers-by.** Survival from cardiac arrest is said to fall about 7 to 10% a minute without CPR. Someone on the
  same street can help in time; a contact at home usually cannot.
- **60 seconds is short** beside a noisy road. I suggest 2 minutes.

**Alternative A: "back by" time only.** Simplest and fewest false alarms, but help may start an hour late.
**Alternative B: the phone's or watch's own features** (Garmin, Apple Watch, Android Emergency SOS). Free, but many runners will not
have a suitable watch. Worth explaining as well, not instead.

## 2. Signals and false alarms

**Used:** steps, GPS movement, whether the run is paused, the time, and whether the server still hears the phone. No heart rate.

| Situation | What stops a false alarm |
|---|---|
| Traffic light, short chat | Under 3 minutes: nothing happens |
| Food stop, phone put down | One tap on "I'm OK" or "Resting 15 min". Walking off for 20 seconds also cancels it |
| Runner presses Pause | One question after 15 minutes. Auto-pause does **not** switch the guard off |
| Runner forgets to press Stop | The runner is asked before contacts hear anything |
| Alert sent, runner is fine | "I'm OK" sends "False alarm, [name] is OK" to everyone |

**Every message starts "Call [name] now."** One call settles most false alarms.

**Still missed:** someone hurt but moving, a phone carried off by someone else, a runner with no contacts or the guard off. A
collapse just after pressing Pause is found late.

## 3. Telling the contacts, free and automatically

Up to three contacts, all told at once. Each must **accept an invitation and answer a test alert** before the guard counts them. At
Start the app says "Guard on: 2 contacts ready" or "Guard off".

| Contact | Free way | Weakness |
|---|---|---|
| Has RunLime | Loud phone notification | **Best.** Needs their data and notifications on |
| No RunLime | Email through the mailbox we already use | Easily missed, especially at 5 a.m. |
| No RunLime, later | Browser notification from the invitation page | Needs a new key |

**I found no free way to send WhatsApp or SMS automatically from a server.** WhatsApp opened on the phone needs someone to press
send. SMS to Trinidad is listed at [about US$0.13 to 0.30](https://www.twilio.com/en-us/sms/pricing/tt). The runner's own phone could
send an SMS on their plan, even without data, but Google Play allows that only as a
[reviewed exception](https://support.google.com/googleplay/android-developer/answer/10208820). **So at least one contact should
install RunLime.**

**The message: call first, then the street or landmark. Never coordinates:**

```
Call Sam now. RunLime asked if Sam is OK and got no answer.
Last seen 6:12 a.m. near Flament Street, Port of Spain.
Started from: Queen's Park Savannah, east side.
No answer? Call 811 (ambulance) or 990 (fire, backup ambulance), and send someone close by.
Live map: [link]
```

- **Street:** looked up once, when the alert goes out. If there is none, the nearest named place and how far away it is. At Start the
  runner may add a landmark in their own words, because the free map knows few local ones.
- **The page** opens without RunLime, gives the words to read to the dispatcher, and shows who said "I'm going".
- **An ambulance can take over an hour,** so choose contacts who can reach the usual route. The alert repeats every 5 minutes, up to
  six times, until one answers. The link lasts 6 hours; no answer never ends it early.

## 4. Should the server act when a run goes silent?

**Yes, but silence alone is not an emergency.** The server cannot tell a dead phone from poor coverage, so it must not guess:

1. **Silent during the run:** nothing is sent until the "back by" time.
2. **At "back by":** the phone asks the runner, even offline. After 15 minutes without an answer, contacts get a **calmer** message:
   "Call Sam now. Sam is overdue. Last heard from 6:10 a.m. near …. This may only be poor signal."
3. **Silent while "Are you OK?" is showing:** the phone tells the server *before* it asks. If it then dies, the server sends the
   alert when the 2 minutes end. The price: a runner who taps "I'm OK" just as signal drops causes a false alarm, corrected as soon
   as the phone reconnects.

## 5. Watches

| When | What |
|---|---|
| Before the pilot | One help page: turn on your watch's or phone's own fall and SOS features |
| After the pilot | A Wear OS app, only if testers own such watches |
| Not planned | Our own Apple Watch or Garmin fall detection; theirs already exists |

**The reviewer's facts:** Apple's entitlement, the one Galaxy Watch Ultra report and Garmin's warning are confirmed. Apple's timing after
SOS is not documented; I found only developers' accounts.

## 6. What can fail, and what we must never promise

- **Can fail:** no signal, flat battery, HyperOS, a silenced phone, a wrong or missing street, our free server being down, contacts
  asleep. Nobody at RunLime is watching.
- **Trusting it too much** is the biggest risk. Runners must still carry ID and tell someone their route.
- **Never say** "detects falls", "keeps you safe", "help is on the way" or "calls 811". **Say:** "If you stop answering, RunLime tries
  to tell your contacts."
- **Privacy:** off until turned on. The server keeps only the last position and time, deleted when the run ends (24 hours after an alert).
  Contacts see nothing before an alert and can leave at any time.
- **For the lawyer:** contacts' consent, showing a contact button to strangers, liability for a missed or false alert, and using the
  word "safety".

## 7. Testing safely

RunLime cannot place calls, and must never be able to. Tests use made-up contacts and a second phone; every message starts with
"TEST". Emulator: stillness, lost signal, killed app. Redmi: phone on a table, flight mode, switched off, force stop. No one needs
to fall.

**Then a two-week trial where contacts are not told:** the guard asks the runner and records what it would have sent. Switch contacts
on when it asks wrongly in fewer than 1 run in 20 and would have sent no wrong "no answer" alert.

## 8. Effort, cost, permissions

| Part | When | My time (estimate) |
|---|---|---|
| Emergency page, address first, contact shown (Q3, Q4, Q11) | **First.** The guard is built on these | In the fix list |
| Layers 1 to 3, app and email alerts, test alert | Before the pilot, with contacts off until the trial passes | About 4 to 6 hours, plus emulator runs of about 1 hour each |
| Browser alerts, SMS from the phone, impact | After the pilot | Not estimated |

**Cost:** nothing; one of the 15 monthly builds. **Permissions:** I expect no new ones, but the siren over silent mode and exact timing
on HyperOS must be proven first. **Battery:** small on top of GPS; to be measured.

## 9. Decisions for the owner

| # | Decision | Recommendation | Confidence |
|---|---|---|---|
| E1 | Which solution? | Run Guard, all three layers | 0.85 |
| E2 | When? | After Q3, Q4 and Q11; before the pilot; two-week trial with contacts off | 0.8 |
| E3 | Timing? | 3 minutes still, 2 minutes to answer, 15 minutes after "back by" | 0.65; the trial will correct it |
| E4 | On or off at first? | Off, offered clearly once and at Start | 0.8 |
| E5 | Contacts? | Up to three, each accepts and passes a test; at least one with RunLime | 0.85 |
| E6 | Siren and lock-screen help for passers-by? | Yes. The contact button only if the runner agrees | 0.8 |
| E7 | Paid SMS or WhatsApp? | No for the pilot. Look again afterwards | 0.85 |
| E8 | Our own watch app? | No for the pilot; help page only | 0.9 |
| E9 | Lawyer sees the wording before outside testers use it? | Yes | 0.9 |

Reply box:

```
E1: ; E2: ; E3: ; E4: ; E5: ; E6: ; E7: ; E8: ; E9:
```

**Overall confidence: 0.8** that this is the right design; **0.6** that the first timings are right. **Weakest point:** contacts without
RunLime only get an email. **Not checked:** how HyperOS treats the siren, and the mailbox's daily limit.
