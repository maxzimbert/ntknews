---
id: T-0150
title: After a publish lands, Pulse tells the editor to run /prepublish and /voice-review
status: BUILT
tags: [pulse, feature]
anchor: ntk-pulse/pulse.html:3792
---

## What

Built 2026-12-17. When `data/last-published.json` is under 18 hours old, the Lineup shows a box
under the publish bar: run `/prepublish`, then `/voice-review`, in Claude Code. It has a copy
button and a done button. Done hides it for that publish only (`localStorage`
`ntk-postpub-done` holds the publish time), so the next publish shows it again. Tested in the
browser pane against a faked 5-minute-old publish: shown, hidden by done, still hidden after a
re-render. Not yet seen after a real publish.

## Why

The editor asked for a habit, not a gate (2026-12-17). Both skills exist, but they had no
trigger at the moment they matter, so they were rarely run. Pulse is where the editor is when a
publish lands, so the reminder goes there. Ruled out: a Claude Code hook (it fires only if a
session is open) and blocking the next publish until done is clicked (the editor works alone,
and a gate he cannot skip on a busy day would get removed). The 18-hour limit keeps it from
nagging the next morning about yesterday's edition.

The first version put the publish time into the button's inline handler through `esc()`, which
escapes `<>&` but not quotes, and broke the handler. Values do not go into inline handlers in
this file.

## Check

```sh
grep -q "function postPubHtml" ntk-pulse/pulse.html \
  && grep -q "/prepublish" ntk-pulse/pulse.html && grep -q "/voice-review" ntk-pulse/pulse.html \
  && grep -q 'id="postpub"' ntk-pulse/pulse.html
```
