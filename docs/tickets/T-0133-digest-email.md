---
id: T-0133
title: Each subscriber gets one short digest email a day at the hour they set on /me
status: VERIFIED
tags: [digest, feature]
anchor: scripts/digest-email.mjs
---

## What

`/subscribe`'s FAQ (T-0131) promises "one digest per day", timed at `/me`. This builds it. Measured 2026-12-08 against faked Stripe and Resend only: **not sent through either for real.** The editor has no Stripe account and no email provider yet.

- `ntk-pulse/build_digest.py` writes `digest/data/edition.json` at every publish (`write_edition_json`): date, publish time, the Today overview, the previous Moment of Then, each story's key, headline, lede, category, permalink and photo URL, and story 1's Truths. Backfilled once from the live 2026-11-30 edition (Moment of Then from the edition before it, via git).
- **Timing replaced by T-0136 (2026-12-09):** emails are now queued with Resend for the exact minute, right after each publish. The hourly window below is history.
- `scripts/digest-email.mjs` runs hourly (`.github/workflows/digest-email.yml`, `7 * * * *`). It lists active Stripe subscriptions, and for each customer whose local hour (`email_hour` in `email_tz`, default 7 in America/New_York) arrived within the last 3 hours, sends the edition once. It writes `email_last` (edition date) and `email_day` (subscriber's local date) back to the Stripe customer, so a late, skipped or doubled cron run cannot send twice, and nobody gets two in one local day. An edition more than 24 hours old is not sent at all: no edition today, no email today.
- The email, in the order the editor set on 2026-12-08: **Today** in full, rendered as the app renders it (story markers become links to each story, bullets stay bullets); the **lead story's photo** as the hero; **the digest** as a numbered list, each headline linking to its story with its lede under it, then a "Read today's edition" button; the **first Truths portion of story 1** (its first heading and the paragraphs before the next one) with "Read the whole story"; **yesterday's Moment of Then**; a **send feedback** line to max.zimbert@icloud.com above the footer. Every ntknews.org link carries `utm_source=email&utm_medium=digest&utm_campaign=<date>`.
- Yesterday's, not today's, Moment of Then, because in the app today's is the reward for opening every story. `build_digest.py` reads it from the `funFact` the publish is about to replace. If no new fact was generated that day, the two are the same.
- Footer (CAN-SPAM): why they get it, the `/me` link, an unsubscribe link, billing link if `STRIPE_PORTAL_URL` is set, and `NTK_POSTAL_ADDRESS`. The sender refuses to run without an address. Every email also carries `List-Unsubscribe` and `List-Unsubscribe-Post` (RFC 8058 one-click), which Gmail and Yahoo require of bulk senders.
- Unsubscribe: `subscription.js` takes `?unsub=cus_…&t=<HMAC>`. GET shows a confirm page, because mail scanners open links. POST, from that page or a mail app's one-click, sets `email_off=1`. Reading access is untouched. Saving an hour on `/me` clears `email_off`.
- Provider: Resend, picked by the editor 2026-12-08. It goes through Resend's REST API, with no SDK. `send()` is the only function that knows which provider it is.

Setup so far, 2026-12-09: Resend's domain `mail.ntknews.org` is verified (its DNS lives at Northwest Registered Agent, not Netlify). GitHub has the secrets `RESEND_API_KEY`, `STRIPE_SECRET_KEY` (sandbox) and `EMAIL_UNSUB_SECRET`, and the variables `EMAIL_FROM`, `EMAIL_REPLY_TO` and `NTK_POSTAL_ADDRESS`. Netlify has `EMAIL_UNSUB_SECRET` and `STRIPE_SECRET_KEY`. Netlify skips builds where no file changed (`ignore` in `netlify.toml`), so an empty commit will not pick up a new variable. Change a file, or use Clear cache and deploy.

## Why

The editor's subscription decision (`docs/decisions.md`, 2026-12-03) includes one email a day, and records that this sits against "State, not stream". The first build sent only Today's first paragraph and the headlines, so the site stayed the destination. The editor widened it on 2026-12-08 to the full Today, the lead photo, story 1's first Truths portion and yesterday's Moment of Then. Truths are free on the site anyway (T-0131), and the paid sections stay out of the email. If it grows into a recap of what you missed, "State, not stream" is the rule breaking.

**Resend over the alternatives (priced 2026-12-08 from third-party guides; Resend's page didn't show the Pro row).** At 50 subscribers, one email a day is about 1,550 a month. At 500 it is about 15,500.
- Resend: free up to 3,000 a month and 100 a day. That covers about 95 subscribers, so the friends round costs nothing. After that, $20 a month for 50,000.
- Postmark: best reputation for deliverability, but its free tier is 100 emails a month. So it costs $15 a month from day one (10,000 included), and about $25 at 500 subscribers.
- Amazon SES: about $1.50 a month at 500, the cheapest. But it needs an AWS account, a support request to leave the sandbox, and more DNS work. Worth it past a few thousand subscribers, not now.
- Buttondown and other newsletter tools: ruled out. They keep their own subscriber list and send one blast at one time. NTK's list is Stripe, and each subscriber picks an hour.

**GitHub Actions, not a Netlify scheduled function.** Netlify runs scheduled functions only on the production deploy. So Stripe test mode would need a test key on production, which T-0131 keeps off production. The repo is public, so Actions minutes are free. GitHub cron runs late and sometimes skips. That is why the hour is a 3-hour window, and why dedupe lives in Stripe metadata, not in timing.

**No database, still.** What was sent lives on the Stripe customer, like the hour does. A failed metadata write after a successful send could mean a second email next hour. The Resend `Idempotency-Key` (`<customer>-<edition date>`, held for 24 hours) is the backstop.

Unsubscribe links are signed with `EMAIL_UNSUB_SECRET`. Without the signature, anyone who knew a customer id could turn off someone else's email.

Verified 2026-12-15: the email queued after the 2026-12-10 publish (`queued cus_VmPJ7p7nnoeAgn for 2026-12-11 12:00 America/Los_Angeles`) arrived; the editor confirmed it.

## Check

```sh
set -e
node --check scripts/digest-email.mjs
node --check netlify/functions/subscription.js
grep -q 'write_edition_json(digest_dir / "data" / "edition.json"' ntk-pulse/build_digest.py
grep -q "workflows: \['NTK Pulse — Publish to Digest'\]" .github/workflows/digest-email.yml
python3 -c "import json;e=json.load(open('digest/data/edition.json'));assert e['date'] and e['publishedAt'] and e['stories'] and all(s['permalink'].startswith('https://ntknews.org/') for s in e['stories']) and e['stories'][0].get('truth') and 'previousMomentOfThen' in e"
cat > /tmp/t0133check.mjs <<'JS'
import path from 'node:path';
import { createRequire } from 'node:module';
const m = await import(path.resolve('scripts/digest-email.mjs'));
const bad = (s) => { console.log('bad: ' + s); process.exit(1); };
const ed = { date: '2026-11-30', publishedAt: '2026-11-30T20:39:54Z', previousMomentOfThen: 'MOT-YESTERDAY',
  today: 'Lead **bold** [STORY: k1 | onramp label].\n\nSecond paragraph.\n\n- watch one\n- watch two',
  stories: [{ key: 'k1', headline: 'One. Two.', lede: 'L', category: 'Tech', permalink: 'https://ntknews.org/digest/2026-11-30/a/',
    image: 'https://ntknews.org/digest/images/a.jpg',
    truth: '<p><strong>TRUTH-HEAD</strong></p><p>TRUTH-ONE <a href="https://example.org/x" target="_blank">src</a></p><p><strong>NEXT-HEAD</strong></p><p>TRUTH-TWO</p>' },
    { key: 'k2', headline: 'Story two.', lede: 'L2', category: 'World', permalink: 'https://ntknews.org/digest/2026-11-30/b/' }] };
// Since T-0136 the email is queued with Resend for the exact minute of the subscriber's hour.
const pub = new Date('2026-11-30T21:00:00Z');
const at = (meta) => { const r = m.plan(meta, ed, pub); return r.skip ? 'skip' : r.at.toISOString(); };
const ny = { email_hour: '7', email_tz: 'America/New_York' };
if (at(ny) !== '2026-12-01T12:00:00.000Z') bad('7am New York subscriber not queued for 7:00 New York');
if (at({ email_hour: '7', email_tz: 'America/Los_Angeles' }) !== '2026-12-01T15:00:00.000Z') bad('queued at the wrong hour');
if (at({}) !== '2026-12-01T12:00:00.000Z') bad('no hour set does not default to 7am New York');
if (at({ ...ny, email_off: '1' }) !== 'skip') bad('queued for an unsubscribed customer');
if (at({ ...ny, email_last: '2026-11-30' }) !== 'skip') bad('queued the same edition twice');
if (at({ ...ny, email_day: '2026-12-01' }) !== '2026-12-02T12:00:00.000Z') bad('two emails in one local day');
const e = m.buildEmail(ed, { unsubscribe: m.unsubLink('cus_abc123', 's3cret'), address: 'PO Box 1, Town, NY 10001' });
// The editor's order (2026-12-08): Today, lead photo, numbered stories, story 1's first Truths
// portion, yesterday's Moment of Then, feedback, footer.
const order = (part, marks) => marks.every((x, i) => part.indexOf(x) !== -1 && (i === 0 || part.indexOf(x) > part.indexOf(marks[i - 1])));
const html = e.html.replace(/&amp;/g, '&'), text = e.text;
if (!order(html, ['Second paragraph', 'images/a.jpg', '1.</td>', '2.</td>', 'TRUTH-HEAD', 'TRUTH-ONE', 'MOT-YESTERDAY', 'mailto:max.zimbert@icloud.com', 'unsub=cus_abc123&', 'PO Box 1, Town, NY 10001']))
  bad("HTML is not in the editor's order, or a part is missing");
if (!order(text, ['Second paragraph', '1. One. Two.', '2. Story two.', 'TRUTH-HEAD', 'TRUTH-ONE', 'MOT-YESTERDAY', 'max.zimbert@icloud.com', 'unsub=cus_abc123&', 'PO Box 1, Town, NY 10001']))
  bad("text version is not in the editor's order, or a part is missing");
for (const part of [html, text]) {
  if (part.includes('TRUTH-TWO') || part.includes('NEXT-HEAD')) bad('more than the first Truths portion');
  if (part.includes('[STORY:')) bad('Pulse markers leaked');
  if (part.includes('\u2014')) bad('em dash in the email');
}
if (!/<a href="https:\/\/ntknews\.org\/digest\/2026-11-30\/a\/\?utm_source=email[^"]*"[^>]*>onramp label<\/a>/.test(html)) bad("Today's story marker is not a link to the story");
if (!html.includes('<li') || !html.includes('href="https://example.org/x"')) bad('Today bullets or Truths source links lost');
if (html.includes('target=')) bad('Truths markup not sanitised');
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
