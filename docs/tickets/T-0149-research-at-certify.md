---
id: T-0149
title: Backstory research starts when the editor certifies a story, without spending the subject's 30-day slot on a rough search
status: BUILT
tags: [backstory, feature]
anchor: ntk-pulse/pulse.html:1412
---

## What

**Built 2026-12-17** (branch `T-0149-research-at-certify`). `certify()` calls `bsxResearchAtCertify`, which runs
`bsxResearch` with stage `certify` on the story's title, angle and article titles (and any bodies), one story at a
time. The ledger entry is marked `at_certify` and carries `story_id`. A later search on the subject (the thin-build
search or the editor's revise-documents search, both after Generate) passes over an at-certify entry once and marks
it spent (`at_certify:false`, `spent_by`); the new entry blocks as before. Uncertifying, Remove and Clear lineup
delete the story's at-certify entries (`bsxCertifyFree`); its finds stay in the library. Generate waits for the
story's certify search, and the proposal always sees that story's finds (`bspPropose` takes the pool). Exercised in
the browser against stubbed GitHub and Anthropic replies; no real search has run yet.

Not built: Generate's proposal step makes no web search of its own (it has not since T-0123), so the "one more
search with the Truths" happens only when a build is thin or the editor asks for documents. Adding an automatic
Sonnet search after every Generate would be new spend; that is the editor's call.

Measured 2026-12-17. `certify()` (`ntk-pulse/pulse.html:1412`) only adds the story to the Lineup.
Research starts after Generate, through `bsxRun([story.key], {propose:true})` (`pulse.html:3364`),
and `bsxResearch` (`pulse.html:5940`) builds its prompt from `story.headline` and `story.truths`,
which do not exist at certify. A subject is searched once in 30 days (`BSX_RECENT`,
`bsxSameSubject`): a second search on the same subject returns the first one's finds and runs
no new search.

To build: certify starts research from what the story has at that moment (cluster title,
angle, article titles and bodies). The ledger entry it writes is marked as made at certify.
That entry does not block the post-Generate run, which may search again once, with the
Truths. If the story is uncertified before publish, its at-certify entry gives the slot back.

## Why

The editor decided this on 2026-12-17. It was first raised 2026-11-19 in `docs/todo.md`.
Research is the slowest step on publish day, and waiting for it after Generate is time the
editor spends with Pulse open and nothing to do. About 7 in 10 certified stories ship, so little
search spend is wasted: one Sonnet call with up to 8 web searches per story that does not ship.

The risk is the 30-day rule. Without the provisional mark, a search run on headlines alone
would take the subject's slot, and the better search, run once the Truths exist, would be
refused for a month. The rule exists to stop paying twice for one subject. Allowing exactly
one more search, after Generate, keeps that limit: two searches per subject at most, not
unlimited.

Ruled out: starting research at certify and simply skipping it after Generate. The Truths are
what tie milestones to the story ("ties_to" in the prompt). A search without them finds the
category's history, not this story's.

## Check

```sh
awk '/^function certify\(cluster\)\{/,/^}/' ntk-pulse/pulse.html | grep -q 'bsxRun\|bsxResearch' \
  && grep -q 'at_certify' ntk-pulse/pulse.html \
  && grep -q "bsxResearch(story, key, L.title, '', \[\], ledger, rejected, null, false, 'certify')" ntk-pulse/pulse.html \
  && grep -q 'find(v=>v.at_certify)' ntk-pulse/pulse.html \
  && grep -q '^function removeStory.*bsxCertifyFree' ntk-pulse/pulse.html \
  && awk '/^function certify\(cluster\)\{/,/^}/' ntk-pulse/pulse.html | grep -q 'bsxCertifyFree'
```
