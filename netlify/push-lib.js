// Morning alert: shared code for netlify/functions/push.js and
// netlify/functions/deploy-succeeded.js. Lives outside netlify/functions/ so
// Netlify does not deploy it as a function of its own; the bundler follows
// the require() and packs it into both.
//
// Storage is one Netlify Blobs store, "ntk-push":
//   sub/<id>       one phone: its push subscription, optional first name,
//                  which site it signed up on, and when it was last seen
//   gone/<id>      a phone whose subscription the push service rejected
//                  (404/410). Kept so the editor can see who dropped off
//                  and text them, since there is no other way to reach them.
//   state/edition  the last edition date an alert went out for
//
// <id> is a hash of the endpoint, so the same phone always lands on the
// same key and re-subscribing never makes a duplicate.

const crypto = require('crypto');
const webpush = require('web-push');
const { getStore } = require('@netlify/blobs');

const SITE_ORIGIN = process.env.PUSH_SITE_ORIGIN || 'https://ntknews.org';
const MAX_SUBS = 1000;

// The push services real browsers hand out. Anything else is refused, so the
// public subscribe endpoint cannot be used to make this function POST to an
// arbitrary URL.
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,            // Chrome, Android
  /^web\.push\.apple\.com$/,           // Safari, iPhone home-screen apps
  /^updates\.push\.services\.mozilla\.com$/,
  /\.notify\.windows\.com$/,           // Edge
];

// Default (eventual) consistency. 'strong' throws BlobsConsistencyError in
// these Lambda-style functions (seen on the PR #123 preview, 2026-12-04).
// The cost: a write can take up to a minute to be read back everywhere,
// which matters only if two deploys land within a minute of each other.
function store() { return getStore({ name: 'ntk-push' }); }

function subId(endpoint) {
  return crypto.createHash('sha256').update(endpoint).digest('hex').slice(0, 32);
}

function validSubscription(sub) {
  if (!sub || typeof sub.endpoint !== 'string' || !sub.keys) return false;
  if (typeof sub.keys.p256dh !== 'string' || typeof sub.keys.auth !== 'string') return false;
  let host;
  try { const u = new URL(sub.endpoint); if (u.protocol !== 'https:') return false; host = u.hostname; }
  catch (e) { return false; }
  return PUSH_HOSTS.some((re) => re.test(host));
}

function vapidReady() {
  const pub = process.env.VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'https://ntknews.org', pub, priv);
  return true;
}

async function listSubs(s, prefix) {
  const { blobs } = await s.list({ prefix: prefix || 'sub/' });
  const out = [];
  for (const b of blobs) {
    const rec = await s.get(b.key, { type: 'json' });
    if (rec) out.push(Object.assign({ key: b.key }, rec));
  }
  return out;
}

// Send one payload to every phone that matches `filter`. A 404 or 410 means
// the push service has forgotten that phone (app deleted, new phone,
// permission revoked): the record moves to gone/ instead of being retried
// forever. Any other failure is counted on the record and kept.
async function sendAll(payload, filter) {
  if (!vapidReady()) throw new Error('VAPID keys are not set');
  const s = store();
  const subs = (await listSubs(s)).filter(filter || (() => true));
  const body = JSON.stringify(payload);
  const now = new Date().toISOString();
  const result = { sent: 0, failed: 0, removed: 0, total: subs.length, removedNames: [] };
  await Promise.all(subs.map(async (rec) => {
    try {
      await webpush.sendNotification(rec.subscription, body, { TTL: 6 * 3600, urgency: 'normal', topic: 'ntk-edition' });
      rec.lastSent = now; rec.lastStatus = 201; rec.failures = 0;
      result.sent++;
      await s.setJSON(rec.key, strip(rec));
    } catch (err) {
      const code = err && err.statusCode;
      if (code === 404 || code === 410) {
        await s.setJSON('gone/' + rec.key.slice(4), {
          name: rec.name || '', platform: rec.platform || '', origin: rec.origin,
          created: rec.created, lastSeen: rec.lastSeen, goneAt: now, status: code,
        });
        await s.delete(rec.key);
        result.removed++; if (rec.name) result.removedNames.push(rec.name);
      } else {
        rec.lastStatus = code || 'error'; rec.failures = (rec.failures || 0) + 1;
        await s.setJSON(rec.key, strip(rec));
        result.failed++;
      }
    }
  }));
  return result;
}

function strip(rec) { const r = Object.assign({}, rec); delete r.key; return r; }

function adminOk(given) {
  const want = process.env.PUSH_ADMIN_KEY || '';
  if (!want || typeof given !== 'string') return false;
  const a = Buffer.from(given), b = Buffer.from(want);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// The alert itself: one a day, no badge, and the same tag every time so a
// missed alert is replaced by the next one rather than piling up.
// edition.json is written twice at publish and the email's shape wins
// (build_digest.py write_edition_json): publishedAt, and the lead as
// stories[0]. The alert's own shape was published_at and lead. Read either,
// so the alert does not depend on which writer ran last (T-0147).
function editionFacts(edition) {
  const e = edition || {};
  return {
    date: e.date || null,
    publishedAt: e.publishedAt || e.published_at || null,
    lead: e.lead || (e.stories && e.stories[0] && e.stories[0].headline) || '',
  };
}

function editionPayload(edition) {
  return {
    title: 'Today’s digest is out',
    body: editionFacts(edition).lead || 'Today’s need-to-know stories are ready.',
    url: '/digest?src=alert',   // lets the app count a visit that began from the alert
    tag: 'ntk-edition',
  };
}

// Alert for the edition live at `site`, if it is new and fresh.
// At most once per edition date: the date is recorded BEFORE sending, so a
// retry or a second deploy that day cannot send a second alert. A missed
// alert breaks the promise less than a duplicate one. `force` skips the
// freshness and already-sent checks, for the editor's manual resend.
const FRESH_HOURS = 12;   // a code deploy days after a publish must not alert

async function alertEdition(site, force) {
  if (!vapidReady()) return { skipped: 'VAPID keys not set' };
  const r = await fetch(site + '/digest/data/edition.json?t=' + Date.now());
  if (!r.ok) return { skipped: 'no edition.json (' + r.status + ')' };
  const edition = await r.json();
  const facts = editionFacts(edition);
  const ageH = (Date.now() - Date.parse(facts.publishedAt)) / 3600000;
  const s = store();
  const last = await s.get('state/edition', { type: 'json' });
  if (!force) {
    if (!(ageH >= 0 && ageH <= FRESH_HOURS)) return { skipped: 'edition ' + edition.date + ' is ' + Math.round(ageH) + 'h old' };
    if (last && last.date === edition.date) return { skipped: 'already alerted for ' + edition.date };
  }
  const rec = { date: edition.date, lead: facts.lead, sentAt: new Date().toISOString() };
  await s.setJSON('state/edition', rec);
  rec.result = await sendAll(editionPayload(edition), (x) => x.origin === SITE_ORIGIN);
  await s.setJSON('state/edition', rec);
  return Object.assign({ alerted: edition.date }, rec.result);
}

module.exports = {
  SITE_ORIGIN, MAX_SUBS, store, subId, validSubscription, vapidReady,
  listSubs, sendAll, adminOk, editionPayload, editionFacts, strip, alertEdition,
};
