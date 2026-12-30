# World-Class Master Blueprint — All 10 Segments & 58 Numbered Builds

> **North Star:** One billion Our Father prayers prayed or learned across every nation on Earth — connected seamlessly to free, dignified, zero-lock-in websites for all **verified churches without websites** across **220+ countries** — built at **Porsche / Bang & Olufsen (`≥ 9.0 / 10`)** craft.
>
> **Companion Rulebook:** Every build below is governed by `docs/UX_85_RULEBOOK_AND_PLAYBOOK.md` (`390×780` mobile-first + `1440×900` desktop `≥ 8.5 / 10` Ship Gate).

Each aspect is numbered sequentially (**`#1`–`#58`**) and tagged by wave:
- **`[WAVE A — URGENT 8.5+ UX RESCUE]`** — Fixes all 20 visual, layout, and data-purity defects found in the live `390×780` & `1440×900` browser UX audit.
- **`[WAVE B — CORE WORLD-CLASS ELEVATION]`** — Elevates existing working features into category-leading Porsche / Bang & Olufsen craft.
- **`[WAVE C — FLAGSHIP EXPANSION]`** — Next-horizon builds from `research/PN-01`..`PN-34` and `openchurch-africa/docs/AFRICAN_CHURCH_GOLD_STANDARD_SPEC.md`.

---

## Segment 1 — Sacred First Impression, Navigation & Mobile Sanctuary (`390×780` Core UX)

*Goal: The moment someone opens the app on a phone, it feels like stepping into a quiet candlelit cathedral — zero dashboard clutter, zero wrapped bars, zero competing sales buttons.*

1. **Aspect #1 (1.1) — Solid Single-Row `56px` Sanctuary Header** `[WAVE A — URGENT 8.5+ UX RESCUE]`
   - **Repo / Files:** `Pater-noster-app` (`src/App.tsx`, `src/styles/app.css`)
   - **Build:** Replace the 2-row `112px` translucent header with a `100%` opaque `--night-0` single-row bar (`flex-wrap: nowrap`, `z-index: 60`; `Brand` on left; quiet prayer count + subtle `For churches` trigger on right) so scrolling prayer lines never bleed behind the logo.
2. **Aspect #2 (1.2) — Harmonic `390×780` First-Screen Fold Budget** `[WAVE A — URGENT 8.5+ UX RESCUE]`
   - **Repo / Files:** `Pater-noster-app` (`src/App.tsx`, `src/styles/app.css`)
   - **Build:** Proportion the mobile headline, 2D canvas globe (`~290px` on small phones, `580px` on desktop), 1-line map legend, and `Find a nation` search card so the entire search input sits `100%` inside the first `780px` screen instead of being sliced across the bottom fold.
3. **Aspect #3 (1.3) — Focused Mobile Nation Sanctuary View & Scroll Reset** `[WAVE A — URGENT 8.5+ UX RESCUE]`
   - **Repo / Files:** `Pater-noster-app` (`src/App.tsx`, `src/components/NationPanel.tsx`, `src/styles/app.css`)
   - **Build:** On phones (`< 960px`), tapping a nation transitions cleanly to the top of a dedicated **Nation Sanctuary** (`scrollTo(0, 0)`) with a 1-tap `← World globe` return pill and inline `Change nation` switcher — eliminating the half-clipped Antarctica arc overhead and fixing stranded scroll positions when moving between `#DK` → `#GR` → `#NG`.
4. **Aspect #4 (1.4) — Complete Single-Intent Separation (`For Churches` Sheet)** `[WAVE A — URGENT 8.5+ UX RESCUE]`
   - **Repo / Files:** `Pater-noster-app` (`src/App.tsx`, `src/components/NationPanel.tsx`, `src/components/ChurchLeadsSection.tsx`, `src/styles/app.css`)
   - **Build:** Remove the three competing gold `"Free websites"` badges and the permanently bolted 25-row church directory from `NationPanel`. Move `ChurchLeadsSection` into its own calm, accessible **For Churches Modal Drawer** (`role="dialog"`, `Esc` close, country picker), linked from the header and one dignified 1-line note at the foot of the prayer.
5. **Aspect #5 (1.5) — 30-Second Gentle Beginner Onboarding ("Never Prayed Before?")** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
   - **Repo / Files:** `Pater-noster-app` (`src/components/BeginnerGuideSheet.tsx`, `src/App.tsx`, `research/PN-32_onboarding.md`)
   - **Build:** A calm, optional 3-card beginner sheet explaining in plain everyday words what the Our Father is, that prayer is never a test, and offering a 1-tap *"Read or listen quietly for 30 seconds"* first experience without sign-ups or jargon.
6. **Aspect #6 (1.6) — Candlelight Night / Warm Parchment Day Theme & `200%` Large-Print Toggle** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
   - **Repo / Files:** `Pater-noster-app` (`src/styles/tokens.css`, `src/styles/app.css`, `src/App.tsx`, `research/PN-34_accessibility.md`)
   - **Build:** Add a 1-tap `A / A+` large-print reading size control (supporting full `200%` WCAG 2.2 reflow with zero clipped text) plus an optional warm alabaster daylight reading mode alongside the signature midnight-and-gold theme.

---

## Segment 2 — The Living Prayer Globe (Tactile Geography, Light & World Discovery)

*Goal: Make the lightweight 2D Canvas orthographic globe feel like an heirloom astronomical instrument while keeping `60fps` performance and zero WebGL bloat.*

7. **Aspect #7 (2.1) — Real-Time Day / Night Solar Terminator on the Globe** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
   - **Repo / Files:** `Pater-noster-app` (`src/components/Globe.tsx`, `src/lib/solar.ts`)
   - **Build:** Compute the sun's real UTC subsolar point so visitors subtly see where morning, noon, and night prayer are happening across the Earth right now, using lightweight 2D canvas shading (`0 KB` extra dependencies).
8. **Aspect #8 (2.2) — Small-Island & Microstate PinBeacons / Tap Loupe** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
   - **Repo / Files:** `Pater-noster-app` (`src/components/Globe.tsx`, `src/data/nations.ts`)
   - **Build:** Render subtle clickable gold micro-pins for small nations nearly invisible on `110m` polygons (Vatican City `#VA`, Malta `#MT`, Samoa `#WS`, Tonga `#TO`, Fiji `#FJ`, Cabo Verde `#CV`, Mauritius `#MU`) when rotated into view.
9. **Aspect #9 (2.3) — Language-Family & Sacred Roots Lenses** `[WAVE C — FLAGSHIP EXPANSION]`
   - **Repo / Files:** `Pater-noster-app` (`src/components/Globe.tsx`, `src/data/lenses.ts`)
   - **Build:** Optional quiet filter pills below the globe that illuminate nations sharing a liturgical root: *Sacred Roots (Greek, Latin, Aramaic/Syriac, Geʽez)*, *Orthodox East*, *Nordic*, *Lusophone*, *Francophone*, *Swahili & East Africa*, or *Pacific Islands*.
10. **Aspect #10 (2.4) — Personal "Golden Constellations" & Shareable Prayer Card** `[WAVE C — FLAGSHIP EXPANSION]`
    - **Repo / Files:** `Pater-noster-app` (`src/components/Globe.tsx`, `src/lib/prayer-card.ts`)
    - **Build:** Draw delicate device-private golden great-circle arcs connecting nations prayed on this device, plus a 1-tap client-side `1080×1080` PNG Prayer Postcard (*"Praying the Our Father with Denmark — Fader vor"*).
11. **Aspect #11 (2.5) — Full Screen-Reader & Single-Tap Keyboard Globe Equivalence** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
    - **Repo / Files:** `Pater-noster-app` (`src/components/Globe.tsx`, `src/components/NationSearch.tsx`, `research/PN-34_accessibility.md`)
    - **Build:** Pair the canvas globe with single-tap `Rotate West / East / North / South` compass nudges (WCAG 2.2 `2.5.7`), a visible `Pause idle drift` toggle (`SC 2.2.2`), and an accessible continent-grouped nation picker for VoiceOver/TalkBack users.

---

## Segment 3 — Liturgical Text Accuracy, Tradition Variants & Deep Meaning (`PN-01`–`PN-24`)

*Goal: Every Christian tradition (Catholic, Protestant, Orthodox, Anglican, Pentecostal) recognizes its exact familiar Sunday words, backed by transparent scholarship and native-speaker verification.*

12. **Aspect #12 (3.1) — Dual-Wording Selector Within Countries That Use Two Versions** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
    - **Repo / Files:** `Pater-noster-app` (`src/data/prayers.ts`, `src/data/nations.ts`, `research/PN-01_prayer_text_source_check.md`, `research/PN-02_texts.md`, `research/PN-06_tradition_differences.md`)
    - **Build:** Support clean switching between **Traditional wording** and **Contemporary / Church Service wording** where churches use two forms (e.g., Danish *Folkekirken Alterbogen* vs *1992 Bible*, English *Traditional "who art in heaven"* vs *Contemporary "Our Father in heaven"*, Swedish *Fader vår* vs *Vår Fader*, Norwegian *1978* vs *2011*).
13. **Aspect #13 (3.2) — Tradition-Aware Doxology & Liturgical Context Note** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
    - **Repo / Files:** `Pater-noster-app` (`src/data/segments.ts`, `src/components/NationPanel.tsx`, `research/PN-06_tradition_differences.md`)
    - **Build:** Clearly explain when the closing doxology (*"For thine is the kingdom..."*) is said in Protestant/Anglican and Roman Mass (after the embolism), and verify with Orthodox native speakers where the Trinitarian doxology belongs (Greek, Romanian, Ukrainian, Russian, Serbian, Bulgarian).
14. **Aspect #14 (3.3) — Complete the Remaining 12 European & Uncovered World Languages** `[WAVE C — FLAGSHIP EXPANSION]`
    - **Repo / Files:** `Pater-noster-app` (`src/data/prayers.ts`, `src/data/nations.ts`, `research/INDEX.md`)
    - **Build:** Eliminate remaining English fallbacks (Icelandic, Estonian, Latvian, Lithuanian, Slovak, Slovenian, Serbian, Montenegrin, Macedonian, Bulgarian, Kosovar Albanian, plus Aramaic/Classical Syriac) strictly from published public-domain or licensed liturgical sources — zero machine translation.
15. **Aspect #15 (3.4) — Two-Layer Phrase Meaning Drawer (Plain Beginner + Deep Biblical Roots)** `[WAVE C — FLAGSHIP EXPANSION]`
    - **Repo / Files:** `Pater-noster-app` (`src/data/segments.ts`, `src/components/NationPanel.tsx`, `research/PN-05_phrase_by_phrase_meaning.md`, `research/PN-22_meaning.md`, `research/PN-23_meaning.md`, `research/PN-24_meaning.md`)
    - **Build:** Tapping any petition opens Layer 1 (warm 1-sentence plain-English meaning for beginners) plus an optional *"Go deeper"* Layer 2 comparing **Matthew 6:9–13** vs **Luke 11:2–4** and explaining the four key Greek words (`epiousios`, `opheilemata`, `peirasmos`, `poneros`).
16. **Aspect #16 (3.5) — Inline Reading Aids Toolbar Directly Above Line 1** `[WAVE A — URGENT 8.5+ UX RESCUE]`
    - **Repo / Files:** `Pater-noster-app` (`src/components/NationPanel.tsx`, `src/styles/app.css`)
    - **Build:** Move `English` and `Pronunciation` toggles from `600px` below `Amen` to a compact 1-row pill bar directly above Line 1 of the prayer, and turn multi-language chips (`#NG`, `#IN`, `#ZA`) into a single-row horizontal scroll rail.
17. **Aspect #17 (3.6) — Rights & Attribution Ledger + 1-Tap Native-Speaker Review Form** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
    - **Repo / Files:** `Pater-noster-app` (`src/data/prayers.ts`, `src/components/NationPanel.tsx`, `research/PN-03_translation_rights.md`)
    - **Build:** Display publisher/source attribution per prayer and give visiting pastors/native speakers a 1-tap *"Does your church pray a different wording? Tell us"* route so texts graduate honestly from `needs-review` to `reviewed`.

---

## Segment 4 — Contemplative Voice, Choir & Human Congregation Audio (`PN-31`, `PN-34`)

*Goal: Listening feels deeply human, unhurried, and sacred — never robotic, never jarring, and always muted until invited.*

18. **Aspect #18 (4.1) — Tap-to-Seek Interactive Transcript & Smooth Petition Progress Bar** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
    - **Repo / Files:** `Pater-noster-app` (`src/lib/speech.ts`, `src/components/NationPanel.tsx`)
    - **Build:** Show a delicate gold progress hairline during `Listen`, let users tap any petition to jump playback to that exact timestamp (`public/audio/*.json` alignments), and allow pause/resume in place.
19. **Aspect #19 (4.2) — Real Human Parish & Choir Voice Collection Pipeline** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
    - **Repo / Files:** `Pater-noster-app` (`src/data/recordings.ts`, `scripts/make-recordings.mjs`), `openchurch-africa` (`src/lib/pastor-studio.ts`)
    - **Build:** Highlight `Human congregation voice` badges (building on `#VA` Latin & `#DE` Leverkusen parish) and invite verified OpenChurch pastors/choirs worldwide to gift real congregation recordings (`-16 LUFS` normalized, protected from AI overwrite).
20. **Aspect #20 (4.3) — "Pray Along" Breath-Pause Mode & Contemplative Pacing** `[WAVE C — FLAGSHIP EXPANSION]`
    - **Repo / Files:** `Pater-noster-app` (`src/lib/speech.ts`, `src/components/NationPanel.tsx`)
    - **Build:** Optional *"Pause after each line so I can pray aloud"* toggle during playback with `0.85×` contemplative pacing.
21. **Aspect #21 (4.4) — Collapsed 1-Line "Contribute Your Human Voice" Studio** `[WAVE A — URGENT 8.5+ UX RESCUE]`
    - **Repo / Files:** `Pater-noster-app` (`src/components/NationPanel.tsx`, `src/styles/app.css`)
    - **Build:** Tuck the always-open recorder card behind a serene 1-line link (*"Record this prayer in your own voice →"*), expanding the guided line-by-line mic studio only when tapped.
22. **Aspect #22 (4.5) — 1-Tap Offline Audio Caching for Favorite Languages** `[WAVE C — FLAGSHIP EXPANSION]`
    - **Repo / Files:** `Pater-noster-app` (`src/lib/offline-audio.ts`, `research/PN-30_apps.md`, `research/PN-32_onboarding.md`)
    - **Build:** Let a user pin 1–5 favorite languages so their `.mp3` + `.json` timing files cache in the browser Cache API for instant zero-signal playback on flights or in rural areas.
23. **Aspect #23 (4.6) — Lock-Screen Media Session Metadata & Controls** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
    - **Repo / Files:** `Pater-noster-app` (`src/lib/speech.ts`)
    - **Build:** Wire `navigator.mediaSession` so playing the Our Father on iOS/Android shows the Prayer title, Language endonym, Country name, and Play/Pause lock-screen controls cleanly.

---

## Segment 5 — `Learn & Speak` Prayer Coach & Multi-Language Mastery (`Scribe v3`)

*Goal: Turn learning the Our Father in your own language — and then in Greek, Latin, Swahili, or your neighbour's tongue — into calm, pressure-free 2-minute steps.*

24. **Aspect #24 (5.1) — Single-Row `1 · Echo | 2 · Recall | 3 · Speak` Tab Strip** `[WAVE A — URGENT 8.5+ UX RESCUE]`
    - **Repo / Files:** `Pater-noster-app` (`src/components/LearnPrayerCoach.tsx`, `src/styles/app.css`)
    - **Build:** Fix the `390px` 2-line wrap on `3 Speak or Sing` so all three steps align on one crisp horizontal track with uniform height and single-row speed/guide controls.
25. **Aspect #25 (5.2) — Syllable-Rhythm Phonetic Guides Across Non-Latin & Unfamiliar Scripts** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
    - **Repo / Files:** `Pater-noster-app` (`src/lib/pronunciation.ts`)
    - **Build:** Enhance transliteration with natural hyphenated syllable grouping and vowel hints so beginners can read Greek, Arabic, Amharic, Korean, Ukrainian, or Hindi aloud smoothly on first try.
26. **Aspect #26 (5.3) — Hands-Free "Call & Response" Auto-Echo Teacher** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
    - **Repo / Files:** `Pater-noster-app` (`src/components/LearnPrayerCoach.tsx`, `src/lib/speech.ts`)
    - **Build:** Add a 1-tap **"Play & Repeat All Lines"** flow in Step 1 (`Echo`) that plays each petition at `0.75×`, leaves a calm breath pause for the user to echo aloud, and advances through all 10 lines hands-free.
27. **Aspect #27 (5.4) — Progressive 3-Depth Memory Veil (`Gentle` → `Half` → `By Heart`)** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
    - **Repo / Files:** `Pater-noster-app` (`src/lib/learning-journey.ts`, `src/components/LearnPrayerCoach.tsx`)
    - **Build:** Upgrade Step 2 (`Recall`) to three zero-CLS recall depths: `Gentle` (1 key word veiled per line), `Half` (every second word veiled), and `By Heart` (first word cue only, tap to peek).
28. **Aspect #28 (5.5) — Gentle Missed-Line Replay in ElevenLabs `Scribe v3` Say/Sing Verifier** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
    - **Repo / Files:** `Pater-noster-app` (`src/components/LearnPrayerCoach.tsx`, `src/worker.ts`)
    - **Build:** When `POST /api/verify-recitation` (`scribe_v3` + Web Audio singing cadence) detects an unclear petition, display a 1-tap **`▶ Hear missed line slowly`** button right on that line (`PN-32`: prayer is never a test).
29. **Aspect #29 (5.6) — Collapsible, Uniform-Height Multi-Language Pathways** `[WAVE A — URGENT 8.5+ UX RESCUE]`
    - **Repo / Files:** `Pater-noster-app` (`src/components/LearnPrayerCoach.tsx`, `src/lib/learning-journey.ts`, `src/styles/app.css`)
    - **Build:** Shorten long ISO country names (`United States of America` → `United States`) so every pathway card holds an identical `54px` 1-line height, tucked inside a clean expandable tray.

---

## Segment 6 — Gentle Daily Prayer Rhythm Without Streaks or Guilt (`PN-31`, `PN-33`)

*Goal: Help people build a lifelong daily habit of praying the Our Father without the broken-streak anxiety users complain about in commercial apps (`PN-31`).*

30. **Aspect #30 (6.1) — "Pray With a Nation Today" Daily Intention Card** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
    - **Repo / Files:** `Pater-noster-app` (`src/lib/daily-nation.ts`, `src/App.tsx`)
    - **Build:** Highlight one peaceful "Nation of the Day" on the home card (*"Today, pray the Our Father with Kenya in Kiswahili — 30 seconds"*) rotating through all verified languages across the year, with zero streak counters or guilt.
31. **Aspect #31 (6.2) — Zero-Account `.ics` Calendar Habit & Consent-First Passive Reminders** `[WAVE C — FLAGSHIP EXPANSION]`
    - **Repo / Files:** `Pater-noster-app` (`src/lib/prayer-ics.ts`, `research/PN-33_habits.md`)
    - **Build:** Offer a 1-tap downloadable `.ics` Morning/Midday/Evening 1-minute prayer reminder (`< 29`-char title, `< 40`-char body, zero push-server tracking) plus optional consent-first local PWA notifications with 1-tap opt-out.
32. **Aspect #32 (6.3) — Private On-Device "Who I Am Praying For" Intention Line** `[WAVE C — FLAGSHIP EXPANSION]`
    - **Repo / Files:** `Pater-noster-app` (`src/lib/intentions.ts`, `src/components/NationPanel.tsx`, `research/PN-11_app_store_privacy_religious_data.md`)
    - **Build:** Optional personal prayer intention stored strictly in device `localStorage` (`0` network bytes, `100%` GDPR Art. 9 safe) displayed quietly above `Amen`.
33. **Aspect #33 (6.4) — Family & Small-Group "Table Prayer" Fullscreen View** `[WAVE C — FLAGSHIP EXPANSION]`
    - **Repo / Files:** `Pater-noster-app` (`src/components/NationPanel.tsx`, `src/styles/app.css`)
    - **Build:** Distraction-free fullscreen large-print mode for families, small groups, or classrooms praying around one shared phone or tablet.

---

## Segment 7 — Purified Verified-Church Directory & 15-Second Free Website Claim Flow

*Goal: Any pastor, church secretary, or congregation member in 220 safe countries can find their church (or add an unlisted one) and launch a complete free website in 15 seconds.*

34. **Aspect #34 (7.1) — 100% Purified, Deduplicated `441,673`-Church Edge Shards** `[WAVE A — URGENT 8.5+ UX RESCUE]`
    - **Repo / Files:** `Pater-noster-app` (`scripts/build-leads-shards.mjs`, `public/data/leads/*`, `src/lib/leads.test.ts`, `src/components/ChurchLeadsSection.tsx`)
    - **Build:** Filter Overture leads strictly to verified Christian places of worship (`16,397` secular leaks like auto shops, vacation homes, bodegas, cemeteries, and thrift stores removed; `27,917` duplicates merged; `149` Tier-1 persecution-risk rows excluded; zero phone numbers exposed) with non-clipping `"Search church or town…"` inputs.
35. **Aspect #35 (7.2) — Single-Row `60px` Solid OpenChurch Header, Clean Hero & Scrollable Country Rail (`/`)** `[WAVE A — URGENT 8.5+ UX RESCUE]`
    - **Repo / Files:** `openchurch-africa` (`src/lib/templates.ts`, `src/index.ts`)
    - **Build:** Replace the `211.8px` 4-row mobile header on `/` with a `60px` single-row opaque header; remove the internal `Give-Away Admin CRM` button from the public hero; make the 12 quick-country chips a 1-row horizontal scroll rail; shorten `<select>` placeholder to `Select country…`; serve `GET /favicon.ico` `200 OK`; and curate the homepage showcase to 6 clean featured church sites.
36. **Aspect #36 (7.3) — Smart Pre-Filled 15-Second `/new` Claim Page** `[WAVE A — URGENT 8.5+ UX RESCUE]`
    - **Repo / Files:** `openchurch-africa` (`src/lib/admin-and-claim.ts`)
    - **Build:** When arriving pre-filled from `"Get Free Website →"`, open at the top confirmation banner, auto-collapse `#claim-finder` into a quiet `<details>` (*"Looking for a different church?"*), baseline-align all 2-column inputs, and group optional fields into an expandable tray so launching takes 3 fields + 1 tap.
37. **Aspect #37 (7.4) — Instant Browser-Locale Country Auto-Detection in Both Finders** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
    - **Repo / Files:** `openchurch-africa` (`src/lib/templates.ts`, `src/lib/admin-and-claim.ts`), `Pater-noster-app` (`src/components/ChurchLeadsSection.tsx`)
    - **Build:** Pre-select the visitor's country automatically from `navigator.languages` / `CF-IPCountry` so local churches appear immediately without dropdown hunting.
38. **Aspect #38 (7.5) — Bishop, Diocese & National Council Bulk Onboarding Portal (`/partners`)** `[WAVE C — FLAGSHIP EXPANSION]`
    - **Repo / Files:** `openchurch-africa` (`src/lib/partner-portal.ts`)
    - **Build:** Polish `/partners` to the Bang & Olufsen editorial bar so a Bishop or National Council General Secretary can preview Smartphone + 2G Nokia Lite side-by-side and onboard 10–500 member parishes in one step.

---

## Segment 8 — World-Class Dual-Phone Public Church Websites (`/c/:slug`: `≤ 45 KB` Modern + `≤ 4 KB` 2G Lite)

*Goal: Every church's public website looks like a custom Bang & Olufsen / Danish Master Shell architectural site on smartphones (`≤ 45 KB`) AND works with `0 KB` JS on Old Nokia feature phones (`≤ 4 KB`).*

39. **Aspect #39 (8.1) — Responsive CSS Cascade & Solid Opaque Header / Dock Fix** `[WAVE A — URGENT 8.5+ UX RESCUE]`
    - **Repo / Files:** `openchurch-africa` (`src/lib/modern-template.ts`)
    - **Build:** Emit responsive `@media` rules **after** `CSS_CANDLES` and all conditional CSS modules so `#prayer` never overflows `390px`; make `.hd` and the mobile bottom dock `.md` `100%` opaque; fix `.bt / .bs` ellipsis protection so subtitles never collide behind buttons; and set `112px` bottom clearance so `#visit` tabs are never covered by the dock.
40. **Aspect #40 (8.2) — Zero Dashed Placeholders, Zero Blank Scroll-Hiding & Smart Empty-State Omission** `[WAVE A — URGENT 8.5+ UX RESCUE]`
    - **Repo / Files:** `openchurch-africa` (`src/lib/modern-template.ts`)
    - **Build:** Delete `border: 1.5px dashed` empty photo slots (`CSS_PHOTO_SLOTS`), omit the public gallery section whenever `photos.length === 0`, omit the empty Sermons panel whenever `sermons.length === 0`, and remove `opacity: 0` scroll-reveal hiding.
41. **Aspect #41 (8.3) — De-Duplicated Hero with Live Local-Timezone Service Pulse & `.ics` Alarms** `[WAVE A — URGENT 8.5+ UX RESCUE]`
    - **Repo / Files:** `openchurch-africa` (`src/lib/modern-template.ts`, `src/lib/playbrand-signature.ts`)
    - **Build:** Remove the duplicate floating biscuit pill above `<h1>` and the 4th duplicate `Plan a Visit` badge inside the hero emblem; place `#hero-pulse` cleanly inside the Hero Key-Facts row alongside 1-tap `Save Sunday (.ics)` with `IANA` local timezone + `-24h` and `-2h` reminders.
42. **Aspect #42 (8.4) — 3-Tap "New Here?" Guided Visitor Advisor + `.vcf` Contact & Landmark Directions** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
    - **Repo / Files:** `openchurch-africa` (`src/lib/playbrand-signature.ts`, `src/lib/modern-template.ts`)
    - **Build:** Streamline the Visitor Advisor (*Family & Kids* · *Youth & Students* · *Quiet Prayer*) so choosing a tab smoothly pre-fills the visit brief without stacking redundant buttons, paired with 1-tap `Save Contact (.vcf)` and human landmark directions.
43. **Aspect #43 (8.5) — Interactive Bilingual "Pray the Our Father" Church Section with Direct Voice Link** `[WAVE A — URGENT 8.5+ UX RESCUE]`
    - **Repo / Files:** `openchurch-africa` (`src/lib/our-father.ts`)
    - **Build:** Style the Prayer Globe link on every church website as a clear, tactile secondary pill button (`class="btn bo ofw"`) deep-linking straight to `/?church=<slug>#<A2>` so congregation members can listen & learn in one tap.
44. **Aspect #44 (8.6) — Dark Obsidian Digital Prayer Candle Sanctuary (`Smartphone` + `0-JS Nokia Lite`)** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
    - **Repo / Files:** `openchurch-africa` (`src/lib/modern-template.ts`, `src/lib/templates.ts`)
    - **Build:** Refine the dark obsidian & warm gold Candle Sanctuary spacing at `390px` so lighting a free candle and tapping `Amen` feels sacred on both modern phones and `2G` keypad phones.
45. **Aspect #45 (8.7) — Country-Native Zero-Fee Giving, Vector SVG QR & Building Project Progress Bar** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
    - **Repo / Files:** `openchurch-africa` (`src/lib/giving.ts`, `src/lib/qr-svg.ts`, `src/lib/modern-template.ts`)
    - **Build:** Keep `0%` middleman fees and strict opt-in honesty (never pre-filling giving numbers until pastor-entered), supporting M-Pesa, MTN MoMo, PIX, UPI, MobilePay, GCash, QRIS, and IBAN with crisp `/giving-qr.svg` and Roof/Welfare progress bars.
46. **Aspect #46 (8.8) — Native-Reviewed 12-Language Church UI, 1-Click Zero-Lock-In `.html` Download & B&W A4 Gate Poster** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
    - **Repo / Files:** `openchurch-africa` (`src/i18n/*`, `src/lib/modern-template.ts`, `src/lib/templates.ts`)
    - **Build:** Graduate the 12 UI language catalogs (`en, fr, pt, es, sw, da, tl, de, it, ro, uk, id`) through native-speaker review, keep calm uniform footer link styling for `Download HTML`, and ensure `/c/:slug/poster` prints razor-sharp on one B&W A4 sheet.

---

## Segment 9 — 20-Second Phone-First Pastor Studio & Church OS (`/manage/:slug`)

*Goal: A busy pastor with no laptop and patchy 3G can run their entire church website, weekly notices, flyers, pastoral care rounds, and certificates in under 2 minutes a week from one thumb-friendly phone app.*

47. **Aspect #47 (9.1) — Living Voice Orb ("Speak One Sentence to Update Your Website")** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
    - **Repo / Files:** `openchurch-africa` (`src/lib/pastor-studio.ts`, `src/lib/lite-detect.ts`)
    - **Build:** Polish speak-to-update (Web Speech + Cloudflare Whisper AI fallback) with a clear before/after confirmation preview card before publishing.
48. **Aspect #48 (9.2) — 20-Second `80 KB` On-Device Photo Compressor, Focal Framing & Logo Cutout** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
    - **Repo / Files:** `openchurch-africa` (`src/lib/pastor-studio.ts`)
    - **Build:** Streamline the 3-step mobile photo uploader (`Hero Sanctuary`, `Church Logo` white-edge cutout, `Congregation Moments`) with `Top / Center / Bottom` face-safe focal framing.
49. **Aspect #49 (9.3) — 1-Tap `1080×1080` WhatsApp Sunday Flyer, Verse PNG & `160`-Char Nokia SMS Splitter** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
    - **Repo / Files:** `openchurch-africa` (`src/lib/pastor-studio.ts`, `src/lib/lite-detect.ts`)
    - **Build:** Long-name-safe `1080×1080` Sunday Flyer PNG wrapping and carrier-safe ASCII `≤ 160`-character SMS bulletin chunks.
50. **Aspect #50 (9.4) — 1-Minute Pastor Weekly Voice Blessing Recorder (`< 650 KB`)** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
    - **Repo / Files:** `openchurch-africa` (`src/lib/pastor-studio.ts`, `src/index.ts`)
    - **Build:** 1-tap phone mic recording with timer, preview playback, and 1-tap publish/remove to the church homepage.
51. **Aspect #51 (9.5) — Confidential Pastor-Only Care Inbox, Hospital Rounds & Monday Visitor Welcome** `[WAVE C — FLAGSHIP EXPANSION]`
    - **Repo / Files:** `openchurch-africa` (`src/lib/pastor-studio.ts`, `src/lib/church-os-routes.ts`)
    - **Build:** Calm triage list for First-Time Visitors and Pastoral Care requests with 1-tap Call, 1-tap Monday WhatsApp welcome, and Hospital/Bereavement Visited toggles.
52. **Aspect #52 (9.6) — Revocable Church Secretary & Youth Media Helper Link** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
    - **Repo / Files:** `openchurch-africa` (`src/lib/pastor-studio.ts`, `src/index.ts`)
    - **Build:** Effortless `?helper=<token>` link sharing & rotation with server-enforced `403` isolation from private pastoral care messages.
53. **Aspect #53 (9.7) — 1-Tap Printable A4 Church Certificates & Blackout-Safe Offline Draft Autosave** `[WAVE C — FLAGSHIP EXPANSION]`
    - **Repo / Files:** `openchurch-africa` (`src/lib/church-documents.ts`, `src/lib/pastor-studio.ts`)
    - **Build:** Museum-grade printable A4 Baptism, Child Dedication, Transfer, Volunteer, and Foldable Funeral sheets + `localStorage` draft autosave so zero typing is lost during power cuts.
54. **Aspect #54 (9.8) — Honest 1-Tap Google Maps 5-Star Review Booster & Brother-Pastor Gift Loop** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
    - **Repo / Files:** `openchurch-africa` (`src/lib/pastor-studio.ts`)
    - **Build:** Warm Sunday WhatsApp review invite link + 15-second peer church referral card.

---

## Segment 10 — Installable PWA, GDPR Art. 9 Privacy Fortress & Automated `8.5+` Quality Gates

*Goal: Lock in technical excellence, religious-data privacy protection, congregation safety, and automated regression checks so no future feature ever lowers UX below `8.5 / 10`.*

55. **Aspect #55 (10.1) — Installable Offline-First Pater Noster PWA** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
    - **Repo / Files:** `Pater-noster-app` (`public/manifest.webmanifest`, `public/sw.js`, `index.html`)
    - **Build:** Home-screen gold-globe icon set + lightweight Service Worker caching the app shell, `world-110m.json`, and all 82 prayer texts for instant 1-tap offline launch.
56. **Aspect #56 (10.2) — GDPR Article 9 Special-Category Privacy Sheet & Anonymous Counter Architecture** `[WAVE B — CORE WORLD-CLASS ELEVATION]`
    - **Repo / Files:** `Pater-noster-app` (`src/components/PrivacySheet.tsx`, `research/PN-11_app_store_privacy_religious_data.md`)
    - **Build:** Plain-English 1-screen Privacy & Zero-Tracking Pledge naming Cloudflare hosting and keeping prayer counts strictly device-local unless Nicolai approves an opt-in anonymous aggregate counter.
57. **Aspect #57 (10.3) — Persecution-Risk Congregation Safety Shield** `[WAVE A — URGENT 8.5+ UX RESCUE]`
    - **Repo / Files:** `openchurch-africa` (`src/lib/safety.ts`, `tests/worldwide-onboarding.test.ts`), `Pater-noster-app` (`src/lib/leads.ts`)
    - **Build:** Automated Tier-1 extreme-risk exclusion from public directories/claims, Tier-2 unindexed `noindex` draft defaults, and protected address redaction.
58. **Aspect #58 (10.4) — Automated `8.5+` Porsche CI & Live Browser Ship Gate** `[WAVE A — URGENT 8.5+ UX RESCUE]`
    - **Repo / Files:** `Pater-noster-app` (`src/**/*.test.ts`), `openchurch-africa` (`tests/**/*.test.ts`)
    - **Build:** Enforce `/favicon.ico` `200 OK`, `0px` horizontal overflow at `390×780` & `1440×900`, `≤ 45 KB` Modern / `≤ 4 KB` 0-JS Lite byte gates, full Vitest suites, Mobile Lighthouse Performance `≥ 90` + Accessibility `100`, and live `≥ 8.5 / 10` visual sign-off before every deploy.
