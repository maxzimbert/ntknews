# Analytics: what NTK measures, and how to ask

**Status: approved by the editor 2026-12-15; built in T-0146 (PR #142), merged
2026-12-15; the landing page carries the GA tag in production.** BigQuery linked 2026-12-16. The answers that shaped it are in `docs/decisions.md`
under "Analytics measures completion, retention and engagement".

GA4 property `G-M7RXKXK3L7`. GA exports raw events to BigQuery every day, and
Claude reads them there through the BigQuery connector. GA's own UI is for a quick
look; questions get asked in BigQuery.

---

## The three questions

| Question | Measured as | Built from |
|---|---|---|
| **Completion.** Do readers finish? | Share of `edition_start` that reach `edition_complete`, for the same reader and edition. Also: how far the rest get (`stories_read` / `stories_total`). | `edition_start`, `story_read`, `edition_complete` |
| **Retention.** Do they come back for another edition? | Share of readers who complete an edition and then open another **within 7 days**. Weekly, not daily: the design assumes the reader did not read yesterday, so a daily streak is the wrong measure. | GA's anonymous browser ID (`user_pseudo_id`), `edition_start.editions_before`, `days_since_last` |
| **Engagement.** Within an edition, how deep do they go? | Sections opened per story read, Lies revealed, Backstory opened, sources followed, listens, shares. Each reported per story, using `story_key`, never per position. | the engagement events below |

**Anti-metric, reported but never a goal: sessions per day.** It shows up in the
reports labelled as an anti-metric. If it rises, the thing readers were avoiding
has been rebuilt.

## Sent with every event

| Param | Example | Why |
|---|---|---|
| `edition_date` | `2026-12-10` | Today's position 3 is a different story from yesterday's |
| `surface` | `today` · `digest` · `story` · `backstory` · `profile` · `landing` · `backstory_page` | Where it happened |
| `story_key` | `610d70e0ba5a3c37` | Stable story ID from `edition.json`. Present whenever a story is in play |
| `story_position` | `3` | Kept, because position effects are worth knowing |
| `story_headline` | first 100 chars | So a report is readable without a lookup |

Readers are anonymous: no accounts, no user ID, and the name stored for alerts is
never sent. Editor and fixture traffic is excluded: `?inspect=` already is, and
visiting `?ntk_internal=1` once marks a browser as `traffic_type=internal` for good.
GA's Internal traffic filter has been Active since 2026-12-16. The editor's desktop Chrome
and iPhone Safari are marked; the iPhone home-screen app is not, so visits through it count
as a reader's. Standing queries exclude `traffic_type=internal` themselves as well.

## Events

Names already sending data are **kept**, so the history stays comparable. *New* marks an addition.

**Completion funnel**
- `edition_start` *(new)*: the first story of an edition opened. Carries `stories_total`, `editions_before` and `days_since_last` from the browser's own record, which is how retention works without accounts
- `story_open`: card opened (exists; gains the common params)
- `story_read` *(new)*: the story counts toward "n of N read". This is the progress bar's own rule, not a guess
- `edition_complete` *(rename of `digest_complete`; both are sent for 30 days, then the old one stops)*
- `moment_viewed`, `moment_tapped`: the closing card (exists)

**Engagement**
- `section_open` with `section` = truths / probabilities / possibilities / lies (exists)
- `lies_revealed`, `story_listen`, `scroll_depth` 25/50/90 (exist)
- `backstory_click` → `backstory_page` → `backstory_beat_chip` (exist; gain `story_key`)
- `outbound_click` with `from` and `link_domain` *(domain added)*
- `story_share` → `story_shared`, `backstory_share` → `backstory_shared`: the attempt, then the share that went through (exist)

**Retention hooks**
- `alert_ask_shown` / `alert_ask_yes` / `alert_ask_no` / `alert_permission` / `alert_open` (exist)
- `subscribe_click` (exists)

**Every other click: `ui_click`** *(new)*. One listener covers every button and
link that has no event of its own, and sends `control` in words:
`control = "profile · morning alert · turn off"`. Each control gets a
`data-track` label in the markup. A click with no label still sends, as
`control = "unlabelled · <button text>"`, so gaps show up in the data rather
than going missing.

**Pages not tracked today**
- Landing page (`/`): `page_view`, plus `landing_cta` with `cta` = `hero` · `nav_digest` · `backstory` · `me` · `footer`
- Static Backstory pages (`/backstory/...`): `page_view`, `outbound_click`, and `backstory_open_app` when a reader goes on to the app

## Not doing

- No autocapture of every DOM click. It produces events nobody can read.
- No GA UI custom dimensions beyond the five common params. BigQuery has every param raw, so registering them only matters for GA's own screens.
- No streaming export. Daily is free. Streaming costs money and buys only same-day data.

## Setup the editor does (Google needs your sign-in)

1. **Google Cloud project.** console.cloud.google.com → new project `ntk-analytics`, **project ID `ntk-analytics-517921`** (Google added the number; created 2026-12-16 with no parent organization, which is normal for a personal account). Turn on billing. Without it BigQuery runs as a sandbox and **deletes GA tables after 60 days**, which wrecks retention. Expected cost at NTK's volume is $0 a month: storage and querying both sit inside BigQuery's free tier. Not verified against your traffic; worth a budget alert at $5.
2. **Link GA.** GA Admin → Product links → BigQuery links → Link → project `ntk-analytics-517921`, location US, **Daily** export, plus the daily user-data export (one anonymous row per browser, which makes retention cohorts easy). **Done 2026-12-16**, with billing on and the web stream "NTK News" (14216823296) selected and nothing excluded. Data starts the next day. There is no backfill, so every week of waiting is a week of history lost.
3. **Connect Claude.** Add the Google Cloud BigQuery connector in Claude and give it read access to `ntk-analytics-517921`.

Once data exists, the standing queries go in `analytics/queries/` (completion,
weekly retention cohorts, per-story engagement, the anti-metric) so any session
can answer "how did last week go" the same way twice.
