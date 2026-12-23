# Brainfeed prototype — build notes (2026-12-23)

Working prototype of the learn-by-scrolling app, built to the approved v2
design (~/workspace/scroll-learn/design-mockups-v2/) with the feed rebuilt to
the Instagram Reels pattern Hassan sent: full-screen cards, CSS scroll-snap
(one card per flick), right-side action rail with counts, bottom-left
topic/read-time meta line, amber progress hairline.

## Status

- App complete and fully click-through tested locally in headless Chromium
  at 390×844 — 24/24 checks passed (see test-shots/). Zero console errors
  (the only failed request was Google Fonts through the sandbox proxy;
  on a real network Outfit loads, with a system-sans fallback).
- Local git: branch `main`, commit `b825004`, 8 files.
- **NOT YET DEPLOYED**: the GitHub connector cannot create the repo
  (`create_repository` → 403 "Resource not accessible by integration", the
  same block Beardline hit; `push_files` → 404, repo does not exist).

## Remaining deploy steps (browser web-UI route, like Beardline)

1. Create repo `RichDotCom-ops/brainfeed-app` (public) at github.com/new,
   with a README so it is initialized.
2. Push the 8 committed files with the focera snapshot procedure:
   `git ls-files --cached -z > /tmp/bf-paths.bin` in this folder, then
   `/opt/hatch/bin/github push-files --owner RichDotCom-ops --repo brainfeed-app
   --branch main --message "Brainfeed prototype" --source-dir ~/workspace/brainfeed-app
   --paths-file /tmp/bf-paths.bin`
   (use `--cached` only — test-shots/ PNGs are local-only, push is text-only).
3. Enable Pages: repo Settings → Pages → Deploy from a branch → `main` /
   `(root)` → Save. (Same pattern as focera-app-, which serves from root.)
4. After ~1–2 min, verify https://richdotcom-ops.github.io/brainfeed-app/
   loads and shows the onboarding / octopus hero card.

## Content

69 cards in cards.js — 45 facts, 4 stories (Marksville fish fall, Strasbourg
dancing plague, Wojtek the soldier bear, the Great Emu War), 12 quizzes,
8 word cards — across all 8 topics. Facts were written from well-established
sources and cross-checked for the risky ones (sharks predate trees, Venus's
day > year, Cleopatra nearer the iPhone than the pyramids, $0.01 doubling =
$5.37M on day 30).

## Honest limits

- Browser tests prove wiring, layout and state — not touch feel. Whether the
  scroll *feels* like doomscrolling on a real thumb is Hassan's call on his
  iPhone; the snap is CSS `scroll-snap-type: y mandatory` +
  `scroll-snap-stop: always`, the same mechanism Reels-style web feeds use.
- Google Fonts is a CDN dependency (text-only push can't carry the TTFs);
  offline first load falls back to system sans until the SW caches the font.
- The deck appends indefinitely, so a very long session grows the DOM
  (566 cards in the stress test, still smooth in Chromium). Fine for a
  prototype; a production version would window/recycle cards.

## Fix — card text overlap (2026-12-23, later)

Hassan's iPhone screenshot showed the Psychology "doorway effect" card with
the body text running over the meta row ("Psychology / Cognitive psychology ·
22 sec read") and cut off mid-sentence at the tab bar. Root cause: the meta
row was absolutely positioned over a card whose body had no bounded zone —
with the real Outfit font (larger than the sandbox fallback the first tests
rendered with), long cards simply overflowed onto it.

- `styles.css`: every feed card is now a strict flex column — fixed top
  padding (safe-area aware), a content zone (`.fcard-inner`, `flex:1`,
  `min-height:0`, `overflow:hidden`), and the meta row (`.card-meta`) in
  normal flow at the bottom with `margin-top:auto`. Nothing is positioned
  over body text anymore. `.app` keeps `100dvh` (with a `100vh` fallback);
  the feed area is the viewport minus the 86px tab bar.
- `app.js`: new `fitCard()` runs on every card at render, after a quiz is
  answered (right or wrong), on resize/orientation change, and again when
  webfonts finish loading. It steps the headline down through
  `data-fit` size classes (hook 34→30→26→23px, quiz question 29→26→23→21px,
  word 46→40→35→31px; the spot illustration shrinks, then hides), and only
  as a last resort line-clamps the longest text block (`.clamp-block`:
  `-webkit-line-clamp` + soft bottom fade) until the card fits.
- `sw.js`: cache bumped `brainfeed-v1` → `brainfeed-v2`.
- Verified in headless Chromium with the REAL Outfit TTFs (served locally
  into the test page only — production font loading unchanged) and a
  simulated 47px safe-area top inset, at 390×844 and 390×700: the doorway
  card plus the worst case of every type (longest body `how-gps`, longest
  hook+body `how-sky`, the illustrated `sci-octopus`, story `his-dance`,
  quizzes `qz-skeleton`/`qz-gloves` in their answered state, word cards
  `wrd-robot`/`wrd-whiskey`/`wrd-serendipity`) — zero overflow, meta row
  clear on every card, zero console errors. Screenshots in
  `test-shots-fix/` (local-only, like `test-shots/`). At 844px everything
  fits at full size; at 700px the step-downs engage and only the two
  longest word/quiz texts clamp, with the fade + ellipsis.
- Deploy note: the app is live via the browser-upload route (the GitHub
  connector is blocked for this repo). The changed files from this fix —
  `styles.css`, `app.js`, `sw.js`, `BUILD_NOTES.md` — must be re-uploaded
  the same way.

## Decisions
- 2026-12-23 (Hassan): Like/save counts in the prototype are local placeholder numbers. Decision: make them REAL with a server before launch — a small backend will count likes/saves across all users, and the app will read/write real totals. Do not launch with fake counts. (The heart's local taste-learning behavior stays regardless.)
