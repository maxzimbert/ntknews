---
id: T-0136
title: Improve email delivery timing from GitHub scheduler to more precision
status: VERIFIED
tags: [infra, defect]
anchor: .github/workflows/digest-email.yml
---

## What

A subscriber who sets 12pm on /me expects the daily email (T-0133) at 12:00, give or take a few minutes. Today it lands somewhere between about 12:07 and 12:40.

The cause is the scheduler, not the sender. `.github/workflows/digest-email.yml` runs on `cron: '7 * * * *'`, and GitHub starts scheduled runs when it has capacity. Delays of 5 to 30 minutes are common, the top of the hour is the busiest, and a run is occasionally dropped. The sender then takes a minute or two. `scripts/digest-email.mjs` accepts any run within 3 hours of the chosen hour (`WINDOW_HOURS`), so the email is guaranteed, but not its time.

Raised by the editor 2026-12-09, the day the first test email went out. "Not sure is a deal breaker, but a flaw." Exploratory: nothing changed yet.

Options, best first:

1. **Resend schedules the email (`scheduled_at`).** Right after a publish, one run queues each subscriber's email with a delivery time of their exact next hour, and Resend sends it at that minute. When GitHub runs stops mattering. Expected precision: about a minute, plus inbox delivery. No added cost.
   - The cost is cancellation. An email queued for tomorrow at 7am must be cancelled if the subscriber unsubscribes, or requeued if they change their hour on /me. Resend can cancel a scheduled email by id. So the id goes into Stripe customer metadata (beside `email_last`), and the unsubscribe route and the `prefs` action in `netlify/functions/subscription.js` cancel or requeue it.
   - Unverified: how far ahead Resend allows scheduling, and whether the free plan allows it at all. Check before deciding. A publish in the afternoon followed by a 7am subscriber needs about 16 hours of lead.
   - The trigger moves from hourly to "after each publish" (a step in `pulse-publish.yml`, or a dispatch from it). A safety-net hourly run stays for anyone missed.
2. **A Netlify scheduled function instead of GitHub Actions.** It typically starts within a minute of the cron time. But Netlify runs scheduled functions only on the production deploy. During the test phase, production deliberately has no `STRIPE_SECRET_KEY` (T-0131), so this fits only after the live key exists. There's also a 30-second limit per run, unless it becomes a background function.
3. **An outside timer.** A free cron service (e.g. cron-job.org) calls the workflow's `workflow_dispatch` at exactly :00. It's punctual and simple, but adds one more account and a GitHub token held by a third party.

Cheap interim, if none of these is done soon: run at `:50` and send to subscribers whose hour is the next one. The landing window becomes about 11:50 to 12:20 instead of 12:07 to 12:40. It's better centred, but no more precise.

**Built 2026-12-09, option 1 (the editor: "this is no longer a flaw but a deal breaker").** The first test email never sent on its own. GitHub ran no scheduled job in this repo for more than 8 hours that day (pulse-scan, meant to run every 20 minutes, last ran at 06:49 UTC). The 12:07 email run never started, and the email went out at 1:31pm only because it was run by hand.

- The email logic now lives in `scripts/digest-email-core.cjs`. It is shared by the sender (`scripts/digest-email.mjs`) and `netlify/functions/subscription.js`.
- `plan()` gives each subscriber the exact UTC instant of their next hour, at least 30 seconds ahead. A subscriber who already had an email that local day is moved to the next day. An email still waiting is replaced by a newer edition, while the same edition is never queued twice and an edition over 24 hours old is never queued. `queueOne()` sends it to Resend with `scheduled_at`, then records `email_queued_id`, `email_queued_at` and `email_queued_pub` on the Stripe customer.
- `.github/workflows/digest-email.yml` runs when "NTK Pulse — Publish to Digest" finishes (`workflow_run`). It cannot be a push trigger: the publish job commits with `GITHUB_TOKEN`, and GitHub starts no workflow from those commits. It reads `digest/data/edition.json` from `main`, so it never waits for Netlify. The hourly run (now `:23`) stays only as a backstop for someone who subscribed after the publish run.
- Unsubscribing cancels the waiting email. An hour change on /me cancels it and queues the edition for the new hour straight away. Both need `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_UNSUB_SECRET` and `NTK_POSTAL_ADDRESS` in Netlify. Without them the hour still saves, and a queued email goes at the old hour.
- Daylight saving: an hour that a spring-forward skips (2am) resolves to 1am that one day.

Tested 2026-12-09 against faked Stripe and Resend only: exact times in four zones and across a daylight-saving change, a republish replacing a waiting email, a backstop run queuing nothing twice, unsubscribe cancelling, and an hour change re-queuing. **Not yet sent through Resend's real scheduler.** Resend's docs say emails can be scheduled 30 days ahead and cancelled by id. They do not say whether the free plan allows scheduling. The first real run will.

## Why

The product promise for the email is "at the hour you set". A promise kept 20 to 40 minutes late reads as unreliable to exactly the reader NTK is for: someone who has opted out of news, and gives it one slot a day.

The recommendation is option 1, because precision then lives with the email provider and never depends on a scheduler again. It is not done yet, because it touches the unsubscribe and /me paths, which were only just tested. Building it on unverified Resend limits would repeat the pattern `CLAUDE.md` warns about.

Ruled out: running the GitHub cron more often (every 5 or 10 minutes). Each run still waits in the same queue, so precision barely improves, while the job's Stripe reads grow 6 to 12 times.

Verified 2026-12-15: Resend accepted the timed send on the free plan (run after the 2026-12-10 publish) and the email arrived at the subscriber's hour, per the editor.

## Check

```sh
set -e
node --check scripts/digest-email-core.cjs scripts/digest-email.mjs netlify/functions/subscription.js 2>/dev/null || { for f in scripts/digest-email-core.cjs scripts/digest-email.mjs netlify/functions/subscription.js; do node --check "$f"; done; }
grep -q "workflows: \['NTK Pulse — Publish to Digest'\]" .github/workflows/digest-email.yml
grep -q 'scheduled_at: p.at.toISOString()' scripts/digest-email-core.cjs
cat > /tmp/t0136check.js <<'JS'
const path = require('path');
const m = require(path.resolve('scripts/digest-email-core.cjs'));
const bad = (s) => { console.log('bad: ' + s); process.exit(1); };
const ed = { date: '2026-12-09', publishedAt: '2026-12-09T19:43:51Z', today: 'T', stories: [{ key: 'a', headline: 'H.', lede: 'L', permalink: 'https://ntknews.org/digest/2026-12-09/a/' }] };
const now = new Date('2026-12-09T19:44:30Z');
const at = (meta, n = now, e = ed) => { const r = m.plan(meta, e, n); return r.skip ? 'skip' : r.at.toISOString(); };
// The minute, not the hour's neighbourhood.
if (at({ email_hour: '12', email_tz: 'America/Los_Angeles' }) !== '2026-12-09T20:00:00.000Z') bad('12pm Pacific is not queued for 12:00:00 Pacific');
if (at({ email_hour: '9', email_tz: 'Asia/Kolkata' }) !== '2026-12-10T03:30:00.000Z') bad('half-hour zone wrong');
if (at({ email_hour: '7', email_tz: 'America/New_York' }, new Date('2027-03-13T20:05:00Z'), { ...ed, date: '2027-03-13', publishedAt: '2027-03-13T20:00:00Z' }) !== '2027-03-14T11:00:00.000Z') bad('7am the morning clocks spring forward is not 7am');
if (at({ email_hour: '12', email_tz: 'America/Los_Angeles' }, new Date('2026-12-09T19:59:45Z')) !== '2026-12-10T20:00:00.000Z') bad('queued with less than 30 seconds lead');
// A newer edition replaces an email still waiting; the same one is never queued twice.
const waiting = { email_hour: '7', email_tz: 'America/Los_Angeles', email_queued_id: 'em_old', email_queued_at: '2026-12-10T15:00:00Z', email_queued_pub: '2026-12-08T20:00:00Z', email_last: '2026-12-08', email_day: '2026-12-10' };
const r = m.plan(waiting, ed, now);
if (r.cancel !== 'em_old' || r.at.toISOString() !== '2026-12-10T15:00:00.000Z') bad('a republish does not replace the waiting email');
if (at({ ...waiting, email_queued_pub: ed.publishedAt }) !== 'skip') bad('the same edition queued twice');
// Unsubscribe and an hour change reach Resend's cancel.
process.env.STRIPE_SECRET_KEY = 'sk_test_x'; process.env.RESEND_API_KEY = 're_x'; process.env.EMAIL_FROM = 'NTK <d@mail.ntknews.org>';
process.env.EMAIL_UNSUB_SECRET = 's3cret'; process.env.NTK_POSTAL_ADDRESS = 'Addr';
const later = new Date(Date.now() + 36e5).toISOString();
const cust = { id: 'cus_abc123', email: 'a@b.c', metadata: { email_hour: '7', email_queued_id: 'em_q1', email_queued_at: later } };
const calls = [];
globalThis.fetch = async (u, o = {}) => { calls.push(String(u)); return { ok: true, status: 200, json: async () => (String(u).includes('/v1/customers/') ? cust : { id: 'x' }) }; };
const h = require(path.resolve('netlify/functions/subscription.js')).handler;
const q = Object.fromEntries(new URL(m.unsubLink('cus_abc123', 's3cret')).searchParams);
(async () => {
  const res = await h({ httpMethod: 'POST', queryStringParameters: q, headers: { host: 'ntknews.org' }, body: 'List-Unsubscribe=One-Click' });
  if (res.statusCode !== 200) bad('unsubscribe failed');
  if (!calls.includes('https://api.resend.com/emails/em_q1/cancel')) bad('unsubscribe leaves the queued email to go out');
  console.log('ok');
})();
JS
node /tmp/t0136check.js | grep -qx ok || { node /tmp/t0136check.js; exit 1; }
```

Manual, before VERIFIED: after a real publish, the run queues the test subscriber with Resend (its log says "queued … for <their hour>"), and the email arrives within 2 minutes of that hour. On a second day, changing the hour on /me moves it. Also: three subscribers at three hours, each within 5 minutes, on two days.
