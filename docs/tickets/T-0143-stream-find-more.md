---
id: T-0143
title: A Stream card can look for other coverage of its story before it goes to Lineup
status: BUILT
tags: [pulse, feature]
anchor: ntk-pulse/pulse.html:4184
---

## What

On 2026-12-14 the editor saw good one-outlet stories in Stream (Venus may
have been habitable for a shorter time than thought, and several from Ars
Technica). He wanted a quick check on whether anyone else was covering one
before adding it to Lineup. Pulse already had two searches: the Stream
search box, which makes a new card from typed terms, and a search panel on
manual cards. An ordinary Stream card had neither, so the check meant
retyping the story into the search box and then merging by hand. Enrich only
searches further once a concept is set, and only from Lineup.

**Built:** each Stream card now has a "find more coverage" button. It
suggests search terms from the headline's names ("Venus"; "Xbox, GTA VI"),
for the editor to edit. It searches the window and then EventRegistry (the
NTK pool and the top pool, past 7 days, 2 calls) with the Stream search
box's own code, now shared as `coverageSearch`. Anything found goes into a
manual card with the original articles, keeping the headline, beat and triage
line, and the original card is hidden, the way a merge hides it. If nothing
is found, the card stays as it was and says so, with EventRegistry's error if
there was one.

Tested 2026-12-14 in a browser on a local copy against that day's Space.com
Venus card. With no EventRegistry connection, the card stayed and the note
named the reason. With EventRegistry answers faked: 1 original + 2 found,
with the original's own link dropped from the results, and the original card
hidden. Not yet run against live EventRegistry, or on Pages.

## Why

NTK's own scan admits a story to Lineup once two publishers cover it
(`lineup_promote.py`). A strong one-outlet story never clears that bar, and a
story written from one source gives the four sections one point of view to
work from. This makes "is anyone else on this?" one click before the editor
commits a Lineup slot and a generation run to it.

Cost: 2 EventRegistry calls per click, no Anthropic calls. Nothing runs unless
the editor clicks.

The suggested terms are a starting point, not a search the editor has to
accept. Ars and Space.com headlines are sentence case, so a capital after the
first word reads as a name. The first word counts only when nothing else
does, because that word is usually just the start of the sentence ("Trolls
exploit Xbox"). A model-picked query was ruled out, since it would cost a
call to do what the editor can see at a glance.

The hidden original comes back on reload. Merge already worked that way
(`MERGED_AWAY` isn't saved), and the stream rebuilds every 20 minutes anyway.
The manual card holding the results is saved.

Stacked on T-0142's branch, because both change `ntk-pulse/pulse.html`.

## Check

```sh
set -e
awk '/<script>/{f=1;next}/<\/script>/{f=0}f' ntk-pulse/pulse.html > /tmp/t0143-pulse-script.js
node --check /tmp/t0143-pulse-script.js
rm -f /tmp/t0143-pulse-script.js
grep -q "el.querySelector('.find-more')?.addEventListener('click'" ntk-pulse/pulse.html
grep -q "const { items, nWin, nEr, errs } = await coverageSearch(terms);" ntk-pulse/pulse.html

# Fixture: the suggester and the shared search as shipped.
node - <<'NODEEOF'
const fs = require('fs'), assert = require('assert');
const src = fs.readFileSync('ntk-pulse/pulse.html', 'utf8');
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b); if (i < 0 || j < i) throw new Error('not found: ' + a); return src.slice(i, j); };
const findTerms = new Function(cut('const FIND_STOP', 'const FIND_NOTE') + 'return findTerms;')();
assert.deepEqual(findTerms('Venus may have once been habitable — but for 10 times shorter than we thought'), ['Venus']);
assert.deepEqual(findTerms('Trolls exploit Xbox moderation to get players suspended over GTA VI achievement'), ['Xbox', 'GTA VI']);
assert.deepEqual(findTerms('Gemini AI is getting a Muse-like agentic makeover'), ['Gemini AI', 'Muse']);
assert.ok(findTerms('LA Mayor ahead of El Niño').includes('El Niño'), 'accented names stay whole');

const search = new Function('fetch', 'STREAM', cut('async function coverageSearch', 'function flashCard') +
  "const canon=u=>u.replace(/\\/+$/,''); const proxyUrl=p=>'stub?'+new URLSearchParams(p); return coverageSearch;");
const STREAM = { clusters: [{ items: [{ url: 'https://a.com/venus', title: 'Venus was wet' }, { url: 'https://b.com/x', title: 'Mars rover' }] }] };
const fetch = async u => ({ json: async () => ({ ntkMode: 'keyword-search', articles: { results: [
  { url: 'https://seed.com/1/', title: 'the original' }, { url: 'https://c.com/venus', title: 'Venus study', source: { title: 'C' } } ] } }) });
(async () => {
  const r = await search(fetch, STREAM)(['Venus'], [{ url: 'https://seed.com/1' }]);
  assert.deepEqual(r.items.map(i => i.url), ['https://a.com/venus', 'https://c.com/venus'], 'window match + ER, original link not found twice');
  assert.equal(r.nWin, 1); assert.equal(r.nEr, 1);
  const broken = async () => ({ json: async () => ({ articles: { results: [] } }) });
  const e = await search(broken, STREAM)(['Nothing'], []);
  assert.equal(e.items.length, 0); assert.ok(e.errs.length, 'an old news.js is reported, not taken as empty');
  console.log('T-0143 fixture check passed');
})().catch(e => { console.error(e.message); process.exit(1); });
NODEEOF
```

`manual:` on Pages, press "find more coverage" on a one-outlet Stream card.
The new card holds other outlets' reports of the same story.
