---
id: T-0148
title: The morning alert is calm, rotating copy by default, and names the lead only when the editor ticks it in Pulse
status: BUILT
tags: [feature, editorial]
anchor: netlify/push-bullpen.js
---

## What

Asked for by the editor on 2026-12-16. Before this, every edition alert said "Today’s digest is out" with the lead
headline as the body (`editionPayload()` in `netlify/push-lib.js`, measured 2026-12-16). The editor wants alert copy
that is generic, does not tease or exploit a curiosity gap, and calmly invites the reader to check in, drawn at random
from a pool. A news-led alert stays available as a choice.

Built:

- **The bullpen**, `netlify/push-bullpen.js`: 9 headlines (left-handers, L01 to L09) and 9 descriptions
  (right-handers, R01 to R09). Each calm alert takes one of each. Each side is a shuffled bag: every arm pitches once
  a cycle, and the arm that closed a cycle never opens the next. The roster and the copy rules are in
  `docs/push-bullpen.md`.
- **The log.** Every appearance (date, mode, lefty, righty, sent at, forced) is kept in Blobs under `state/bullpen`,
  the last 400. The push status page shows a `bullpen` block with who is left to pitch and the last 30 appearances.
- **The toggle.** A box beside *Publish to digest* in Pulse, "alert names the lead". It is off on every load. Pulse
  sends `alert_mode` in `lineup-publish.json`; `build_digest.py` writes `alertMode` into both `edition.json` writes;
  `alertEdition()` reads it. Only an explicit `news` names the lead.

Tested 2026-12-16 with stand-ins for web-push, Blobs and fetch: 100 editions, every tenth news. All 90 calm alerts came
from the roster, each lefty pitched exactly 10 times, no arm twice in a row, news alerts carried the lead, a same-day
retry drew nothing. `build_digest.py` was run on a copy of the repo against the current lineup: `news`, `calm` and a
missing field gave `news`, `calm` and `calm` in `edition.json`. The Pulse box was seen beside the button, and ticking it
changed the export to `news`.

**Unverified:** a calm alert arriving on a real phone after a real publish, and the status page's `bullpen` block in
production.

## Why

The alert is the friends test's only daily reminder (`docs/decisions.md`, 2026-12-15). A headline in a notification is
the outlet's oldest hook, and a reader who has opted out of news reads a teased lead the way they read everyone else's.
A calm, generic line matches the closure promise. It says the edition is ready and that it ends, and it leaves what is
in it to the app. Generic copy also never misstates a story, which a lead squeezed onto a lock screen can.

Fixed copy, not model-written: it costs nothing per alert and cannot drift into a hook. The editor can read every line
that will ever go out. Rotation, not one fixed line, so the alert does not turn into wallpaper. The tick is not saved,
so a news day is always a decision taken that day, never a setting left on (`docs/decisions.md`, 2026-12-16).

The pair is drawn and logged before sending, for the same reason the edition date is: a retry must not send a second,
different alert. T-0147's check was changed to test both modes, because it had asserted every alert carries the lead.

## Check

```sh
set -e
TMP=$(mktemp -d)
cat > "$TMP/t.js" <<'JS'
// 30 editions through alertEdition, every fifth a news day, with stand-ins for web-push, Blobs and fetch.
const Module = require('module'), path = require('path'), R = process.argv[2];
const sent = [], blobs = new Map([['sub/a', { subscription: { endpoint: 'https://push/a', keys: {} }, origin: 'https://ntknews.org' }]]);
const st = { get: async k => blobs.has(k) ? JSON.parse(JSON.stringify(blobs.get(k))) : null, setJSON: async (k, v) => { blobs.set(k, v); },
  delete: async k => { blobs.delete(k); }, list: async ({ prefix } = {}) => ({ blobs: [...blobs.keys()].filter(k => k.startsWith(prefix || '')).map(key => ({ key })) }) };
const stubs = { 'web-push': { setVapidDetails() {}, sendNotification: async (s, b) => { sent.push(JSON.parse(b)); } }, '@netlify/blobs': { getStore: () => st } };
const orig = Module._load; Module._load = function (r, ...a) { return stubs[r] || orig.call(this, r, ...a); };
Object.assign(process.env, { VAPID_PUBLIC_KEY: 'x', VAPID_PRIVATE_KEY: 'y' });
const lib = require(path.resolve(R, 'netlify/push-lib.js')), pen = require(path.resolve(R, 'netlify/push-bullpen.js'));
const bad = m => { console.error(m); process.exit(1); };
(async () => {
  if (pen.LEFTIES.length < 5 || pen.RIGHTIES.length < 5) bad('bullpen too thin to rotate');
  const all = pen.LEFTIES.concat(pen.RIGHTIES).map(a => a.text);
  if (all.some(t => /—|!|\?|breaking|don.t miss|you won.t believe|you.ll want/i.test(t))) bad('bullpen copy breaks the rules: ' + all.filter(t => /—|!|\?|breaking|miss|believe|want/i.test(t)));
  let ed; global.fetch = async () => ({ ok: true, json: async () => ed });
  for (let i = 1; i <= 30; i++) {
    ed = { date: 'd' + i, publishedAt: new Date().toISOString(), stories: [{ headline: 'LEAD' + i }], alertMode: i % 5 === 0 ? 'news' : undefined };
    if (!(await lib.alertEdition('https://ntknews.org', false)).alerted) bad('edition ' + i + ' not alerted');
  }
  const calm = sent.filter((p, i) => (i + 1) % 5), news = sent.filter((p, i) => !((i + 1) % 5));
  if (!news.every((p, i) => p.body === 'LEAD' + (i + 1) * 5)) bad('news alert does not name the lead');
  if (!calm.every(p => pen.LEFTIES.some(a => a.text === p.title) && pen.RIGHTIES.some(a => a.text === p.body))) bad('calm alert not from the bullpen');
  for (let i = 1; i < calm.length; i++) if (calm[i].title === calm[i - 1].title || calm[i].body === calm[i - 1].body) bad('an arm pitched twice running');
  const n = pen.LEFTIES.length; if (new Set(calm.slice(0, n).map(p => p.title)).size !== n) bad('first cycle repeated a lefty');
  const log = blobs.get('state/bullpen').log;
  if (log.length !== 30 || log.filter(e => e.mode === 'news' && !e.left).length !== 6) bad('log does not hold every appearance');
  await lib.alertEdition('https://ntknews.org', false);
  if (sent.length !== 30 || blobs.get('state/bullpen').log.length !== 30) bad('same-day retry drew again');
  console.log('bullpen ok');
})().catch(e => bad(e.stack));
JS
node "$TMP/t.js" .
rm -rf "$TMP"
# The toggle reaches edition.json: Pulse exports it, the build writes it.
grep -q 'id="alert-news"' ntk-pulse/pulse.html
grep -q "alert_mode: ALERT_NEWS ? 'news' : 'calm'" ntk-pulse/pulse.html
python3 - <<'PY'
import re
src = open('ntk-pulse/build_digest.py').read()
assert src.count('"alertMode": alert_mode') == 2, 'build no longer writes alertMode into both edition.json records'
assert re.search(r'payload\.get\("alert_mode"\) == "news"', src), 'build no longer reads the Pulse toggle'
PY
```
