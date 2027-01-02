# PN-34: Accessibility for prayer apps

Status: source-checked on 2 Jan 2027.

**Every prayer text is marked NEEDS NATIVE-SPEAKER AND RIGHTS REVIEW.** Nothing here marks a text as reviewed.

Build question: Accessibility for prayer apps

## Confirmed or corrected claims

- Confirmed: WCAG 2.2 SC 1.4.3 (Level AA) requires a contrast ratio of at least 4.5:1 for normal text and 3:1 for large-scale text, and SC 1.4.11 (Level AA) requires at least 3:1 for non-text user interface components and graphical objects. | https://www.w3.org/TR/WCAG22/ and https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html
- Confirmed: WCAG 2.2 SC 1.4.4 (Level AA) requires text to be resizable up to 200% without assistive technology and without loss of content or functionality, and SC 1.4.5 (Level AA) requires using real text rather than images of text where achievable. | https://www.w3.org/TR/WCAG22/
- Confirmed: Apple's Accessibility guidelines use WCAG Level AA contrast values as guidance (4.5:1 up to 17 pt; 3:1 at 18 pt or bold), recommend supporting Dynamic Type or at least 200% text enlargement (140% on watchOS) and system-defined colours, and advise checking minimum contrast in both Light and Dark Mode. | https://developer.apple.com/design/human-interface-guidelines/accessibility
- Confirmed: WCAG 2.2 SC 2.1.1 (Level A) requires all functionality to be operable through a keyboard interface without requiring specific timings for individual keystrokes, except where the underlying function requires path-dependent movement. | https://www.w3.org/TR/WCAG22/ and https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html
- Confirmed: New in WCAG 2.2, SC 2.4.11 Focus Not Obscured (Minimum) (AA) ensures a keyboard-focused item is not entirely hidden by author-created content, SC 2.4.12 (AAA) requires it to be fully visible, and SC 2.4.13 Focus Appearance (AAA) requires a focus indicator at least as large as a 2 CSS pixel perimeter with at least 3:1 contrast. | https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/
- Confirmed: WCAG 2.2 adds Dragging Movements (2.5.7, AA), requiring a single-pointer alternative without dragging unless essential, and Target Size (Minimum) (2.5.8, AA), requiring pointer targets of at least 24 by 24 CSS pixels or sufficient spacing. | https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/
- Confirmed: WCAG 2.2 SC 2.2.2 (Level A) requires a mechanism for the user to pause, stop, or hide moving, blinking, or scrolling content that starts automatically, lasts more than five seconds, and is presented in parallel with other content. | https://www.w3.org/TR/WCAG22/ and https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html
- Confirmed: Apple's guidelines instruct apps to respect the Reduce Motion setting by reducing automatic or repetitive animations (including zooming, scaling, and peripheral motion), avoiding depth animations in z-axis layers, and replacing x-, y-, and z-axis transitions with fades. | https://developer.apple.com/design/human-interface-guidelines/accessibility
- Confirmed: WCAG 2.2 SC 1.4.2 (Level A) requires a mechanism to pause or stop audio or control its volume independently if it plays automatically for more than 3 seconds, and SC 1.4.7 (Level AAA) covers no or low (at least 20 dB lower) background audio for prerecorded foreground speech. | https://www.w3.org/TR/WCAG22/ and https://www.w3.org/WAI/WCAG22/Understanding/low-or-no-background-audio.html
- Confirmed: W3C WAI's Making Audio and Video Media Accessible resource recommends providing transcripts (ideally descriptive transcripts), captions/subtitles, audio descriptions, and an accessible media player such as one with an interactive transcript. | https://www.w3.org/WAI/media/av/
- Confirmed: Apple advises against autoplaying audio or video without discoverable start/stop controls and recommends supporting global autoplay opt-outs, VoiceOver, and Assistive Access. | https://developer.apple.com/design/human-interface-guidelines/accessibility
- Confirmed: WCAG 2.2 includes SC 3.1.1 Language of Page (Level A) and SC 3.1.2 Language of Parts (Level AA), requiring that the default human language of each web page and the human language of passages or phrases can be programmatically determined (using mechanisms such as the HTML `lang` attribute). | https://www.w3.org/TR/WCAG22/ and https://www.w3.org/WAI/WCAG22/Understanding/language-of-page.html and https://www.w3.org/WAI/WCAG22/Understanding/language-of-parts.html
- Confirmed: Apple documents Accessibility Nutrition Labels in App Store Connect for communicating app accessibility on the App Store, and WCAG 2.2 recommends adopting WCAG 2.2 as a conformance target for web accessibility policies and regulation; legal applicability is for legal review. Legal point: needs a lawyer's review. | https://developer.apple.com/design/human-interface-guidelines/accessibility and https://www.w3.org/TR/WCAG22/

## Not confirmed

These claims were not confirmed from the cited sources and must not be used as facts.

- Not confirmed: Screen-reader rules specific to an interactive 3D or SVG globe (not found in the cited W3C and Apple sources).
- Not confirmed: Claim that regional digital accessibility laws specifically require WCAG 2.2 Level AA conformance (not established by the cited W3C and Apple pages; legal applicability is for legal review).
