---
id: T-0130
title: Readers who add NTK to their home screen get one notification a day, when the digest is published
status: VERIFIED
tags: [infra, feature]
anchor: netlify/functions/push.js
---

## What

Asked for by the editor on 2026-12-03. The test group is 20 to 60 people, about 75% on iPhone and 25% on Android, who have been sent each edition as 1:1 iMessages. The editor ruled out email, group chats and a native app. The ask was for the digest to arrive natively on the phone. Before this branch the repo had no manifest, no service worker and no push code (measured 2026-12-03: `grep` for `serviceWorker`, `PushManager`, `webmanifest` returned nothing).

What was built:

- **Installable app.** Root `manifest.webmanifest`: `start_url` is `/digest` (the editor's call: /digest is the home screen, not the landing page), `scope` is `/` so `/today`, `/backstory` and `/me` open inside the app window, and there are icons in `icons/`. A root `sw.js` handles push and taps, with no fetch handler and no cache, because an offline copy of yesterday's edition would break the closure promise.
- **Sending.** At publish, `build_digest.py` writes `digest/data/edition.json` (date, `published_at`, lead headline), which the existing `git add digest/` commits. After a production deploy, Netlify calls `netlify/functions/deploy-succeeded.js`, which calls `push.js?mode=edition`. That sends if the edition is new and under 12 hours old. Storage is a Netlify Blobs store, `ntk-push`. Sending is through `web-push` with VAPID.
- **Reader side.** A "Morning alert" card at the top of Profile shows one of five states: off, on, iPhone-in-Safari steps, blocked in settings, unsupported. There is also a one-time ask sheet the first time NTK is opened from the home screen.
- **Editor side.** `push.js?mode=status&key=…` returns JSON of who receives, who has gone quiet and who is gone. `mode=test` sends a test alert to phones from the requesting site only. `mode=edition&force=1` is a manual resend.

**Setup the code cannot do:** three Netlify environment variables, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `PUSH_ADMIN_KEY`. Without them the app says alerts aren't set up and nothing sends.

**Confirmed 2026-12-07 on the PR #123 deploy preview:** the editor's iPhone, added to the home screen, subscribed through the one-time ask and received a test alert on the lock screen (Apple's push service answered 201). Blobs reads and writes work there. Two things found on the way: `consistency: 'strong'` throws `BlobsConsistencyError` in these Lambda-style functions, so the store uses the default; and with the default, a new phone can take up to a minute to appear in `list()` (status and sends), though `get()` sees it at once. That lag only costs a phone that subscribes in the minute before an edition alert, which then gets the next one.

**Still unverified:** Android delivery, and the edition alert itself: that `deploy-succeeded` fires after a real production publish and sends once. This ticket moves to VERIFIED after the first real edition alert arrives post-merge.

## Why

Habit products survive the decline of search and social referral; destinations people have to remember do not. The alert is how a reader who opted out of news gets reminded, without NTK owning an email list or a group chat. It is also the first piece of reader data NTK stores on a server. That is the push subscription and, if the reader gives one, a first name, which only the editor sees.

The promise shapes the design. There is **exactly one alert per edition, sent at most once**: the date is recorded before sending, so a retry or second deploy cannot double-send, and a missed alert breaks the promise less than a duplicate. Every alert carries the same `tag`, so an unread one is replaced, not stacked. There is no badge count. The alert waits for the deploy, not the publish commit, so a tap never lands on yesterday's edition.

**Two known limits, and what covers them:**
1. *Subscriptions lapse silently*, iPhone especially. Each day the app is opened with alerts on, it re-checks: a missing subscription is re-created and the server is told the phone is still there (`lastSeen`). Status lists anyone quiet for 14 days or more. `pushsubscriptionchange` in the service worker covers browsers that announce a rotation.
2. *A new phone, or deleting the icon, loses the reader with no fallback.* When the push service answers 404 or 410, the phone moves to a `gone/` list with its first name, so the editor knows whom to text. When it comes back, it leaves the list. The weak spot: a browser that silently replaces an endpoint leaves the old record to land in `gone/` later, a false "dropped". Read the status list as a prompt to ask, not as proof.

**Ruled out:**
- **Native app through TestFlight:** $99 a year, beta review, and builds that expire every 90 days, before anyone has shown they want the alert.
- **Hosted push services** (OneSignal and the like): third-party tracking code in front of readers.
- **Email and group chats:** the editor's call.
- **Hand-rolled push encryption** to avoid npm: the root `package.json` adds the stack's first two dependencies, `web-push` and `@netlify/blobs`. Netlify installs them and bundles them into the functions, and the site still has no build step. Hand-written crypto is exactly the kind of silent failure this repo has a history of.
- **Sending from the publish workflow:** it races the deploy.

The iPhone onramp (Share, then Add to Home Screen, open from the icon, allow) is the real cost. Its design is T-0140.

Verified 2026-12-10: the editor received the edition alert on their iPhone after a real production publish. Android delivery is still unverified.

## Check

```sh
# Wiring: the pieces exist and point at each other.
python3 - <<'PY' || exit 1
import json, re
m = json.load(open('manifest.webmanifest'))
assert m['start_url'].startswith('/digest') and m['scope'] == '/' and m['display'] == 'standalone'
app = open('digest/index.html').read()
assert 'rel="manifest" href="/manifest.webmanifest"' in app and "register('/sw.js'" in app, 'app no longer installs or registers sw.js'
assert "addEventListener('push'" in open('sw.js').read()
assert 'mode=edition' in open('netlify/functions/deploy-succeeded.js').read()
assert '"edition.json"' in open('ntk-pulse/build_digest.py').read()
assert re.search(r'git add [^\n]*\bdigest/', open('.github/workflows/pulse-publish.yml').read()), 'publish no longer commits digest/, so edition.json never ships'
deps = json.load(open('package.json'))['dependencies']
assert 'web-push' in deps and '@netlify/blobs' in deps
PY
# Behaviour: the real functions against stand-in storage and push service.
cat > /tmp/t0130check.js <<'JS'
const Module = require('module'), R = process.cwd();
const mem = new Map(), sent = [], gone = new Set();
const store = { async get(k){ const v = mem.get(k); return v === undefined ? null : JSON.parse(v); },
  async setJSON(k,v){ mem.set(k, JSON.stringify(v)); }, async delete(k){ mem.delete(k); },
  async list({prefix}){ return { blobs: [...mem.keys()].filter(k => k.startsWith(prefix)).map(key => ({key})) }; } };
const fakes = { '@netlify/blobs': { getStore: () => store, connectLambda(){} },
  'web-push': { setVapidDetails(){}, async sendNotification(s, b){ if (gone.has(s.endpoint)) { const e = new Error(); e.statusCode = 410; throw e; } sent.push(s.endpoint); } } };
const load = Module._load; Module._load = function (r, ...a) { return fakes[r] || load.call(this, r, ...a); };
Object.assign(process.env, { VAPID_PUBLIC_KEY: 'k', VAPID_PRIVATE_KEY: 'p', PUSH_ADMIN_KEY: 's' });
let edition = null;
global.fetch = async (u) => {
  if (u.includes('edition.json')) return edition ? { ok: true, json: async () => edition } : { ok: false, status: 404 };
  const q = Object.fromEntries(new URL(u).searchParams); const r = await push.handler({ httpMethod: 'POST', queryStringParameters: q, headers: {} });
  return { status: r.statusCode, text: async () => r.body };
};
const push = require(R + '/netlify/functions/push.js'), hook = require(R + '/netlify/functions/deploy-succeeded.js');
const sub = (ep, o, name) => push.handler({ httpMethod: 'POST', queryStringParameters: { mode: 'subscribe' }, headers: { origin: o },
  body: JSON.stringify({ subscription: { endpoint: ep, keys: { p256dh: 'p', auth: 'a' } }, name }) });
const deploy = (ctx) => hook.handler({ body: JSON.stringify({ payload: { context: ctx } }) });
const bad = (m) => { console.log('bad: ' + m); process.exit(1); };
(async () => {
  const A = 'https://web.push.apple.com/a', B = 'https://fcm.googleapis.com/fcm/send/b', P = 'https://fcm.googleapis.com/fcm/send/p';
  if ((await sub('https://evil.example/x', 'https://ntknews.org')).statusCode !== 400) bad('non-push endpoint accepted');
  await sub(A, 'https://ntknews.org', 'Sam'); await sub(A, 'https://ntknews.org', 'Sam'); await sub(B, 'https://ntknews.org', 'Lee');
  await sub(P, 'https://deploy-preview-1--x.netlify.app');
  if ([...mem.keys()].filter(k => k.startsWith('sub/')).length !== 3) bad('re-subscribe made a duplicate');
  await deploy('deploy-preview'); if (sent.length) bad('preview deploy alerted');
  edition = { date: 'old', published_at: new Date(Date.now() - 30 * 36e5).toISOString() };
  await deploy('production'); if (sent.length) bad('stale edition alerted (a code deploy days after a publish)');
  gone.add(B); edition = { date: 'new', published_at: new Date().toISOString(), lead: 'x' };
  await deploy('production');
  if (sent.join() !== A) bad('fresh edition should reach site phones only, once: ' + sent);
  await deploy('production'); if (sent.length !== 1) bad('second deploy same day re-alerted');
  const st = JSON.parse((await push.handler({ httpMethod: 'GET', queryStringParameters: { mode: 'status', key: 's' }, headers: {} })).body);
  if (st.gone.length !== 1 || st.gone[0].name !== 'Lee') bad('rejected phone not on the gone list with its name');
  if ((await push.handler({ httpMethod: 'GET', queryStringParameters: { mode: 'status', key: 'no' }, headers: {} })).statusCode !== 403) bad('status open without key');
  console.log('ok');
})();
JS
node /tmp/t0130check.js | grep -qx ok || { node /tmp/t0130check.js; exit 1; }
```
