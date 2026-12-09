#!/usr/bin/env node
// T-0133: the subscriber's daily email. Runs hourly (.github/workflows/digest-email.yml).
//
// Stripe is the subscriber list (T-0131): every customer with an active
// subscription gets today's edition once, at the hour they set on /me
// (customer metadata email_hour + email_tz). No database. What was sent is
// written back to the same metadata, so a late or doubled run cannot send twice:
//   email_last  the edition date last sent
//   email_day   the subscriber's local date it was sent on (one email a local day)
//   email_off   "1" after they unsubscribe; saving an hour on /me clears it
//
// What the email holds was set by the editor (2026-12-08): Today, the lead
// photo, the stories as a numbered list linking to each, the lead story's first
// Truths portion, yesterday's Moment of Then. Every link goes to ntknews.org. If it starts to read like a backlog, "State, not stream" is
// the rule breaking (docs/decisions.md, 2026-12-03).
//
// Environment:
//   STRIPE_SECRET_KEY     sk_test_... until the account is live
//   RESEND_API_KEY        the email provider's key
//   EMAIL_FROM            e.g. "NTK News <digest@ntknews.org>" (a domain verified with the provider)
//   EMAIL_REPLY_TO        optional
//   NTK_POSTAL_ADDRESS    the sender's postal address, printed in every footer (CAN-SPAM)
//   EMAIL_UNSUB_SECRET    signs unsubscribe links; the same value is set in Netlify
//   STRIPE_PORTAL_URL     optional: billing link in the footer
//
// Flags:
//   --dry-run             build and print, send nothing, write nothing to Stripe
//   --only cus_...        just this customer (a test send)
//   --force               ignore the hour and the already-sent marks (with --only)
//   --now ISO             pretend it is this moment (testing)
//   --edition PATH        read the edition from a file instead of ntknews.org
//   --max-age-hours N     an older edition is not sent at all (default 24)

import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';

const SITE = 'https://ntknews.org';
const EDITION_URL = SITE + '/digest/data/edition.json';
const UNSUB_URL = SITE + '/.netlify/functions/subscription';
const ACTIVE = ['active', 'trialing', 'past_due'];
const DEFAULT_HOUR = 7;
const DEFAULT_TZ = 'America/New_York';
const WINDOW_HOURS = 3; // a GitHub cron run can be late or skipped; catch up within this

// ---------- args ----------
const argv = process.argv.slice(2);
const flag = (n) => argv.includes(n);
const opt = (n) => { const i = argv.indexOf(n); return i === -1 ? null : argv[i + 1]; };
const DRY = flag('--dry-run');
const ONLY = opt('--only');
const FORCE = flag('--force');
const NOW = opt('--now') ? new Date(opt('--now')) : new Date();
const MAX_AGE_H = Number(opt('--max-age-hours') || 24);

const env = (k) => process.env[k] || '';
const log = (...a) => console.log(...a);

// ---------- pure parts (exported for the ticket check) ----------

export function unsubToken(customerId, secret) {
  return createHmac('sha256', secret).update('unsub:' + customerId).digest('base64url').slice(0, 32);
}

export function unsubLink(customerId, secret) {
  return UNSUB_URL + '?unsub=' + encodeURIComponent(customerId) + '&t=' + unsubToken(customerId, secret);
}

function validTz(tz) {
  if (typeof tz !== 'string' || !tz) return false; // undefined would mean the machine's own zone
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch (e) { return false; }
}

// The subscriber's local hour and date at `now`.
export function localClock(now, tz) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23'
  }).formatToParts(now).map((p) => [p.type, p.value]));
  return { hour: Number(parts.hour), date: `${parts.year}-${parts.month}-${parts.day}` };
}

// Should this customer get this edition now? Returns null for yes, or the reason not.
export function whyNot(meta, edition, now, opts = {}) {
  meta = meta || {};
  if (meta.email_off === '1') return 'unsubscribed';
  const tz = validTz(meta.email_tz) ? meta.email_tz : DEFAULT_TZ;
  const h = Number.isInteger(Number(meta.email_hour)) && meta.email_hour !== '' && meta.email_hour != null
    ? Number(meta.email_hour) : DEFAULT_HOUR;
  const clock = localClock(now, tz);
  if (opts.force) return null;
  if (meta.email_last === edition.date) return 'already has this edition';
  if (meta.email_day === clock.date) return 'already had one today';
  if ((clock.hour - h + 24) % 24 >= WINDOW_HOURS) return `not their hour (${clock.hour} local, wants ${h})`;
  return null;
}

function esc(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Today, rendered the way the app renders it (renderTodayOverviewHtml in
// digest/index.html): [STORY: key | label] becomes a link to that story,
// **bold**, *italic*, and a block of "- " lines becomes a list.
export function todayHtml(text, stories, date, style) {
  const byKey = Object.fromEntries((stories || []).map((s) => [s.key, s.permalink]));
  let safe = esc(text || '');
  safe = safe.replace(/\[STORY:\s*([^|\]]+?)\s*\|\s*([^\]]+?)\s*\]/g, (m, key, label) => {
    const url = byKey[key.trim()];
    return url ? `(<a href="${esc(track(url, date))}" style="${style.link}">${label.trim()}</a>)` : label.trim();
  });
  safe = safe.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return safe.split(/\n{2,}/).map((block) => {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return '';
    if (lines.every((l) => /^[-*]\s+/.test(l))) {
      return `<ul style="${style.list}">` + lines.map((l) => `<li style="margin:0 0 6px">${l.replace(/^[-*]\s+/, '')}</li>`).join('') + '</ul>';
    }
    return `<p style="${style.p}">${lines.join('<br>')}</p>`;
  }).join('\n');
}

export function todayText(text) {
  return String(text || '')
    .replace(/\s*\[STORY:[^\]]*\]/g, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1').trim();
}

// The first Truths portion of a story: its first bold heading and the
// paragraphs up to the next one. Only p, strong, em and http(s) links survive.
export function firstTruth(html) {
  const parts = String(html || '').split(/(?=<p>\s*<strong>)/);
  const first = (parts[0].trim() ? parts[0] : parts[1] || '').trim();
  const m = first.match(/^<p>\s*<strong>([\s\S]*?)<\/strong>\s*<\/p>([\s\S]*)$/);
  const clean = (s) => s
    .replace(/<a\s[^>]*href="(https?:\/\/[^"]+)"[^>]*>/gi, (x, href) => `\u0000a${href}\u0000`)
    .replace(/<(\/?)(p|strong|em|\/a)>/gi, '\u0000$1$2\u0000')
    .replace(/<\/a>/gi, '\u0000/a\u0000')
    .replace(/<[^>]+>/g, '')
    .replace(/\u0000a(https?:\/\/[^\u0000]+)\u0000/g, '<a href="$1">')
    .replace(/\u0000(\/?)(p|strong|em)\u0000/g, '<$1$2>')
    .replace(/\u0000\/a\u0000/g, '</a>');
  const heading = m ? clean(m[1]).replace(/<[^>]+>/g, '') : '';
  const body = clean(m ? m[2] : first).trim();
  const paras = [...body.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((x) => x[1].trim()).filter(Boolean);
  return { heading, paragraphs: paras.length ? paras : (body ? [body] : []) };
}

const plainHtml = (s) => String(s).replace(/<a href="([^"]+)">([\s\S]*?)<\/a>/g, '$2').replace(/<[^>]+>/g, '')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

function track(url, date) {
  const u = new URL(url);
  u.searchParams.set('utm_source', 'email');
  u.searchParams.set('utm_medium', 'digest');
  u.searchParams.set('utm_campaign', date);
  return u.toString();
}

function prettyDate(iso) {
  const d = new Date(iso + 'T12:00:00Z');
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
}

const FEEDBACK = 'max.zimbert@icloud.com';

// The email, in the order the editor set on 2026-12-08: Today, the lead
// story's photo, the stories as a numbered list, the lead story's first
// Truths portion, yesterday's Moment of Then, a feedback line, the footer.
export function buildEmail(edition, ctx) {
  const stories = edition.stories || [];
  const lead = stories[0] || {};
  const date = edition.date;
  const subject = (lead.headline || 'Today\'s edition').split(/(?<=[.?!])\s+/)[0];
  const when = prettyDate(date);
  const todayUrl = track(SITE + '/today', date);
  const truth = firstTruth(lead.truth);
  const fact = edition.previousMomentOfThen || '';

  const ink = '#1a1a1a', muted = '#6b6b6b', rule = '#e4e0d8';
  const sans = '-apple-system,Helvetica,Arial,sans-serif';
  const style = {
    p: `font:17px/1.55 Georgia,serif;color:${ink};margin:0 0 14px`,
    list: `font:17px/1.55 Georgia,serif;color:${ink};margin:0 0 14px;padding-left:22px`,
    link: `color:${ink};text-decoration:underline`
  };
  const label = (t) => `<div style="font:700 11px/1.4 ${sans};letter-spacing:.1em;text-transform:uppercase;color:${muted};margin:26px 0 10px">${t}</div>`;
  const link = (url, text, css) => `<a href="${esc(track(url, date))}" style="${css}">${text}</a>`;

  const hero = lead.image
    ? `<a href="${esc(track(lead.permalink, date))}"><img src="${esc(lead.image)}" width="504" alt="${esc(lead.headline)}" style="display:block;width:100%;max-width:504px;height:auto;border:0;border-radius:4px;margin:22px 0 4px"></a>`
    : '';

  const list = stories.map((s, i) => `
      <tr><td valign="top" style="padding:12px 12px 12px 0;border-top:1px solid ${rule};font:700 18px/1.35 Georgia,serif;color:${muted};width:22px">${i + 1}.</td>
      <td style="padding:12px 0;border-top:1px solid ${rule}">
        ${link(s.permalink, esc(s.headline), `font:600 18px/1.35 Georgia,serif;color:${ink};text-decoration:none`)}
        ${s.lede ? `<div style="font:15px/1.5 Georgia,serif;color:${muted};padding-top:4px">${esc(s.lede)}</div>` : ''}
      </td></tr>`).join('');

  const truthHtml = truth.paragraphs.length ? `
  ${label('Truths, from story 1')}
  ${truth.heading ? `<p style="font:600 19px/1.35 Georgia,serif;color:${ink};margin:0 0 10px">${truth.heading}</p>` : ''}
  ${truth.paragraphs.map((p) => `<p style="${style.p}">${p.replace(/<a href="/g, `<a style="${style.link}" href="`)}</p>`).join('\n  ')}
  <p style="margin:0">${link(lead.permalink, 'Read the whole story &rarr;', `font:600 15px/1.4 ${sans};color:${ink}`)}</p>` : '';

  const factHtml = fact ? `
  ${label('Yesterday\'s Moment of Then')}
  <p style="font:italic 16px/1.55 Georgia,serif;color:${ink};margin:0">${esc(fact)}</p>` : '';

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#f7f5f0">
<div style="display:none;max-height:0;overflow:hidden">${esc(lead.lede || '')}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f5f0"><tr><td align="center" style="padding:24px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:6px"><tr><td style="padding:28px 28px 30px">
  <div style="font:700 13px/1.4 ${sans};letter-spacing:.06em;color:${ink}">NTK NEWS <span style="font-weight:400;color:${muted}">&middot; ${esc(when)}</span></div>
  ${label('Today')}
  ${todayHtml(edition.today, stories, date, style)}
  ${hero}
  ${label('The digest')}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${list}</table>
  <p style="margin:18px 0 0"><a href="${esc(todayUrl)}" style="display:inline-block;background:${ink};color:#ffffff;font:600 15px/1 ${sans};padding:13px 20px;border-radius:4px;text-decoration:none">Read today's edition</a></p>
  ${truthHtml}
  ${factHtml}
</td></tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px"><tr><td style="padding:18px 28px 0;font:14px/1.6 ${sans};color:${ink}">
  Something wrong, or something you want? <a href="mailto:${FEEDBACK}?subject=${encodeURIComponent('NTK feedback, ' + date)}" style="color:${ink}">Send feedback to ${FEEDBACK}</a>
</td></tr><tr><td style="padding:14px 28px 18px;font:12px/1.6 ${sans};color:${muted}">
  You get this because you subscribe to NTK News: one email a day, at the hour you set at <a href="${SITE}/me" style="color:${muted}">ntknews.org/me</a>.<br>
  <a href="${esc(ctx.unsubscribe)}" style="color:${muted}">Unsubscribe from these emails</a> (your subscription and reading access stay)${ctx.portal ? ` &middot; <a href="${esc(ctx.portal)}" style="color:${muted}">Manage billing</a>` : ''}.<br>
  NTK News &middot; ${esc(ctx.address)}
</td></tr></table>
</td></tr></table>
</body></html>`;

  const text = [
    `NTK News, ${when}`,
    '',
    'TODAY',
    todayText(edition.today),
    '',
    'THE DIGEST',
    ...stories.flatMap((s, i) => [`${i + 1}. ${s.headline}`, `   ${s.lede}`, `   ${track(s.permalink, date)}`, '']),
    `Read today's edition: ${todayUrl}`,
    ...(truth.paragraphs.length ? ['', 'TRUTHS, FROM STORY 1', truth.heading, '', ...truth.paragraphs.map(plainHtml).flatMap((p) => [p, '']), `Read the whole story: ${track(lead.permalink, date)}`] : []),
    ...(fact ? ['', "YESTERDAY'S MOMENT OF THEN", fact] : []),
    '',
    `Send feedback to ${FEEDBACK}`,
    '',
    '--',
    `You get this because you subscribe to NTK News: one email a day, at the hour you set at ${SITE}/me.`,
    `Unsubscribe from these emails (your subscription stays): ${ctx.unsubscribe}`,
    ctx.portal ? `Manage billing: ${ctx.portal}` : null,
    `NTK News, ${ctx.address}`
  ].filter((l) => l !== null).join('\n');

  return { subject, html, text };
}

// ---------- Stripe ----------

async function stripe(method, path, params) {
  const body = params ? new URLSearchParams(params).toString() : '';
  const url = 'https://api.stripe.com/v1' + path + (method === 'GET' && body ? '?' + body : '');
  const res = await fetch(url, {
    method,
    headers: { Authorization: 'Bearer ' + env('STRIPE_SECRET_KEY'), 'Content-Type': 'application/x-www-form-urlencoded', 'Stripe-Version': '2024-06-20' },
    body: method === 'GET' ? undefined : body
  });
  const data = await res.json();
  if (!res.ok) throw new Error('Stripe ' + res.status + ': ' + ((data.error && data.error.message) || ''));
  return data;
}

// Every customer with an active subscription, once each.
export async function activeCustomers() {
  const seen = new Map();
  let after = null;
  for (let page = 0; page < 100; page++) {
    const params = { status: 'all', limit: '100', 'expand[]': 'data.customer' };
    if (after) params.starting_after = after;
    const res = await stripe('GET', '/subscriptions', params);
    for (const s of res.data || []) {
      const c = s.customer;
      if (ACTIVE.includes(s.status) && c && typeof c === 'object' && !c.deleted && c.email && !seen.has(c.id)) seen.set(c.id, c);
    }
    if (!res.has_more || !res.data.length) break;
    after = res.data[res.data.length - 1].id;
  }
  return [...seen.values()];
}

// ---------- provider (Resend) ----------
// The one place that knows the provider. Swapping providers is this function.
async function send(msg) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + env('RESEND_API_KEY'),
      'Content-Type': 'application/json',
      'Idempotency-Key': msg.idempotencyKey
    },
    body: JSON.stringify({
      from: env('EMAIL_FROM'),
      to: [msg.to],
      reply_to: env('EMAIL_REPLY_TO') || undefined,
      subject: msg.subject,
      html: msg.html,
      text: msg.text,
      headers: {
        'List-Unsubscribe': `<${msg.unsubscribe}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click'
      }
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error('Resend ' + res.status + ': ' + (data.message || JSON.stringify(data)));
  return data.id;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- main ----------

async function loadEdition() {
  const path = opt('--edition');
  if (path) return JSON.parse(readFileSync(path, 'utf8'));
  const res = await fetch(EDITION_URL + '?t=' + Date.now(), { headers: { 'Cache-Control': 'no-cache' } });
  if (!res.ok) throw new Error('edition.json ' + res.status);
  return res.json();
}

async function main() {
  const missing = ['STRIPE_SECRET_KEY'].concat(DRY ? [] : ['RESEND_API_KEY', 'EMAIL_FROM', 'NTK_POSTAL_ADDRESS', 'EMAIL_UNSUB_SECRET'])
    .filter((k) => !env(k));
  if (missing.length) { console.error('Missing: ' + missing.join(', ')); process.exit(1); }
  if (env('STRIPE_SECRET_KEY').startsWith('sk_live_')) log('Stripe: LIVE');
  else log('Stripe: test mode');

  const edition = await loadEdition();
  const ageH = (NOW - new Date(edition.publishedAt)) / 36e5;
  log(`Edition ${edition.date}, ${edition.stories.length} stories, published ${ageH.toFixed(1)}h ago`);
  if (!(ageH <= MAX_AGE_H) && !FORCE) { log(`Older than ${MAX_AGE_H}h: nothing to send. (No edition today means no email today.)`); return; }

  let customers = await activeCustomers();
  if (ONLY) customers = customers.filter((c) => c.id === ONLY);
  log(`${customers.length} active subscriber(s)${ONLY ? ' matching ' + ONLY : ''}`);
  if (FORCE && !ONLY) { console.error('--force needs --only: it would send everyone a second copy.'); process.exit(1); }

  const secret = env('EMAIL_UNSUB_SECRET') || 'dry-run';
  let sent = 0, failed = 0;
  for (const c of customers) {
    const meta = c.metadata || {};
    const reason = whyNot(meta, edition, NOW, { force: FORCE });
    if (reason) { log(`  skip ${c.id}: ${reason}`); continue; }
    const unsubscribe = unsubLink(c.id, secret);
    const email = buildEmail(edition, { unsubscribe, portal: env('STRIPE_PORTAL_URL'), address: env('NTK_POSTAL_ADDRESS') || '(postal address)' });
    if (DRY) {
      log(`  would send ${c.id}: "${email.subject}"`);
      if (ONLY) log('\n' + email.text + '\n');
      continue;
    }
    try {
      const id = await send({ to: c.email, unsubscribe, idempotencyKey: `${c.id}-${edition.date}`, ...email });
      const tz = validTz(meta.email_tz) ? meta.email_tz : DEFAULT_TZ;
      await stripe('POST', '/customers/' + c.id, {
        'metadata[email_last]': edition.date,
        'metadata[email_day]': localClock(NOW, tz).date
      });
      sent++;
      log(`  sent ${c.id} (${id})`);
    } catch (e) {
      failed++;
      console.error(`  FAILED ${c.id}: ${e.message}`);
    }
    await sleep(600); // Resend's default limit is 2 requests a second
  }
  log(`Done: ${sent} sent, ${failed} failed.`);
  if (failed) process.exit(1);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
