# Paternoster — Wave 5 Autopilot Inbox Job Pack

Ready-to-drop inbox manifest for the Manager Bot on `/workspace/playbrand-autopilot`.

## Quick install on the Autopilot host

Copy `paternoster-wave5-jobs.json` into the Paternoster pending inbox:

```bash
cp autopilot/paternoster-wave5-jobs.json \
  /workspace/playbrand-autopilot/project-inboxes/paternoster/pending/paternoster-wave5-jobs.json
```

## Pool governance respected by this pack

- **Eligible pools only:** `[1, 2, 3, 5, 6, 10, "suno", "archive"]`
- **Strictly excluded / locked pools:**
  - **Pool 4:** LOCKED (monthly AI credits reserved)
  - **Pool 7:** LOCKED (metered GCP / Gemini API strictly off — never call `$GEMINI_API_KEY2` or paid cloud APIs)
  - **Pool 9:** PAUSED (Claude pool paused)
- **Google Drive & privacy:** Default is **no Google Drive access** and zero personal data scraping. All church contact enrichment (Pool 10) is restricted to public institutional parish directories with mandatory `source_url` provenance.
- **Prayer integrity:** Zero machine-translated prayer texts and zero automated flips from `review: "needs-review"` to `"reviewed"`.

## Jobs included (6)

| Job ID | Pool | Approval Gate | Purpose |
| :--- | :--- | :--- | :--- |
| `paternoster-w5-pool5-church-language-join` | **Pool 5** (Colab Pro+ 51 GB) | Auto-eligible | Deduplicate Track A (Overture ~240 countries) + Track B (Geofabrik OSM) no-website churches, join with live `our-father.json`, rank Wave 3 language gaps, and emit D1 seed shards with `?church=<slug>#<A2>` deep links. |
| `paternoster-w5-pool5-audio-qc-alignment` | **Pool 5** (Colab Pro+ 51 GB) | Auto-eligible | Check `-16 LUFS` broadcast loudness, head/tail silence bounds, and forced-alignment timestamp drift (`<= 180 ms`) across generated `public/audio/*.mp3` recordings. |
| `paternoster-w5-pool2-liturgical-review-packets` | **Pool 2** (NotebookLM Ultra) | Auto-eligible (**0 new notebooks**) | Reuse the existing Paternoster notebook to produce 1-page printable native-speaker & pastor verification sheets for every `needs-review` prayer language. |
| `paternoster-w5-pool3-sanctuary-hero-plates` | **Pool 3** (Gemini Ultra App) | Auto-eligible | Generate 12 regional architectural sanctuary plates (`warm-daylight` + `evening-candlelight`), WebP `<= 70 KB`, zero text/watermarks, for churches without OSM photos. |
| `paternoster-w5-pool10-church-contact-enrichment` | **Pool 10** (SuperGrok Web) | Auto-eligible | Enrich top no-website church leads with verified public parish phone/WhatsApp, denomination, and service times from official public directories (`source_url` required). |
| `paternoster-w5-suno-contemplative-ambient-stems` | **Suno Pro** (`"suno"`) | **Approval-gated** (Nicolai sign-off) | 3 soft, loopable instrumental reflection stems (`acoustic-dawn`, `warm-harmonium`, `cathedral-strings`) at `-26 LUFS`, muted by default and `0 bytes` on page load. |
