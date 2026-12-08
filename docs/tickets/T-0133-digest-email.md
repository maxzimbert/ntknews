---
id: T-0133
title: Each subscriber gets one short digest email a day at the hour they set on /me
status: BUILT
tags: [digest, email, feature]
anchor: scripts/digest-email.mjs
---

## What

`/subscribe`'s FAQ (T-0131) promises "one digest per day", timed at `/me`. This builds it. Measured 2026-12-08 against faked Stripe and Resend only: **not sent through either for real.** The editor has no Stripe account and no email provider yet.

- `ntk-pulse/build_digest.py` writes `digest/data/edition.json` at every publish (`write_edition_json`): date, publish time, the Today overview, and each story's headline, lede, category and permalink. Backfilled once from the live 2026-11-30 edition.
- `scripts/digest-email.mjs` runs hourly (`.github/workflows/digest-email.yml`, `7 * * * *`). It lists active Stripe subscriptions, and for each customer whose local hour (`email_hour` in `email_tz`, default 7 in America/New_York) arrived within the last 3 hours, sends the edition once. It writes `email_last` (edition date) and `email_day` (subscriber's local date) back to the Stripe customer, so a late, skipped or doubled cron run cannot send twice, and nobody gets two in one local day. An edition more than 24 hours old is not sent at all: no edition today, no email today.
- The email is the first paragraph of Today and the five headlines with ledes, each linking to ntknews.org with `utm_source=email&utm_medium=digest&utm_campaign=<date>`, plus a "Read today's edition" button. No sections, no images.
- Footer (CAN-SPAM): why they get it, the `/me` link, an unsubscribe link, billing link if `STRIPE_PORTAL_URL` is set, and `NTK_POSTAL_ADDRESS`. The sender refuses to run without an address. Every email also carries `List-Unsubscribe` and `List-Unsubscribe-Post` (RFC 8058 one-click), which Gmail and Yahoo require of bulk senders.
- Unsubscribe: `subscription.js` takes `?unsub=cus_…&t=<HMAC>`. GET shows a confirm page, because mail scanners open links. POST, from that page or a mail app's one-click, sets `email_off=1`. Reading access is untouched. Saving an hour on `/me` clears `email_off`.
- Provider: Resend, through its REST API with no SDK. `send()` is the only function that knows which provider it is.

## Why

The editor's subscription decision (`docs/decisions.md`, 2026-12-03) includes one email a day, and records that this sits against "State, not stream". The email is kept to headlines and links on purpose. NTK wants visits, and an email that carries the whole edition makes the site optional. If it grows into a recap of what you missed, that rule is the one breaking.

**Resend over the alternatives (priced 2026-12-08 from third-party guides; Resend's page didn't show the Pro row).** At 50 subscribers, one email a day is about 1,550 a month. At 500 it is about 15,500.
- Resend: free up to 3,000 a month and 100 a day. That covers about 95 subscribers, so the friends round costs nothing. After that, $20 a month for 50,000.
- Postmark: best reputation for deliverability, but its free tier is 100 emails a month. So it costs $15 a month from day one (10,000 included), and about $25 at 500 subscribers.
- Amazon SES: about $1.50 a month at 500, the cheapest. But it needs an AWS account, a support request to leave the sandbox, and more DNS work. Worth it past a few thousand subscribers, not now.
- Buttondown and other newsletter tools: ruled out. They keep their own subscriber list and send one blast at one time. NTK's list is Stripe, and each subscriber picks an hour.

**GitHub Actions, not a Netlify scheduled function.** Netlify runs scheduled functions only on the production deploy. So Stripe test mode would need a test key on production, which T-0131 keeps off production. The repo is public, so Actions minutes are free. GitHub cron runs late and sometimes skips. That is why the hour is a 3-hour window, and why dedupe lives in Stripe metadata, not in timing.

**No database, still.** What was sent lives on the Stripe customer, like the hour does. A failed metadata write after a successful send could mean a second email next hour. The Resend `Idempotency-Key` (`<customer>-<edition date>`, held for 24 hours) is the backstop.

Unsubscribe links are signed with `EMAIL_UNSUB_SECRET`. Without the signature, anyone who knew a customer id could turn off someone else's email.

## Check

```sh
set -e
node --check scripts/digest-email.mjs
node --check netlify/functions/subscription.js
grep -q 'write_edition_json(digest_dir / "data" / "edition.json"' ntk-pulse/build_digest.py
grep -q "cron: '7 \* \* \* \*'" .github/workflows/digest-email.yml
python3 -c "import json;e=json.load(open('digest/data/edition.json'));assert e['date'] and e['publishedAt'] and e['stories'] and all(s['permalink'].startswith('https://ntknews.org/') for s in e['stories'])"
cat > /tmp/t0133check.mjs <<'JS'
import path from 'node:path';
import { createRequire } from 'node:module';
const m = await import(path.resolve('scripts/digest-email.mjs'));
const bad = (s) => { console.log('bad: ' + s); process.exit(1); };
const ed = { date: '2026-11-30', publishedAt: '2026-11-30T20:39:54Z', today: 'Lead **bold** [STORY: abc | x].\n\nSecond paragraph.',
  stories: [{ headline: 'One. Two.', lede: 'L', category: 'Tech', permalink: 'https://ntknews.org/digest/2026-11-30/a/' }] };
const at7ny = new Date('2026-12-01T12:07:00Z');
const ny = { email_hour: '7', email_tz: 'America/New_York' };
if (m.whyNot(ny, ed, at7ny) !== null) bad('7am New York subscriber not sent at 7am New York');
if (m.whyNot({ email_hour: '7', email_tz: 'America/Los_Angeles' }, ed, at7ny) === null) bad('sent at the wrong hour');
if (m.whyNot({}, ed, at7ny) !== null) bad('no hour set does not default to 7am New York');
if (m.whyNot(ny, ed, new Date('2026-12-01T14:07:00Z')) !== null) bad('a late cron run inside the window is dropped');
if (m.whyNot({ ...ny, email_off: '1' }, ed, at7ny) === null) bad('sent to an unsubscribed customer');
if (m.whyNot({ ...ny, email_last: '2026-11-30' }, ed, at7ny) === null) bad('sent the same edition twice');
if (m.whyNot({ ...ny, email_day: '2026-12-01' }, ed, at7ny) === null) bad('sent twice in one local day');
const e = m.buildEmail(ed, { unsubscribe: m.unsubLink('cus_abc123', 's3cret'), address: 'PO Box 1, Town, NY 10001' });
for (const part of [e.html, e.text]) {
  if (!part.includes('PO Box 1, Town, NY 10001')) bad('no postal address in footer');
  if (!part.includes('unsub=cus_abc123&')) bad('no unsubscribe link');
  if (part.includes('Second paragraph') || part.includes('[STORY:')) bad('email carries more than the lead paragraph, or Pulse markers');
  if (part.includes('—')) bad('em dash in the email');
}
if (!e.html.includes('utm_source=email')) bad('links are not tagged');
// The function must accept the sender's signature and refuse a forged one.
process.env.STRIPE_SECRET_KEY = 'sk_test_x'; process.env.EMAIL_UNSUB_SECRET = 's3cret';
const calls = []; globalThis.fetch = async (u, o) => { calls.push(decodeURIComponent(o.body || '')); return { ok: true, status: 200, json: async () => ({ id: 'x' }) }; };
const h = createRequire(import.meta.url)(path.resolve('netlify/functions/subscription.js')).handler;
const q = Object.fromEntries(new URL(m.unsubLink('cus_abc123', 's3cret')).searchParams);
let r = await h({ httpMethod: 'GET', queryStringParameters: q, headers: {} });
if (r.statusCode !== 200 || calls.length) bad('GET unsubscribed someone (mail scanners open links)');
r = await h({ httpMethod: 'POST', queryStringParameters: q, headers: {}, body: 'List-Unsubscribe=One-Click' });
if (r.statusCode !== 200 || !calls.includes('metadata[email_off]=1')) bad('one-click unsubscribe did not set email_off');
r = await h({ httpMethod: 'POST', queryStringParameters: { unsub: 'cus_other1', t: q.t }, headers: {} });
if (r.statusCode !== 400 || calls.length !== 1) bad('forged unsubscribe accepted');
console.log('ok');
JS
node /tmp/t0133check.mjs | grep -qx ok || { node /tmp/t0133check.mjs; exit 1; }
grep -q "email_off: ''" netlify/functions/subscription.js
```

Manual, before VERIFIED: with `STRIPE_SECRET_KEY` (sk_test_), `RESEND_API_KEY` and `EMAIL_UNSUB_SECRET` as repository secrets, and `EMAIL_FROM` and `NTK_POSTAL_ADDRESS` as repository variables, one test subscriber whose /me hour is the next hour receives the email from the scheduled run (not a forced one). Its one-click unsubscribe sets `email_off=1` in the Stripe test dashboard.
