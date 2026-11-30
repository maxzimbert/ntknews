---
id: T-0128
title: The editor can revise one part of Today with a note, and Today ends in a watch list that says what to look for
status: VERIFIED
tags: [pulse, feature]
anchor: ntk-pulse/pulse.html
---

## What

Asked for by the editor 2026-11-30. That day's Today was "broadly ok except the anthropic section misses expectations", and its "few things to watch" bullets were vague. The first gave a date and a senator's quote but not what to look for. Until now Pulse's Today tab offered only Generate Today (redo everything) and a free-text editor. Story sections already had **revise** with a note box (`reviseSection`), and Today never got the same control.

Today now splits on its blank lines into parts: each prose paragraph, labelled by the stories it tags, and the watch list. Each part has **revise**, a note box and **rewrite**. The model gets the editor's note, the whole overview with the part marked (so the rewrite still flows), and the finished Truths/Probabilities/Possibilities of that part's stories (all stories for the watch list). Only that part is replaced. Every other part, hand edits included, stays word for word. There is one-step **undo**, and a warning if a rewrite drops a story's onramp link.

The Today prompt now asks for a fixed watch list at the end: a "What to watch:" line, then one to three bullets. Each says when (inside 14 days), what will happen and what the likely results would mean. They are drawn from Probabilities, with no invented events and none when nothing is coming up. The format is plain markdown bullets, which `renderTodayOverviewHtml` in `digest/index.html` already renders, so the digest is untouched.

Tested 2026-11-30 against that day's published Today, both in a local Pulse with the model mocked and in node: 6 parts found (5 prose, 1 watch). A revise changed only its part and saved it. Undo restored it, an empty reply changed nothing, and the raw editor still opens and saves. **Not tested against the real model.** Whether the new prompt actually produces better watch bullets, and whether rewrites keep the voice, is unverified until the editor uses it.

## Why

The cost of the old tab was all or nothing: one weak paragraph meant regenerating everything, losing the parts that worked and paying for the whole call again, or hand-editing prose that needed a rethink rather than a word change. A revise is one short call (800 tokens out), much cheaper than a full regeneration.

Ruled out: revising strictly per story. Today's paragraphs mix stories on purpose (the prompt asks for connective prose: "three other stories turn on the same hinge"), and cutting by story would break that. Paragraphs are the natural seams. The label shows which stories each one covers, so it still reads as per story.

The watch list was a prompt gap, not a model failure. The prompt never asked for one. The model added bullets under "bullets only where list-shaped" with no rule for what makes a watch item useful. Probabilities already require "something to watch in 1-14 days" (`docs/voice.md`), so the watch list draws on finished, edited copy rather than new claims.

Found while building: standing editorial notes (`notesBlock()`) reach story sections but not Today, either at generation or at revise. Left alone here, since that may be deliberate. Worth a decision if a standing note ever needs to govern Today too.

## Check

```sh
python3 - <<'PY' || exit 1
import json, re
s = open('ntk-pulse/pulse.html').read()
def fn(name):
    i = s.index(name); j = s.index('{', i); d = 0
    for k in range(j, len(s)):
        d += {'{': 1, '}': -1}.get(s[k], 0)
        if d == 0: return s[i:k+1]
mark = re.search(r'const TODAY_MARK_RE = [^\n]+', s).group(0)
src = [mark] + [fn(n) for n in ['function todayParts(', 'function todayPartLabel(', 'function makeTodayRevisePrompt(',
    'async function reviseTodayPart(', 'function undoTodayRevise(', 'function autoParagraph(', 'function fixBoldSpacing(',
    'function todayInputBlock(', 'function makeTodayPrompt(', 'function extractTruthsTags(']]
i = s.index('today:`You are producing TODAY'); prompt = s[i:s.index('`\n};', i)]
assert 'WHAT TO WATCH' in prompt and 'What to watch:' in prompt and '14 days' in prompt, 'watch-list rule missing from the Today prompt'
text = ("Nvidia rose [STORY: k1 | Nvidia].\n\nA connecting line.\n\nAnthropic delayed its model [STORY: k2 | Anthropic].\n\n"
        "What to watch:\n\n- Tuesday: a hearing.\n- Dec. 3: a return.")
open('/tmp/t0128check.js', 'w').write('\n'.join(src) + """
const GLOBAL='G', VOICE_REF='V', SEC_PROMPTS={today:'T'};
let LINEUP=[{key:'k1',packages:{truths:'[HEADLINE: N] nbody'}},{key:'k2',packages:{truths:'[HEADLINE: A] abody'}}];
let TODAY_OV={text:%s}; const saveToday=()=>{}, render=()=>{};
let P='', R=''; async function ai(p){ P=p; return R; }
const bad=m=>{ console.log('bad:', m); process.exit(1); };
(async()=>{
  const ps=todayParts(TODAY_OV.text);
  if (ps.map(p=>p.kind).join()!=='prose,prose,prose,watch') bad('parts '+ps.map(p=>p.kind));
  R='Anthropic paused to finish safety work [STORY: k2 | Anthropic].';
  await reviseTodayPart(2,'lead with why');
  const a=todayParts(TODAY_OV.text);
  if (!ps.every((p,i)=> i===2 ? a[i].text===R : a[i].text===p.text)) bad('a revise touched other parts');
  if (!P.includes('lead with why') || !P.includes('abody') || P.includes('nbody')) bad('prompt lacks note or right story');
  R='What to watch:\\n\\n- Tuesday: if X, then Y.'; await reviseTodayPart(3,'');
  if (todayParts(TODAY_OV.text)[3].kind!=='watch' || !P.includes('nbody')) bad('watch revise');
  R='no link'; await reviseTodayPart(2,'x'); if (!/dropped the link/.test(TODAY_OV.status)) bad('no lost-link warning');
  undoTodayRevise(); if (!TODAY_OV.text.includes('safety work')) bad('undo');
  const t=TODAY_OV.text; R=''; await reviseTodayPart(0,'x'); if (TODAY_OV.text!==t) bad('empty reply changed text');
  console.log('ok');
})();
""" % json.dumps(text))
PY
node /tmp/t0128check.js | grep -qx ok || { node /tmp/t0128check.js; exit 1; }
grep -q "textarea.body-edit')) return" ntk-pulse/pulse.html
```
