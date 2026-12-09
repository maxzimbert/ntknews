#!/usr/bin/env node
// T-0133 / T-0136: queue the subscriber's daily email.
//
// Runs right after each publish (.github/workflows/digest-email.yml, on the
// commit that changes digest/data/edition.json), and hourly as a backstop.
// It never sends at its own run time: each active Stripe subscriber's email is
// handed to Resend with scheduled_at set to their next chosen hour, and Resend
// sends it at that minute. The rules are in scripts/digest-email-core.cjs.
//
// The email holds what the editor set on 2026-12-08: Today, the lead photo, the
// stories as a numbered list linking to each, story 1's first Truths portion,
// yesterday's Moment of Then. If it starts to read like a backlog, "State, not
// stream" is the rule breaking (docs/decisions.md, 2026-12-03).
//
// Environment:
//   STRIPE_SECRET_KEY     sk_test_... until the account is live
//   RESEND_API_KEY        the email provider's key
//   EMAIL_FROM            "NTK News <digest@mail.ntknews.org>"
//   EMAIL_REPLY_TO        optional
//   NTK_POSTAL_ADDRESS    printed in every footer (CAN-SPAM)
//   EMAIL_UNSUB_SECRET    signs unsubscribe links; the same value is set in Netlify
//   STRIPE_PORTAL_URL     optional: billing link in the footer
//
// Flags:
//   --dry-run             say what would be queued, queue nothing, write nothing
//   --only cus_...        just this customer
//   --now ISO             pretend it is this moment (testing)
//   --edition PATH        read the edition from a file instead of ntknews.org

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const core = createRequire(import.meta.url)('./digest-email-core.cjs');
export const { unsubLink, plan, buildEmail, wallToUtc, localClock } = core;

const argv = process.argv.slice(2);
const opt = (n) => { const i = argv.indexOf(n); return i === -1 ? null : argv[i + 1]; };
const DRY = argv.includes('--dry-run');
const ONLY = opt('--only');
const NOW = opt('--now') ? new Date(opt('--now')) : new Date();
const log = (...a) => console.log(...a);

async function loadEdition() {
  const path = opt('--edition');
  if (path) return JSON.parse(readFileSync(path, 'utf8'));
  const res = await fetch(core.SITE + '/digest/data/edition.json?t=' + Date.now(), { headers: { 'Cache-Control': 'no-cache' } });
  if (!res.ok) throw new Error('edition.json ' + res.status);
  return res.json();
}

async function main() {
  const cfg = process.env;
  const missing = ['STRIPE_SECRET_KEY'].concat(DRY ? [] : ['RESEND_API_KEY', 'EMAIL_FROM', 'NTK_POSTAL_ADDRESS', 'EMAIL_UNSUB_SECRET'])
    .filter((k) => !cfg[k]);
  if (missing.length) { console.error('Missing: ' + missing.join(', ')); process.exit(1); }
  log(cfg.STRIPE_SECRET_KEY.startsWith('sk_live_') ? 'Stripe: LIVE' : 'Stripe: test mode');

  const edition = await loadEdition();
  log(`Edition ${edition.date}, ${edition.stories.length} stories, published ${((NOW - new Date(edition.publishedAt)) / 36e5).toFixed(1)}h ago`);

  let customers = await core.activeCustomers(cfg);
  if (ONLY) customers = customers.filter((c) => c.id === ONLY);
  log(`${customers.length} active subscriber(s)${ONLY ? ' matching ' + ONLY : ''}`);

  let queued = 0, failed = 0;
  for (const c of customers) {
    try {
      const r = await core.queueOne(cfg, c, edition, NOW, { dry: DRY });
      log('  ' + r.line);
      if (r.status === 'dry' && ONLY) log('\n' + r.email.text + '\n');
      if (r.status === 'queued') { queued++; await new Promise((ok) => setTimeout(ok, 600)); } // Resend: 2 requests a second
    } catch (e) {
      failed++;
      console.error(`  FAILED ${c.id}: ${e.message}`);
    }
  }
  log(`Done: ${queued} queued, ${failed} failed.`);
  if (failed) process.exit(1);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
