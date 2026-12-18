---
id: T-0146
title: Every reader event carries the edition, surface and story, so completion, retention and depth can be read per story
status: VERIFIED
tags: [analytics, digest, feature]
anchor: digest/index.html
---

## What

The event list in `docs/analytics.md`, approved by the editor on 2026-12-15, built for the
friends test. Measured before it, on `origin/main` 2026-12-15: `track()` sent whatever each
call passed, with no edition date and no stable story ID (only `story_index`, a slot that
holds a different story every day); there was no event for starting an edition or for
reading one story; the landing page at `/` loaded no analytics at all.

Built:

- **Common params on every app event**, added in `trackCommon()` inside `track()`:
  `edition_date` (from a frozen edition's path, else the lead story's permalink, never the
  reader's clock), `surface`, and, when a story is in play, `story_key`, `story_position`
  and `story_headline` (first 100 characters). Paywall events from `assets/ntk-access.js`
  go through it too.
- **Completion:** `edition_start` once per edition per browser (log in `localStorage`
  `ntk_edition_starts`), carrying `stories_total`, `editions_before` and `days_since_last`;
  `story_read`, with the progress bar's own rule; `edition_complete`, sent beside
  `digest_complete` until 2027-01-15, then the old name should stop.
- **`outbound_click`** gains `link_domain`.
- **`ui_click`** for every tap that sent no event of its own, using `control` from
  `data-track` or else `unlabelled · <text>`. Labelled so far: the bullhorn, both "Pitch it"
  buttons, both story back controls. The rest show up as `unlabelled`, as designed.
- **Internal traffic:** visiting any page once with `?ntk_internal=1` sets
  `traffic_type: internal` for good, in the app, the landing page and `ntk-access.js`.
- **Landing page:** GA plus `landing_cta` (`nav_digest`, `hero`, `hero_story`, `backstory`,
  `me`, `footer`).
- **Static Backstory pages and story permalinks** report `outbound_click` and
  `backstory_open_app` through `ntk-access.js`. No page rebuild is needed.

Verified 2026-12-15 in the local preview (`scripts/preview.js`) by reading `dataLayer`:
reading all six stories of the 2026-12-10 edition sent six `story_read` events (1 of 6 to
6 of 6), then `digest_complete` and `edition_complete` with `first_completion: true`;
`edition_start` fired once and not on reopening; with two earlier editions in the log it
reported `editions_before: 2, days_since_last: 3`; the landing page sent all six CTAs; a
Backstory page and a permalink sent `outbound_click` with the domain and
`backstory_open_app`; the config carried `traffic_type: internal` after one visit with
the flag.

**Unverified:** that GA receives the events in production. **Editor setup this code
cannot do:** activate the Internal traffic filter (GA Admin → Data filters; it starts in
Testing), and link BigQuery (`docs/analytics.md`, "Setup the editor does"). The export has
no backfill, so friends who arrive before the link leave no raw history.

## Why

The friends test is meant to answer three questions: do readers finish, do they come
back within a week, and how deep they go. None of these could be answered from the events
NTK was sending. A report by `story_index` mixes every story that ever sat in slot 3. With
no edition date, an old edition opened today looked like today's. With no start event,
there was nothing to divide completions by. `docs/decisions.md` ("Analytics measures
completion, retention and engagement", 2026-12-14) holds the reasoning: weekly retention,
never a daily streak, and sessions per day reported only as an anti-metric.

Readers stay anonymous. Retention is counted from the browser's own record and GA's
anonymous ID; no name, email or alert first name is sent. `?inspect=` fixture readers are
still dropped before anything is sent.

`ui_click` avoids double counts with a flag. A capture listener on `document` clears it,
`track()` sets it, and a bubble listener sends `ui_click` only if nothing else was sent
during that click. Ruled out: labelling every control first (the spec's "gaps show up in
the data" is the point) and autocapture (unreadable events, `docs/analytics.md`).

`edition_date` comes from the edition, not from `todayDateStamp()`, because publishing is
not daily yet. On 2026-12-15 the live app showed the 2026-12-10 edition, and the
reader's clock would have filed every open under the wrong date. `recordEdition()` still
keys by the reader's date, so `first_completion` means first completion that day.

Verified 2026-12-17 in production through the BigQuery export (`ntk-analytics-517921.analytics_529875826.events_20261216`): one non-internal desktop reader on 2026-12-16 produced `edition_start`, six `story_read`, `edition_complete` and `digest_complete`, and each story event carried `edition_date`, `story_key`, `story_headline`, `story_position` and `surface`.

## Check

```sh
set -e
TMP=$(mktemp -d)
python3 - "$TMP" <<'PY'
import re, sys, pathlib
out = pathlib.Path(sys.argv[1])
for f in ['digest/index.html', 'index.html']:
    h = open(f).read()
    for i, js in enumerate(re.findall(r'<script(?![^>]*src)[^>]*>(.*?)</script>', h, re.S)):
        (out / f"{f.replace('/', '_')}_{i}.js").write_text(js)
    assert "traffic_type: 'internal'" in h, f + ' has no internal-traffic flag'
app = open('digest/index.html').read()
for name in ['edition_start', 'story_read', 'edition_complete', 'ui_click']:
    assert "track('%s'" % name in app, name + ' is never sent'
assert "gtag('event', 'landing_cta'" in open('index.html').read()
acc = open('assets/ntk-access.js').read()
assert "traffic_type: 'internal'" in acc and "'backstory_open_app'" in acc
# Run the app's own trackCommon against stub state.
src = ''.join(re.search(r'(function %s\(.*?\n\})' % n, app, re.S).group(1) + '\n'
              for n in ['editionDateForTrack', 'trackSurface', 'trackCommon'])
(out / 'common.js').write_text("""
var location = { pathname: '/digest/' };
var stories = [{ key: 'k1', headline: 'H'.repeat(140), permalink: 'https://ntknews.org/digest/2026-12-10/a/' },
               { key: 'k2', headline: 'Two', permalink: 'https://ntknews.org/digest/2026-12-10/b/' }];
var activeTab = 'digest', currentStoryIndex = 0, BSR_PAGE_OPEN = false, storyActive = false;
var document = { getElementById: function () { return { classList: { contains: function () { return storyActive; } } }; } };
""" + src + """
var a = trackCommon({ story_index: 2 });
if (a.edition_date !== '2026-12-10' || a.surface !== 'digest' || a.story_key !== 'k2' || a.story_position !== 2) throw new Error(JSON.stringify(a));
storyActive = true;
var b = trackCommon({ story_headline: 'X'.repeat(300) });
if (b.surface !== 'story' || b.story_key !== 'k1' || b.story_headline.length !== 100) throw new Error(JSON.stringify(b));
location.pathname = '/digest/2026-11-30/';
if (trackCommon({}).edition_date !== '2026-11-30') throw new Error('frozen edition date');
""")
PY
for f in "$TMP"/*.js; do node --check "$f"; done
node --check assets/ntk-access.js
node "$TMP/common.js"
rm -rf "$TMP"
```
