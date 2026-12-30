@AGENTS.md

# Paternoster

## Goal

A simple app for listening to and praying the Our Father (the Lord's Prayer). The long-term hope is one billion Our Father prayers played or recited, including by people who do not usually pray it.

## Easy for beginners

This app must be easy for complete beginners and not esoteric. Use plain everyday language. If you use a spiritual term, explain it simply in the same sentence or the next one. Give a clear first step and gentle onboarding. Avoid jargon, insider language and anything that assumes prior knowledge.

## Quality bar (Porsche standard)

Every build's definition of done includes the Porsche standard — the same premium quality bar as Play Brand, written in full in `GAME_RULES.md` section 10 of the minigames4u repo: https://github.com/Nicolaimoelle/minigames4u/blob/main/GAME_RULES.md

This product should feel like a new brand at Porsche quality: fewer features, each one polished, rather than many rough extras. A change that adds a feature must not lower these scores:

- Interactive in under 2 seconds on a mid-range phone
- Lighthouse mobile Performance ≥ 85 on core pages
- Animations hold 60fps in normal use; respect `prefers-reduced-motion` with a still, clear alternative
- Cumulative Layout Shift under 0.1
- One signature wow moment per surface, with quiet space around it (easing, and sound or haptics where the device supports them; sound stays muted by default, with a clearly labelled toggle)
- Spacing, type, radius and shadows come from shared design tokens; no one-off values
- Interactive elements have hover and press states; transitions are 150–300ms with easing
- Zero console errors on a normal pass
- Looks and works at 390×780 and on desktop
- Accessibility: aim for Lighthouse 100 on pages the PR touches
- Do not add a feature that would lower those scores. Prefer polishing the core over adding extras.

Also follow the visual brief in minigames4u's `docs/VISUAL_TRENDS.md`: https://github.com/Nicolaimoelle/minigames4u/blob/main/docs/VISUAL_TRENDS.md

Short summary: aim for award-level 3D, cinematic light and premium motion (smooth film-like cuts, glass panels, products you can turn, kinetic headlines), but stay fast on a mid-range phone. Prefer CSS and the browser's own APIs; load any 3D or WebGL lazily and never on the default critical path. Honour `prefers-reduced-motion`. No paid visual services or licensed typefaces. New visual work stays behind a flag that is off by default.

## Nicolai's rules

- Every PR description starts with 3 plain, non-technical lines: (1) what changed, as he will see it on his phone; (2) how to test it, including the exact path or URL to open; (3) any risk, or anything that still needs his decision. Technical details go below those three lines.
- Keep going on safe plans. If a task is unclear but your best plan touches no secrets, payments, emails, auth, database schema or saved data, do not stop to ask. Pick the safest sensible option, state the choice and why in the PR, and build it. Only stop and ask when the plan would touch one of those protected areas.
- Never delete files. Rename them SUPERSEDED, or archive only with Nicolai's OK.
- No paid services without Nicolai's OK (no paid APIs, fonts, stock, background removal, hosting add-ons, or similar).

- Google Drive and personal data: builders (Claude, Grok, Gemini, OpenRouter/OpenCode) must not access Google Drive or personal data. The default is no Drive access. If a task ever needs a Drive file, use only this project's own subfolder under the "Jarvis setup" work folder (for this repo: "7.3-Paternoster app"), never the whole Drive, never private files, and never another project's folder. Do not force-push or delete the `main` branch.
