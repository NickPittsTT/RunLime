# Build 12 APK, Main Reviewer's check (26 December 2026)

**OK for the owner to install.** Commit 96ad6eb269ae792828a7567fcaead90c9c469724, the commit both reviewers passed and `main` is at.

| Check | Result |
|---|---|
| Expo build | 93e47687-bc89-43ac-b05c-d96219cfac19, run 51973446933, checked out from 96ad6eb |
| Signing key | RunLime's own, SHA-1 C7:5B:…:03:F1, compared with build 11 (run 51527239146) |
| Secrets | none found (run 51975484237) |
| Native patches | 4 of 4 (lock screen, voice, emergency, race news) |
| Location | coarse, fine and foreground service only; no background location |
| Expo builds | 12 of 15 used in December (Claude Code's own count) |

Read from the build logs. The APK itself was not opened or run by the Main Reviewer. Next: the owner's steps in `BUILD-12-TEST-STEPS.md`; nobody else installs until his key steps pass.
