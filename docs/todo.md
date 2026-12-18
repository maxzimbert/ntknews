# To-do

Last updated **2026-12-17**. One list, so loose ends stop living in chat sessions.
Tickets keep the detail; this says what is waiting and on whom. Cross things off by
deleting the line. A session that leaves you something to do adds it here.

---

## Friends test (planned 2026-12-15; invites go out 2027-01-04)

Invite and survey drafts: `docs/friends-test/`. In order:

1. **Connect the BigQuery connector in Claude** (Settings, Connectors, "Google Cloud
   BigQuery"), then tell a session. It is the only way to see that GA receives events: the
   editor's own browsers are marked internal and filtered out, and the editor's desktop
   Chrome also blocks Google Analytics with an extension (found 2026-12-17). Data lives in
   Google Cloud, project `ntk-analytics-517921`, dataset `analytics_<property>`, not in
   the GA screens. The page does set GA up on the live site (checked 2026-12-17).
2. **Walk the friend path on your iPhone:** the text link, then the home screen, the alert,
   Today, a story, and the 📣 button.
3. **Publish daily from 2027-01-03**, the day before the invites, for the length of the test.
4. **Send the invites on 2027-01-04** (`docs/friends-test/invite.md`), after that day's
   publish.
5. **Day 2 (2027-01-05):** check the push status list and text anyone who isn't on it.
6. **Day 7 (2027-01-10):** send the survey (`docs/friends-test/survey.md`, into Google Forms).

## Waiting on you

1. **Go live with Stripe after a week or two of the friends test**, so mid-January 2027 (decided 2026-12-15).
   Confirm the dormant checking account is open, activate live mode, redo the coupon and
   code in live mode, then put `sk_live_` on Production. The paywall turns on for everyone
   at that moment. (Sandbox checkout done and T-0131 verified 2026-12-15; the friend code
   was not confirmed, so try it once in live mode.) The landing page says "Free. No
   sign-up." in two places; change that when the paywall goes on.
2. **Open `/me` on your phone** (T-0021). Does the reading record read like a streak or a
   scoreboard? Yes or no is enough.
3. **Look at #128's deploy preview**
   (https://deploy-preview-128--rainbow-sherbet-b2f0e9.netlify.app, open a story):
   "Get the Backstory" at the end of Truths, and the orange "It starts in" label on a
   white background it was never tested on. Then say merge or change.
4. **Search "G20" in Pulse's photo picker** (T-0141). Recent summit photos in the first
   tiles means it works; tell a session and it marks T-0141 verified.
5. **Merge or hold #141** (Journalism Atlas: 200 newsletters into Pulse's feeds). Two
   calls inside it: 137 `*.substack.com` feeds are parked because GitHub Actions gets a
   403, and getting them would mean working around Substack's block; and 236 of the live
   feeds are politics commentary, which could tilt the board on a big political day.

## Decisions only you can make

- **Scheduled runs that GitHub drops.** A ~30-line Cloudflare Worker would start
  `pulse-scan` and `pulse` on their timers, leaving the pipeline as it is (raised
  2026-12-15). You would create the Cloudflare account and paste a workflow-only GitHub
  token yourself. Pair it with a cap on promotions so a missed run cannot produce a
  96-story edition again. Free-plan limits unverified.

- **Standing topics (T-0126)** is filed as proposed. It reopens the "no cross-day memory"
  decision.
- **Start Backstory research when you certify a story**, not after Generate (raised
  2026-11-19, not ticketed). About 7 in 10 certified stories ship, so little search is
  wasted. Needs a rule so an early, rougher search does not use up the subject's 30-day
  no-repeat slot.

## Cleanups a session can do when you say go

- **Provisional rows / Backstory cleanup.** Every local `rot.sh` run rewrites
  `ntk-pulse/data/provisional-rows.json`, which dirties the checkout and blocks
  `git pull`. PR #77 (T-0081, 2026-10-08) was built to stop it and has sat open since;
  it probably needs redoing against today's `main`. Part of a wider Backstory tidy you
  want to take on later.
- **T-0032's check.** Readers already land on each story's own Backstory page (checked
  2026-12-10). The check still fails: it looks for a field name the code no longer uses
  and an unused "Coming soon" pop-up, which #128 deletes. Rewriting the check to test
  the outcome needs your OK, since it is a change to a check.
- **Old open PRs:** #121 (photo credit on tap, 2026-12-03), #65 (source log, 2026-10-05),
  #47 (stage.sh tidy, 2026-09-29), #36 (CI concurrency), #1 (Cloudflare CMS spec).
  Close each or bring it back.
- **Weekly link-check Action** (backlog item 7). T-0068 goes red 60 days after the last
  hand run of `editorial/check_links.py`, next around 2027-02-07. Free, no model calls.
- **Voice review misses the per-story Backstory pages**; it reads only `backstory.json`
  (found 2026-11-10).
- **Model reasoning shipped as reader copy** once (2026-11-10, story 5's Lies) and no check
  catches it. Unverified whether it has happened since.
