// T-0133 / T-0136: the subscriber's daily email, shared by the sender
// (scripts/digest-email.mjs, run by .github/workflows/digest-email.yml) and the
// subscription function (netlify/functions/subscription.js), which cancels and
// re-queues an email when a subscriber unsubscribes or changes their hour.
//
// Timing (T-0136): nothing waits on a clock we run. Right after each publish,
// every subscriber's email is handed to Resend with scheduled_at set to their
// next chosen hour, and Resend sends it at that minute. GitHub's scheduled runs
// were dropped for 8+ hours on 2026-12-09, the first day this ran.
//
// What is queued lives on the Stripe customer, beside the hour:
//   email_hour, email_tz  when they want it (set on /me)
//   email_off             "1" after they unsubscribe
//   email_queued_id       Resend's id for the email waiting to go out
//   email_queued_at       when it goes out (ISO)
//   email_queued_pub      the edition's publishedAt, so a republish replaces it
//   email_last            the edition date of the last email queued or sent
//   email_day             the subscriber's local date it goes out on
//
// CommonJS so the Netlify function can require it; the sender imports it.

'use strict';
const { createHmac } = require('node:crypto');

const SITE = 'https://ntknews.org';
const UNSUB_URL = SITE + '/.netlify/functions/subscription';
const ACTIVE = ['active', 'trialing', 'past_due'];
const DEFAULT_HOUR = 7;
const DEFAULT_TZ = 'America/New_York';
const MIN_LEAD_MS = 30 * 1000;       // never schedule closer than this
const MAX_AGE_H = 24;                // an older edition is never queued

// ---------- pure parts (exported for the ticket check) ----------

function unsubToken(customerId, secret) {
  return createHmac('sha256', secret).update('unsub:' + customerId).digest('base64url').slice(0, 32);
}

function unsubLink(customerId, secret) {
  return UNSUB_URL + '?unsub=' + encodeURIComponent(customerId) + '&t=' + unsubToken(customerId, secret);
}

function validTz(tz) {
  if (typeof tz !== 'string' || !tz) return false; // undefined would mean the machine's own zone
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch (e) { return false; }
}

// The subscriber's local hour and date at `now`.
function localClock(now, tz) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23'
  }).formatToParts(now).map((p) => [p.type, p.value]));
  return { hour: Number(parts.hour), date: `${parts.year}-${parts.month}-${parts.day}` };
}

function esc(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Today, rendered the way the app renders it (renderTodayOverviewHtml in
// digest/index.html): [STORY: key | label] becomes a link to that story,
// **bold**, *italic*, and a block of "- " lines becomes a list.
function todayHtml(text, stories, date, style) {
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

function todayText(text) {
  return String(text || '')
    .replace(/\s*\[STORY:[^\]]*\]/g, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1').trim();
}

// The first Truths portion of a story: its first bold heading and the
// paragraphs up to the next one. Only p, strong, em and http(s) links survive.
function firstTruth(html) {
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
function buildEmail(edition, ctx) {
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

async function stripe(cfg, method, path, params) {
  const body = params ? new URLSearchParams(params).toString() : '';
  const url = 'https://api.stripe.com/v1' + path + (method === 'GET' && body ? '?' + body : '');
  const res = await fetch(url, {
    method,
    headers: { Authorization: 'Bearer ' + cfg.STRIPE_SECRET_KEY, 'Content-Type': 'application/x-www-form-urlencoded', 'Stripe-Version': '2024-06-20' },
    body: method === 'GET' ? undefined : body
  });
  const data = await res.json();
  if (!res.ok) throw new Error('Stripe ' + res.status + ': ' + ((data.error && data.error.message) || ''));
  return data;
}

// Every customer with an active subscription, once each.
async function activeCustomers(cfg) {
  const seen = new Map();
  let after = null;
  for (let page = 0; page < 100; page++) {
    const params = { status: 'all', limit: '100', 'expand[]': 'data.customer' };
    if (after) params.starting_after = after;
    const res = await stripe(cfg, 'GET', '/subscriptions', params);
    for (const s of res.data || []) {
      const c = s.customer;
      if (ACTIVE.includes(s.status) && c && typeof c === 'object' && !c.deleted && c.email && !seen.has(c.id)) seen.set(c.id, c);
    }
    if (!res.has_more || !res.data.length) break;
    after = res.data[res.data.length - 1].id;
  }
  return [...seen.values()];
}

// ---------- timing ----------

function hourOf(meta) {
  const h = meta && meta.email_hour;
  return h !== undefined && h !== null && h !== '' && Number.isInteger(Number(h)) && Number(h) >= 0 && Number(h) <= 23
    ? Number(h) : DEFAULT_HOUR;
}
function tzOf(meta) { return validTz(meta && meta.email_tz) ? meta.email_tz : DEFAULT_TZ; }

// The UTC instant of a wall-clock time (date YYYY-MM-DD, hour) in a time zone.
function wallToUtc(date, hour, tz) {
  const [y, m, d] = date.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d, hour);
  const offsetAt = (t) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
    }).formatToParts(new Date(t)).map((x) => [x.type, x.value]));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - t;
  };
  let t = guess - offsetAt(guess);
  t = guess - offsetAt(t); // second pass settles a daylight-saving edge
  return new Date(t);
}

function addDays(date, n) {
  const t = new Date(date + 'T12:00:00Z');
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

// When should this customer get this edition? { at, cancel } or { skip: reason }.
// - the next time their hour comes round, at least 30 seconds from now;
// - an email still waiting to go out is replaced by a newer edition (cancel);
// - one that already went out holds that local day, so nobody gets two a day;
// - the same edition is never queued twice, and a stale one never at all.
function plan(meta, edition, now) {
  meta = meta || {};
  if (meta.email_off === '1') return { skip: 'unsubscribed' };
  if (meta.email_queued_pub && meta.email_queued_pub === edition.publishedAt) return { skip: 'already queued this edition' };
  const ageH = (now - new Date(edition.publishedAt)) / 36e5;
  if (!(ageH <= MAX_AGE_H)) return { skip: `edition is ${ageH.toFixed(1)}h old` };
  const pending = !!meta.email_queued_id && new Date(meta.email_queued_at) > now;
  if (!pending && meta.email_last === edition.date) return { skip: 'already has this edition' };
  const tz = tzOf(meta), hour = hourOf(meta);
  const today = localClock(now, tz).date;
  for (let d = 0; d < 3; d++) {
    const day = addDays(today, d);
    const at = wallToUtc(day, hour, tz);
    if (at - now < MIN_LEAD_MS) continue;
    if (!pending && meta.email_day === day) continue;
    return { at, day, cancel: pending ? meta.email_queued_id : null };
  }
  return { skip: 'no slot in the next three days' };
}

// ---------- Resend ----------
// The one place that knows the provider.

async function resend(cfg, method, path, body, idempotencyKey) {
  const headers = { Authorization: 'Bearer ' + cfg.RESEND_API_KEY, 'Content-Type': 'application/json' };
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  const res = await fetch('https://api.resend.com' + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error('Resend ' + res.status + ': ' + (data.message || JSON.stringify(data)));
  return data;
}

async function cancelQueued(cfg, id) {
  if (!id) return;
  try { await resend(cfg, 'POST', '/emails/' + id + '/cancel'); }
  catch (e) { if (!/40[49]|already|not.*scheduled|cannot/i.test(e.message)) throw e; } // gone or already sent is fine
}

// Queue (or replace) one customer's email for this edition. Returns a line for the log.
async function queueOne(cfg, customer, edition, now, opts) {
  opts = opts || {};
  const meta = customer.metadata || {};
  const p = plan(meta, edition, now);
  if (p.skip) return { status: 'skip', line: `skip ${customer.id}: ${p.skip}` };
  const unsubscribe = unsubLink(customer.id, cfg.EMAIL_UNSUB_SECRET || 'dry-run');
  const email = buildEmail(edition, { unsubscribe, portal: cfg.STRIPE_PORTAL_URL, address: cfg.NTK_POSTAL_ADDRESS || '(postal address)' });
  const when = `${p.day} ${String(hourOf(meta)).padStart(2, '0')}:00 ${tzOf(meta)} (${p.at.toISOString()})`;
  if (opts.dry) return { status: 'dry', line: `would queue ${customer.id} for ${when}${p.cancel ? ', replacing ' + p.cancel : ''}: "${email.subject}"`, email };
  if (p.cancel) await cancelQueued(cfg, p.cancel);
  const sent = await resend(cfg, 'POST', '/emails', {
    from: cfg.EMAIL_FROM,
    to: [customer.email],
    reply_to: cfg.EMAIL_REPLY_TO || undefined,
    subject: email.subject,
    html: email.html,
    text: email.text,
    scheduled_at: p.at.toISOString(),
    headers: { 'List-Unsubscribe': `<${unsubscribe}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }
  }, `${customer.id}-${edition.publishedAt}-${p.at.toISOString()}`);
  await stripe(cfg, 'POST', '/customers/' + customer.id, {
    'metadata[email_queued_id]': sent.id,
    'metadata[email_queued_at]': p.at.toISOString(),
    'metadata[email_queued_pub]': edition.publishedAt,
    'metadata[email_last]': edition.date,
    'metadata[email_day]': p.day
  });
  return { status: 'queued', line: `queued ${customer.id} for ${when} (${sent.id})${p.cancel ? ', replaced ' + p.cancel : ''}` };
}

// Forget what was queued, after cancelling it (unsubscribe, or an hour change
// that is re-queued straight after). Leaves an email that already went out alone.
async function dropQueued(cfg, customer, now) {
  const meta = customer.metadata || {};
  const pending = !!meta.email_queued_id && new Date(meta.email_queued_at) > now;
  if (!pending) return false;
  await cancelQueued(cfg, meta.email_queued_id);
  await stripe(cfg, 'POST', '/customers/' + customer.id, {
    'metadata[email_queued_id]': '', 'metadata[email_queued_at]': '', 'metadata[email_queued_pub]': '',
    'metadata[email_last]': '', 'metadata[email_day]': ''
  });
  return true;
}

module.exports = {
  SITE, ACTIVE, DEFAULT_HOUR, DEFAULT_TZ, MAX_AGE_H,
  unsubToken, unsubLink, localClock, wallToUtc, plan,
  todayHtml, todayText, firstTruth, buildEmail,
  stripe, activeCustomers, resend, cancelQueued, queueOne, dropQueued
};
