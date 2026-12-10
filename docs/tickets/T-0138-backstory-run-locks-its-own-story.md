---
id: T-0138
title: A Backstory run in Pulse locks only its own stories, so the editor can work on the next proposal while one searches
status: VERIFIED
tags: [pulse, feature]
anchor: ntk-pulse/pulse.html:5964
---

## What

Reported by the editor 2026-12-10: with many proposals up, each document
search had to finish before he could touch another story's proposal.

Measured the same day in `ntk-pulse/pulse.html` on origin/main. Every Backstory
request (propose, a turn of the conversation, Build, revise, restore, refile,
trend line) runs through `bsxRun`, which sets one flag, `BSX_BUSY`. While it
was set, `bsrRunning()` disabled send, Build and the version buttons on
**every** story, and a story with no proposal yet showed the running story's
status instead of its own. A queue for requests made during a run
(`BSX_NEXT`) already existed, but the editor couldn't reach it because
the buttons were disabled.

**Built:** `BSX_HELD` records the stories the current run holds. `bsrHeld(key)`
locks a story only if it is in the run going now or waiting in `BSX_NEXT`.
Every other story stays open, and what the editor sends to one joins the
queue. A queued story shows "Sent. Waiting its turn: N requests ahead of it".
Status text shows only on the stories it belongs to.

One story's run now redraws the tab while the editor types into another story.
`render()` rebuilds the whole tab, so `catCaptureInputs` now also captures
each story's fields (`bsrCaptureInputs`, keyed by story, class and position)
and puts back text, focus and cursor after the redraw. A message is cleared
from its box when it is sent, so it doesn't come back after a redraw. The row
box is kept only while the editor's cursor is in it, because it is saved on
change and redraws as the row's title.

Checked 2026-12-10 on a local copy with three stub stories (A running, B
queued, C free). A and B were locked and C was open. Text typed into C, with
its cursor position, survived a `render()`. Sending C while A ran queued it
behind B, emptied C's box and locked C. Confirmed by the editor on the live
Pulse (GitHub Pages) with a real run, 2026-12-10: a second story's send queued
while the first searched. A normal refresh right after the deploy kept serving
the old page (Pages sends `max-age=600`); a hard refresh picked it up.

Requests still run **one at a time**. This changes when the editor can work,
not how long the queue takes to finish.

Known gap: "edit words" on a built page edits the card in place
(contentEditable). That text isn't captured, so another story's run can
redraw it away before it is saved. It was already lost the same way to any
redraw before this change.

## Why

The editor's time is the constraint in Pulse, more than API spend. A document
search takes a minute or two. With six to eight stories in a lineup, he spent
most of the Backstory pass waiting at the screen. This change costs no extra
model calls: each request makes the same calls, in the same order.

Ruled out for now: real parallel runs, with several stories searching at once.
The draft save already re-reads the draft and merges only its own stories, and
it retries on a sha conflict. But the research ledger merge only adds new
entries. Two runs approving or rejecting documents at the same moment could
lose one side's change. Running Opus with web search in parallel also risks
Anthropic rate limits, and the 30-day "subject already searched" check can
miss a search the other run is making, so that search gets paid for twice.
That work needs its own ticket. This one only unlocks the queue that already
existed.

The redraw problem is why input capture is part of this change. Before it,
nothing could be typed into another story during a run, so a redraw lost
nothing. Unlocking the buttons without capture would have let a run wipe
whatever the editor was writing.

## Check

```sh
f=ntk-pulse/pulse.html
# no story's controls are gated on the global run flag any more: bsrRunning() is defined, never called
[ "$(grep -c 'bsrRunning()' $f)" -eq 1 ] || { echo "a story is locked by the global run flag again"; exit 1; }
# the lock is per story: the run records what it holds, and the views ask per key
grep -q 'BSX_HELD=keys.slice()' $f || { echo "bsxRun no longer records the stories it holds"; exit 1; }
[ "$(grep -c 'bsrHeld(s.key)' $f)" -ge 4 ] || { echo "a story view no longer asks whether its own story is held"; exit 1; }
# typing in one story survives another story's redraw
grep -q 'lu:bsrCaptureInputs()' $f || { echo "story fields are not captured across a redraw"; exit 1; }
# the script still parses
s=$(mktemp).js; python3 -c "
import re,sys;t=open('$f').read();a=[m.end() for m in re.finditer(r'<script(?![^>]*src)[^>]*>',t)];open('$s','w').write(t[a[0]:t.rindex('</script>')])"
node --check "$s" || { echo "pulse.html script does not parse"; exit 1; }
```
