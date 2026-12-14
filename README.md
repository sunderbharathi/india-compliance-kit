# india-compliance-kit

Small offline checks for Indian affiliate publishers. Node 20+, zero dependencies.

**This is not legal advice.** A clean run does not mean you are compliant.

Not affiliated with or endorsed by Amazon, ASCI, Google or any government. Trademarks belong to their owners. Amazon rules are contract terms, not law.

```
git clone https://github.com/sunderbharathi/india-compliance-kit
cd india-compliance-kit
node bin/ick.js
```

| Command | What it does |
|---|---|
| `disclosure <file\|dir>` | HTML/markdown: disclosure present and before the first Amazon.in link, `tag=`, `rel="sponsored"` (`nofollow` alone is a warning) |
| `trackers <dir>` | Scans built HTML for trackers, cookie/storage writes and forms; drafts a data map (JSON) |
| `pii <file\|dir>` | Finds Aadhaar (Verhoeff check), PAN and Indian mobile numbers; prints them masked |
| `requests add\|close\|list` | Data-request log with due dates in a local JSON file |
| `reconcile <clicks.csv> <orders.csv>` | Matches clicks to orders by a shared column |
| `rules` | Lists the rule pack and its sources |

Exit codes: `0` ok, `1` errors or identifiers found, `2` bad input.

## Demo

Real output from the synthetic files in `examples/`:

```
$ node bin/ick.js disclosure examples/site/bad.html
examples/site/bad.html: 1 Amazon link(s), 2 finding(s)
  ERROR ASCI-DISCLOSURE-UPFRONT line 4: Disclosure appears after the first Amazon link
  ERROR GOOGLE-REL-SPONSORED line 4: Link lacks rel="sponsored": https://www.amazon.in/dp/B000000000?tag=example-21
$ node bin/ick.js pii examples/notes.txt
examples/notes.txt:2 aadhaar XXXXXXXX2346
examples/notes.txt:2 pan XXXXXXXX4F
examples/notes.txt:2 mobile XXXXXXXX99
3 possible identifier(s)
$ node bin/ick.js requests add --type access --ref DEMO-1 --days 30 --received 2026-12-14 --log demo.json
#1 access DEMO-1: due 2027-01-13
$ node bin/ick.js reconcile examples/clicks.csv examples/orders.csv
┌─────────┬──────────────┬────────┬────────┬────────────┬─────────────────────┐
│ (index) │ asin         │ clicks │ orders │ conversion │ note                │
├─────────┼──────────────┼────────┼────────┼────────────┼─────────────────────┤
│ 0       │ 'B000000000' │ 120    │ 6      │ '5.0%'     │ ''                  │
│ 1       │ 'B000000001' │ 40     │ 0      │ '0.0%'     │ 'clicks, no orders' │
└─────────┴──────────────┴────────┴────────┴────────────┴─────────────────────┘
```

## Rule pack

`rules/in.json` is versioned by date. Each verified rule has an official URL, the date it was read and a short quote. Sources: ASCI influencer advertising guidelines, Amazon Associates India operating agreement and participation requirements, Google Search Central (for `rel`), and the Gazette text of the DPDP Rules 2025 (meity.gov.in, G.S.R. 846(E)). The DPDP Act 2023 text was **not checked**.

- ASCI's guidelines are a self-regulatory code for influencers, not law; applying them to affiliate sites is our reading. Whether the version cited is the latest is unknown.
- Amazon rules are contract terms, not law.
- DPDP notice, breach and grievance rules are not yet in force: Rules 3 and 5 to 16 start 18 months after 13 Nov 2025 (about May 2027), under Rule 1(4). The notice rule applies to consent-based processing.

## Request deadlines

`--days` is required; the tool assumes no legal deadline. Rule 14(3) sets a period of not more than ninety days for grievance redressal (rule `DPDP-GRIEVANCE-90D`, not yet in force). It is not a deadline for access, correction or erasure requests.

## Limits

- Only `amazon.in`, `amzn.in` and `amzn.to` links are recognised. Short links cannot be checked for a tag.
- Disclosure detection is English phrase matching. It cannot judge visibility (CSS, font size, collapsed boxes) or meaning.
- Put the disclosure in the page or file being checked; text added by a theme or script is not seen in source files.
- Markdown links cannot carry `rel`, so check the built HTML. Reference-style and code-block handling is basic.
- The tracker scan reads static HTML only: nothing injected at run time (for example by a tag manager), and no actual cookies.
- The identifier finder has false positives and negatives. PAN is checked by shape only, and formats split across lines are missed. It reads text files, not PDFs or images.
- `reconcile` reads plain comma-separated files. It does not know Amazon's report layout: rename columns or use `--key`, `--clicks-col`, `--orders-col`. It is a comparison, not attribution.
- The request log is a plain file with no access control. Use ticket references, not personal data.
- Rules change. Check each source before relying on it.

## Development

`node --test`. See [CONTRIBUTING.md](CONTRIBUTING.md). MIT licence.
