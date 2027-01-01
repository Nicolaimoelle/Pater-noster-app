# PN-34: Accessibility for prayer apps

Status: source-checked on 30 Dec 2026.

**Every prayer text is marked NEEDS NATIVE-SPEAKER AND RIGHTS REVIEW.** Nothing here marks a text as reviewed.

Build question: Accessibility for prayer apps

## Confirmed or corrected claims

- Confirmed: WCAG 2.2 SC 1.4.3 (Level AA) requires a contrast ratio of at least 4.5:1 for normal text and 3:1 for large-scale text, and SC 1.4.11 (Level AA) requires at least 3:1 for non-text user interface components and graphical objects. | https://www.w3.org/TR/WCAG22/
- Confirmed: WCAG 2.2 SC 1.4.4 (Level AA) requires text to be resizable up to 200% without assistive technology and without loss of content or functionality, and SC 1.4.5 (Level AA) requires using text rather than images of text where achievable. | https://www.w3.org/TR/WCAG22/
- Confirmed: WCAG 2.2 SC 2.1.1 (Level A) requires all functionality to be operable through a keyboard interface without requiring specific timings for individual keystrokes, except where the underlying function depends on the path of the user's movement. | https://www.w3.org/TR/WCAG22/
- Confirmed: New in WCAG 2.2, SC 2.4.11 Focus Not Obscured (Minimum) (AA) ensures a keyboard-focused item is at least partially visible, SC 2.4.12 (AAA) requires it to be fully visible, and SC 2.4.13 Focus Appearance (AAA) requires a focus indicator of sufficient size and contrast. | https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/
- Confirmed: WCAG 2.2 adds Dragging Movements (2.5.7, AA), requiring a simple pointer alternative for dragging actions, and Target Size (Minimum) (2.5.8, AA), requiring targets to meet a minimum size or spacing. | https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/
- Confirmed: WCAG 2.2 SC 2.2.2 (Level A) requires a mechanism for the user to pause, stop, or hide moving, blinking, or scrolling content that starts automatically, lasts more than five seconds, and is presented in parallel with other content. | https://www.w3.org/TR/WCAG22/
- Confirmed: WCAG 2.2 SC 1.4.2 (Level A) requires a mechanism to pause or stop audio or control its volume independently if it plays automatically for more than 3 seconds, and SC 1.4.7 (Level AAA) covers low or no background audio for prerecorded speech. | https://www.w3.org/TR/WCAG22/
- Confirmed: W3C WAI's Making Audio and Video Media Accessible resource provides guidance on transcripts, captions/subtitles, audio descriptions, and accessible media players. | https://www.w3.org/WAI/media/av/
- Confirmed: WCAG 2.2 includes SC 3.1.1 Language of Page (Level A) and SC 3.1.2 Language of Parts (Level AA), requiring that the default human language of each web page and the human language of passages or phrases can be programmatically determined. | https://www.w3.org/TR/WCAG22/

## Unconfirmed claims

These claims were not confirmed and must not be used as facts.

- Unconfirmed: Apple's Accessibility guidelines recommend WCAG Level AA contrast (4.5:1 up to 17 pt; 3:1 at 18 pt or bold), Dynamic Type or 200% text enlargement, system-defined colours, and checking both Light and Dark Mode.
- Unconfirmed: Apple's guidelines instruct apps to respect the Reduce Motion setting by reducing automatic or repetitive animations (zooming, scaling, peripheral motion), replacing x/y/z-axis transitions with fades, and avoiding depth animations in z-axis layers.
- Unconfirmed: Apple advises against autoplaying audio or video without discoverable start/stop controls and recommends supporting global autoplay opt-outs, VoiceOver, and Assistive Access.
