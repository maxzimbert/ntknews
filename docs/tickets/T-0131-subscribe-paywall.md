---
id: T-0131
title: Truths are free; the rest of every story and all of Backstory are for Stripe subscribers
status: VERIFIED
tags: [digest, feature]
anchor: assets/ntk-access.js
---

## What

Asked for by the editor 2026-12-03: replace the "Coming soon" subscribe modal with a real `/subscribe` page, $7 a month or $70 a year, and a paywall. Truths, Today and the digest stay free. Probabilities, Possibilities and Lies keep their header and opening line for everyone; touching one unfurls the subscribe card inside it. Backstory pages keep their stakes line and the rest is for subscribers.

The first version had an email wall (an email unlocked three stories). The editor cut it the same day: "I don't want emails I want subs, which comes with emails." The unfurling teaser replaced a card that sat open under Truths, after a look at paywall research (decks and ledes as teasers help; keep the offer next to where the text stops).

- `assets/ntk-access.js` is one shared script for the teasers, the subscribe card, checkout, restore and GA events (`paywall_view` with the section touched, `begin_checkout`, `purchase`, `subscription_restore`, `email_time_set`). It runs in the app (`openStory`, `showBsrPage`), on story permalinks (`build_digest.py` template), on Backstory pages (`build_backstory_pages.py` template) and on `/subscribe`. It also loads GA on pages that lacked it. Before this, measured 2026-12-03, only `digest/index.html` carried gtag, so a friend arriving from a shared link was never counted.
- `netlify/functions/subscription.js` talks to Stripe over its REST API, with no SDK and no database. It creates Checkout sessions (prices made on first use under lookup key `ntk_<plan>_<amount>`), confirms a returning session, rechecks a customer, restores access by email, and stores the daily email's hour and time zone as metadata on the Stripe customer (`email_hour`, `email_tz`).
- `/me` has an **Email arrival** setting for subscribers that writes that hour.
- **The daily email itself is not built.** `/subscribe`'s FAQ promises one digest a day. Nothing sends it yet: that needs an email provider and a scheduled job that reads `email_hour` from Stripe.
- `subscribe/welcome/` is where Checkout returns. It confirms the session server-side before it opens the browser.
- The wall turns on only where `STRIPE_SECRET_KEY` is set for that deploy context, and fails open. One exception: a deploy preview or branch deploy with no key runs the wall in **preview mode**, on fake answers, and checkout skips straight to the welcome page. `?paywall=reset` on any page forgets the browser's subscription. Production hosts never get preview mode, so merging changes nothing for readers except the Subscribe button, which now opens `/subscribe` ("Subscriptions are not open yet").
- Backfilled into the 5 story pages of `digest/2026-11-30/` and 238 existing `backstory/**` pages. Older editions stay open.

Tested 2026-12-03 against a local server with Stripe faked, in both test and preview modes: teasers and unfurl on permalinks and in the app (including reopening a second story), Backstory gated in-app and static, checkout to welcome, the /me setting, and the no-key production mode with nothing gated. **Not tested against real Stripe.** The editor has no Stripe account yet.

## Why

This is the willingness-to-pay test the demo-to-prod roadmap set (Stripe, no account system, pre-sell to friends, 50 paying by Jan 31). It reverses part of Goal A in `docs/decisions.md` (2026-09-16), which deprioritized paywalls. The editor directed it.

**No accounts, on purpose.** Stripe is the subscriber list. A browser holds its own access in `localStorage`, and a new device restores by email. Restore is unverified: anyone who knows a subscriber's email can open reading on their own browser. It never returns a customer id, so it cannot be used to cancel or change anyone's billing. That is acceptable for a friends round and wrong at scale. Fixing it means magic-link email, which means an email provider.

**The text is still in the page.** This is a polite wall. View-source and reader mode get past it, and so does Listen in the app (it reads all four sections). A hard wall needs server-rendered content and accounts. Not worth it before anyone has paid.

**Test vs live is a Netlify env var, not code.** A `sk_test_` key on deploy previews and branch deploys gives a full flow with card 4242 4242 4242 4242. A `sk_live_` key on production makes it real. Live needs the Stripe account activated: identity plus a bank account for payouts. There is no way to take real cards without somewhere for the money to land.

Ruled out: Stripe Payment Links. They need no code, but every price change is dashboard work, and without a server check the success page cannot confirm a payment.

Prices live in `PLANS` in the function. The copy on `/subscribe` and in the wall repeats them by hand. The check below catches a change made in one place and not the other.

Verified 2026-12-15 in test mode: the editor ran a sandbox checkout, and the email job found the resulting active subscription through Stripe (`cus_VmPJ7p7nnoeAgn`, 2026-12-09). Production still reports `enabled: false`, as intended until the live key goes on. Unconfirmed: the friend code.

## Check

```sh
set -e
for f in assets/ntk-access.js netlify/functions/subscription.js; do node --check "$f"; done
grep -q 'src="/assets/ntk-access.js" data-gate="story"' ntk-pulse/build_digest.py
grep -q 'src="/assets/ntk-access.js" data-gate="backstory"' editorial/build_backstory_pages.py
grep -q 'NTKAccess.gateStory(document.getElementById(.storySections.)' digest/index.html
grep -q "NTKAccess.gate(wrap, { kind: 'backstory'" digest/index.html
grep -q "action === 'prefs'" netlify/functions/subscription.js
grep -q 'id="profileEmail"' digest/index.html
cat > /tmp/t0131check.js <<'JS'
const path = require('path');
const fn = path.resolve('netlify/functions/subscription.js');
const bad = m => { console.log('bad: ' + m); process.exit(1); };
(async () => {
  delete process.env.STRIPE_SECRET_KEY;
  let h = require(fn).handler;
  let r = await h({ httpMethod: 'GET', queryStringParameters: { config: '1' } });
  if (JSON.parse(r.body).enabled !== false) bad('paywall on with no key: production would wall readers');
  r = await h({ httpMethod: 'POST', queryStringParameters: {}, body: '{"action":"checkout","plan":"monthly"}' });
  if (r.statusCode !== 503) bad('checkout ran with no key');
  // Preview mode: deploy previews wall readers on fake answers; production hosts never do.
  for (const host of ['ntknews.org', 'www.ntknews.org', 'rainbow-sherbet-b2f0e9.netlify.app']) {
    r = await h({ httpMethod: 'GET', queryStringParameters: { config: '1' }, headers: { host } });
    if (JSON.parse(r.body).enabled !== false) bad('preview mode reached production host ' + host);
  }
  const pv = { host: 'deploy-preview-1--rainbow-sherbet-b2f0e9.netlify.app' };
  r = await h({ httpMethod: 'GET', queryStringParameters: { config: '1' }, headers: pv });
  if (JSON.parse(r.body).mode !== 'preview') bad('deploy preview without a key is not in preview mode');
  r = await h({ httpMethod: 'POST', queryStringParameters: {}, headers: pv, body: '{"action":"checkout","plan":"yearly"}' });
  if (!/^https:\/\/deploy-preview-1--[^/]+\/subscribe\/welcome\/\?session_id=cs_preview_yearly/.test(JSON.parse(r.body).url)) bad('preview checkout does not skip to welcome');
  process.env.STRIPE_SECRET_KEY = 'sk_test_x';
  const seen = [];
  global.fetch = async (u, o) => { seen.push(decodeURIComponent(o.body || '')); const s = String(u);
    const d = s.includes('/prices?') ? { data: [] } : s.endsWith('/prices') ? { id: 'price_1' } : { url: 'https://checkout.stripe.com/x' };
    return { ok: true, status: 200, json: async () => d }; };
  for (const [plan, cents] of [['monthly', 700], ['yearly', 7000]]) {
    r = await h({ httpMethod: 'POST', queryStringParameters: {}, headers: { host: 'ntknews.org' }, body: JSON.stringify({ action: 'checkout', plan }) });
    if (JSON.parse(r.body).url !== 'https://checkout.stripe.com/x') bad(plan + ' checkout failed');
    if (!seen.some(b => b.includes('unit_amount=' + cents))) bad(plan + ' is not ' + cents + ' cents');
  }
  const sess = seen.find(b => b.includes('success_url='));
  if (!sess.includes('success_url=https://ntknews.org/subscribe/welcome/?session_id={CHECKOUT_SESSION_ID}')) bad('checkout does not return to /subscribe/welcome');
  console.log('ok');
})();
JS
node /tmp/t0131check.js | grep -qx ok || { node /tmp/t0131check.js; exit 1; }
# The page's prices are copy; they must match PLANS.
grep -q 'Subscribe for \$7 a month' subscribe/index.html
grep -q 'Subscribe for \$70 a year' subscribe/index.html
grep -q 'data-plan="monthly">Subscribe for \$7 a month' assets/ntk-access.js
grep -q 'data-plan="yearly" class="g-ghost">\$70 a year' assets/ntk-access.js
```

Manual, before VERIFIED: the editor sets a `sk_test_` key on deploy previews, completes one checkout with 4242 4242 4242 4242, and sees the subscription in Stripe's test dashboard and the email in Netlify Forms.
