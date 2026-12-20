Prepared by ChatGPT for Nicholas, 2026-12-19. DRAFT: awaiting Main Reviewer review (Friday).

# CX-STATUS
Latest advisory review 004 at 0c7e636b206d76590b091c609951c8e693679e93. Tests not independently verified. No approvals.

| ID | Severity | Status | Next evidence |
|---|---|---|---|
| CX-01 | High | Closed (static) | Integration regression |
| CX-02 | High | Open — substantial fix | Actual-load replay, account isolation, missing history |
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
| CX-25 | High | Open | PR4: audience and small-group disclosure |
| CX-26 | High | Open | PR5: deletion and residual copies (reported) |
| CX-27 | High | Open | PR6: live/health consent and lifecycle |
| CX-28 | High | Open | PR7: privileged access/infrastructure assurance (reported) |
| CX-29 | Medium | Open | PR8: secondary disclosure/telemetry (reported) |

29 total: 11 closed static, 18 open (13 high, 5 medium). Previous review 003: 4 static closures, 17 open. Review 004 adds seven static closures and eight privacy findings. All runtime/integration gates remain. New inherited findings require Main Reviewer scope decision; Feature 15 remains proposed only. See CX-REVIEW-004-0c7e636.md. Pilot hold recommended, no breach established.
