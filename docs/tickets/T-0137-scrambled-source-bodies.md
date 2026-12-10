---
id: T-0137
title: Pulse cuts a scrambled source body before it reaches a prompt, so one publisher's anti-scraping text cannot get a story refused
status: VERIFIED
tags: [pulse, defect]
anchor: ntk-pulse/pulse.html:562
---

## What

Reported by the editor 2026-12-10: every section of the NYC subway story
failed with `Refused by the model (category: bio)`, on Generate and on
Revise. Suppressing several sources didn't help.

Diagnosed the same day by sending the Truths prompt to Sonnet 5.5 once per
source. The prompt with no sources went through. So did 11 of the 13 active
sources. The two Atlanta Journal-Constitution sources were refused on their
own, and the story went through without them. Both AJC bodies, which came
from Event Registry, start as ordinary AP copy. After three or four
paragraphs they turn into reversed, shuffled words, for example
`ylbacirtxeni" erew ot ot eht eht eht taht`. This is most likely AJC
serving scrambled text to automated readers. The classifier reads it as
hidden text and refuses the whole request.

**Fixed:** `cleanBody()` in `ntk-pulse/pulse.html` treats a paragraph as
scrambled when it has at least three reversed common words ("eht", "dna",
"taht") and they outnumber the plain ones. It cuts the body at the first
such paragraph. `artText()` builds each source block for Generate and for
Revise from the cut body. Imported sources, research notes and snippets go
through `cleanBody()` too. When a body was cut, the source list shows
`scrambled · cut to Nch` instead of the `er body` chip. Stored bodies are
left as they are: the cut happens each time a body is sent, so sources
already in the lineup are covered too.

Measured on 2026-12-10 against the editor's own Pulse storage. Of 101
stored bodies, only the two AJC ones were flagged: 3,184 characters cut to
732, and 3,917 cut to 828. The full Truths prompt with both cut AJC bodies
included went through, where the raw bodies had been refused.

## Why

One bad source took out a whole story, and nothing on screen pointed to
it. The badge said `ER BODY 3.2K`, the same as a good source. The obvious
fix, suppressing articles, was a guess. The editor suppressed several, and
the story stayed refused because the right two were still in.

This is probably also the September refusal in T-0044. That ticket made
the refusal legible but left open why hard news trips a bio classifier,
and it guessed at the Lies section's "worst version of events" framing.
That guess is not supported: Truths was refused here, and the subject
matter was not the trigger. The prompt passes with 11 sources on the same
story. Unverified for September, since that response's bodies weren't kept.

Ruled out: switching models in Pulse. The classifier runs on every model.
Also ruled out: dropping a scrambled source entirely. Its opening AP
paragraphs are real copy and still worth sending. The detector only looks
for reversed common words. A body that is shuffled but not reversed would
get past it, and if that turns up, the per-source probe described above
is how to find it.

Cost of the diagnosis: about 17 Sonnet calls capped at 300 output tokens,
a few cents.

## Check

```sh
set -e
grep -c "arts.map(artText)" ntk-pulse/pulse.html | grep -qx 2
! grep -q "(a.body||'\[body unavailable" ntk-pulse/pulse.html

awk '/<script>/{f=1;next}/<\/script>/{f=0}f' ntk-pulse/pulse.html > /tmp/t0137-pulse-script.js
node --check /tmp/t0137-pulse-script.js
rm -f /tmp/t0137-pulse-script.js

# Fixture: the detector as shipped, against the AJC text the editor's Pulse held on 2026-12-10.
node - <<'NODEEOF'
const fs = require('fs'), assert = require('assert');
const src = fs.readFileSync('ntk-pulse/pulse.html', 'utf8');
const a = src.indexOf('const SCRAMBLE_WORDS'), b = src.indexOf('function artText(');
if (a < 0 || b < 0) throw new Error('detector not found');
const { cleanBody, bodyScrambled } = new Function(src.slice(a, b) + 'return {cleanBody, bodyScrambled};')();
const good = "NEW YORK (AP) -- City attorneys pressed Thursday for more time to gather evidence before they start a trial for one of the two youths arrested.\n\nA family court judge said she would decide whether to delay the trial for the 15-year-old girl who is accused of assaulting Liang but not participating in the beating that caused his death.";
const bad = "ylbacirtxeni\" erew ot ot eht eht eht taht rehto fo \"deknil del s'lrig stnadnefed .htaed yenrotta deugra snoitca snoitca";
assert.equal(cleanBody(good), good, 'clean copy must pass untouched');
assert(!bodyScrambled(good));
assert.equal(cleanBody(good + '\n\n' + bad + '\n\n' + good), good, 'cut at the first scrambled paragraph');
assert(bodyScrambled(good + '\n\n' + bad));
assert.equal(cleanBody(bad + '\n\n' + good), '', 'scrambled from the top: headline only');
assert.equal(cleanBody(undefined), '');
console.log('T-0137 fixture check passed');
NODEEOF
```
