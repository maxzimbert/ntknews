---
id: T-0129
title: Standing editorial notes reach every reader-facing thing Pulse writes, not just story sections
status: VERIFIED
tags: [pulse, feature]
anchor: ntk-pulse/pulse.html
---

## What

Asked for by the editor 2026-11-30: "have standing notes apply consistently throughout the product, so today, backstory, and me." Before this, `notesBlock()` was appended in exactly two places, story-section generation and revise. Today (generate and the T-0128 revise), punch-up headlines, share descriptions, and all of Backstory (category text, object descriptions, the story's page, its repair pass, the proposal conversation) were written without the editor's notes.

Every model call Pulse makes goes through one of three functions: `ai()`, `aiSearch()` or `bsxModel()`. That was measured 2026-11-30, with three `api.anthropic.com` fetches in `pulse.html` and no other script. Each now passes its prompt through `withNotes()`, which appends the notes once. A prompt that already carries them (story sections) is left alone. The notes block now says it applies to everything a reader will see, keeps the output format the prompt asked for, never licenses a claim the sources don't support, and doesn't apply to searches, rankings or classifications. `promoteNote` opts out (`{notes:false}`), because there the notes are the input, not the rules.

**/me:** no model writes any of its copy. The record lines and Expertise copy are fixed strings in `digest/index.html`, so there is nothing for notes to reach.

**Not covered: the "fun fact"**, written at publish by `build_digest.py` in GitHub Actions. The notes live only in the editor's browser. Getting them there means writing them into `lineup-publish.json`, which is committed to a **public** repo. The editor decided 2026-11-30 to keep them private, so the fun fact is written without them (`docs/decisions.md`).

## Why

A note like "no em dashes" or "don't open on a number" is a house rule. It holding on /digest and breaking on /today or /backstory is worse than no rule: the editor stops trusting that a note took. Putting the notes in the three functions that call the model, rather than in each prompt, is the only version that stays true. The previous design put them in each prompt, and every prompt written since (Today, Backstory v2, the T-0128 revise) forgot. Cost is a few lines of input per call.

Ruled out: adding notes to classifiers and search only by exclusion lists. The block tells the model when it does not apply, which is cheaper to maintain than a list that a future prompt would also forget. Whether the model honours that boundary is unverified. If a classifier starts misbehaving after a note is added, look here first.

Tested against the real functions with `fetch` captured, not against the real model.

## Check

```sh
python3 - <<'PY' || exit 1
import re
s = open('ntk-pulse/pulse.html').read()
assert s.count('api.anthropic.com/v1/messages') == 3, 'a model call outside ai/aiSearch/bsxModel would skip the notes'
def fn(name):
    i = s.index(name); j = s.index('{', i); d = 0
    for k in range(j, len(s)):
        d += {'{': 1, '}': -1}.get(s[k], 0)
        if d == 0: return s[i:k+1]
src = [fn(n) for n in ['function notesBlock(', 'function withNotes(', 'async function ai(', 'async function aiSearch(', 'async function bsxModel(', 'function bsxAddUsage(']]
open('/tmp/t0129check.js', 'w').write('\n'.join(src) + r"""
const SETTINGS={antKey:'k'}, BSX_OPUS='o', BSX_SONNET='s', BSX_OPUS_EFFORT='low';
let NOTES={items:[{text:'Never open on a number.'}]};
const sent=[]; globalThis.fetch=async(u,o)=>{ sent.push(JSON.parse(o.body).messages[0].content);
  return {json:async()=>({content:[{type:'text',text:'x'}],stop_reason:'end_turn',usage:{}})}; };
const n=t=>(t.match(/STANDING EDITORIAL NOTES\./g)||[]).length;
const bad=m=>{ console.log('bad:', m); process.exit(1); };
(async()=>{
  await ai('Write Today.'); await aiSearch('Find a chart.'); await bsxModel('s','Compose the Backstory page.',100);
  if (!sent.every(p=>n(p)===1 && p.includes('Never open on a number.'))) bad('a path lost the notes');
  await ai('Section prompt'+notesBlock()); if (n(sent[3])!==1) bad('notes doubled');
  await ai('Promote this note.',200,{notes:false}); if (n(sent[4])!==0) bad('opt-out ignored');
  NOTES={items:[]}; await ai('Plain.'); if (sent[5]!=='Plain.') bad('empty notes changed the prompt');
  console.log('ok');
})();
""")
PY
node /tmp/t0129check.js | grep -qx ok || { node /tmp/t0129check.js; exit 1; }
grep -q "await ai(prompt, 200, {notes:false})" ntk-pulse/pulse.html
```
