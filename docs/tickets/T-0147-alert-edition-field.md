---
id: T-0147
title: The morning alert fires after a real publish, whichever shape edition.json is left in
status: VERIFIED
tags: [infra, defect]
anchor: netlify/push-lib.js
---

## What

No edition alert has ever gone out from production. Measured 2026-12-15 on the push status
page: one iPhone subscribed on ntknews.org since 2026-12-07, `lastSent` null, `lastEdition`
null, though editions were published on 2026-12-09 and 2026-12-10.

Cause: `build_digest.py` writes `digest/data/edition.json` twice at publish. First comes the
alert's record (`published_at`, `lead`, line 1117). Then T-0133's email record (line 1172,
added 2026-12-08) overwrites it with `publishedAt` and a `stories` list. `alertEdition()`
read `edition.published_at`, got `undefined`, computed the age as NaN, and skipped every
publish as stale. Running the unfixed code against the live file reproduces it:
`{"skipped":"edition 2026-12-10 is NaNh old"}`.

**Built:** `editionFacts()` in `netlify/push-lib.js` reads `publishedAt` or `published_at`,
and the lead from `lead` or `stories[0].headline`. Tested with stand-ins for web-push,
Blobs and fetch: a fresh edition in the email's shape alerts once with the lead headline,
a second run the same day is skipped, a stale edition is skipped, and the old shape still
alerts. Since 2026-12-16 the lead is named only when the editor ticks "alert names the lead" in
Pulse; otherwise the alert is calm copy from the bullpen (`docs/push-bullpen.md`), and the check
covers both. **Unverified until the first real publish after merge:** that the phone receives it.
Then the push status page should show `lastEdition` set.

## Why

The friends test depends on this. Invites go out once by iMessage, and after that the
morning alert is the only daily reminder (`docs/decisions.md`, 2026-12-15). Without it,
friends would set up the home-screen app and then never hear from NTK.

How it hid: T-0130 was confirmed with a test alert, and the test mode skips the freshness
check. The one step left unverified, the edition alert after a real publish, was exactly
the one that broke, a day later, through a file another feature reused. Two writers to one
file is the underlying fault. Ruled out for now: removing the first write or renaming the
email's fields, which would touch the email job (`scripts/digest-email.mjs`,
`subscription.js`) days before the test. The reader accepts both shapes instead, and the
check runs against the committed `edition.json`, so a future change to that file's shape
fails here.

Verified 2026-12-17: after the 2026-12-16 publish the push status page shows `lastEdition` 2026-12-16 sent at 22:49Z to 1 of 1 phones, 0 failed, and the editor's iPhone received it.

## Check

```sh
set -e
TMP=$(mktemp -d)
cat > "$TMP/t.js" <<'JS'
// Runs alertEdition end to end with stand-ins for web-push, Blobs and fetch.
const Module = require('module'), path = require('path');
const sent = [];
const blobs = new Map([['sub/a', { endpoint: 'https://push/a', keys: {}, origin: 'https://ntknews.org' }]]);
const fakeStore = {
  get: async (k) => blobs.has(k) ? blobs.get(k) : null,
  setJSON: async (k, v) => { blobs.set(k, v); },
  delete: async (k) => { blobs.delete(k); },
  list: async ({ prefix } = {}) => ({ blobs: [...blobs.keys()].filter(k => k.startsWith(prefix || '')).map(key => ({ key })) }),
};
const stubs = {
  'web-push': { setVapidDetails() {}, sendNotification: async (sub, body) => { sent.push(JSON.parse(body)); return { statusCode: 201 }; } },
  '@netlify/blobs': { getStore: () => fakeStore },
};
const orig = Module._load;
Module._load = function (req, ...a) { return stubs[req] || orig.call(this, req, ...a); };
process.env.VAPID_PUBLIC_KEY = 'x'; process.env.VAPID_PRIVATE_KEY = 'y';
const lib = require(path.resolve(process.argv[2], 'netlify/push-lib.js'));
const live = require(path.resolve(process.argv[2], 'digest/data/edition.json'));
(async () => {
  // The shape publish actually leaves behind, made fresh.
  // With the Pulse toggle on ('news'), the alert names the lead.
  const fresh = Object.assign({}, live, { publishedAt: new Date().toISOString(), alertMode: 'news' });
  global.fetch = async () => ({ ok: true, json: async () => fresh });
  const out = await lib.alertEdition('https://ntknews.org', false);
  if (!out.alerted) throw new Error('fresh edition (email shape) not alerted: ' + JSON.stringify(out));
  if (!sent[0] || !sent[0].body || sent[0].body !== live.stories[0].headline) throw new Error('news alert body is not the lead headline: ' + JSON.stringify(sent[0]));
  const again = await lib.alertEdition('https://ntknews.org', false);
  if (!again.skipped) throw new Error('second run for the same date alerted again');
  // Toggle off (the default, 2026-12-16): calm copy from the bullpen, never the lead.
  const pen = require(path.resolve(process.argv[2], 'netlify/push-bullpen.js'));
  blobs.delete('state/edition');
  global.fetch = async () => ({ ok: true, json: async () => Object.assign({}, live, { publishedAt: new Date().toISOString(), alertMode: 'calm' }) });
  if (!(await lib.alertEdition('https://ntknews.org', false)).alerted) throw new Error('calm edition not alerted');
  const calm = sent[sent.length - 1];
  if (!pen.LEFTIES.some(a => a.text === calm.title) || !pen.RIGHTIES.some(a => a.text === calm.body)) throw new Error('calm alert not from the bullpen: ' + JSON.stringify(calm));
  // An old edition must not alert.
  blobs.delete('state/edition');
  global.fetch = async () => ({ ok: true, json: async () => Object.assign({}, live, { publishedAt: '2026-01-01T00:00:00Z' }) });
  if (!(await lib.alertEdition('https://ntknews.org', false)).skipped) throw new Error('stale edition alerted');
  // The alert's original shape still works.
  global.fetch = async () => ({ ok: true, json: async () => ({ date: '2099-01-01', published_at: new Date().toISOString(), lead: 'L' }) });
  if (!(await lib.alertEdition('https://ntknews.org', false)).alerted) throw new Error('old shape not alerted');
  console.log('alert ok: email-shape edition alerts once, news names the lead, calm uses the bullpen, stale skipped, old shape alerts');
})().catch((e) => { console.error(e.message); process.exit(1); });
JS
node "$TMP/t.js" .
rm -rf "$TMP"
```
