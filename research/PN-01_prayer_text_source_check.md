# PN-01 Source check of the prayer texts in the app (European languages)

Status: source-checked on 30 Dec 2026.

Prepared 30 December 2026 (CET) by ordinary web research on primary and official sources, for the Pater Noster app (pull request #1, branch `feat/nations-globe`, commit 2c0c2ce).

**Every prayer text is marked NEEDS NATIVE-SPEAKER AND RIGHTS REVIEW.** Nothing here marks a text as reviewed. Only Nicolai, or a native speaker he trusts, can do that. This guide compares the wording in `src/data/prayers.ts` with official church or Bible sources and records where it matches and where it differs. It does not propose replacement texts.

## Why this matters for the build

- The app says under each unreviewed text: "This is the text commonly prayed in churches that use {language}." If a text is a Bible wording rather than the wording prayed in church, or mixes two versions, that sentence is not accurate.
- `prayers.ts` has no source field. Builders cannot see where a text came from.
- The shared file `public/data/our-father.json` is published for OpenChurch church sites, so any wording problem spreads to those sites too.

## Method

For each language I looked for the official church page or the official Bible text, and compared it line by line with the app. "Matches" means the words are the same, ignoring punctuation and capital letters. Where I could not reach an official source today, the row says "not checked".

## Findings

| App id | App label | Source checked | Result | Source URL | Source date |
| --- | --- | --- | --- | --- | --- |
| en | Traditional English text, prayed across most churches | Church of England, "Versions of the Lord's Prayer", Traditional | Matches the traditional text, including the doxology | https://www.churchofengland.org/prayer-and-reflection/lords-prayer | accessed 30 Dec 2026 |
| la | The Latin Pater Noster of the Catholic Church | Latin Catechism of the Catholic Church, introduction to Part 4, Section 2 | Matches the liturgical wording in the Latin Catechism, apart from the spelling "quotidianum" (Catechism: "cotidianum") and capital letters. The Nova Vulgata has a different word for "daily" in Matthew 6:11 | https://www.vatican.va/archive/catechism_lt/p4s2_lt.htm and https://www.bibbiaedu.it/CEI2008/nt/Mt/6/?compareto=NOVAVULGATA | accessed 30 Dec 2026 |
| da | Fadervor as prayed in the Danish church | Folkekirken.dk Fadervor page, which gives the Alterbogen text and the 1992 Bible text | **Mixed.** The app opens "Fader vor"; the Alterbogen text opens "Fadervor" and the 1992 Bible opens "Vor Fader". The app then uses "Helliget blive", "led os ikke ind i fristelse" and "For dit er ..." as in the 1992 Bible, while the Alterbogen text reads "Helliget vorde", "led os ikke i fristelse" and "Thi dit er ..." | https://www.folkekirken.dk/tro/fadervor | accessed 30 Dec 2026 |
| fr | Shared French text used by Catholic and Protestant churches since 2017 | Diocese of Frejus-Toulon, quoting the French bishops' conference | Matches, including "ne nous laisse pas entrer en tentation", in use from 3 December 2017 | https://frejustoulon.fr/un-nouveau-notre-pere/ | accessed 30 Dec 2026 |
| it | Catholic text used in Italy since 2020 | Vatican News interview with Archbishop Bruno Forte; CEI 2008 Bible | Matches "non abbandonarci alla tentazione", in liturgical use from 29 November 2020 | https://www.vaticannews.va/it/chiesa/news/2020-01/padre-nostro-bruno-forte-nuova-versione-cei-uso-29-novembre.html and https://www.bibbiaedu.it/CEI2008/nt/Mt/6/?compareto=NOVAVULGATA | Jan 2020; accessed 30 Dec 2026 |
| nl | Shared Dutch text agreed by Catholic and Protestant churches in 2017 | Nationale Raad voor Liturgie | Partly differs. The Catholic text introduced at Advent 2016 reads "uw rijk kome" and "zoals ook wij vergeven aan onze schuldenaren"; the app has "Uw koninkrijk kome" and "vergeef ons onze schulden, zoals ook wij aan anderen hun schuld vergeven". The end of that forgiveness line matches the older wording quoted by the Diocese of Breda, although Breda quotes "onze schuld" rather than "onze schulden". Whether the app follows a Protestant text was not checked | https://rkliturgie.nl/kerkmuziek/onze-vader-beluister-en-oefen-de-nieuwe-vertaling and https://bisdombreda.nl/algemeen/vraag-en-antwoord-bij-het-nieuwe-onze-vader/ | accessed 30 Dec 2026; 30 Nov 2016 |
| sv | The traditional Swedish Fader vår | Church of Sweden, national page on the Lord's Prayer | The app is labelled as the traditional "Fader vår" and opens with those words. The Church of Sweden's page prints a different wording, "Vår Fader, du som är i himlen ...". That page does not show the traditional text, so it neither confirms nor contradicts the full Swedish text in the app | https://www.svenskakyrkan.se/kristentro/herrensbon | accessed 30 Dec 2026 |
| nb | Fadervår as prayed in the Church of Norway (2011 text) | Store norske leksikon, 2011/2024 and 1978/1985 translations | **Differs, needs a check against a Church of Norway source.** Opening "Vår Far i himmelen" is the 2011 form, but "La navnet ditt holdes hellig" and "dem som står i skyld til oss" do not match the 2011 translation shown there ("La navnet ditt helliges", "slik også vi tilgir våre skyldnere"). The 1978/1985 translation opens "Fader vår" and has "La ditt navn holdes hellig". Store norske leksikon is an encyclopaedia, and another church wording that matches the app may exist | https://snl.no/Faderv%C3%A5r | updated 21 Dec 2026 |
| fi | Isä meidän as prayed in the Finnish church | Evangelical Lutheran Church of Finland, plain-language page | Matches, except the forgiveness line word order: the church page has "anna meille meidän syntimme anteeksi", the app has "anna meille anteeksi meidän syntimme" | https://evl.fi/selkokieli/tietoa-uskosta/isa-meidan-rukous/ | accessed 30 Dec 2026 |
| pl | Ojcze nasz as prayed in Polish churches | Diocese of Zamosc-Lubaczow, citing the bishops' conference decision 26/386/2020 | **Differs.** The unified church text keeps "któryś jest w niebie"; the app has "który jesteś w niebie", which is the Biblia Tysiąclecia Bible wording | https://diecezja.zamojskolubaczowska.pl/modlitwy/ojcze-nasz and https://biblia.gosc.pl/rozdzial.php?id=249 | accessed 30 Dec 2026 |
| ro | Tatăl nostru as prayed in the Romanian Orthodox Church | OrthodoxWiki (Romanian), section "În cult" | Close but not identical: the liturgical text there opens "Carele ești" (app: "Care ești") and has "greșalele" (app: "greșelile"). It also gives a doxology naming the Trinity, which the app leaves out. OrthodoxWiki is a community wiki, so a church source is still needed | https://ro.orthodoxwiki.org/Tat%C4%83l_nostru | accessed 30 Dec 2026 |
| el | Original Greek of the Gospel (Matthew 6:9-13), Greek Orthodox Church | Greek New Testament editions listed by Bible Hub | Matches the standard critical text of Matthew 6:9-13. The doxology is not in the earliest manuscripts (see PN-06) | https://biblehub.com/text/matthew/6-9.htm | accessed 30 Dec 2026 |
| ru | Russian Bible text (Matthew 6:9-13) | Russian Synodal Translation, Matthew 6 | Matches, including the doxology | https://ebible.org/russyn/MAT06.htm | accessed 30 Dec 2026 |
| es-ES, es-419, de, pt, cs, hu, hr, uk | various | not checked today | Not checked | not found today | |

Non-European texts in the app (ar, sw, tl, id, vi, zh-Hans, zh-Hant, ko, ja) were not checked today.

## What the build can do with this

Suggestions, not decisions:

1. Add optional `source` (URL), `source_date`, `text_type` ("church service text" or "Bible text") and `rights` fields to each entry in `prayers.ts`, and export them in `our-father.json`.
2. For Danish, Norwegian, Polish and Dutch, ask the native-speaker reviewer which version the app should carry before launch. Do not change the wording automatically.
3. Where a text is a Bible wording, change the note under it so it does not say "commonly prayed in churches".
4. Twelve European countries still fall back to English: Albania, Bulgaria, Estonia, Iceland, Kosovo, Latvia, Lithuania, Montenegro, North Macedonia, Serbia, Slovakia and Slovenia. Topics PN-04 and PN-07 cover these.

## Reliability

Medium to high for the rows marked checked: each comparison was made against the page named. Low for Romanian, where the only source reached was a wiki. The Danish 2026 trial translation mentioned on Folkekirken.dk is not in use and is not relevant to the app.
