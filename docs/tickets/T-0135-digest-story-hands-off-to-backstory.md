---
id: T-0135
title: A Digest story ends its Truths with where the history starts and a way into the Backstory
status: VERIFIED
tags: [digest, feature]
anchor: digest/index.html:3482
---

## What

Asked for by the editor 2026-12-08: a reader who came for the history but is on the Digest needs a way into it that
is not the nav bar.

Read in code 2026-12-08, before the change: the in-app story view (`#storyView`) had no link to Backstory. Each story
already carried `backstoryRow` and `backstoryTitle`, and nothing rendered them. Only the static permalink page linked
out (`build_digest.py`), and it points at the row page, not the story's own `/backstory/s-<id>/` page. That link is
unchanged here. Today has no link into Backstory either (also unchanged). Backstory already linked back to the
Digest in three places.

Built:

- The Truths section now ends with one line in the section headers' type, **Get the Backstory — It Starts in
  &lt;year&gt;** (the editor's wording, 2026-12-17), then the origin line. The origin line and the CTA both open the story's Backstory page over the story, and Back
  returns to the story. No arrows.
- It shows only when the story has a pairing in `backstory.json` with a start. A story with no Backstory shows
  nothing, so it never looks broken.
- The card's TODAY line is left out because in the story view it points at the story the reader is already reading.
- `bsrEnsureData()` loads `backstory.json` once for the tab and the story view. `switchTab` now renders the tab every
  time. A gate on `!BSR_DATA` left the tab empty after a story had loaded the data. The local preview caught this,
  and the check guards against it.
- The dead `openBackstoryModal` ("Backstory subscriptions are on the way") and its markup are gone. Nothing called them.

Measured 2026-12-08 in the local preview against the 2026-11-30 edition: all five stories show the handoff, a tap
opens the right `s-<id>` page, Back lands on the story, and the Backstory tab still shows five cards whether it opens
first or after a story.

## Why

Backstory is written from the story (headline, description, Truths, per T-0114), so the Digest can't use the
history when it is written. Feeding Backstory into Digest generation was ruled out (2026-11-19 conversation). It is
circular, because Backstory is built from the Truths. It adds Opus spend for every story. It mixes the Digest's
high-school reading level with Backstory's AP level. And it lets history crowd out what is true today. The handoff
reads Backstory when the page renders instead, joining on `story_id = key`. No prompt changes, no API cost.

The foot of Truths was chosen over the alternatives:
- Under the lede would make the Digest a lobby for the history.
- After Lies is only seen by readers who finish, and a history-seeker won't scroll through three sections to reach it.
- Tappable years inside the Truths text would depend on how each Truths is worded.

The full card was rejected because a card inside a story reads as a second story. A bare "Read the Backstory" was
rejected because it asks for a tap without saying what you'd get.

Unverified: whether readers use it. `story_backstory_click` is tracked for that. Also unverified: the white section
ground under the terracotta label, which the card has only been shown on cream (`docs/design-system.md` §5 warns the
accents were not recalibrated for light grounds).

## Check

```sh
f=digest/index.html
grep -qE '^ +renderStoryHandoff\(index\);' "$f" || { echo "OPEN: openStory does not render the Backstory handoff"; exit 1; }
grep -q 'id="storyBsr"' "$f" || { echo "OPEN: Truths carries no handoff container"; exit 1; }
grep -q "tab === 'backstory' && !BSR_DATA" "$f" && { echo "OPEN: the tab is gated on BSR_DATA again, and stays empty after a story loads it"; exit 1; }
grep -q 'backstoryModal' "$f" && { echo "OPEN: the dead coming-soon Backstory modal is back"; exit 1; }
node -e '
const s = require("fs").readFileSync(process.argv[1], "utf8");
const grab = n => { const i = s.indexOf("function " + n + "("); if (i < 0) throw new Error("missing " + n); return s.slice(i, s.indexOf("\nfunction ", i + 1)); };
global.document = { createElement: () => ({ set textContent(v) { this.t = String(v); }, get innerHTML() { return this.t.replace(/&/g, "&amp;").replace(/</g, "&lt;"); } }) };
global.NTK_BASE = "";
eval(["bsrYear", "bsrCapitalize", "escBsr", "escAttr", "bsrHref", "bsrHandoffHtml"].map(grab).join("\n"));
const fail = m => { console.log("OPEN: " + m); process.exit(1); };
const h = bsrHandoffHtml({ id: "s-abc", origin: { status: "retrieved", year: 1953, line: "The armistice is signed." } });
if (!/>Get the Backstory \u2014 It Starts in 1953</.test(h)) fail("the CTA does not read Get the Backstory \u2014 It Starts in <year>");
if (!/The armistice is signed\.</.test(h)) fail("no origin line in the handoff");
if (!/class="bt-cta section-title"/.test(h)) fail("the CTA is not in the section header type");
if ((h.match(/href="\/backstory\/s-abc\/"/g) || []).length !== 2) fail("the line and the CTA do not both go to the story page");
if (/[→←]|&rarr;/.test(h)) fail("an arrow came back");
if (bsrHandoffHtml({ id: "s-x", stratum: "fire" }) !== "") fail("a Backstory with no start still shows a handoff");
' "$f" || exit 1
```
