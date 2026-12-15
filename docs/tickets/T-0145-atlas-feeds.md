---
id: T-0145
title: Pulse polls the Journalism Atlas's politics, news and tech writers
status: BUILT
tags: [pulse, feature]
anchor: ntk-pulse/feeds.json
---

## What

The Independent Journalism Atlas publishes its whole directory as one file,
`https://journalismatlas.com/assets/data/creators-data.json` (2,571 creators on
2026-12-15). The site's search pages build their list from that file in the
browser, so fetching the pages shows nothing. That is why earlier attempts
found no list to import. From it, 2026-12-15: creators in the Power & Politics
or General News groups, or with Tech in their topics, who publish in writing
(Substack, Ghost, Beehiiv, Buttondown, a website): 569. A feed was found and
parsed for 453, and 379 had posted in the last 30 days. Of those, 42 shared a
host with a feed already listed, and 137 are on `*.substack.com`.

**Built:** 200 feeds added to `ntk-pulse/feeds.json` with `origin: "indie"`,
`tier: 3`, a beat (national 108, tech 60, international 32) and `atlas: <slug>`
pointing back to the Atlas entry. The 137 `*.substack.com` feeds are in
`_disabled` with the reason, along with the five such feeds already in the pool
(Heather Cox Richardson, Daniel Larison, Mick Ryan, Caitlin Dewey, Casey Lewis).
`ingest.py` now polls 8 feeds at once. Locally, 297 feeds took 19s, against
about 94s for 97 feeds one at a time in CI. Run locally against 2026-12-15's
window: 112 Atlas posts from 52 newsletters. 24 joined mainstream clusters,
including the G20 stories ranked 1, 3 and 11. Four clusters were Atlas posts
only, and 76 were single posts. Not yet run in GitHub Actions.

## Why

The editor's intent since July was to take as much of the Atlas as possible
(`docs/backlog.md`, corrected 2026-09-17), and the goal is Pulse clusters that
can go into the digest. An Atlas post matters in two ways. It joins a story the
wire outlets already carry, adding +0.5 to that cluster's score. Or several
writers converge on something the mainstream feeds don't have, which is "will be
talked about" in the need-to-know test (`docs/decisions.md`, 2026-11-17).
Tier 3 keeps a mainstream headline as the cluster title when one exists.

The Substack block is by host, not by platform. In the 2026-12-15 pulse-scan
run every `*.substack.com` feed returned 403, while Substacks on their own
domains (popular.info, slowboring.com, lawdork.com, unpopularfront.news)
came through. From a home connection all of them load. Routing them through
another server to get round the block was not done. It is the editor's call,
and Netlify's servers may be refused the same way.

Costs: triage is capped at 25 Haiku calls a run and cached, so API spend does
not rise. The Pulse board carries about 120 more clusters, nearly all single
posts that rank low. Risk to watch: 236 of the live feeds are politics
commentary, so a big political day can push a story's score higher than its
wire coverage alone would. `MAX_CLUSTER_SIZE` is 30.

## Check

```sh
set -e
python3 - <<'PY'
import json, sys
d = json.load(open('ntk-pulse/feeds.json'))
live = d['feeds']
atlas = {f['id'] for f in live if f.get('atlas')}
sub = [f['id'] for f in live if '.substack.com' in f['url']]
if len(atlas) < 150:
    sys.exit(f"only {len(atlas)} live Atlas feeds, want >= 150")
if sub:
    sys.exit(f"live feeds on *.substack.com, which 403 in GitHub Actions: {sub}")
# The outcome: posts from Atlas feeds reach the window CI builds.
w = json.load(open('ntk-pulse/data/window.json'))['items']
n = sum(1 for it in w.values() if it['publisher'] in atlas)
if n < 5:
    sys.exit(f"{n} Atlas posts in the Pulse window, want >= 5")
print(f"{len(atlas)} live Atlas feeds, {n} Atlas posts in the window")
PY
```
