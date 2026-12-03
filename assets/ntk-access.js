/* NTK access: the email wall and the paywall (T-0131).
 *
 * Truths are free to everyone. Probabilities, Possibilities and Lies are
 * free for FREE_STORIES stories once a reader leaves an email, then need a
 * subscription. Backstory needs a subscription.
 *
 * The paywall is on only where the server says so: /.netlify/functions/
 * subscription?config=1 reports enabled when a Stripe key is set for that
 * deploy context. No key (production today) means no wall, and any failure
 * to reach the function means no wall. The story text is in the page either
 * way; this is a polite wall, not a lock.
 *
 * Used by digest/index.html, the story permalinks (ntk-pulse/build_digest.py),
 * the Backstory pages (editorial/build_backstory_pages.py) and /subscribe.
 */
(function () {
  'use strict';
  if (window.NTKAccess) return;

  var FREE_STORIES = 3;
  var API = '/.netlify/functions/subscription';
  var GA_ID = 'G-M7RXKXK3L7';
  var ACC_KEY = 'ntk_access';
  var CFG_KEY = 'ntk_paywall_cfg';
  var RECHECK_MS = 3 * 24 * 3600 * 1000;

  // ── storage, every read and write guarded ─────────────────────────
  function load(k, store) {
    try { return JSON.parse((store || localStorage).getItem(k) || 'null'); } catch (e) { return null; }
  }
  function save(k, v, store) {
    try { (store || localStorage).setItem(k, JSON.stringify(v)); } catch (e) {}
  }
  function state() {
    var s = load(ACC_KEY) || {};
    s.tier = s.tier || 'anon';           // anon | email | sub
    s.unlocked = s.unlocked || [];       // story keys opened with the email meter
    return s;
  }
  function setState(s) { save(ACC_KEY, s); }

  // ── analytics: load GA on pages that do not already have it ───────
  function ensureGtag() {
    if (typeof window.gtag === 'function') return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', GA_ID);
    var sc = document.createElement('script');
    sc.async = true;
    sc.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(sc);
  }
  function track(name, params) {
    try { if (typeof window.gtag === 'function') window.gtag('event', name, params || {}); } catch (e) {}
  }

  // ── server ────────────────────────────────────────────────────────
  function api(method, query, body) {
    return fetch(API + (query || ''), {
      method: method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) throw new Error(d.error || 'Something went wrong. Try again.');
        return d;
      });
    });
  }

  var cfgPromise = null;
  function config() {
    if (cfgPromise) return cfgPromise;
    var cached = load(CFG_KEY, sessionStorage);
    if (cached && Date.now() - cached.at < 10 * 60 * 1000) {
      cfgPromise = Promise.resolve(cached.cfg);
    } else {
      cfgPromise = api('GET', '?config=1').then(function (cfg) {
        save(CFG_KEY, { at: Date.now(), cfg: cfg }, sessionStorage);
        return cfg;
      }).catch(function () { return { enabled: false }; });
    }
    return cfgPromise;
  }

  // A subscriber is rechecked every few days, quietly; a lapsed one drops
  // back to the email tier with the meter spent.
  function recheck() {
    var s = state();
    if (s.tier !== 'sub' || (s.checked && Date.now() - s.checked < RECHECK_MS)) return;
    var q = s.customer ? api('GET', '?customer=' + encodeURIComponent(s.customer))
                       : s.email ? api('POST', '', { action: 'restore', email: s.email })
                                 : Promise.reject();
    q.then(function (d) {
      var now = state();
      if (d.active) { now.checked = Date.now(); now.plan = d.plan || now.plan; }
      else { now.tier = 'email'; now.lapsed = true; delete now.customer; }
      setState(now);
    }).catch(function () {});
  }

  // ── actions ───────────────────────────────────────────────────────
  function giveEmail(email, source) {
    var s = state();
    s.email = email;
    if (s.tier === 'anon') s.tier = 'email';
    setState(s);
    track('sign_up', { method: 'email', source: source || '' });
    // Netlify Forms keeps the list (Forms tab in the Netlify dashboard).
    var body = 'form-name=ntk-email&email=' + encodeURIComponent(email) +
      '&source=' + encodeURIComponent(source || '') +
      '&page=' + encodeURIComponent(location.pathname);
    return fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body })
      .catch(function () {});
  }

  function checkout(plan, source) {
    var s = state();
    var value = plan === 'yearly' ? 70 : 7;
    track('begin_checkout', { currency: 'USD', value: value, items: [{ item_id: plan, item_name: 'NTK ' + plan, price: value }], source: source || '' });
    return api('POST', '', { action: 'checkout', plan: plan, email: s.email || undefined, source: source || location.pathname })
      .then(function (d) { location.href = d.url; return d; });
  }

  function verifySession(id) {
    return api('GET', '?session_id=' + encodeURIComponent(id)).then(function (d) {
      if (!d.active) return d;
      var s = state();
      var first = s.session !== id;
      s.tier = 'sub'; s.email = d.email || s.email; s.customer = d.customer;
      s.plan = d.plan; s.session = id; s.checked = Date.now();
      setState(s);
      if (first) {
        track('purchase', {
          transaction_id: id, currency: (d.currency || 'usd').toUpperCase(), value: (d.amount || 0) / 100,
          items: [{ item_id: d.plan, item_name: 'NTK ' + d.plan, price: (d.amount || 0) / 100 }]
        });
      }
      return d;
    });
  }

  function restore(email) {
    return api('POST', '', { action: 'restore', email: email }).then(function (d) {
      if (d.active) {
        var s = state();
        s.tier = 'sub'; s.email = email; s.plan = d.plan; s.checked = Date.now();
        setState(s);
        track('subscription_restore', { plan: d.plan });
      }
      return d;
    });
  }

  // ── the gate ──────────────────────────────────────────────────────
  var CSS = [
    '.ntk-gate{--g-ink:#261F23;--g-soft:rgba(38,31,35,.68);--g-rule:rgba(38,31,35,.2);--g-btn:#261F23;--g-btn-ink:#EAD9C5;--g-field:#fff;',
    ' margin:8px 0 28px;padding:26px 22px;border:1px solid var(--g-rule);border-radius:3px;color:var(--g-ink);font-family:Newsreader,Georgia,serif;text-align:left;}',
    '.ntk-gate.dark{--g-ink:#EAD9C5;--g-soft:rgba(234,217,197,.68);--g-rule:rgba(234,217,197,.2);--g-btn:#01B2A7;--g-btn-ink:#261F23;--g-field:rgba(234,217,197,.06);}',
    '.ntk-gate h3{font-family:Newsreader,Georgia,serif;font-weight:600;font-size:20px;line-height:1.3;margin:0 0 10px;letter-spacing:0;}',
    '.ntk-gate p{font-size:16px;line-height:1.5;margin:0 0 16px;color:var(--g-soft);}',
    '.ntk-gate .g-what{list-style:none;padding:0;margin:0 0 18px;font-size:16px;line-height:1.5;}',
    '.ntk-gate .g-what li{padding:6px 0;border-top:1px solid var(--g-rule);}',
    '.ntk-gate .g-what li:first-child{border-top:none;}',
    '.ntk-gate .g-what em{color:var(--g-soft);}',
    '.ntk-gate form{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 12px;}',
    '.ntk-gate input[type=email]{flex:1 1 200px;min-width:0;font:16px Newsreader,Georgia,serif;padding:11px 12px;border:1px solid var(--g-rule);border-radius:3px;background:var(--g-field);color:var(--g-ink);}',
    '.ntk-gate button{font-family:Overpass,system-ui,sans-serif;font-size:13px;font-weight:700;letter-spacing:0;border:none;border-radius:999px;padding:12px 20px;background:var(--g-btn);color:var(--g-btn-ink);cursor:pointer;}',
    '.ntk-gate button.g-ghost{background:transparent;color:var(--g-ink);border:1px solid var(--g-rule);}',
    '.ntk-gate button[disabled]{opacity:.55;cursor:default;}',
    '.ntk-gate .g-plans{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 12px;}',
    '.ntk-gate .g-plans button{flex:1 1 160px;}',
    '.ntk-gate .g-fine{font-family:Overpass,system-ui,sans-serif;font-size:13px;line-height:1.5;color:var(--g-soft);margin:0 0 6px;}',
    '.ntk-gate .g-links{font-family:Overpass,system-ui,sans-serif;font-size:13px;margin:12px 0 0;display:flex;gap:16px;flex-wrap:wrap;}',
    '.ntk-gate .g-links a,.ntk-gate .g-links button.g-link{color:var(--g-ink);text-decoration:underline;text-underline-offset:3px;background:none;border:none;padding:0;font:inherit;font-weight:400;cursor:pointer;border-radius:0;}',
    '.ntk-gate .g-err{font-family:Overpass,system-ui,sans-serif;font-size:13px;color:#DC6550;margin:0 0 10px;min-height:0;}',
    '.ntk-gate .g-test{font-family:Overpass,system-ui,sans-serif;font-size:13px;line-height:1.5;border:1px dashed var(--g-rule);border-radius:3px;padding:8px 10px;margin:0 0 16px;color:var(--g-soft);}',
    '.ntk-meter{font-family:Overpass,system-ui,sans-serif;font-size:13px;color:rgba(38,31,35,.6);margin:0 0 18px;}',
    '.ntk-meter.dark{color:rgba(234,217,197,.6);}',
    '.ntk-meter a{color:inherit;}',
    '[data-ntk-hidden],.ntk-gate [hidden]{display:none !important;}'
  ].join('\n');

  function injectCss() {
    if (document.getElementById('ntk-access-css')) return;
    var st = document.createElement('style');
    st.id = 'ntk-access-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var TEST_NOTE = '<div class="g-test">Test mode: no card is charged. Pay with 4242 4242 4242 4242, any future date, any three digits.</div>';
  var PREVIEW_NOTE = '<div class="g-test">Preview: Stripe is not connected, so subscribing skips payment. <a href="?paywall=reset">Start over as a new reader</a>.</div>';
  function note(cfg) { return cfg.mode === 'preview' ? PREVIEW_NOTE : cfg.mode === 'test' ? TEST_NOTE : ''; }
  var WHAT = '<ul class="g-what">' +
    '<li><strong>Probabilities</strong> <em>what will likely happen next</em></li>' +
    '<li><strong>Possibilities</strong> <em>what could happen, and what would have to go right</em></li>' +
    '<li><strong>Lies</strong> <em>the claims being spun, checked against the record</em></li>' +
    '</ul>';

  function restoreHtml() {
    return '<form class="g-restore" hidden><input type="email" name="email" required autocomplete="email" placeholder="The email you subscribed with" aria-label="Email you subscribed with"><button type="submit" class="g-ghost">Restore</button></form>';
  }

  function emailStep(cfg, kind) {
    return note(cfg) +
      '<h3>Read the rest of this story free.</h3>' +
      '<p>Truths are free for everyone. Leave your email and the next ' + FREE_STORIES + ' stories are yours in full:</p>' + WHAT +
      '<form class="g-email"><input type="email" name="email" required autocomplete="email" placeholder="you@example.com" aria-label="Your email"><button type="submit">Keep reading</button></form>' +
      '<div class="g-err" role="alert"></div>' +
      '<p class="g-fine">We will send occasional notes and offers from NTK. Not a daily newsletter. Unsubscribe anytime.</p>' +
      '<div class="g-links"><a href="/subscribe">Subscribe for $7 a month</a><button type="button" class="g-link g-show-restore">Already subscribed?</button></div>' +
      restoreHtml();
  }

  function payStep(cfg, kind) {
    var head = kind === 'backstory'
      ? '<h3>Backstory is for subscribers.</h3><p>Every story NTK runs has a history. Backstory lays it out: where it started, the documents behind it, and how today follows from them.</p>'
      : '<h3>You have read your ' + FREE_STORIES + ' free stories.</h3><p>Truths stay free. Subscribe to read every story in full, with Backstory, the documents and history behind the news.</p>' + WHAT;
    return note(cfg) + head +
      '<div class="g-plans"><button type="button" data-plan="monthly">$7 a month</button><button type="button" data-plan="yearly" class="g-ghost">$70 a year, two months free</button></div>' +
      '<div class="g-err" role="alert"></div>' +
      '<p class="g-fine">Cancel anytime. Payment through Stripe; NTK never sees your card.</p>' +
      '<div class="g-links"><a href="/subscribe">Plans and questions</a><button type="button" class="g-link g-show-restore">Already subscribed?</button></div>' +
      restoreHtml();
  }

  // Can this reader see it, and does seeing it spend a free story?
  function decide(kind, key) {
    var s = state();
    if (s.tier === 'sub') return { open: true };
    if (kind === 'backstory') return { open: false, step: 'pay' };
    if (s.tier === 'anon') return { open: false, step: 'email' };
    if (key && s.unlocked.indexOf(key) !== -1) return { open: true, metered: true };
    if (!s.lapsed && s.unlocked.length < FREE_STORIES) return { open: true, metered: true, spend: key };
    return { open: false, step: 'pay' };
  }

  function clear(container) {
    (container._ntkHidden || []).forEach(function (el) { el.removeAttribute('data-ntk-hidden'); });
    container._ntkHidden = [];
    Array.prototype.forEach.call(container.querySelectorAll('.ntk-gate,.ntk-meter'), function (el) { el.remove(); });
  }

  // gate(container, { kind: 'story'|'backstory', key, theme: 'cream'|'dark',
  //                   after: element to place the gate after, hide: [elements] })
  // Resolves true when the content is open.
  function gate(container, opts) {
    if (!container) return Promise.resolve(true);
    clear(container);
    return config().then(function (cfg) {
      if (!cfg.enabled) return true;
      injectCss();
      recheck();
      clear(container);
      var d = decide(opts.kind, opts.key);
      var dark = opts.theme === 'dark';
      if (d.open) {
        if (d.spend) {
          var s = state(); s.unlocked.push(d.spend); setState(s);
          track('free_story_used', { n: s.unlocked.length, story: opts.key || '' });
        }
        if (d.metered && opts.after) {
          var left = Math.max(0, FREE_STORIES - state().unlocked.length);
          var m = document.createElement('div');
          m.className = 'ntk-meter' + (dark ? ' dark' : '');
          m.innerHTML = left ? (left + (left === 1 ? ' free story' : ' free stories') + ' left. <a href="/subscribe">Subscribe</a> for all of them.')
                             : 'That was your last free story. <a href="/subscribe">Subscribe</a> to keep reading.';
          opts.after.parentNode.insertBefore(m, opts.after.nextSibling);
        }
        return true;
      }
      container._ntkHidden = (opts.hide || []).filter(Boolean);
      container._ntkHidden.forEach(function (el) { el.setAttribute('data-ntk-hidden', ''); });
      var g = document.createElement('div');
      g.className = 'ntk-gate' + (dark ? ' dark' : '');
      g.innerHTML = d.step === 'email' ? emailStep(cfg, opts.kind) : payStep(cfg, opts.kind);
      if (opts.after && opts.after.parentNode) opts.after.parentNode.insertBefore(g, opts.after.nextSibling);
      else container.insertBefore(g, container.firstChild);
      wire(g, container, opts);
      track(d.step === 'email' ? 'email_wall_view' : 'paywall_view', { kind: opts.kind, story: opts.key || '' });
      return false;
    });
  }

  function wire(g, container, opts) {
    var err = g.querySelector('.g-err');
    function fail(e) { if (err) err.textContent = e.message || String(e); }
    var source = (opts.kind || '') + ':' + (opts.key || location.pathname);

    var ef = g.querySelector('.g-email');
    if (ef) ef.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = ef.email.value.trim();
      if (!email) return;
      ef.querySelector('button').disabled = true;
      giveEmail(email, source).then(function () { gate(container, opts); });
    });

    Array.prototype.forEach.call(g.querySelectorAll('[data-plan]'), function (b) {
      b.addEventListener('click', function () {
        Array.prototype.forEach.call(g.querySelectorAll('[data-plan]'), function (x) { x.disabled = true; });
        checkout(b.getAttribute('data-plan'), source).catch(function (e) {
          Array.prototype.forEach.call(g.querySelectorAll('[data-plan]'), function (x) { x.disabled = false; });
          fail(e);
        });
      });
    });

    var show = g.querySelector('.g-show-restore');
    var rf = g.querySelector('.g-restore');
    if (show && rf) show.addEventListener('click', function () { rf.hidden = false; rf.email.focus(); });
    if (rf) rf.addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = rf.querySelector('button');
      btn.disabled = true;
      restore(rf.email.value.trim()).then(function (d) {
        if (d.active) gate(container, opts);
        else { btn.disabled = false; fail('No subscription under that email. Check the address on your Stripe receipt.'); }
      }).catch(function (e) { btn.disabled = false; fail(e); });
    });
  }

  // ── convenience wrappers for the two page shapes ──────────────────
  // A story: .story-sections with .sec-1 (Truths) then .sec-2/3/4.
  function gateStory(sections, key, theme) {
    if (!sections) return Promise.resolve(true);
    var first = sections.querySelector('.sec-1');
    var rest = Array.prototype.slice.call(sections.querySelectorAll('.sec-2,.sec-3,.sec-4'));
    return gate(sections, { kind: 'story', key: key, theme: theme, after: first, hide: rest });
  }

  // A Backstory page: everything after the first <section> stays behind the gate.
  function gateBackstoryPage() {
    // The "In the digest" section links back to today's free story and stays.
    var secs = Array.prototype.slice.call(document.querySelectorAll('body > section:not(.digest)'));
    if (!secs.length) return Promise.resolve(true);
    // A row page keeps its stakes line as the preview; an object page (one
    // section) keeps only its title.
    var after = secs.length > 1 ? secs.shift() : document.querySelector('body > .hd');
    return gate(document.body, { kind: 'backstory', key: location.pathname, theme: 'cream', after: after, hide: secs });
  }

  ensureGtag();

  // ?paywall=reset forgets this browser's email, meter and subscription, so
  // a tester can walk the wall again as a new reader.
  try {
    var qs = new URLSearchParams(location.search);
    if (qs.get('paywall') === 'reset') {
      localStorage.removeItem(ACC_KEY); sessionStorage.removeItem(CFG_KEY);
      qs.delete('paywall');
      history.replaceState(null, '', location.pathname + (qs.toString() ? '?' + qs : '') + location.hash);
    }
  } catch (e) {}

  window.NTKAccess = {
    FREE_STORIES: FREE_STORIES,
    config: config, state: state, track: track,
    gate: gate, gateStory: gateStory, gateBackstoryPage: gateBackstoryPage,
    giveEmail: giveEmail, checkout: checkout, verifySession: verifySession, restore: restore,
    reset: function () { try { localStorage.removeItem(ACC_KEY); sessionStorage.removeItem(CFG_KEY); } catch (e) {} cfgPromise = null; }
  };

  // Static pages opt in with a data attribute on the script tag.
  var me = document.currentScript;
  var auto = me && me.getAttribute('data-gate');
  function boot() {
    if (auto === 'story') {
      var key = me.getAttribute('data-key') || location.pathname.replace(/\/+$/, '').split('/').pop();
      gateStory(document.querySelector('.story-sections'), key, 'cream');
    } else if (auto === 'backstory') {
      gateBackstoryPage();
    }
  }
  if (auto) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }
})();
