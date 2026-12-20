Prepared by ChatGPT for Nicholas, 2026-12-19. DRAFT: awaiting Main Reviewer review (Friday).

# CX-STATUS
Latest advisory review 005 at 68759675ae90b7d19c015c4cb6a37878ca2f9956. Tests not independently verified. No approvals.

| ID | Severity | Status | Next evidence |
|---|---|---|---|
| CX-01 | High | Closed (static) | Integration regression |
| CX-02 | High | Open — substantial fix | Uncertainty vs missed, replay, account isolation |
| CX-03 | Medium | Closed (static) | Device audio verification |
| CX-04 | High | Open — owner choice resolved | Coach review and device |
| CX-05 | Medium | Closed (static) | Fixed-target semantics, real route remains CX-18 |
| CX-06 | High | Closed (static) | Trusted evidence wiring |
| CX-07 | Medium | Closed (static) | UI wording |
| CX-08 | Medium | Closed (static) | Sunday grace; device boundary |
| CX-09 | High | Open | Entitlement cache/server policy |
| CX-10 | High | Open | Migrations and pgTAP |
| CX-11 | High | Open | Live location lifecycle |
| CX-12 | Medium | Closed (static) | Live map follow on device |
| CX-13 | High | Closed (static) | Recipient-specific eligibility; DB checks CX-10 |
| CX-14 | High | Open | Native Android and iOS compile/device |
| CX-15 | Medium | Closed (static) | Descriptive heart-rate readings |
| CX-16 | Medium | Open | Import history scope and overlap |
| CX-17 | Medium | Closed (static) | Plan workout cues/coach device check |
| CX-18 | Medium | Open | Real route elevation/provenance |
| CX-19 | High | Closed (static) | Featured pilot free; SQL/E2E pending |
| CX-20 | Medium | Open | Featured lifecycle, paid scope deferred |
| CX-21 | Medium | Open | Legal/data flows |
| CX-22 | High | Open | PR1: weight and derived data, payload minimisation |
| CX-23 | High | Open | PR2: account/version-bound consent and eligibility |
| CX-24 | High | Open | PR3: account isolation, local outbox, exports |
| CX-25 | High | Open — partial fix | Contributor floors/ranges, wider audiences/differencing and DB |
| CX-26 | High | Open | PR5: deletion and residual copies (reported) |
| CX-27 | High | Open — partial fix | Optional HR native consent, step writes and live lifecycle |
| CX-28 | High | Open | PR7: privileged access/infrastructure assurance (reported) |
| CX-29 | Medium | Open | PR8: secondary disclosure/telemetry (reported) |

| CX-30 | High | Open — activation gate | Coach history coverage, cross-device race conflict, account isolation |
| CX-31 | High | Open — activation gate | Trainer-reviewed safe input/weekly progression and rest rules |

31 total: 11 closed static, 20 open (15 high, 5 medium). Review 005 adds two Personal Coach activation gates, no new closures. Review 004 history: 29 total, 11 static closed, 18 open. Feature 15 is now staged for synthetic trainer evaluation only, no route/activation or body-measurement collection. See CX-REVIEW-005-6875967.md. Pilot hold recommended; no breach established. Runtime, legal, trainer and integration gates remain. Main Reviewer scopes inherited remediation.
