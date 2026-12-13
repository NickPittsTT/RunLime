# Slice 6.25: hardening before the pilot (external review S3)

Owner message 2026-12-12-04. 13 Dec 2026.

## Done in code (branch `phase-6`)
| Item | What changed | Check |
|---|---|---|
| GitHub Actions pinned | All 66 `uses:` lines in `.github/workflows/` point at a full commit hash with the version as a comment (`actions/checkout@3d3c42e… # v7`). Dependabot (github-actions, monthly) keeps proposing updates as hashes | `grep -rhoE "uses: [^ ]+" .github/workflows \| grep -vE "@[0-9a-f]{40}"` prints nothing |
| Website security headers | Added `Content-Security-Policy: frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'`, `Cross-Origin-Opener-Policy: same-origin`, `X-Permitted-Cross-Domain-Policies: none` to the existing nosniff, DENY framing, Referrer-Policy, Permissions-Policy and HSTS | `e2e/web/security-headers.spec.ts` |
| RLS on new tables | Every Phase 6 table has RLS on and a pgTAP test; the security baseline test pins what anon/authenticated can call | `supabase test db` (815 tests pass locally) |

Not done (deliberately): a strict `script-src` policy. Next.js inline scripts and MapLibre workers need a nonce set-up; doing it without one would break the site. Follow-up after the pilot, with report-only first.

## Owner actions (I don't do these: they touch keys or settings)
1. **Restrict the Firebase Android API key** (Google Cloud console → APIs & Services → Credentials → the "Android key"
   for the RunLime Firebase project): under *Application restrictions* choose **Android apps** and add package
   `tt.runlime.app` (and `tt.runlime.app.dev` for test builds) with the SHA-1 signing fingerprints (Expo → project →
   Credentials → Android shows them). Under *API restrictions* allow only the Firebase APIs the app uses (Firebase
   Installations, FCM Registration). Tell me when done and I'll re-run the push check on the next APK.
2. **Decide whether the repository should be private.** Today it is public: CI logs and the code are visible (no secrets
   are in either; gitleaks and the build scans check). Private keeps business plans and docs out of view, but GitHub
   Actions minutes on private repos are limited on the free plan (2,000 a month; our emulator checks use a lot), so it
   could stop CI mid-month. My suggestion: stay public until launch, revisit with the custom domain in Phase 8.
3. **Turn on GitHub's secret scanning push protection and Dependabot alerts** if they aren't on (Settings → Code
   security). Free for public repositories.
4. **Two-factor sign-in** on every account that can change RunLime: GitHub, Supabase, Expo, Google Cloud/Firebase,
   Cloudflare, Gmail. (Check each shows 2FA on.)
