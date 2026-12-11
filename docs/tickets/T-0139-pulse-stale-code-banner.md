---
id: T-0139
title: Pulse tells the editor when the tab is running older code than the live page, so a shipped fix is not silently missing
status: VERIFIED
tags: [pulse, defect]
anchor: ntk-pulse/pulse.html:7565
---

## What

On 2026-12-10 the editor hit `Refused by the model (category: bio)` again,
on the Thune shutdown story, after the T-0137 guard was already live on
GitHub Pages. The guard was fine. The tab was not running it.

Measured the same day from the editor's own Pulse storage. Pulse's timing
log held a Generate whose four sections ended in about 1.3 seconds each, the
shape of instant refusals. Then the AJC source was suppressed and a normal
run of 9 to 14 seconds per section followed at 21:26Z. That AJC body is
scrambled like the subway story's. The Thune Truths prompt with all 19
sources was refused 4 times out of 4 when sent the way Pulse sent it before
T-0137. It went through 4 times out of 4 through the guard. T-0137 merged at
21:08Z. The Canada story was generated at 21:08:07 in a tab opened before
that. Whether the tab was ever reloaded before Thune is unverified, but
nothing else explains a refusal that the live code does not produce.

**Built:** at startup, every 10 minutes and whenever the tab comes back into
view, Pulse fetches its own URL with no cache. It compares the text of the
page's `<style>` and `<script>` blocks with what the tab loaded. The browser
keeps that source text as loaded, so no build step or version number is
needed. When they differ, a banner says a newer Pulse is live and offers
Reload. A refusal error raised while stale ends with "This Pulse is out of
date: reload it and try again."

Tested 2026-12-10 against a local copy in a browser: no banner on an
unchanged page. A banner after the file changed under the open tab. No
banner after Reload, with the new code loaded. Not yet watched on Pages.

## Why

Pulse is one page that never reloads itself, and the editor keeps it open
all day. Every fix to Pulse therefore ships in two steps: the merge, and the
reload, and only the first one was visible. A fix that looks live and isn't
costs more than a known bug. The editor reported T-0137 as broken, and the
natural next move would have been to tighten a detector that works.

Ruled out: a version string bumped by hand on each change. It would be
forgotten the first time it mattered. Also ruled out: comparing HTTP ETag or
Last-Modified. The tab can't read the headers of its own page load, and a
deploy between load and the first check would hide itself. Also ruled out:
reloading automatically. A reload in the middle of Generate or Publish loses
the run.

Only style and script changes count. A markup-only change to the page's HTML
does not raise the banner. That was accepted: fixes live in the scripts.

Verified 2026-12-10: the check passes; promoted at the editor's direction.

## Check

```sh
set -e
awk '/<script>/{f=1;next}/<\/script>/{f=0}f' ntk-pulse/pulse.html > /tmp/t0139-pulse-script.js
node --check /tmp/t0139-pulse-script.js
rm -f /tmp/t0139-pulse-script.js
grep -q '<div id="codeBanner"></div>' ntk-pulse/pulse.html
grep -q "addEventListener('visibilitychange', ()=>{ if (document.visibilityState==='visible') checkCodeFresh(); })" ntk-pulse/pulse.html
grep -q "CODE_STALE ? '. This Pulse is out of date" ntk-pulse/pulse.html

# Fixture: the fingerprint as shipped notices a one-character change to any style or script block.
node - <<'NODEEOF'
const fs = require('fs'), assert = require('assert');
const src = fs.readFileSync('ntk-pulse/pulse.html', 'utf8');
const a = src.indexOf('function codeFingerprint('), b = src.indexOf('const CODE_LOADED');
if (a < 0 || b < 0) throw new Error('fingerprint not found');
const codeFingerprint = new Function(src.slice(a, b) + 'return codeFingerprint;')();
const doc = (...texts) => ({ querySelectorAll: () => texts.map(t => ({ textContent: t })) });
const css = 'body{color:#000}', js = src.slice(src.indexOf('<script>'), src.indexOf('</script>'));
assert.equal(codeFingerprint(doc(css, js)), codeFingerprint(doc(css, js)), 'same page, same fingerprint');
assert.notEqual(codeFingerprint(doc(css, js)), codeFingerprint(doc(css, js + ' ')), 'script change');
assert.notEqual(codeFingerprint(doc(css, js)), codeFingerprint(doc(css + ' ', js)), 'style change');
console.log('T-0139 fixture check passed');
NODEEOF
```

`manual:` on Pages after merge, a Pulse tab opened before a later Pulse
commit shows the banner within 10 minutes or on returning to the tab.
