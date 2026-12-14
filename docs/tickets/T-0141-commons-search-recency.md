---
id: T-0141
title: Pulse's photo search puts recent photos of an event or place first, without hiding older ones
status: BUILT
tags: [pulse, feature]
anchor: ntk-pulse/pulse.html:851
---

## What

The editor reported on 2026-12-14 that Commons results are often out of date: a search for a news event
like the G20 should open on the current G20, and a place should show how it looks now. Measured the same
day by running the real `commonsSearch` from Node against live Commons. "G20" opened on a 2014 Rome
working-group photo; of the first twelve tiles, the newest was from 2021, and three were maps. "Kyiv"
had an 1898 stereo card in fifth place and a 1987 print in tenth.

Cause, read from the code: no part of the ranking used the date. `commonsGroup` sorted by tier and then by
closeness to 16:9; the keyword search used Commons' relevance order, which favours old, heavily described
files; the category search read members alphabetically.

Built in `ntk-pulse/pulse.html`:

1. **Newest first, as well as most relevant.** The keyword search and the depicts search
   (`haswbstatement:P180=`) each run a second time with `gsrsort=create_timestamp_desc`. The category
   run reads members newest-added first (`gcmsort=timestamp&gcmdir=desc`) in place of alphabetical,
   same request count.
2. **Age is a ranking cost, not a filter.** Inside `commonsGroup`: cost = log2(1 + years old) +
   keyword-only penalty + distance from 16:9. Age comes from the date taken, or the upload date
   (`iiprop=timestamp`) when there is none. Nothing is dropped for being old.
3. **The keyword-only penalty phases in over a photo's first year** (3 × min(1, years)). The first
   version charged it in full and buried the story: the G20 Miami summit was on 2026-12-14, Commons
   already held that day's photos (Rubio at the plenary, the leaders' family photo), and the newest-first
   run found them, but nobody had yet tagged them as depicting G20, so 2023 tagged files outranked them.
   Tagging trails upload by days or weeks, so a fresh untagged match is normal, not loose. After a year,
   a tagged photo up to about seven years old beats an untagged one again.
After, same day, real `commonsSearch` from Node against live Commons:

- **"G20":** the first five tiles are that day's Miami summit (the leaders' family photo, Rubio at the
  plenary, the UK Prime Minister's working session, arrival and family photo), then the summit logo.
  Older tagged G20 photos (2023–2025) start at tile 10.
- **"Kyiv":** first tile is the 11 December 2026 attack in Kyiv; the rest of the first twelve are
  2025–2026. The 1898 and 1987 images are still in the results, lower down.

The cost, seen in the same run: fresh keyword matches carry noise. Tiles 7–9 for "G20" were two museum
coins catalogued "G21" and a NASA batch, all uploaded that day. The editor picks, so this is noise in
the grid, not a wrong photo shipped. **Unverified in a browser and on GitHub Pages Pulse** until this
merges and the editor searches.

## Why

The photo is the first thing a reader sees, and for a news digest an old photo of a recurring event
misinforms quietly: a 2014 ministerial on a 2026 summit story says something false about who was there.
Commons is the only route to a free photo of a real person or event (`docs/decisions.md`, "Images and
illustration"; T-0116).

Ruled out: a date cutoff ("nothing before 2020"). The editor said plainly that an old photo is sometimes
the right one, and a cutoff would hide history behind a setting nobody remembers changing. Age is a
cost, so old photos sink but stay reachable.

Proposed and set aside for now: opening the newest year-named subcategory of a recurring event (the
"2025 G20 Johannesburg summit" category under G20). It would likely fix the G20 case outright; the
editor chose to ship 1 and 2 first.

Limit that no ranking fixes: Commons gets news photos late. Government feeds and some Flickr
photographers are imported within days; wire photos never arrive. For last week's event, Commons may
simply have nothing yet.

Cost: a search now makes up to two more Commons requests (12 at most, was 10), still free. Testing from
Node hit Commons' rate limit (HTTP 429) after a single search plus a couple of probes on 2026-12-14, much
sooner than T-0116 recorded; it lifted within a few minutes. In the Kyiv run above one of the five searches got a 429 and was dropped; the
results still came back from the other four. A failed run is dropped without any sign, so a rate-limited newest-first
run would quietly bring back the old order. Unverified whether a browser gets the same limit.

## Check

```sh
# Run the real ranking code on fixture photos dated relative to today.
# Pass: a recent tagged photo outranks an exactly-16:9 tagged one from ten years
# ago; an untagged photo from today outranks a tagged one from three years ago
# (today's summit), but an untagged one two years old does not; an undated photo
# uploaded this week ranks as recent; a photo from 1898 is still in the results.
# And the search asks Commons for newest uploads.
node - <<'JS'
const s = require('fs').readFileSync('ntk-pulse/pulse.html', 'utf8');
const grab = n => { const i = s.indexOf('function ' + n + '('); return i < 0 ? '' : s.slice(i, s.indexOf('\n}\n', i) + 2); };
const bad = [];
let lib;
try { lib = new Function(grab('commonsText') + grab('commonsItem') + grab('commonsBatchKey') + grab('commonsGroup') +
  'return {commonsItem, commonsGroup};')(); } catch (e) { bad.push('Commons helpers do not load: ' + e.message); }
const Y = new Date().getFullYear();
const ago = days => new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
const page = (title, w, h, date, ts) => ({ title, imageinfo: [{ width: w, height: h, mime: 'image/jpeg',
  url: 'https://upload.wikimedia.org/x.jpg', thumburl: 'https://thumb.wikimedia.org/x/1280px-x.jpg',
  timestamp: ts || '2015-01-01T00:00:00Z',
  extmetadata: { DateTimeOriginal: { value: date }, LicenseShortName: { value: 'CC BY-SA 4.0' } } }] });
if (lib) {
  const order = list => lib.commonsGroup(list.filter(Boolean)).map(g => g.items[0].title);
  const item = (p, tier) => lib.commonsItem(p, tier);
  const a = order([item(page('File:Old summit wide.jpg', 1600, 900, ago(10 * 365)), 0),
                   item(page('File:New summit.jpg', 1500, 1000, ago(60)), 0)]);
  if (a[0] !== 'File:New summit.jpg') bad.push('a ten-year-old photo outranks a recent one of the same subject: ' + a.join(' | '));
  const b = order([item(page('File:Untagged today.jpg', 1500, 1000, ago(0)), 1),
                   item(page('File:Tagged three years.jpg', 1600, 900, ago(3 * 365)), 0)]);
  if (b[0] !== 'File:Untagged today.jpg') bad.push('today\'s untagged photos sit below an older tagged one: ' + b.join(' | '));
  const b2 = order([item(page('File:Untagged two years.jpg', 1600, 900, ago(2 * 365)), 1),
                    item(page('File:Tagged three years.jpg', 1600, 900, ago(3 * 365)), 0)]);
  if (b2[0] !== 'File:Tagged three years.jpg') bad.push('tagging no longer counts once a photo has had time to be tagged: ' + b2.join(' | '));
  const c = order([item(page('File:Undated new upload.jpg', 1600, 900, '', ago(3) + 'T00:00:00Z'), 0),
                   item(page('File:Dated old.jpg', 1600, 900, ago(12 * 365)), 0)]);
  if (c[0] !== 'File:Undated new upload.jpg') bad.push('an undated photo uploaded this year is not ranked by its upload date: ' + c.join(' | '));
  const d = order([item(page('File:Stereo card 1898.jpg', 1600, 900, '1898'), 0),
                   item(page('File:Street now.jpg', 1600, 900, ago(30)), 0)]);
  if (!d.includes('File:Stereo card 1898.jpg')) bad.push('old photos are filtered out instead of ranked lower');
}
const search = s.slice(s.indexOf('async function commonsSearch('), s.indexOf('async function searchStoryCommons('));
if (!/create_timestamp_desc/.test(search)) bad.push('the search no longer asks Commons for newest uploads');
if (!/iiprop=[^'"]*timestamp/.test(s)) bad.push('upload dates are not requested, so undated photos cannot be ranked by age');
bad.forEach(x => console.log(x));
process.exit(bad.length ? 1 : 0);
JS
```
