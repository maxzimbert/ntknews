---
id: T-0142
title: The editor can put two Lineup stories together as one, with a headline and an angle that says why they belong together
status: BUILT
tags: [pulse, feature]
anchor: ntk-pulse/pulse.html:1440
---

## What

On 2026-12-14 the editor wanted one story out of two in the stream: Apple
delaying Siri Recap and Live Rewind, and Google giving Gemini an agent to
compete with Meta's Muse. As of `origin/main` that day, Stream could merge
clusters (a checkbox on each card's headline, then "merge into one cluster"),
but the merged card took the first card's headline plus "(+1 merged)", beat
`other` and no angle. Lineup had no way to combine at all.

**Built:** in Lineup, each story has a checkbox. Tick two and a "combine
these 2" button appears in the bar. The higher story stays, keeping its
place, key, Backstory row, image and subject. The lower story's articles and
context are added to it, with duplicate links dropped, and the lower story
leaves the Lineup. Its key is marked dismissed, so assembly does not offer it
back as a candidate. Pulse asks for a headline (default: both headlines) and
an angle (default: both angles). It clears the sections and headline picks
already written, and marks the card "combined". Stream merge now asks for
the same headline and angle, drops duplicate links, and keeps the first
card's beat. The angle carries into Lineup when the card is added.

Tested 2026-12-14 in a browser against a local copy, using that day's real
Siri (4 articles) and Gemini (7 articles) clusters, plus one article added to
both. Combined: 11 articles, the old sections cleared, the Gemini story out
of Lineup and dismissed. Cancelling either question changes nothing. A
Stream merge of the Skydive and Siri clusters reached Lineup with its angle.
Not yet used on Pages.

## Why

Some stories are need-to-know as a contrast and not as either half. Two
companies taking opposite bets on the same day is what will be talked
about, and two separate cards bury the comparison. Without this, the editor
had to remove one story and paste its links into the other by hand, and
mostly didn't bother.

The angle is the part that matters. Generation sends the articles plus
`EDITOR'S ANGLE ... honor it`. Two piles of articles with no angle come back
as a blur, or as whichever story had more articles. That is why both
combine paths ask for the angle before anything else and don't make one up.
A model-written contrast angle was ruled out. It would cost an API call to
write the one sentence the editor is best placed to write.

Sections written before the combine are cleared, not kept. They were written
for one story and would publish as the combined one. The lower story's
Backstory draft is left in storage, where nothing reads it. Publish only
reads drafts for keys still in Lineup.

Limits accepted: a combined story still pairs with one Backstory row, and
its Today card still has to come down to one fact. Both are editing work,
not code. There is no un-combine, and the combine is not reversible. The
stream clusters behind both stories stay untouched, so a story can be added
back from Stream.

Unrelated to `ntk-desk` clustering (`docs/decisions.md`). This is an editor
action, not an automatic merge.

## Check

```sh
set -e
awk '/<script>/{f=1;next}/<\/script>/{f=0}f' ntk-pulse/pulse.html > /tmp/t0142-pulse-script.js
node --check /tmp/t0142-pulse-script.js
rm -f /tmp/t0142-pulse-script.js
grep -q "el.querySelector('.cmb-chk').addEventListener('click'" ntk-pulse/pulse.html
grep -q "id=\"combine-btn\"" ntk-pulse/pulse.html
grep -q "angle: cluster.angle||(cluster.triage&&cluster.triage.line)||''" ntk-pulse/pulse.html

# Fixture: combineStories as shipped keeps the higher story, merges articles
# without duplicates, clears written sections, dismisses the lower key, and
# does nothing when the editor cancels.
node - <<'NODEEOF'
const fs = require('fs'), assert = require('assert');
const src = fs.readFileSync('ntk-pulse/pulse.html', 'utf8');
const a = src.indexOf('let LINEUP_SEL'), b = src.indexOf('function clearLineup(');
if (a < 0 || b < 0 || b < a) throw new Error('combineStories not found');
const run = new Function('answers', `
  let LINEUP = [
    {id:'a', key:'ka', title:'Apple delays Siri', angle:'Apple waits.', backstoryRow:'r1',
     articles:[{url:'https://x.com/1'},{url:'https://x.com/2'}], packages:{truths:'t'}, headlineNtk:'h'},
    {id:'b', key:'kb', title:'Gemini gets an agent', angle:'Google ships.',
     articles:[{url:'https://x.com/2/'},{url:'https://x.com/3'}], context:[{url:'c1'}]}];
  let DISMISSED = {}; const saveDismissed=()=>{}, saveLineup=()=>{}, render=()=>{}, alert=()=>{};
  const asked=[]; const prompt=(q,d)=>{ asked.push(d); return answers.shift(); };
  const canon=u=>u.replace(/\\/+$/,'');
  ${src.slice(a, b)}
  const ok = combineStories('b','a');
  return {ok, LINEUP, DISMISSED, asked};`);
const r = run(['Apple slows, Google speeds', 'Same day, opposite bets.']);
assert.equal(r.ok, true);
assert.equal(r.LINEUP.length, 1, 'lower story leaves the Lineup');
const s = r.LINEUP[0];
assert.equal(s.key, 'ka', 'higher story stays, whichever was ticked first');
assert.equal(s.backstoryRow, 'r1');
assert.deepEqual(s.articles.map(x=>x.url), ['https://x.com/1','https://x.com/2','https://x.com/3'], 'duplicates dropped');
assert.equal(s.context.length, 1);
assert.equal(s.title, 'Apple slows, Google speeds');
assert.equal(s.angle, 'Same day, opposite bets.');
assert.equal(s.packages, null, 'sections cleared');
assert.equal(s.headlineNtk, null);
assert.equal(r.DISMISSED.kb, true, 'not offered back as a candidate');
assert.equal(r.asked[1], 'Apple waits. / Google ships.', 'angle default is both angles');
const c = run([null]);
assert.equal(c.ok, false); assert.equal(c.LINEUP.length, 2, 'cancel changes nothing');
assert.ok(c.LINEUP[0].packages, 'cancel keeps sections');
console.log('T-0142 fixture check passed');
NODEEOF
```

`manual:` on Pages, tick two Lineup stories, combine, Generate. The four
sections are written as one story about the contrast in the angle.
