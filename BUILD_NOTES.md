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

## Expansion — 422-card bank + no-repeat feed memory (2026-12-23, later still)

- **Content:** four extra bank files under `content/` (science+space,
  history+psych, money+body, words+how) add 360 cards to the original 69.
  A cross-file dedupe pass dropped 7 true duplicates (same nugget told
  twice): `bod2-gage` (Phineas Gage — kept the Psychology telling,
  `psy2-gage`), `sci2-brainmyth` (10%-of-brain myth — kept `psy2-tenpercent`),
  `sci2-lung` and `sci2-nails` (body facts misplaced in Science — kept the
  Body copies), `mon2-sunk` and `mon2-anchoring` (kept the Psychology
  copies, which also own the matching quizzes), `his2-agc` (Apollo computer
  — kept the Space telling, `spc2-apollo`). Fact↔quiz pairs on one subject
  are deliberate (read it, later get quizzed — the original bank's pattern)
  and were kept. **Final bank: 422 cards**, all ids unique.
  `index.html` loads the four files between `cards.js` and `app.js`;
  `app.js` merges `BF_CARDS` + `BF_CARDS_EXTRA` into one bank.
- **No-repeat memory (Hassan's ask: never run out, never repeat):** a card
  is marked seen when it becomes the active card (IntersectionObserver,
  gated on onboarding being finished so the hero card isn't "seen" through
  the welcome screens). The seen-set persists in localStorage
  (`bf_seenCycleV1`: cycle number, ordered seen list, holdout). The deck
  draws only unseen cards (still respecting topic toggles and the
  quiz-every-~5 weave). When every enabled card has been seen, a new cycle
  begins: the seen-set clears but the last 30 seen cards stay held out for
  the first stretch of the new cycle, so nothing repeats back-to-back
  across the boundary; the holdout releases early only if the unseen pool
  runs too low to fill a batch. Cycle turnover is gated on the pool being
  genuinely exhausted (not merely on an empty draw), so leaning on the end
  of a saturated deck can't churn cycles and overwrite the holdout.
  Likes/saves are independent state and survive cycle resets.
- **Verified** (headless Chromium, 390×844, real Outfit TTFs served
  in-test): smoke click-through 20/20 (onboarding, feed advance, like/save,
  quiz right+wrong, topics toggle, Saved sheet, You stats, reload
  persistence incl. the seen-cycle); fit check on the longest new cards of
  every type (`spc2-bhphoto`, `how2-q-sprinkler` incl. answered state,
  `wrd2-ultracrepidarian`, `mon2-franklin`, `psy2-hm`, + `psy-doorway`
  regression) at 390×844 and 390×700 — zero overflow, meta row clear
  everywhere (shots in `test-shots-v3/`, local-only). Uniqueness
  simulation: 620 consecutive draws through the real deck logic — cycle 1
  served all 422 cards with zero repeats, one reset, and the first 30
  draws of cycle 2 contained none of cycle 1's last 30 (checked against
  the app's own persisted holdout); zero console errors throughout.
- `sw.js`: cache bumped `brainfeed-v2` → `brainfeed-v3`; the four content
  files joined the precache list (fetch stays network-first).
- Deploy note: re-upload via the browser web-UI route — changed `app.js`,
  `index.html`, `sw.js`, `BUILD_NOTES.md`, plus the four NEW files under
  `content/`.

## Fix 2 — mid-line text slice on iPhone (2026-12-23, evening)

- **Symptom (Hassan's screenshot):** the Bitcoin-pizza card
  (`mon2-bitcoinpizza`) showed its body's last line sliced through the
  glyphs right above the meta row — no fade, no ellipsis, headline still
  at full size, so the previous fit had passed the card as "fitting".
- **Root cause:** `fitCard`'s overflow test trusted
  `inner.scrollHeight > inner.clientHeight + 1`. WebKit under-reports
  `scrollHeight` for a column-flex, `overflow:hidden` zone with
  `flex:none` children, so on iPhone the test said "fits" while the
  rendered text ran ~10px past the zone (measured off Hassan's
  screenshot: his viewport is 320×693 CSS px — a zoomed logical size —
  where this card wraps to a 4-line hook + 9-line body and lands within
  a few px of the edge). Chromium's `scrollHeight` matches the
  rect-measured overflow exactly (466 vs 466.1px with the fit forcibly
  reset), which is why every desktop test passed. Contributing: the old
  test demanded zero slack (a >1px overflow) and the clamp line count
  used `Math.round`, which could keep a partial line.
- **Fix (`app.js` only):** the overflow test is now rect-based
  (`getBoundingClientRect` of the zone's children vs the zone's bottom —
  layout truth in both engines); "fits" requires **6px of slack**
  (`FIT_SLACK`), never exact equality; the clamp line count is
  **floored** from the exact line-height and the space actually
  available above the zone bottom, then re-measured and stepped down a
  whole line at a time until the block clears with slack — a clamp can
  only cut strictly between lines. Refits now also run on
  `document.fonts` `loadingdone` and once more 400ms after window
  `load`, on top of the existing `fonts.ready` + resize refits, so a
  late font swap always re-triggers a correct fit. Soft fade + ellipsis
  on clamped blocks unchanged.
- **Verified** (headless Chromium, real Outfit TTFs served in-test, 47px
  safe-area inset simulated): the Bitcoin card + the 91 longest-quartile
  fact/story/word cards (92 total) at 390×844, 390×760, 390×700 and
  Hassan's 320×693 — **zero violations**: every card's last rendered
  line (Range-rect measured, clamped blocks counted at their clamp line
  count) fully inside the zone, content slack ≥ 6.78px everywhere, meta
  row never touched; 32 of 92 cards clamp cleanly at 320×693 (ellipsis
  + fade, cut between lines). Shots in `test-shots-fix2/` (local-only).
  Smoke click-through re-run: 18/18, zero console errors.
- `sw.js`: cache bumped `brainfeed-v3` → `brainfeed-v4`.
- Deploy note: re-upload via the browser web-UI route — changed
  `app.js`, `sw.js`, `BUILD_NOTES.md`.

## Expansion 2 — 1,025-card bank, 5-page onboarding, store screenshots (2026-12-23, night)

- **Content:** six wave-2 packs under `content/` (science+space, history+psych,
  money+body, words+how, psych+body, how+space — 100 cards each) took the raw
  bank to 1,022. A full-bank semantic dedupe (token-similarity sweep at three
  thresholds + hook/question/story sweeps + subject review) dropped **39 true
  same-nugget duplicates**, keeping the copy in its most natural topic:
  the insulin-discovery story (kept Body `bod4-insulin`, dropped Science
  `sci3-story-insulin`; the History $1-patent fact is a different nugget and
  stayed), Little Albert (kept `psy3-albert`), the St. Martin stomach window
  (kept `bod3-beaumont`), twins' fingerprints (kept `bod3-fingerprints`), the
  1947 Harvard moth told three times (kept the How story `how3-s-bug`,
  dropped both facts), and the psych-pack pile-ups — marshmallow test,
  Mozart effect, change blindness (door study), curse of knowledge,
  identifiable victim effect, scarcity, subliminal hoax, social loafing,
  negativity bias, reciprocity, hedonic treadmill, impact bias, optimism
  bias, duplicate organ-donation quiz — plus body-pack repeats (appendix,
  kneecaps ×2 formats, reflex, left-handed, hair-shedding, calcium, ears,
  balance, hyoid/blood/femur duplicate quizzes, metal-detector quiz) and
  Science copies of Body facts (hum, retina flip, hair-after-death, body
  glow, bacteria count, nail growth). Deliberately KEPT: every fact↔quiz
  pair (the bank's read-then-quiz pattern), the two complementary
  working-memory quizzes (Miller's 7±2 vs the modern 4), and the two
  different-angle tears cards. Deduped bank: 983.
- **Top-up:** `content/cards-topup.js` adds 42 fresh cards (subjects
  keyword-checked against the whole bank, then re-swept — six first picks
  that collided were swapped for verified-free subjects) incl. a new
  Stanislav Petrov story. **Final bank: 1,025 cards** — 782 facts, 134
  quizzes, 66 words, 43 stories; all ids unique.
- **Onboarding 3 → 5 pages:** page 4 "Quizzes that make it stick."
  (octopus art), page 5 "A smarter scroll, every day." (icon art, blended
  into the cream via `mix-blend-mode:multiply` — the asset ships on white).
  All pages now carry 5 dots; page 3's pill became a circle-arrow; the last
  page holds the black "Start scrolling" pill into the topics step, as
  before. Flow logic unchanged (`data-obnext` binding is generic).
- **Two fit fixes found by the audit** (see below): `contentOverflow` now
  skips `display:none` children — a hidden spot image reports a phantom
  0,0 rect that, for cards above the scroll position, made fitCard see
  thousands of px of fake overflow and clamp the card's text to shreds
  (the octopus card lost all but one body line at 320×693). And quiz cards
  gained a **fit step 4** (`styles.css`): tighter answers/feedback, status
  line yields — an answered long-option quiz (new `how4-q-transformer`)
  overflowed its zone by ~90px at 320×693 at step 3, hiding the feedback.
- **Verified** (headless Chromium, real Outfit TTFs served in-test, 47px
  safe-area inset simulated): smoke click-through **27/27** (now incl.
  5-page onboarding with per-page dot checks); fit audit on the longest
  new-pack cards of every type + doorway/Bitcoin/octopus regressions at
  390×844, 390×700 and 320×693 — zero overflow, zero mid-line slices, meta
  clear everywhere (shots in `test-shots-v4/`, local-only); uniqueness
  simulation over **1,130 activations**: cycle 1 served all **1,025 cards
  with zero repeats**, one reset, cycle 2 ran 105 unique draws, and the
  first 30 of cycle 2 contained none of cycle 1's last 30 (holdout matched
  the app's persisted state exactly). Zero console errors throughout.
- **Store screenshots:** six renders at exactly **1290×2796** (430×932 @3x)
  from the real app with real fonts in `store-shots/`: onboarding page 1,
  octopus fact, sprinkler quiz answered correctly, Strasbourg story card,
  Topics, You/progress (seeded with a believable week of stats). Each
  visually inspected — no overflow, no clipped text.
- `sw.js`: cache bumped `brainfeed-v4` → `brainfeed-v5`; all seven new
  content files joined the precache list (fetch stays network-first).
- Deploy note: re-upload via the browser web-UI route — changed `index.html`,
  `app.js`, `styles.css`, `sw.js`, `BUILD_NOTES.md`, `content/cards-science-space.js`
  (dedupe), `content/cards-psych-body-2.js` (dedupe),
  `content/cards-science-space-2.js` (dedupe), `content/cards-history-psych-2.js`
  (dedupe), `content/cards-how-space-2.js` (dedupe), plus the NEW files
  `content/cards-money-body-2.js`, `content/cards-words-how-2.js`,
  `content/cards-topup.js` and `store-shots/*.png` (6 screenshots).

## Listen audio — REMOVED (2026-12-23)
- The Listen feature shipped earlier the same day (center play button,
  auto-listen header pill, sheet Listen buttons, Web Speech narration with
  per-topic voice tuning) was **removed completely at Hassan's order** after
  he tried it on his iPhone: his verdict on the built-in voice was
  "it horrible." All speechSynthesis code, the listen row/pill/sheet buttons,
  their styles and animations, the auto-listen toggle, and the You-tab voice
  note are gone; app.js/index.html/styles.css are back to their pre-audio
  state. The persisted `bf_listen` localStorage key may linger on devices
  but no code reads it.
- Kept from that round, because it fixes a real overflow: quiz **fit step 5**
  in fitCard/styles.css (long-option quizzes like the sprinkler quiz at
  320×693). The rect-based fit measuring and 6px slack from the earlier fix
  are untouched.
- `sw.js`: cache bumped `brainfeed-v6` → `brainfeed-v7`.
- Deploy note: re-upload via the browser web-UI route — changed `index.html`,
  `app.js`, `styles.css`, `sw.js`, `BUILD_NOTES.md`.

## Custom animations (2026-12-23)

Hassan asked for custom animations; the bar was native-iOS feel — smooth,
subtle, never gimmicky, never slowing the scroll. Everything is
transform/opacity only, no libraries, and a `prefers-reduced-motion` media
query collapses all of it to instant (the one JS effect checks the same
setting and skips itself).

- **Card entrance:** when a card becomes the active card (the existing
  IntersectionObserver at 55%), `.enter` is added and the inner wrapper's
  children stagger up (chip → hook → body → extra, 50–170ms delays, 300ms
  rises), then the meta row and right rail. Total ≈ 0.49s. The class
  clears 0.72s after landing, and `fitCard` defers while it is present —
  in-flight transforms would otherwise poison its rect measurements.
  Scroll-snap and layout are untouched.
- **Like:** the heart pops (the old code added `.pop` to the rail node
  that `refreshRail` had just replaced, so it never actually showed —
  now applied to the fresh rail), 6 tiny heart/dot particles burst out
  and fade (JS-spawned spans, CSS custom-property trajectories,
  self-removing), and the count ticks up with a scale pulse. Un-liking
  stays calm: no burst.
- **Save:** the bookmark does a quick rotateY flip/pop on the fresh rail;
  rows on the Saved tab settle in with a per-row stagger
  (`animation-delay` set inline in `renderSaved`).
- **Quiz:** a correct answer pulses softly and its check mark draws
  itself in (stroke-dashoffset); the wrong-answer shake is unchanged.
- **Tabs:** panels crossfade with a slight 10px slide. **Sheets:** the
  slide-up is now a spring (`cubic-bezier(.3,1.28,.4,1)` overshoot) with
  a backdrop fade, and closing plays it in reverse via a `.closing`
  class before the wrap hides. **Progress hairline:** width transition
  lengthened (.35s → .45s). **Onboarding:** each page staggers in as it
  becomes current (a second IntersectionObserver), and the mascot art
  (lounge + icon pages) gets a ±4px, 5.5s idle float. **Press states:**
  tabs, pills, chips, rows and answers settle to 93–98% scale on
  `:active`. **Topic mix change:** the rebuilt feed fades in via a
  one-shot `.fresh` class instead of popping.
- **Verified** (headless Chromium, real Outfit TTFs served in-test, 47px
  safe-area inset simulated): smoke click-through **64/64** (the prior
  37 plus entrance class, burst spawn/cleanup, count tick, save flip,
  sheet reverse-close, mix fade, one-card-per-flick snap checks) with
  zero console errors; fit audit over the **full 1,025-card deck** at
  390×844, 390×700 and 320×693 — zero overflow violations (worst card
  still ≥6.5px clear), meta row clear everywhere, answered-state
  worst-case quizzes (skeleton, gloves, sprinkler) fitting at steps
  4–5; reduced-motion checks 6/6 (animations collapsed, burst skipped,
  likes still work). Mid-animation screenshots in `test-shots-anim/`
  (local-only): entrance mid-rise, like burst, quiz correct pulse,
  sheet opening.
- `sw.js`: cache bumped `brainfeed-v7` → `brainfeed-v8`.
- Deploy note: re-upload via the browser web-UI route — changed
  `app.js`, `styles.css`, `sw.js`, `BUILD_NOTES.md`.

## Onboarding notifications step (2026-12-23)

Hassan's direction: onboarding should ask "allow notifications" for a daily
reminder. The web app records the choice and, inside the native shell, asks
the wrapper to do the actual prompting — the web Notification API is never
used.

- **New onboarding step** (`#obNotif` in `index.html`): after the topics
  pick, "Start scrolling" now advances to a notifications page instead of
  finishing — drawn bell SVG in an amber well (no emoji), headline "A daily
  nudge to learn", plain-English body ("One short reminder a day… Just one —
  never spam."), a black pill "Allow notifications" and a quiet "Not now"
  text button. Both choices finish onboarding and enter the feed.
- **Persistence:** the choice is stored as a raw string in localStorage
  `bf_notif` (`"on"`/`"off"`; the reader also tolerates a JSON-encoded
  value). Unset = off. Users who already finished onboarding are never
  re-shown the page; it only appears in the first-run flow (or Replay).
- **Native bridge:** on "Allow", if `window.ReactNativeWebView` exists the
  app posts `{"type":"notifications","action":"request"}` via
  `postMessage`. On plain web (no bridge) the choice is simply persisted —
  no prompt, no error.
- **Settings toggle:** the You tab gains a "Daily reminder" `.setrow` with
  the standard `.switch`, reflecting `bf_notif`. Changing it persists the
  choice, toasts, and — bridge permitting — posts
  `{"type":"notifications","action":"set","enabled":true/false}`.
- **Verified** (headless Chromium, real Outfit TTFs, 47px inset simulated):
  smoke click-through **91/91** — the prior checks plus the notifications
  step in both directions (Allow in the fresh run; Not now via Replay
  welcome), onboarding not finishing before the choice, `bf_notif`
  persistence across reload, the page never re-shown to an onboarded user,
  and the You toggle flipping/persisting both ways — zero console errors.
  Bridge run **9/9** with a fake `ReactNativeWebView`: exact `request`
  payload on Allow, exact `set` payloads on toggle. Fit audit **PASS**:
  full 1,025-card deck at 390×844, 390×700 and 320×693 — zero overflow,
  meta clear, answered worst-case quizzes fitting at steps 4–5. Screenshot
  in `test-shots-notif/` (local-only). One test-harness note: the smoke
  story-sheet step now grows the deck before looking for a story card —
  the shuffled first batch can legitimately contain zero stories (a
  pre-existing flake, unrelated to this change).
- `sw.js`: cache bumped `brainfeed-v8` → `brainfeed-v9`.
- Deploy note: re-upload via the browser web-UI route — changed
  `index.html`, `app.js`, `styles.css`, `sw.js`, `BUILD_NOTES.md`.

## Decisions
- 2026-12-23 (Hassan): Like/save counts in the prototype are local placeholder numbers. Decision: make them REAL with a server before launch — a small backend will count likes/saves across all users, and the app will read/write real totals. Do not launch with fake counts. (The heart's local taste-learning behavior stays regardless.)
- 2026-12-23 (Hassan, supersedes the entry above): KEEP the seeded like/save counts. His call: people are drawn to posts that already show a lot of likes (social proof). The counts stay as they are in the product. If a server is built later, it can take over from the seeded numbers.
