# PN-11 App store rules and privacy for religious data

Status: source-checked on 30 Dec 2026.

**Every prayer text still NEEDS NATIVE-SPEAKER AND RIGHTS REVIEW.** Nothing in this guide marks a text as reviewed.

Prepared 30 December 2026 (CET). **FOR LEGAL REVIEW.**

## The build question

The app has no accounts and no server, and keeps the prayer count only on the device. What must be in place before it goes to the App Store or Google Play, or is hosted as a web app, especially if a shared worldwide counter or parish features are added later?

## Findings

| Point | What the source says | Source URL | Source date |
| --- | --- | --- | --- |
| Religion is special-category data | GDPR Article 9 prohibits processing of personal data revealing religious or philosophical beliefs, unless an exception applies, such as explicit consent | https://gdpr-info.eu/art-9-gdpr/ | accessed 30 Dec 2026 |
| Apple: privacy policy | All apps must link to a privacy policy in App Store Connect and inside the app; it must say what data is collected, how, and all uses, and explain retention and deletion | https://developer.apple.com/app-store/review/guidelines/ | accessed 30 Dec 2026 |
| Apple: privacy labels | Developers must describe the app's privacy practices, including third-party partners, in App Store Connect | https://developer.apple.com/app-store/app-privacy-details/ | accessed 30 Dec 2026 |
| Google Play: user data | Apps must disclose access, collection, use and sharing of user data, and comply with privacy laws where they are offered, including the EU | https://support.google.com/googleplay/android-developer/answer/10144311 | accessed 30 Dec 2026 |

Not checked today: whether Apple or Google treat a web app installed from the browser differently, and the rules for apps aimed at children.

## What this means for the build

Suggestions:

1. Today the prayer count stays in localStorage on the phone. Data that never leaves the device is the lowest-risk design. Say so plainly in a short privacy note.
2. The browser's speech voices are used for Listen. Check whether any browser sends speech text to an online service; not checked today.
3. A shared worldwide or per-church counter, accounts, analytics or prayer requests would change this. A record that links a person to prayer activity can reveal religion, which is special-category data. That needs Nicolai's decision and legal review before it is built.
4. Hosting: the pull request says the app is not deployed yet. Any host keeps server logs, which can include IP addresses. Name the host in the privacy note.

## Needs Nicolai

- Where to host the app.
- Whether a shared counter is wanted later.
- Who does the legal review.

## Reliability

High for the quoted rules. How they apply to this app is for legal review.
