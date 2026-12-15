/* NTK access: the paywall (T-0131).
 *
 * Truths are free to everyone. Probabilities, Possibilities and Lies show
 * their header and opening line to everyone; the rest is for subscribers,
 * and touching a locked section unfurls the subscribe card inside it.
 * Backstory pages keep their stakes line open and the rest for subscribers.
 * There is no email step: the editor wants subscriptions, which bring email.
 *
 * The paywall is on only where the server says so: /.netlify/functions/
 * subscription?config=1 reports enabled when a Stripe key is set for that
 * deploy context, or in preview mode on a deploy preview. Any failure to
 * reach the function means no wall. The story text is in the page either
 * way; this is a polite wall, not a lock.
 *
 * Used by digest/index.html, the story permalinks (ntk-pulse/build_digest.py),
 * the Backstory pages (editorial/build_backstory_pages.py) and /subscribe.
 */
(function () {
  'use strict';
  if (window.NTKAccess) return;

  var API = '/.netlify/functions/subscription';
  var GA_ID = 'G-M7RXKXK3L7';
  var ACC_KEY = 'ntk_access';
  var CFG_KEY = 'ntk_paywall_cfg';
  var RECHECK_MS = 3 * 24 * 3600 * 1000;
  var SECTION_NAMES = { 'sec-2': 'Probabilities', 'sec-3': 'Possibilities', 'sec-4': 'Lies' };

  // ── storage, every read and write guarded ─────────────────────────
  function load(k, store) {
    try { return JSON.parse((store || localStorage).getItem(k) || 'null'); } catch (e) { return null; }
  }
  function save(k, v, store) {
    try { (store || localStorage).setItem(k, JSON.stringify(v)); } catch (e) {}
  }
  function state() {
    var s = load(ACC_KEY) || {};
    s.tier = s.tier === 'sub' ? 'sub' : 'anon';
    return s;
  }
  function setState(s) { save(ACC_KEY, s); }

  // ── analytics: load GA on pages that do not already have it ───────
  function ensureGtag() {
    if (typeof window.gtag === 'function') return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    // T-0146: ?ntk_internal=1 once marks this browser as the editor's for good.
    var internal = false;
    try {
      if (/[?&]ntk_internal=1\b/.test(location.search)) localStorage.setItem('ntk_internal', '1');
      internal = localStorage.getItem('ntk_internal') === '1';
    } catch (e) {}
    window.gtag('config', GA_ID, internal ? { traffic_type: 'internal' } : {});
    var sc = document.createElement('script');
    sc.async = true;
    sc.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(sc);
  }
  // In the app, the app's trackCommon adds the edition, surface and story
  // (T-0146). On a static page, staticCommon does the same from the URL.
  function track(name, params) {
    try {
      if (/[?&]inspect\b/.test(location.search)) return;
      var p = params || {};
      if (typeof window.trackCommon === 'function') p = window.trackCommon(p);
      else if (staticCommon) p = staticCommon(p);
      if (typeof window.gtag === 'function') window.gtag('event', name, p);
    } catch (e) {}
  }
  var staticCommon = null;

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

  // A subscriber is rechecked every few days, quietly. A lapsed one is
  // locked out again.
  function recheck() {
    var s = state();
    if (s.tier !== 'sub' || (s.checked && Date.now() - s.checked < RECHECK_MS)) return;
    var q = s.customer ? api('GET', '?customer=' + encodeURIComponent(s.customer))
                       : s.email ? api('POST', '', { action: 'restore', email: s.email })
                                 : Promise.reject();
    q.then(function (d) {
      var now = state();
      if (d.active) { now.checked = Date.now(); now.plan = d.plan || now.plan; }
      else { now.tier = 'anon'; delete now.customer; }
      setState(now);
    }).catch(function () {});
  }

  // ── actions ───────────────────────────────────────────────────────
  function checkout(plan, source) {
    var value = plan === 'yearly' ? 70 : 7;
    track('begin_checkout', { currency: 'USD', value: value, items: [{ item_id: plan, item_name: 'NTK ' + plan, price: value }], source: source || '' });
    return api('POST', '', { action: 'checkout', plan: plan, source: source || location.pathname })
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

  // The daily email's arrival hour, kept on the subscriber's Stripe record.
  function savePrefs(prefs) {
    var s = state();
    return api('POST', '', { action: 'prefs', customer: s.customer || undefined,
      email: s.customer ? undefined : s.email, hour: prefs.hour, tz: prefs.tz }).then(function (d) {
      var now = state(); now.emailHour = prefs.hour; now.tz = prefs.tz; setState(now);
      track('email_time_set', { hour: prefs.hour });
      return d;
    });
  }

  // ── styles ────────────────────────────────────────────────────────
  var CSS = [
    '.ntk-gate{--g-ink:#261F23;--g-soft:rgba(38,31,35,.68);--g-rule:rgba(38,31,35,.2);--g-btn:#261F23;--g-btn-ink:#EAD9C5;--g-field:#fff;',
    ' padding:22px 20px;border:1px solid var(--g-rule);border-radius:3px;color:var(--g-ink);font-family:Newsreader,Georgia,serif;text-align:left;}',
    '.ntk-gate.dark{--g-ink:#EAD9C5;--g-soft:rgba(234,217,197,.68);--g-rule:rgba(234,217,197,.2);--g-btn:#01B2A7;--g-btn-ink:#261F23;--g-field:rgba(234,217,197,.06);}',
    '.ntk-gate h3{font-family:Newsreader,Georgia,serif;font-weight:600;font-size:20px;line-height:1.3;margin:0 0 8px;letter-spacing:0;font-style:normal;}',
    '.ntk-gate p{font-size:16px;line-height:1.5;margin:0 0 16px;color:var(--g-soft);font-style:normal;}',
    '.ntk-gate form{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0 0;}',
    '.ntk-gate input[type=email]{flex:1 1 200px;min-width:0;font:16px Newsreader,Georgia,serif;padding:11px 12px;border:1px solid var(--g-rule);border-radius:3px;background:var(--g-field);color:var(--g-ink);}',
    '.ntk-gate button{font-family:Overpass,system-ui,sans-serif;font-size:13px;font-weight:700;letter-spacing:0;border:none;border-radius:999px;padding:12px 20px;background:var(--g-btn);color:var(--g-btn-ink);cursor:pointer;}',
    '.ntk-gate button.g-ghost{background:transparent;color:var(--g-ink);border:1px solid var(--g-rule);}',
    '.ntk-gate button[disabled]{opacity:.55;cursor:default;}',
    '.ntk-gate .g-plans{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 12px;}',
    '.ntk-gate .g-plans button{flex:1 1 160px;}',
    '.ntk-gate .g-fine{font-family:Overpass,system-ui,sans-serif;font-size:13px;line-height:1.5;color:var(--g-soft);margin:0;}',
    '.ntk-gate .g-links{font-family:Overpass,system-ui,sans-serif;font-size:13px;margin:12px 0 0;display:flex;gap:16px;flex-wrap:wrap;}',
    '.ntk-gate .g-links a,.ntk-gate .g-links button.g-link{color:var(--g-ink);text-decoration:underline;text-underline-offset:3px;background:none;border:none;padding:0;font:inherit;font-weight:400;cursor:pointer;border-radius:0;}',
    '.ntk-gate .g-err{font-family:Overpass,system-ui,sans-serif;font-size:13px;color:#DC6550;margin:0 0 8px;}',
    '.ntk-gate .g-err:empty{display:none;}',
    '.ntk-gate .g-test{font-family:Overpass,system-ui,sans-serif;font-size:13px;line-height:1.5;border:1px dashed var(--g-rule);border-radius:3px;padding:8px 10px;margin:0 0 14px;color:var(--g-soft);}',
    '.ntk-gate .g-test a{color:inherit;}',
    // A locked section: its opening line, a fade, and a prompt that unfurls the card.
    '.ntk-teaser{cursor:pointer;}',
    '.ntk-teaser .t-lede{position:relative;max-height:5.2em;overflow:hidden;}',
    '.ntk-teaser .t-lede::after{content:"";position:absolute;left:0;right:0;bottom:0;height:2.2em;background:linear-gradient(to bottom,rgba(255,255,255,0),var(--ntk-fade,#fff));}',
    '.ntk-teaser .t-lede p{margin:0 0 .6em;}',
    '.lies-section .ntk-teaser{--ntk-fade:#FDF8F7;}',
    '.ntk-teaser .t-more{display:inline-flex;align-items:center;gap:6px;font-family:Overpass,system-ui,sans-serif;font-size:13px;font-weight:700;color:#016D66;background:none;border:none;padding:6px 0;cursor:pointer;}',
    '.ntk-teaser .t-more::after{content:"\\25BE";transition:transform .2s ease;}',
    '.ntk-teaser.open .t-more::after{transform:rotate(180deg);}',
    '.ntk-teaser .t-card{display:grid;grid-template-rows:0fr;transition:grid-template-rows .28s ease;}',
    '.ntk-teaser.open .t-card{grid-template-rows:1fr;}',
    '.ntk-teaser .t-card > div{overflow:hidden;min-height:0;}',
    '.ntk-teaser .t-card .ntk-gate{margin:10px 0 4px;cursor:default;}',
    '[data-ntk-hidden],.ntk-gate [hidden]{display:none !important;}',
    '@media (prefers-reduced-motion:reduce){.ntk-teaser .t-card,.ntk-teaser .t-more::after{transition:none;}}'
  ].join('\n');

  function injectCss() {
    if (document.getElementById('ntk-access-css')) return;
    var st = document.createElement('style');
    st.id = 'ntk-access-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  // ── the subscribe card ────────────────────────────────────────────
  var TEST_NOTE = '<div class="g-test">Test mode: no card is charged. Pay with 4242 4242 4242 4242, any future date, any three digits.</div>';
  var PREVIEW_NOTE = '<div class="g-test">Preview: Stripe is not connected, so subscribing skips payment. <a href="?paywall=reset">Start over as a new reader</a>.</div>';
  function note(cfg) { return cfg.mode === 'preview' ? PREVIEW_NOTE : cfg.mode === 'test' ? TEST_NOTE : ''; }

  // Each section's line is the landing page's description of it (index.html, The NTK Method).
  var LEADS = {
    Probabilities: 'What will most likely happen next, read from precedent. A forecast that shows its reasoning.',
    Possibilities: 'What could happen, even if it is less likely. The outcome that would surprise a pundit but not a historian.',
    Lies: 'Not claims we disagree with. Claims that can be shown false, named, sourced and traced.',
    backstory: 'Every story NTK runs has a history. Backstory lays it out: where it started, the documents behind it, and how today follows from them.'
  };

  function cardHtml(cfg, what) {
    var head = what === 'backstory' ? 'Backstory is for subscribers.' : what + ' is for subscribers.';
    return note(cfg) +
      '<h3>' + head + '</h3>' +
      '<p>' + (LEADS[what] || '') + ' Subscribers read every story in full, with Backstory.</p>' +
      '<div class="g-plans"><button type="button" data-plan="monthly">Subscribe for $7 a month</button><button type="button" data-plan="yearly" class="g-ghost">$70 a year</button></div>' +
      '<div class="g-err" role="alert"></div>' +
      '<p class="g-fine">Cancel anytime. Secure payment through Stripe.</p>' +
      '<div class="g-links"><a href="/subscribe">Plans and questions</a><button type="button" class="g-link g-show-restore">Already subscribed?</button></div>' +
      '<form class="g-restore" hidden><input type="email" name="email" required autocomplete="email" placeholder="The email you subscribed with" aria-label="Email you subscribed with"><button type="submit" class="g-ghost">Restore</button></form>';
  }

  function makeCard(cfg, what, dark, onOpen) {
    var g = document.createElement('div');
    g.className = 'ntk-gate' + (dark ? ' dark' : '');
    g.innerHTML = cardHtml(cfg, what);
    var err = g.querySelector('.g-err');
    function fail(e) { err.textContent = e.message || String(e); }
    var source = what + ':' + location.pathname;
    var plans = Array.prototype.slice.call(g.querySelectorAll('[data-plan]'));
    plans.forEach(function (b) {
      b.addEventListener('click', function () {
        plans.forEach(function (x) { x.disabled = true; });
        checkout(b.getAttribute('data-plan'), source).catch(function (e2) {
          plans.forEach(function (x) { x.disabled = false; });
          fail(e2);
        });
      });
    });
    var show = g.querySelector('.g-show-restore'), rf = g.querySelector('.g-restore');
    show.addEventListener('click', function () { rf.hidden = false; rf.email.focus(); });
    rf.addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = rf.querySelector('button'); btn.disabled = true;
      restore(rf.email.value.trim()).then(function (d) {
        if (d.active) onOpen();
        else { btn.disabled = false; fail('No subscription under that email. Check the address on your Stripe receipt.'); }
      }).catch(function (e2) { btn.disabled = false; fail(e2); });
    });
    // Clicks inside the card never fold it back up.
    g.addEventListener('click', function (e) { e.stopPropagation(); });
    return g;
  }

  // ── stories ───────────────────────────────────────────────────────
  // Each locked section keeps its header and its opening line. Everything
  // else in its body is hidden, and a teaser sits in its place. Touching the
  // section, in the app or on a permalink, unfurls the card.
  function unlockStory(sections) {
    (sections._ntkHidden || []).forEach(function (el) { el.removeAttribute('data-ntk-hidden'); });
    sections._ntkHidden = [];
    Array.prototype.forEach.call(sections.querySelectorAll('.ntk-teaser'), function (el) { el.remove(); });
    Array.prototype.forEach.call(sections.querySelectorAll('.section-header'), function (h) { h._ntkUnfurl = null; });
  }

  function gateStory(sections, key, theme) {
    if (!sections) return Promise.resolve(true);
    unlockStory(sections);
    return config().then(function (cfg) {
      unlockStory(sections);
      if (!cfg.enabled) return true;
      recheck();
      if (state().tier === 'sub') return true;
      injectCss();
      var dark = theme === 'dark';
      var teasers = [];
      function setOpen(t, on) {
        t.classList.toggle('open', on);
        t.querySelector('.t-more').setAttribute('aria-expanded', on ? 'true' : 'false');
      }
      Array.prototype.forEach.call(sections.querySelectorAll('.sec-2,.sec-3,.sec-4'), function (sec) {
        var body = sec.querySelector('.section-body');
        if (!body) return;
        var cls = ['sec-2', 'sec-3', 'sec-4'].filter(function (c) { return sec.classList.contains(c); })[0];
        var name = SECTION_NAMES[cls];
        // Copy the opening line before hiding: hiding marks the original.
        var p = body.querySelector('p');
        var lede = p ? p.outerHTML : '';
        Array.prototype.forEach.call(body.children, function (c) {
          c.setAttribute('data-ntk-hidden', ''); sections._ntkHidden.push(c);
        });
        var t = document.createElement('div');
        t.className = 'ntk-teaser';
        t.innerHTML = '<div class="t-lede">' + lede + '</div>' +
          '<button type="button" class="t-more" aria-expanded="false">Read ' + name + ' with a subscription</button>' +
          '<div class="t-card"><div></div></div>';
        t.querySelector('.t-card > div').appendChild(makeCard(cfg, name, dark, function () { gateStory(sections, key, theme); }));
        body.insertBefore(t, body.firstChild);
        teasers.push(t);
        function unfurl() {
          if (t.classList.contains('open')) return;
          teasers.forEach(function (o) { setOpen(o, false); });
          setOpen(t, true);
          track('paywall_view', { kind: 'story', section: name, story: key || '' });
        }
        t.addEventListener('click', function (e) {
          // The prompt toggles; anywhere else on the teaser only opens.
          if (e.target.closest('.t-more') && t.classList.contains('open')) setOpen(t, false);
          else unfurl();
        });
        // In the app a section opens from its header: opening it is the touch.
        // On a permalink the body is always showing, so the header unfurls too.
        // The app reuses one story view, so the header listener goes on once
        // and calls whichever teaser is current.
        var header = sec.querySelector('.section-header');
        if (header) {
          header._ntkUnfurl = function () {
            setTimeout(function () { if (t.isConnected && getComputedStyle(body).display !== 'none') unfurl(); }, 0);
          };
          if (!header._ntkBound) {
            header._ntkBound = true;
            header.addEventListener('click', function () { if (header._ntkUnfurl) header._ntkUnfurl(); });
          }
        }
      });
      return false;
    });
  }

  // ── Backstory ─────────────────────────────────────────────────────
  // gate(container, { theme, after, hide }): the stakes line stays as the
  // preview, the rest hides, and the card sits open after it.
  function gate(container, opts) {
    if (!container) return Promise.resolve(true);
    function clear() {
      (container._ntkHidden || []).forEach(function (el) { el.removeAttribute('data-ntk-hidden'); });
      container._ntkHidden = [];
      Array.prototype.forEach.call(container.querySelectorAll('.ntk-bs-gate'), function (el) { el.remove(); });
    }
    clear();
    return config().then(function (cfg) {
      clear();
      if (!cfg.enabled) return true;
      recheck();
      if (state().tier === 'sub') return true;
      injectCss();
      container._ntkHidden = (opts.hide || []).filter(Boolean);
      container._ntkHidden.forEach(function (el) { el.setAttribute('data-ntk-hidden', ''); });
      var g = makeCard(cfg, 'backstory', opts.theme === 'dark', function () { gate(container, opts); });
      g.classList.add('ntk-bs-gate');
      if (opts.after && opts.after.parentNode) opts.after.parentNode.insertBefore(g, opts.after.nextSibling);
      else container.insertBefore(g, container.firstChild);
      track('paywall_view', { kind: 'backstory', story: opts.key || '' });
      return false;
    });
  }

  function gateBackstoryPage() {
    // The "In the digest" section links back to today's story and stays.
    var secs = Array.prototype.slice.call(document.querySelectorAll('body > section:not(.digest)'));
    if (!secs.length) return Promise.resolve(true);
    // A row page keeps its stakes line as the preview; an object page (one
    // section) keeps only its title.
    var after = secs.length > 1 ? secs.shift() : document.querySelector('body > .hd');
    return gate(document.body, { kind: 'backstory', key: location.pathname, theme: 'cream', after: after, hide: secs });
  }

  ensureGtag();

  // ?paywall=reset forgets this browser's subscription, so a tester can
  // walk the wall again as a new reader.
  try {
    var qs = new URLSearchParams(location.search);
    if (qs.get('paywall') === 'reset') {
      localStorage.removeItem(ACC_KEY); sessionStorage.removeItem(CFG_KEY);
      qs.delete('paywall');
      history.replaceState(null, '', location.pathname + (qs.toString() ? '?' + qs : '') + location.hash);
    }
  } catch (e) {}

  window.NTKAccess = {
    config: config, state: state, track: track,
    gate: gate, gateStory: gateStory, gateBackstoryPage: gateBackstoryPage,
    checkout: checkout, verifySession: verifySession, restore: restore, savePrefs: savePrefs,
    reset: function () { try { localStorage.removeItem(ACC_KEY); sessionStorage.removeItem(CFG_KEY); } catch (e) {} cfgPromise = null; }
  };

  // Static pages opt in with a data attribute on the script tag.
  var me = document.currentScript;
  var auto = me && me.getAttribute('data-gate');
  // T-0146: static story and Backstory pages report outbound links and the
  // step on into the app.
  function bootStaticTracking(surface) {
    var m = location.pathname.match(/\/digest\/(\d{4}-\d{2}-\d{2})\//);
    var headline = (document.querySelector('h1') || {}).textContent || document.title.split(' — ')[0] || '';
    staticCommon = function (params) {
      var out = { edition_date: m ? m[1] : null, surface: surface,
                  story_headline: headline.replace(/\s+/g, ' ').trim().slice(0, 100) };
      if (surface === 'story') out.story_key = me.getAttribute('data-key') || null;
      for (var k in params) out[k] = params[k];
      return out;
    };
    document.addEventListener('click', function (e) {
      var a = e.target && e.target.closest && e.target.closest('a[href]');
      if (!a) return;
      if (!/^https?:/i.test(a.href)) return;
      var ours = a.hostname === location.hostname || /(^|\.)ntknews\.org$/.test(a.hostname);
      if (!ours) {
        track('outbound_click', { from: surface, link_domain: a.hostname });
      } else if (/^\/(today|digest|me)(\/|$)|^\/backstory\/?$/.test(a.pathname)) {
        track('backstory_open_app', { to: a.pathname.split('/')[1] || 'digest' });
      }
    });
  }
  function boot() {
    bootStaticTracking(auto === 'backstory' ? 'backstory_page' : 'story');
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
