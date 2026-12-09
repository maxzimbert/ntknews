// T-0131: subscriptions, through Stripe Checkout. No accounts, no database.
// Stripe holds the subscriber list; this function only asks it questions.
//
//   GET  ?config=1            is the paywall on, test or live, and the portal link
//   GET  ?session_id=cs_...   did this checkout end in an active subscription
//   GET  ?customer=cus_...    is this customer still subscribed
//   POST {action:'checkout', plan, email?, source?}   start a Checkout session
//   POST {action:'restore', email}                    does this email hold a subscription
//   POST {action:'prefs', customer|email, hour, tz}   when the daily email arrives
//                                                     (kept as metadata on the Stripe customer)
//   GET  ?unsub=cus_...&t=...  T-0133: the daily email's unsubscribe page (asks first:
//                              mail scanners open links, and a GET must not unsubscribe)
//   POST ?unsub=cus_...&t=...  unsubscribe: the page's button, or a mail app's one-click
//                              (RFC 8058). Sets email_off=1; reading access is untouched.
//
// Environment (Netlify, scoped by deploy context):
//   STRIPE_SECRET_KEY   sk_test_... on deploy previews and branch deploys,
//                       sk_live_... on production once the account is activated.
//                       Unset means the paywall is off and everything is free.
//   STRIPE_PORTAL_URL   optional: the customer portal login link from Stripe's
//                       settings, where a subscriber cancels or changes a card.
//   NTK_PAYWALL         optional: "off" turns the paywall off with a key set.
//   EMAIL_UNSUB_SECRET  signs the daily email's unsubscribe links (T-0133); the
//                       same value is a GitHub Actions secret for the sender.
//   RESEND_API_KEY, EMAIL_FROM, EMAIL_REPLY_TO, NTK_POSTAL_ADDRESS
//                       T-0136: let unsubscribe and an hour change on /me cancel
//                       and re-queue the email already handed to Resend. Without
//                       them the hour still saves; a queued email goes at the old one.
//
// Preview mode: on a deploy preview or branch deploy (a host with "--" in
// it) or localhost, with no key set, the wall runs on fake answers so the
// editor can read and click through it before Stripe exists. Checkout skips
// Stripe and lands on the welcome page. Production hosts never get it.

const STRIPE = 'https://api.stripe.com/v1';

// Change a price here. The lookup key carries the amount, so a new amount
// makes a new Stripe price on its first checkout and leaves old subscribers
// on the price they bought.
const PLANS = {
  monthly: { amount: 700,  interval: 'month', name: 'NTK News, monthly' },
  yearly:  { amount: 7000, interval: 'year',  name: 'NTK News, yearly' }
};
const ACTIVE = ['active', 'trialing', 'past_due'];

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const SESSION_RE = /^cs_(test|live)_[A-Za-z0-9]{10,}$/;
const CUSTOMER_RE = /^cus_[A-Za-z0-9]{6,}$/;

function json(status, body) {
  return {
    statusCode: status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    body: JSON.stringify(body)
  };
}

function key() { return process.env.STRIPE_SECRET_KEY || ''; }
function killed() { return (process.env.NTK_PAYWALL || '').toLowerCase() === 'off'; }
function hostOf(event) {
  const h = (event && event.headers) || {};
  return (h['x-forwarded-host'] || h.host || '').toLowerCase();
}
function previewHost(event) {
  const host = hostOf(event);
  return /^[a-z0-9-]+--[a-z0-9-]+\.netlify\.app$/.test(host) || /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
}
function demo(event) { return !key() && !killed() && previewHost(event); }
function enabled(event) { return !killed() && (!!key() || demo(event)); }

// Stripe takes form encoding with bracketed keys: a[b][c]=v.
function encode(obj, prefix, out) {
  out = out || [];
  Object.keys(obj).forEach(function (k) {
    const v = obj[k];
    if (v === undefined || v === null) return;
    const name = prefix ? prefix + '[' + k + ']' : k;
    if (typeof v === 'object') encode(v, name, out);
    else out.push(encodeURIComponent(name) + '=' + encodeURIComponent(String(v)));
  });
  return out.join('&');
}

async function stripe(method, path, params) {
  const qs = params ? encode(params) : '';
  const url = STRIPE + path + (method === 'GET' && qs ? (path.includes('?') ? '&' : '?') + qs : '');
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: 'Bearer ' + key(),
      'Content-Type': 'application/x-www-form-urlencoded',
      'Stripe-Version': '2024-06-20'
    },
    body: method === 'GET' ? undefined : qs
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error((data.error && data.error.message) || ('Stripe ' + res.status));
    err.status = res.status;
    throw err;
  }
  return data;
}

// The price for a plan, made on first use and found by lookup key after.
async function priceFor(planId) {
  const plan = PLANS[planId];
  const lookup = 'ntk_' + planId + '_' + plan.amount;
  const found = await stripe('GET', '/prices', { 'lookup_keys[0]': lookup, active: 'true', limit: 1 });
  if (found.data && found.data.length) return found.data[0].id;
  const made = await stripe('POST', '/prices', {
    currency: 'usd',
    unit_amount: plan.amount,
    recurring: { interval: plan.interval },
    product_data: { name: plan.name },
    lookup_key: lookup
  });
  return made.id;
}

// The site this request came in on, so a deploy preview's checkout returns
// to the deploy preview and production's to production.
function origin(event) {
  const h = event.headers || {};
  const host = (h['x-forwarded-host'] || h.host || '').toLowerCase();
  const ok = host === 'ntknews.org' || host === 'www.ntknews.org' ||
    /^[a-z0-9-]+(--[a-z0-9-]+)?\.netlify\.app$/.test(host) ||
    /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  if (!ok) return 'https://ntknews.org';
  const proto = /^(localhost|127\.)/.test(host) ? (h['x-forwarded-proto'] || 'http') : 'https';
  return proto + '://' + host;
}

// T-0133: the daily email's unsubscribe link carries an HMAC of the customer id,
// so a link cannot be forged for someone else. scripts/digest-email.mjs signs it.
const crypto = require('crypto');
// T-0136: the daily email's queue (Resend scheduled sends), shared with the sender.
const mail = require('../../scripts/digest-email-core.cjs');
function mailOn() { return !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM && process.env.EMAIL_UNSUB_SECRET); }

// Re-queue one customer's email after an hour change: cancel what is waiting,
// then queue today's edition for the new hour. Best-effort: the hour is saved
// either way, and the next publish queues it if this fails.
async function requeue(event, customer) {
  if (!mailOn()) return 'mail not configured here';
  const now = new Date();
  if (await mail.dropQueued(process.env, customer, now)) customer = await stripe('GET', '/customers/' + customer.id);
  const res = await fetch(origin(event) + '/digest/data/edition.json?t=' + now.getTime());
  if (!res.ok) return 'no edition';
  const r = await mail.queueOne(process.env, customer, await res.json(), now);
  return r.line;
}
function unsubToken(customerId) {
  const secret = process.env.EMAIL_UNSUB_SECRET || '';
  if (!secret) return null;
  return crypto.createHmac('sha256', secret).update('unsub:' + customerId).digest('base64url').slice(0, 32);
}
function unsubOk(q) {
  const want = CUSTOMER_RE.test(q.unsub || '') && unsubToken(q.unsub);
  if (!want || typeof q.t !== 'string' || q.t.length !== want.length) return false;
  return crypto.timingSafeEqual(Buffer.from(q.t), Buffer.from(want));
}
function page(status, title, bodyHtml) {
  return {
    statusCode: status,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
    body: '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>' + title + '</title><style>body{margin:0;background:#f7f5f0;color:#1a1a1a;font:17px/1.55 Georgia,serif}' +
      'main{max-width:480px;margin:12vh auto;padding:0 16px}h1{font-size:24px;line-height:1.3}a{color:#1a1a1a}' +
      'button{font:600 15px/1 -apple-system,Helvetica,Arial,sans-serif;background:#1a1a1a;color:#fff;border:0;border-radius:4px;padding:13px 20px;cursor:pointer}' +
      '</style></head><body><main><h1>' + title + '</h1>' + bodyHtml + '</main></body></html>'
  };
}
async function unsubscribe(event, q) {
  if (!key() || !unsubOk(q)) return page(400, 'That link does not work', '<p>It may have been cut short by your mail app. Try the unsubscribe link in a newer email, or reply to any of them and the editor will stop it.</p>');
  if (event.httpMethod === 'GET') {
    return page(200, 'Stop the daily email?', '<p>Your subscription and your reading access stay as they are. Only the email stops.</p>' +
      '<form method="post"><button type="submit">Stop the daily email</button></form>');
  }
  const c = await stripe('POST', '/customers/' + q.unsub, { metadata: { email_off: '1' } });
  // T-0136: an email already handed to Resend for later would still go out. Cancel it.
  if (mailOn()) {
    try { await mail.dropQueued(process.env, c, new Date()); }
    catch (e) { console.log('unsubscribe: could not cancel queued email for ' + c.id + ': ' + e.message); }
  }
  return page(200, 'No more daily email', '<p>Done. Your subscription and reading access are unchanged. To get the email again, pick a time at <a href="/me">ntknews.org/me</a>.</p>');
}

async function anyActive(customerId) {
  const subs = await stripe('GET', '/subscriptions', { customer: customerId, status: 'all', limit: 10 });
  const live = (subs.data || []).filter(function (s) { return ACTIVE.indexOf(s.status) !== -1; });
  if (!live.length) return null;
  const s = live[0];
  const price = s.items && s.items.data && s.items.data[0] && s.items.data[0].price;
  return { plan: price && price.recurring && price.recurring.interval === 'year' ? 'yearly' : 'monthly' };
}

// The daily email's arrival: a whole hour 0-23 in an IANA time zone.
function badPrefs(body) {
  const hour = Number(body.hour);
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return 'Pick an hour.';
  if (typeof body.tz !== 'string' || !/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+){0,2}$/.test(body.tz) || body.tz.length > 64) return 'Unknown time zone.';
  return null;
}

// Fake answers for preview mode. Nothing here reaches Stripe.
function preview(event, q) {
  if (event.httpMethod === 'GET' && q.session_id) {
    const plan = /yearly/.test(q.session_id) ? 'yearly' : 'monthly';
    return json(200, { active: true, email: null, customer: 'cus_preview', plan: plan, amount: PLANS[plan].amount, currency: 'usd' });
  }
  if (event.httpMethod === 'GET' && q.customer) return json(200, { active: true, plan: 'monthly' });
  if (event.httpMethod === 'POST') {
    let body = {};
    try { body = JSON.parse(event.body || '{}'); } catch (e) { return json(400, { error: 'Bad request.' }); }
    if (body.action === 'checkout') {
      if (!PLANS[body.plan]) return json(400, { error: 'Pick monthly or yearly.' });
      return json(200, { url: origin(event) + '/subscribe/welcome/?session_id=cs_preview_' + body.plan + Date.now() });
    }
    if (body.action === 'restore') return json(200, { active: /@/.test(body.email || ''), plan: 'monthly' });
    if (body.action === 'prefs') {
      const bad = badPrefs(body);
      return bad ? json(400, { error: bad }) : json(200, { saved: true });
    }
  }
  return json(400, { error: 'Unknown request.' });
}

exports.handler = async function (event) {
  const q = event.queryStringParameters || {};

  if (event.httpMethod === 'GET' && q.config) {
    const k = key();
    return json(200, {
      enabled: enabled(event),
      mode: demo(event) ? 'preview' : k.indexOf('sk_live_') === 0 ? 'live' : 'test',
      portal: process.env.STRIPE_PORTAL_URL || null,
      plans: { monthly: PLANS.monthly.amount, yearly: PLANS.yearly.amount }
    });
  }

  if (q.unsub) {
    try { return await unsubscribe(event, q); }
    catch (e) { return page(502, 'Something went wrong', '<p>Nothing changed. Try the link again in a minute.</p>'); }
  }

  if (!enabled(event)) return json(503, { error: 'Subscriptions are not open yet.' });
  if (demo(event)) return preview(event, q);

  try {
    if (event.httpMethod === 'GET' && q.session_id) {
      if (!SESSION_RE.test(q.session_id)) return json(400, { error: 'Bad session.' });
      const s = await stripe('GET', '/checkout/sessions/' + q.session_id, { 'expand[0]': 'subscription' });
      const sub = s.subscription;
      const active = s.status === 'complete' && sub && ACTIVE.indexOf(sub.status) !== -1;
      const interval = sub && sub.items && sub.items.data[0] && sub.items.data[0].price.recurring.interval;
      return json(200, {
        active: !!active,
        email: (s.customer_details && s.customer_details.email) || s.customer_email || null,
        customer: active ? s.customer : null,
        plan: interval === 'year' ? 'yearly' : 'monthly',
        amount: s.amount_total,
        currency: s.currency
      });
    }

    if (event.httpMethod === 'GET' && q.customer) {
      if (!CUSTOMER_RE.test(q.customer)) return json(400, { error: 'Bad customer.' });
      const hit = await anyActive(q.customer);
      return json(200, { active: !!hit, plan: hit ? hit.plan : null });
    }

    if (event.httpMethod === 'POST') {
      let body = {};
      try { body = JSON.parse(event.body || '{}'); } catch (e) { return json(400, { error: 'Bad request.' }); }
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      if (email && (email.length > 254 || !EMAIL_RE.test(email))) return json(400, { error: 'That email does not look right.' });

      if (body.action === 'checkout') {
        if (!PLANS[body.plan]) return json(400, { error: 'Pick monthly or yearly.' });
        const base = origin(event);
        const source = String(body.source || '').slice(0, 200);
        const session = await stripe('POST', '/checkout/sessions', {
          mode: 'subscription',
          'line_items[0][price]': await priceFor(body.plan),
          'line_items[0][quantity]': 1,
          customer_email: email || undefined,
          allow_promotion_codes: 'true',
          success_url: base + '/subscribe/welcome/?session_id={CHECKOUT_SESSION_ID}',
          cancel_url: base + '/subscribe/?canceled=1',
          metadata: { plan: body.plan, source: source },
          subscription_data: { metadata: { plan: body.plan, source: source } }
        });
        return json(200, { url: session.url });
      }

      if (body.action === 'restore') {
        if (!email) return json(400, { error: 'Enter the email you subscribed with.' });
        const customers = await stripe('GET', '/customers', { email: email, limit: 10 });
        for (const c of customers.data || []) {
          const hit = await anyActive(c.id);
          // No customer id goes back: an email is not proof of who is asking.
          if (hit) return json(200, { active: true, plan: hit.plan });
        }
        return json(200, { active: false });
      }

      if (body.action === 'prefs') {
        const bad = badPrefs(body);
        if (bad) return json(400, { error: bad });
        let ids = [];
        if (typeof body.customer === 'string' && CUSTOMER_RE.test(body.customer)) ids = [body.customer];
        else if (email) ids = ((await stripe('GET', '/customers', { email: email, limit: 10 })).data || []).map(function (c) { return c.id; });
        let saved = 0;
        for (const id of ids) {
          if (!(await anyActive(id))) continue;
          const c = await stripe('POST', '/customers/' + id, { metadata: { email_hour: String(Number(body.hour)), email_tz: body.tz, email_off: '' } });
          saved++;
          try { console.log('prefs requeue: ' + (await requeue(event, c))); }
          catch (e) { console.log('prefs requeue failed for ' + id + ': ' + e.message); }
        }
        return saved ? json(200, { saved: true }) : json(404, { error: 'No subscription found for this browser.' });
      }
    }

    return json(400, { error: 'Unknown request.' });
  } catch (err) {
    console.error('subscription:', err.message);
    return json(502, { error: 'The payment service did not answer. Try again in a minute.' });
  }
};
