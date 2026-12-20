Prepared by Codex for Nicholas. DRAFT: awaiting Main Reviewer review.

# Phase 8 health declaration worksheet

No submission or store configuration. Use only for review of the merged manifest and signed app. Daily totals, workouts without heart rate and workouts with heart rate have distinct actions. Basic workouts skip the heart query even after an earlier grant. Coach requests none of these data. No route, write, clinical, extended history or background health access.

| Android Health Connect read permission | Apple HealthKit read type | Visible purpose |
| --- | --- | --- |
| android.permission.health.READ_STEPS | stepCount | Private daily totals and progress towards a user-chosen goal |
| android.permission.health.READ_EXERCISE | workoutType | Recent running and walking sessions |
| android.permission.health.READ_DISTANCE | distanceWalkingRunning | Distance associated with a workout |
| android.permission.health.READ_HEART_RATE | heartRate | Counts of readings in labelled beats-per-minute bands |

Android uses framework Health Connect on Android 14 or later. Check actual provider availability, system permission rationale activity and APK merged permissions. Verify the Play fitness use case, Data safety and health declaration against the final app. Supply approved privacy text, scope justification and a demonstration of each opt-in, refusal and removal path. No write-back or access to health records for advertising.

Apple uses a local Expo module with the system HealthKit framework, targeting iOS 16+ subject to the app's own minimum. app.config.ts supplies NSHealthShareUsageDescription. The HealthKit capability and com.apple.developer.healthkit entitlement are **not enabled**. Nicholas and the Main Reviewer must separately authorise capability and signing work. The authorised team needs a suitable App ID, provisioning profile, Xcode and a compatible physical iPhone. Check the signed entitlements and purpose string, App Privacy disclosures and HealthKit rules before release. No NSHealthUpdateUsageDescription or background delivery is requested. Apple hides read denial, so an empty result can mean no readable data or permission withheld.

Android requests STEPS_COUNT_TOTAL per TT day. Apple uses cumulative HealthKit statistics in absolute 24-hour intervals anchored at TT midnight. No summing per-device counts. Source priority, rounding, out-of-order sync and overlapping phone/watch totals need comparison with each platform for the same time span. No integration with coaching, public sharing, advertising, usage telemetry or awards.

Use standalone and paired phones, disabled providers and unsupported versions. Check before and after grant, partial grant, revocation, regrant, flight mode, midnight, changed device timezone, restart, lock, termination, overlapping sessions and late watch sync. Compare daily totals and partial weeks/months, verify absent readings stay unknown and confirm no payloads, raw samples or totals leave the device. Check goal deletion and account changes. Confirm no recurring permission prompt on ordinary refresh. Exercise Clear results, Disconnect and sign-out. Confirm native background behaviour and local backup exclusions before approving any privacy promise.
