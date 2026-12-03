---
id: T-0130
title: The photo credit shows when the reader taps the story's picture, and nowhere else
status: VERIFIED
tags: [digest, feature]
anchor: digest/index.html
---

## What

Asked for by the editor 2026-12-02: tapping a story's picture shows the picture with its credit bottom right. The credit is whatever the image library requires, passed through from Pulse unedited, and it is not shown on the story itself.

Measured 2026-12-02: Pulse already recorded `featuredImageCredit` for a Wikimedia Commons pick (the file's Artist, else Credit, then the license name; blank when the license is public domain or CC0) and sent it in the publish payload (`buildStoryPayload`). `build_stories_block` in `ntk-pulse/build_digest.py` wrote `featuredImage`, `overlayColor` and `overlayOpacity` and dropped the credit, so no published story has ever carried one. `grep -c featuredImageCredit digest/index.html` was 0.

Now the build writes the credit into the stories block when a story has both a picture and a credit. In `digest/index.html` the story's hero photo opens `openPhotoView()`: the stored picture whole on the dark ground, the credit bottom right in italic Newsreader (the design system's form for a credit line). An X in the top right corner closes it and returns to the story (asked for by the editor 2026-12-03); a tap anywhere else or Escape does the same, and closing the story closes it. A picture with no credit (Recraft, an upload, public domain) opens with none.

Checked in the local preview at 375px with a credit set by hand on the lead story: the overlay opens, the credit sits inside the picture's bottom right corner, the story text does not contain it, a tap closes the overlay and leaves the story open, and an empty credit renders nothing.

## Why

Commons licences other than public domain require attribution. NTK has been publishing those pictures with none, because the field was captured and then lost one step later. Nobody noticed, because Pulse shows "credit required" next to the picture and the payload carries it.

The credit is not edited anywhere, by design. Commons Artist fields can be long or odd ("Gage Skidmore from Surprise, AZ, United States of America"). The editor chose pass-through over a tidy line; the place to fix a bad credit is the picture choice.

Not done: the phone's back button closes the story, not the picture, because the overlay takes no history entry. The lead card on the Digest list still opens the story on tap, so the picture and its credit are one tap further in.

**Unverified:** whether a credit one tap away meets a CC BY licence's "reasonable manner" attribution. It is common practice on the web and nobody here has checked it with a lawyer. The credit carries the author and the licence name but no link to the source file or the licence text, which CC BY also asks for where practical. Pulse does not keep the Commons file URL on the story today; carrying it would be the next step if this matters.

## Check

```sh
python3 - <<'PY' || exit 1
import sys, subprocess
sys.path.insert(0, 'ntk-pulse')
import build_digest as b
base = dict(key='k', category='World', headline='H', lede='L', truth='t', prob='p', poss='q', lies='l',
            featuredImage='data:image/jpeg;base64,AAAA')
credit = 'Jane "JD" Doe \\ Agency · CC BY-SA 4.0'
blk = b.build_stories_block([dict(base, featuredImageCredit=credit), dict(base),
                             dict(base, featuredImage=None, featuredImageCredit='orphan')])
open('/tmp/t0130check.js', 'w').write(blk + '\nconsole.log(JSON.stringify(stories.map(s => s.featuredImageCredit || null)));')
out = subprocess.run(['node', '/tmp/t0130check.js'], capture_output=True, text=True).stdout.strip()
import json
assert json.loads(out or 'null') == [credit, None, None], 'credit did not survive the build: ' + out

pulse = open('ntk-pulse/pulse.html').read()
assert 'featuredImageCredit: s.featuredImageCredit || null' in pulse, 'Pulse no longer sends the credit at publish'

app = open('digest/index.html').read()
assert 'id="storyHeroImageWrap" style="display:none;" onclick="openPhotoView()"' in app, 'the story photo no longer opens the picture'
assert ".photo-view-credit').textContent = s.featuredImageCredit || ''" in app, 'the picture view no longer shows the credit'
assert 'class="photo-view-close" aria-label="Close photo"' in app, 'the picture view lost its close X'
assert app.count('s.featuredImageCredit') == 1, 'the credit is read somewhere other than the picture view'
PY
```
