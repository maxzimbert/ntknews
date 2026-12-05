// Netlify runs a function with this exact name after every successful
// deploy. It is how the morning alert knows a digest is live: a publish
// commits digest/data/edition.json, Netlify deploys it, this fires.
//
// Waiting for the deploy (rather than alerting from the publish workflow)
// means a reader who taps the alert never lands on yesterday's edition.
//
// It only knocks: the decision (is this a new, fresh edition? already
// alerted?) is made by push.js mode=edition, a plain HTTP function the
// editor can also call by hand if this hook ever fails to fire.

exports.handler = async (event) => {
  let payload = {};
  try { payload = (JSON.parse(event.body || '{}').payload) || {}; } catch (e) {}
  if (payload.context && payload.context !== 'production') {
    return done('skip: ' + payload.context + ' deploy');
  }
  const key = process.env.PUSH_ADMIN_KEY;
  if (!key) return done('skip: PUSH_ADMIN_KEY not set');
  const site = process.env.URL || 'https://ntknews.org';
  try {
    const r = await fetch(site + '/.netlify/functions/push?mode=edition&key=' + encodeURIComponent(key), { method: 'POST' });
    return done(r.status + ' ' + (await r.text()));
  } catch (e) {
    return done('push function unreachable: ' + e.message);
  }
};

function done(msg) {
  console.log('[morning alert] ' + msg);
  return { statusCode: 200, body: msg };
}
