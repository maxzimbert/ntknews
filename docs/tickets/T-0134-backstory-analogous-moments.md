---
id: T-0134
title: A Backstory proposal offers analogous moments beside the beginnings, each saying where the comparison breaks
status: VERIFIED
tags: [backstory, feature]
anchor: ntk-pulse/pulse.html:5357
---

## What

Asked for by the editor 2026-12-08: Backstory should be a mix of how the story came to be and "other moments that are
analogous to the current event", and Pulse should call them **Analogous**.

Read in code 2026-12-08, before the change: the historian prompt (`editorial/prompts/backstory-historian.md`) told
Opus to propose a parallel and say where it breaks, but its beginning rules turned away anything that "is an analogy",
and the proposal had no place for one. On 2026-11-20 the Poland proposal put the 1962 Cuban missile report in Objects,
marked only "not a beginning".

Built:

- `bspShape` takes up to two `analogous` entries (`{year, object_id, same_kind, breaks}`), resolved and checked like
  any document. One with no `breaks` is left out, with the reason. None may also be a beginning or an Object.
- Pulse shows them under **ANALOGOUS**, after Objects, with "where it breaks" under each.
- They carry through every turn of the conversation, a turn's change line says when one is added or dropped, and an
  earlier version can bring one back.
- Build leaves them off the reader's page. Showing them to readers needs a label on the page (`digest/index.html`,
  `build_backstory_pages.py`), which is a design change to ticket separately.
- The historian prompt has a new section, "What an analogous moment must be".

## Why

A reader takes anything on the Beginnings timeline for a cause, so an analogous event placed there makes an accurate
document say something false. Keeping the two apart lets Backstory say "this happened before, and here is how it was
different" without blurring "this is how we got here".

This revisits two earlier calls (`docs/decisions.md`): the 2026-10-09 revert of a "comparable case elsewhere" relation,
after one run gave thinner pages, and the 2026-11-04 refusal of a broader "long pattern" prompt. Both let the build
stretch on its own. Here Opus proposes and the editor accepts or drops each one in the conversation before Build, which
keeps the standing rule that comparable cases come in on the editor's direction.

Cost: none beyond the proposal's own Opus call. Unverified: whether Opus proposes good analogous moments, or too many.
The editor judges that in staging Pulse.

Verified 2026-12-10 on the live Pulse. That day's drafts (`ntk-pulse/data/backstory-draft.json`) hold analogous moments for two stories, each with a stated break (the Steinle case; the 1973 war-powers cutoff and the 2013 shutdown). The editor built through them and reported no problem. Whether Opus proposes too many over time stays the editor's ongoing call.

## Check

```sh
out=$(node scripts/test_pulse_conversation.js) || { echo "OPEN: the Pulse conversation tests fail"; exit 1; }
for want in \
  "analogous: a proposal keeps analogous moments apart from the beginnings and Objects, each saying where it breaks" \
  "analogous: Pulse shows them under ANALOGOUS, apart from the beginnings" \
  "analogous: they stay through the conversation and Build leaves them off the reader's page" \
  "analogous: a turn says when one is added or dropped"
do
  echo "$out" | grep -qF "ok   $want" || { echo "OPEN: no passing test: $want"; exit 1; }
done
grep -q "What an analogous moment must be" editorial/prompts/backstory-historian.md || { echo "OPEN: the historian prompt has no rules for analogous moments"; exit 1; }
```

The tests cannot judge Opus. Before this is promoted, the editor generates a few stories in staging Pulse and reads the
ANALOGOUS row: each should be the same kind of event, not a cause, with a break that is true.
