Prepared by Codex for Nicholas. DRAFT: awaiting Main Reviewer review.

# Phase 8 Play declaration worksheet

No submission made. The local module uses the Android 14+ platform Health Connect API. No additional SDK or account.
Verify current Play requirements in Phase 8 before requesting distribution permission.

| Read permission | Purpose visible to the user |
| --- | --- |
| android.permission.health.READ_EXERCISE | Identify running and walking sessions and their times |
| android.permission.health.READ_DISTANCE | Sum distance records from the same source within an outing |
| android.permission.health.READ_HEART_RATE | Count samples from that source in descriptive beats-per-minute bands |

Declare the fitness use case, complete the health-app and Data safety forms against the merged release manifest,
provide the reviewed privacy notice and in-app demonstration, and verify the system permission-usage explanation.
Show the user action, optional consent, denied and revoked states, Clear results and the Health Connect settings path.
No route, write, extended history, background health, advertising or external processing permission is needed.
Only time and distance summaries and readings are passed to local display logic. No server import.
Verify on an Android 14+ device with overlapping sources, no heart samples, partial permissions and re-import.
Check older Android and iOS show the availability message. Verify clean release logs, local-only handling and clear on exit.

Keep store billing separate. Revisit only after the company, Play organisation account, owner and policy gates.
Plan store-managed purchase, server verification, restore and expiry, and one-tap cancellation from Settings and Premium.
Keep pilot access independent of any store response. No billing implementation or identifiers in this branch.
