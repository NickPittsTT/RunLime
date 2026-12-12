# Race photos: RunLime's own look (owner message 2026-12-12-01 §2)

**Status:** changes built on `phase-6` (12 Dec 2026). The owner tries them on the Phase 6 test APK and decides on any
further changes then, including the reaction style (§5). Not legal advice: the trademark and look-and-feel question
is in `docs/legal/REVIEW-PACK.md` question 6a for the attorney.

## 1. The rule

"Instagram-style" in the Phase 6 scope meant the **functions** (post photos, a feed of people you follow, likes,
comments). It never meant the look. RunLime photos are built around **races**: grouped by race and race day, with the
race name and date on every photo and the race one tap away, in RunLime's forest and lime colours.

## 2. Generic (free to use) versus risky

Photo feeds, likes and comments are ordinary features found in many apps; nobody owns them. What another company can
protect is its **name and logos** (trademarks) and, in some cases, a **distinctive overall look** (trade dress) that
makes people think two products come from the same source. Confidence in this split: 0.7 (general understanding,
not legal advice; attorney question 6a).

| Feature | Generic or risky | What RunLime does |
|---|---|---|
| Posting a photo with a caption | Generic | Kept. Every post needs the photo statement ticked, and a race photo needs a check-in at that race |
| Feed of people you follow | Generic | Kept, but grouped **by race and race day** under a "Following" heading, not one endless column of posts |
| Likes and comments | Generic | Kept. Reaction style is the owner's choice (§5) |
| Photo grid on a profile | Generic as a list of pictures; risky if it copies the square three-across grid under a stats header | Two across, 4:3 tiles with a race strip, grouped by race, below the race passport. No posts count and no three-number header; the Phase 3 "N followers · N following" line stays as plain text |
| Gradient ring round avatars | **Risky** (strongly linked with one app's stories) | None. Avatars are plain circles as elsewhere in RunLime |
| "Stories" / "Reels" names or full-screen tap-through layouts | **Risky** (names are trademarks; layout strongly associated) | None. No disappearing posts, no tap-through viewer |
| Heart / speech-bubble / paper-plane icon row under each photo | **Risky** as a set and arrangement | No icon row. Text buttons ("Like · N", "Share photo") in RunLime's button style |
| Their fonts, logo shapes, camera-outline logo, gradient colours | **Risky** | RunLime type, forest and lime only; the RunLime icon (new artwork after slice 6.8 approval) |
| The words Instagram, IG, Stories, Reels in app, web, store or marketing copy | **Risky** (third-party trademarks) | Not used, except the platform name on the **Follow RunLime** links (owner decision, §6) |
| Sharing out through the phone's share sheet | Generic (an Android/iOS system feature) | Kept. No direct "share to Stories" button (owner, 12-01 §1.5f) |

## 3. What changed (12 Dec 2026)

Before, the photo screens were a plain square grid three across, titled "Photos", with the race name only on the photo page.

- **Race photos everywhere:** the side menu item, screen titles and section headings say "Race photos" (photo page: "Race photo").
- **Grouped by race and race day:** the feed and profile group photos under the race, with a lime bar, the race
  name, "race day · N photos" and a **View race** link. Photos without a race sit under "Other photos" with the
  posting date. Race days are shown in the race's own time zone.
- **Race name and date on every photo:** each tile is 4:3 (not square), two across, with a forest strip under the
  picture showing the race name in white and the race day in lime.
- **Race card on the photo page:** "RACE", the race name, "race day · View race ›", opening the race page. The post
  time reads "Posted …".
- **Feed heading:** "Following", with the note "Race photos from you and the people you follow, grouped by race."
- **No icon row, no avatar rings, no Stories/Reels anything** (none were built; checked again in this review).
- **Server:** `photo_card` now returns the race start time and time zone (migration `20261212001700_photo_race_dates.sql`).
- **Tests:** `PhotoGroups.test.tsx` (grouping, race day in the race's time zone, "Other photos"), `Photos.test.tsx`
  (tile labels with race and date, race card opens the race), pgTAP `042` (photo_card dates).

Not changed: the like button ("♡ Like · N"), waiting for the owner's choice in §5.

## 4. Screenshots

Emulator screenshots (Android 14, Pixel 6) of each photo screen, from an APK built on GitHub with Gradle (no Expo
build), pointed at a throwaway Supabase on the GitHub runner with **synthetic** sample data: made-up runners
(Ana, Ben, Cara), two made-up past races, and generated colour pictures with a label instead of real photos.
Workflow "Android UI check", flow `photo-screens`.

Captured 12 Dec 2026, Android UI check run 48976929193 (`phase-6` at `bbbe25b`).

| | |
|---|---|
| **1. Race photos (Following):** grouped by race and race day, "View race" link, race strip on every tile; a photo without a race sits under "Other photos" | ![Race photos feed](photos-screens/01-feed.jpg) |
| **2. Feed, scrolled** | ![Feed scrolled](photos-screens/02-feed-scrolled.jpg) |
| **3. A photo:** race card at the top (race, date, "View race ›"), caption, like button, comments | ![Photo page](photos-screens/03-photo.jpg) |
| **4. Comments** with Report (others) and Delete (own); Report photo and Block | ![Comments](photos-screens/04-photo-comments.jpg) |
| **5. Race page gallery** ("Race photos", same tiles) under the community times, above "Post a photo" | ![Race gallery](photos-screens/05-race-gallery.jpg) |
| **6. A runner's profile:** race photos grouped by race below the race passport; no posts count or number header | ![Profile photos](photos-screens/06-profile-photos.jpg) |
| **7. Your own photo:** Share photo (phone's share sheet), Turn comments off, Delete | ![Own photo](photos-screens/07-own-photo.jpg) |

Not captured yet: **8. Post a photo** (the flow stopped on screen 7 because the page opened already scrolled; fixed, captured on the next run). The like button shows "Liked" with a red heart after you like a photo; that's the option A reaction, waiting for your choice (§5).

Noticed while checking (not a photo issue, not changed): the profile's stats note still says "run tracking (coming soon)", left over from before Phase 5. Logged for the next fix round.

## 5. Reaction style: owner decision

Options, all free and built on the same likes table (only the label, icon and colour change; about half a day each,
including tests):

| Option | Looks like | For | Against |
|---|---|---|---|
| **A. Keep "Like"** (built) | "♡ Like · 12" | Familiar; nothing to explain | The most generic; a heart is what most photo apps use |
| **B. Lime "Cheer"** | "👏 Cheer · 12", lime when you've cheered | Fits race day (cheering runners on); clearly RunLime | Emoji look differs slightly between phones |
| **C. Running-shoe icon** | Shoe icon + "12", lime when tapped | Most distinctive; ties to running | Needs a custom icon (after the 6.8 design approval); the meaning is less obvious at first |

My suggestion, if useful: **B** for the pilot (no new artwork needed), revisit C with the 6.8 icon set. The owner decides after trying the APK.

## 6. The "Instagram" follow link: decided

**Owner decision (message 2026-12-12-02 §3): keep the platform names** (Instagram, Facebook, X, TikTok) on the
**Follow RunLime** links (Help & legal screen and website footer; each hidden until the owner sets its URL). Each name,
or an official icon if one is added later, is used only as that platform's brand guidelines allow, unmodified, only in
those links and never to describe RunLime. The links are text today ("RunLime on Instagram"); no platform logos are
shipped. Lawyer question 6a in the review pack stays open for confirmation.
