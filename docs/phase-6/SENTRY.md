# Crash reporting with Sentry (slice 6.10): owner steps and build plan

Owner message 2026-12-12-04, decision D-ER1 (Sentry free tier, on for test builds too). Written 13 Dec 2026.
**Not switched on yet.** Credentials rule: Claude Code creates, stores or changes no DSN, key, token or environment
variable for Sentry without asking you first, and you never paste one into the chat.

## Owner steps (numbered)

1. Create a Sentry account at sentry.io with the RunLime email, on the free **Developer** plan (check on the day: about
   5,000 errors a month, 1 user, 30 days' history). No card is needed; if Sentry asks for one, stop and tell me.
2. Create an organisation, for example `runlime`. Choose the **US** data region (the Privacy Policy already says data is
   stored in the United States).
3. Create one project: platform **React Native**, name `runlime-mobile`.
4. In the project settings, open **Security & Privacy** and turn on **Data scrubbing**, **Use default scrubbers** and
   **Prevent storing of IP addresses**.
5. Tell me in the chat that steps 1–4 are done. **Don't paste the DSN.** I'll then ask your permission to store it, and
   you'll add it yourself as a GitHub `staging` environment **variable** named `EXPO_PUBLIC_SENTRY_DSN` (a DSN is
   public by design, it is in every app build; it is still listed in the report under the credentials rule).
6. Optional, later: a second project for the website (`runlime-web`), same settings.

## What the app will send (and never send)

- Sends: crash or error type and message, stack trace, app version, Android version, phone model, the screen name.
- Never: location points, routes, run times tied to a place, names, emails, nicknames, photos, captions, comments,
  emergency contact, IP address (scrubbed in `beforeSend` and turned off in the project), no session replay, no
  performance tracing of network bodies.
- On in staging test builds as well (Redmi-type problems show up), with an environment tag `staging`.

## Build plan once you've done step 5

- Add `@sentry/react-native` (native module: needs the next APK) with `sendDefaultPii: false`, a `beforeSend` that
  drops anything matching location or personal fields, and breadcrumbs limited to screen names.
- Add the THIRD-PARTY-SERVICES row and the Privacy Policy line in the same change (it goes in the lawyer pack).
- App test: an error event is scrubbed of coordinates, emails and names before it leaves the phone.
