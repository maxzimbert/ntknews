// Morning alert endpoint. One function, several modes, the same pattern as
// news.js. See netlify/push-lib.js for storage and sending.
//
//   GET  ?mode=key                       the VAPID public key the app subscribes with
//   POST ?mode=subscribe   {subscription, name?, platform?}
//        Upsert. The app calls this on turn-on AND once a day whenever it is
//        opened with alerts on, so lastSeen shows who is still reachable and a
//        subscription the browser quietly replaced is picked up.
//   POST ?mode=unsubscribe {endpoint}
//   GET  ?mode=status&key=ADMIN          editor's view: who gets alerts, who dropped off
//   POST ?mode=edition&key=ADMIN[&force=1]
//        Alert for the live edition if it is new. Called by deploy-succeeded.js
//        after each deploy; force=1 is the editor's manual resend.
//   POST ?mode=test&key=ADMIN[&origin=all|<origin>][&id=<id>]
//        Send a test alert. Defaults to phones that signed up on the same
//        site as the request, so a deploy preview tests only itself.

const { connectLambda } = require('@netlify/blobs');
const lib = require('../push-lib');

const JSON_HDR = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const reply = (code, obj) => ({ statusCode: code, headers: JSON_HDR, body: JSON.stringify(obj) });

function requestOrigin(event) {
  const h = event.headers || {};
  const o = h.origin || h.Origin;
  if (o) return o;
  const host = h.host || h.Host;
  return host ? 'https://' + host : '';
}

exports.handler = async (event) => {
  connectLambda(event);
  const q = event.queryStringParameters || {};
  const mode = q.mode || '';
  const method = event.httpMethod;

  if (mode === 'key' && method === 'GET') {
    const key = process.env.VAPID_PUBLIC_KEY;
    return key ? reply(200, { key }) : reply(503, { error: 'alerts are not set up yet' });
  }

  const s = lib.store();

  if (mode === 'subscribe' && method === 'POST') {
    let body; try { body = JSON.parse(event.body || '{}'); } catch (e) { return reply(400, { error: 'bad json' }); }
    const sub = body.subscription;
    if (!lib.validSubscription(sub)) return reply(400, { error: 'not a push subscription' });
    const id = lib.subId(sub.endpoint);
    const key = 'sub/' + id;
    const prev = await s.get(key, { type: 'json' });
    if (!prev) {
      const { blobs } = await s.list({ prefix: 'sub/' });
      if (blobs.length >= lib.MAX_SUBS) return reply(503, { error: 'full' });
    }
    const now = new Date().toISOString();
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 40) : (prev && prev.name) || '';
    const platform = ['ios', 'android', 'other'].includes(body.platform) ? body.platform : (prev && prev.platform) || 'other';
    await s.setJSON(key, Object.assign({}, prev || {}, {
      subscription: { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } },
      name, platform,
      origin: requestOrigin(event),
      created: (prev && prev.created) || now,
      lastSeen: now,
    }));
    // A phone that comes back clears its gone/ record.
    await s.delete('gone/' + id);
    return reply(200, { ok: true, id, created: !prev });
  }

  if (mode === 'unsubscribe' && method === 'POST') {
    let body; try { body = JSON.parse(event.body || '{}'); } catch (e) { return reply(400, { error: 'bad json' }); }
    if (typeof body.endpoint !== 'string') return reply(400, { error: 'endpoint required' });
    await s.delete('sub/' + lib.subId(body.endpoint));
    return reply(200, { ok: true });
  }

  if (mode === 'status' && method === 'GET') {
    if (!lib.adminOk(q.key)) return reply(403, { error: 'forbidden' });
    const day = 86400000, now = Date.now();
    const subs = (await lib.listSubs(s)).map((r) => ({
      id: r.key.slice(4), name: r.name || '', platform: r.platform, origin: r.origin,
      created: r.created, lastSeen: r.lastSeen, lastSent: r.lastSent || null,
      lastStatus: r.lastStatus || null, failures: r.failures || 0,
      quietDays: r.lastSeen ? Math.floor((now - Date.parse(r.lastSeen)) / day) : null,
    })).sort((a, b) => (a.lastSeen < b.lastSeen ? 1 : -1));
    const gone = (await lib.listSubs(s, 'gone/')).map((r) => ({
      name: r.name || '', platform: r.platform, origin: r.origin, goneAt: r.goneAt, lastSeen: r.lastSeen, status: r.status,
    }));
    const edition = await s.get('state/edition', { type: 'json' });
    const pen = (await s.get('state/bullpen', { type: 'json' })) || {};
    const live = subs.filter((r) => r.origin === lib.SITE_ORIGIN);
    return reply(200, {
      site: lib.SITE_ORIGIN,
      receiving: live.length,
      // Not opened in 14 days: the alert may still arrive, but nobody has
      // confirmed it. Worth a text.
      quiet: live.filter((r) => r.quietDays !== null && r.quietDays >= 14).map((r) => r.name || r.id),
      failing: live.filter((r) => r.failures > 0).map((r) => r.name || r.id),
      gone, lastEdition: edition, phones: subs,
      // The calm alert's rotation: who is still to pitch this cycle on each
      // side, and the last 30 appearances (docs/push-bullpen.md).
      bullpen: {
        leftToPitch: (pen.left && pen.left.bag) || [], rightToPitch: (pen.right && pen.right.bag) || [],
        log: (pen.log || []).slice(-30).reverse(),
      },
    });
  }

  if (mode === 'edition' && method === 'POST') {
    if (!lib.adminOk(q.key)) return reply(403, { error: 'forbidden' });
    try {
      const out = await lib.alertEdition(lib.SITE_ORIGIN, q.force === '1');
      console.log('[morning alert] ' + JSON.stringify(out));
      return reply(200, out);
    } catch (e) { return reply(500, { error: String(e.message || e) }); }
  }

  if (mode === 'test' && method === 'POST') {
    if (!lib.adminOk(q.key)) return reply(403, { error: 'forbidden' });
    const origin = q.origin || requestOrigin(event);
    const filter = q.id ? (r) => r.key === 'sub/' + q.id
      : origin === 'all' ? null : (r) => r.origin === origin;
    try {
      const result = await lib.sendAll({
        title: 'NTK test alert',
        body: 'If you can read this, the morning alert works on this phone.',
        url: '/digest?src=alert-test', tag: 'ntk-test',
      }, filter);
      return reply(200, Object.assign({ origin }, result));
    } catch (e) { return reply(500, { error: String(e.message || e) }); }
  }

  return reply(404, { error: 'unknown mode' });
};
