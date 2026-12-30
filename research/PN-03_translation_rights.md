# PN-03 Translation rights for the prayer texts in the app

Status: source-checked on 30 Dec 2026.

Prepared 30 December 2026 (CET) by ordinary web research. **FOR RIGHTS REVIEW. This is not legal advice.** Every text stays NEEDS NATIVE-SPEAKER AND RIGHTS REVIEW.

## The build question

Which of the texts in `src/data/prayers.ts` can the app, and the shared `our-father.json` used by OpenChurch church sites, publish without permission, and which need a licence or a check with the rights holder?

## Findings

| Point | What the source says | Source URL | Source date |
| --- | --- | --- | --- |
| Danish Bible text is owned | The Danish Bible Society holds the rights to the 1992 authorised translation and to Bibelen 2020 | https://www.bibelselskabet.dk/om-bibelselskabet-menu/copyright-brug-af-bibeltekst-i-trykte-og-digitale-udgivelser | accessed 30 Dec 2026 |
| Danish Fadervor is treated as a liturgical text | The Society lists Fadervor among liturgical texts that may be used free of charge, on condition that a two-year licence agreement is signed, the Society is credited, and the text is part of a larger work and at most 20 per cent of it. Websites must link to bibelen.dk | same page | accessed 30 Dec 2026 |
| Danish quotation right | Short quotations are allowed free under "god citatskik", with credit to the rights holder | same page | accessed 30 Dec 2026 |
| Church of England rights | Rights in the Book of Common Prayer are vested in the Crown and administered by Cambridge University Press; permission for single use is not required for extracts of up to 500 words | https://www.churchofengland.org/sites/default/files/2026-09/a-brief-guide-to-liturgical-copyright-4th-ed-2024_4.pdf | fourth edition, 2024 |
| Church of England website | The Church of England pages carry "© The Archbishops' Council of the Church of England. All rights reserved." The traditional text itself is old; the copyright notice covers the website | https://www.churchofengland.org/prayer-and-reflection/lords-prayer | accessed 30 Dec 2026 |
| Contemporary English text | The ELLC contemporary Lord's Prayer page carries "All Rights Reserved" | https://www.englishtexts.org/the-lords-prayer | accessed 30 Dec 2026 |
| Catholic English texts | ICEL says publications for sale that contain ICEL translations are subject to a royalty or flat fee, including electronic media; permission requests go to the ICEL Secretariat | https://www.icelweb.org/copyright.htm | accessed 30 Dec 2026 |
| US Catholic texts online | The US bishops' conference says permission is typically not granted to post liturgical texts online, apart from livestreams and its readings feed | https://www.usccb.org/committees/divine-worship/policies/copyright-permissions-requirements | excerpt dated July-August 2021 |
| German Bible texts | The German Bible Society allows extracts in free publications of churches that belong to the ACK, and single verses on social media, with a copyright notice; other uses need a licence | https://www.die-bibel.de/lizenzen | accessed 30 Dec 2026 |
| Greek and Latin | The Greek text of Matthew and the Latin Vulgate are ancient texts. Modern critical editions can carry editorial rights, so name the edition used | not checked for edition rights today | |

Not found today: rights terms for the French 2017 text (AELF), the Italian 2020 text (CEI), the Dutch text, the Spanish texts, the Nordic texts other than Danish, and the Slavic and Orthodox texts.

## What this means for the build

Suggestions:

1. Treat every modern translation as possibly protected until the rights holder or a reviewer says otherwise. Old wording is not the same as free wording.
2. Record a `rights` value per text: "public domain", "permission needed", "licence signed", or "unknown". Today every text would be "unknown" except where this table gives a lead.
3. Keep a short source and credit line per language, ready to show if a licence asks for it.
4. Because `our-father.json` is reused by church sites, settle rights before those sites copy it.

## Needs Nicolai

- Whether to ask the Danish Bible Society about the free two-year licence for Fadervor. That is a contact with an outside organisation, so it waits for his yes.
- Who does the rights review.

## Reliability

High for the Danish, Church of England, ELLC, ICEL and USCCB points, which come from the rights holders' own pages. The application of those terms to an app is a question for a rights reviewer.
