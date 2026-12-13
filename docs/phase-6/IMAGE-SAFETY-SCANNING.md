# Automatic image-safety scanning: options and recommendation (slice 6.11)

Owner message 2026-12-12-04, decision D-ER2. **Plan only: no new outside service is used without the owner's OK**
(and a row in `docs/operations/THIRD-PARTY-SERVICES.md` plus a Privacy Policy update in the same change).
Written 13 Dec 2026. Confidence: medium. These programmes change their terms; each "Check" must be confirmed with the
provider before applying. This is not legal advice on reporting duties: the attorney confirms those (lawyer pack).

## What we have now (pilot default)

- Post-moderation (owner, 2026-12-11): photos appear at once; anyone can report; "a child is identifiable" and "this is
  a photo of me" reports hide the photo immediately until reviewed; reports reviewed within 48 h, child safety first.
- Slice 6.11 adds the switch `photos.require_approval` (**off by default**). When on, every new photo stays hidden until
  an admin approves it at `/admin/photos`. It is the fallback if anything goes wrong during the pilot, and needs no new
  service.
- Upload disclaimer tick every time; blocked-words filter on captions; the uploader's own photos only.

## The options

"Hash matching" finds **known** abuse images (it compares a fingerprint with lists kept by child-protection bodies).
"Classifiers" estimate whether an **unknown** image might be abusive. Neither sees routes or names: only the image.

| Option | What it does | Cost | How it fits Supabase Storage | Limits |
|---|---|---|---|---|
| **Microsoft PhotoDNA Cloud Service** | Hash matching against known abuse images | Free for qualifying organisations (application) | Edge Function sends each new upload (or its hash) to the API before the photo becomes visible | Application and vetting take weeks; known images only. Check eligibility for a small app |
| **Google Content Safety API** | Classifier that ranks images by likelihood of abuse, for human review | Free for qualifying organisations (application) | Same Edge Function step; high scores → hide and put in the child-safety queue | Application; flags only, a person must review |
| **Cloudflare CSAM Scanning Tool** | Hash matching on images served through Cloudflare | Free for Cloudflare customers | Only scans images **served through a Cloudflare-proxied domain**. Our photos come from Supabase Storage via signed links, so it would need photos served through our own domain on Cloudflare (custom domain: a Phase 8 item) | Needs the custom domain; scans on serving, not on upload |
| **Thorn Safer** | Hash matching + classifier, reporting workflow | Paid (quote) | Edge Function or webhook | Cost: needs your spending approval |
| **Arachnid Shield (Canadian Centre for Child Protection)** | Hash matching (API) | Check: free or low cost for small services was offered | Edge Function step | Check availability outside Canada |
| Commercial moderation APIs (Hive, AWS Rekognition, Google Vision SafeSearch) | General nudity/violence classifiers | Paid per image after free tiers | Edge Function step | Not built for child-abuse detection; false positives; a card on file |

## Recommendation

1. **Pilot (January):** keep post-moderation with the immediate-hide reports, and the `photos.require_approval` switch
   ready to turn on. The pilot is small (friends at one race), so a person reviewing every report within 48 h is
   realistic.
2. **Now (owner action, free):** apply to **Microsoft PhotoDNA Cloud Service** and **Google Content Safety API** as the
   operator of RunLime. Approval takes weeks, so starting now gives a chance of having one before public launch. Both
   need an organisation, so RunLime Limited (`docs/phase-8/PLAY-ORG-ACCOUNT.md`) helps.
3. **Before public launch:** wire whichever is approved into the existing `photos` Edge Function as a step before a photo
   becomes visible (a match → never visible, kept for the legally required report, never shown to admins as a
   thumbnail). Add a THIRD-PARTY-SERVICES row and a Privacy Policy line in the same change.
4. **Ask the attorney** (lawyer pack): the reporting duty in Trinidad and Tobago if abuse material is found, how long to
   keep it for law enforcement, and the US reporting rules that apply because the data is stored in the United States.

No code or service from this document is used until the owner approves it.
