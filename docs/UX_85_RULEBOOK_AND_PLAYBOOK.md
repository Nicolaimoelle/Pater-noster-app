# 8.5+ Rating UX Rulebook & Playbook — Pater Noster & OpenChurch Worldwide

**Standard:** Porsche / Bang & Olufsen / Play Brand Architectural Restraint — *fewer things on screen at once, each crafted to feel calm, tactile, reverent, and effortless on a `390×780` phone.*

**Hard Ship Gate:** Every page and flow must be verified in a real browser at **`390×780` (mobile-first)** and **`1440×900` (desktop)** and score **overall ≥ 8.5 / 10** with **no single dimension below 8.0 / 10**.

---

## 1. The 10 Non-Negotiable UX Laws

1. **One Primary Intent Per Screen ("One Signature Wow, Quiet Space Around It"):**
   - Separate **Pray** (sacred, quiet), **Learn** (step-by-step practice), and **For Churches** (free websites directory) into distinct, calm views/drawers. Never bolt a 25-row church directory onto a contemplative prayer card.
2. **Sacred Reverence Before Controls (`PN-31` Anti-Clutter Law):**
   - Zero commercial pills, dashboard counters, or always-open recorder boxes between the visitor and the prayer. First-glance hierarchy: **Nation Name → `Listen` + Prayer Lines → `Amen`**.
3. **Strict `390×780` First-Viewport Budget:**
   - Sticky top header MUST be a **single row `≤ 60px` tall** (`flex-wrap: nowrap`) on a `390px` phone. No input or primary card may sit sliced across the `780px` fold edge.
4. **Solid Opaque Sticky Bars & Safe Scroll Margins:**
   - Sticky headers and mobile bottom docks MUST use **100% opaque surface fills** with crisp hairline borders (`z-index ≥ 40`) so scrolling text never bleeds behind brand titles or buttons.
5. **Controls Live Next to What They Control (Progressive Disclosure):**
   - Reading toggles (`English`, `Guide`) sit as compact inline pills **directly above Line 1** of the prayer. Rare contributor tools (`Contribute your own human voice`, `Learn in another language`) collapse into quiet 1-line disclosures until tapped.
6. **Clean State & Scroll Reset on Navigation:**
   - Choosing a nation on mobile (`< 960px`) opens a top-aligned **Nation Sanctuary View** (`scrollTo(0, 0)`) with an immediate `← World globe` return pill — never stranding scroll depth across `#DK` → `#GR` → `#NG`.
7. **Bang & Olufsen / Porsche Visual Restraint (Zero Placeholders, Zero Clichés):**
   - Banned: `border: dashed` empty photo slots on public pages, pulsing biscuit badges stacked above `<h1>`, raw emojis on architectural pages, `opacity: 0` scroll-hiding, and internal `/admin` links on public hero banners.
8. **Responsive CSS Cascade Discipline:**
   - Responsive collapse `@media` rules always win last (never overridden by appended module grids). Every tab strip, language rail, and placeholder fits cleanly at `390px` without awkward multi-line wrapping or mid-word truncation.
9. **Verified Data & Prayer Integrity (Zero Slop, Zero Fabrication):**
   - Preserve `needs-review` honesty; never invent or machine-translate prayer texts; never overwrite real `human` recordings; keep sound muted until `Listen` is tapped. Filter public church lead shards strictly to verified deduplicated Christian places of worship (zero secular businesses, zero cemeteries, zero thrift shops, zero raw phone numbers, zero Tier-1 persecution-risk countries).
10. **Hard Performance & Accessibility Floor:**
    - Interactive `< 1.5s`, Mobile Lighthouse Performance `≥ 90`, Accessibility `100`, `CLS < 0.05`, `0px` horizontal overflow at `390×780` and `1440×900`, `≥ 44px` touch targets, `150–280ms` eased transitions, `prefers-reduced-motion: reduce` honoured, and zero console/network `404` errors.

---

## 2. Pater Noster Screen Playbook

- **Home (`/`):** Single-row `56px` solid `--night-0` header (`Pater Noster` + quiet prayer count + `For churches` drawer trigger). Headline, responsive 2D canvas globe, 1-row legend, and `Find a nation` search input all fit cleanly inside `390×780`, followed by the beginner welcome card.
- **Nation Prayer Sanctuary (`/#DK`, `/#NG`, `/#GR`):**
  - Mobile (`< 960px`): Focused top-aligned sanctuary view (`scrollTo(0, 0)`) with `← World globe` + quick `Change nation` toggle. Desktop (`≥ 960px`): Sticky globe on left, sanctuary panel on right.
  - Horizontal scroll pill rail for multi-language nations (`#NG`, `#IN`, `#ZA`).
  - 1-row toolbar directly above Line 1: `Pray` | `Learn` segmented switch + inline `English` / `Guide` toggles.
  - Petitions → `Listen` + `Amen — I prayed it` → quiet 1-line `Record your own human voice` disclosure → honest review note → quiet 1-line footer link to open the `For churches` free website drawer for that country.
- **`Learn` Coach:** Single-row `1 · Echo` | `2 · Recall` | `3 · Speak` tabs (`0` wrapping at `390px`), focused task area, ElevenLabs `scribe_v3` spoken/sung completeness check, and a clean disclosure for multi-language pathways with uniform 1-line cards.
- **Dedicated `For Churches` Drawer:** Accessible modal sheet (`role="dialog"`, `Esc` close) with country picker, non-truncating `"Search church or town…"` input, purified verified church directory, and 1-tap `Get free website →` handoff to OpenChurch `/new`.

---

## 3. 8-Dimension `8.5 / 10` Ship-Gate Checklist

1. **First-3-Second Calm & Fold (`390×780`)** — single-row header, zero sliced inputs.
2. **Intent Separation & IA** — Pray, Learn, and For Churches cleanly separated.
3. **Opaque Chrome & Overlap Safety** — zero text bleed-through or dock occlusion.
4. **Typography & Baseline Rhythm** — zero wrapped tab labels or clipped placeholders.
5. **Progressive Disclosure** — toggles right above target lines; rare tools tucked neatly.
6. **Visual Dignity** — zero dashed boxes, zero biscuit-pill duplicates, zero blank scroll-hiding.
7. **Data & Liturgical Purity** — verified texts/audio + 100% real deduplicated churches.
8. **Technical & Responsive Craft** — `0px` horizontal overflow, `0` console/404 errors, A11y `100`.
