# To-do

Last updated **2026-12-16**. One list, so loose ends stop living in chat sessions.
Tickets keep the detail; this says what is waiting and on whom. Cross things off by
deleting the line. A session that leaves you something to do adds it here.

---

## Friends test (planned 2026-12-15)

Invite and survey drafts: `docs/friends-test/`. In order:

1. **Publish, and keep publishing at least once a day** for the length of the test. On
   2026-12-15 the live edition was still 2026-12-10.
2. **Look at #142's deploy preview, then merge it** (T-0146, the analytics events).
3. **Mark your own browsers as internal:** after #142 is live, open
   `ntknews.org/digest?ntk_internal=1` once on your phone and once on your laptop. Then in
   GA Admin, open Data filters, find "Internal traffic" and switch it from Testing to Active.
4. **Connect the BigQuery connector in Claude** once the dataset `analytics_<property>`
   shows up in `ntk-analytics-517921` (expected 2026-12-17). GA was linked 2026-12-16.
5. **Walk the friend path on your iPhone:** the text link, then the home screen, the alert,
   Today, a story, and the 📣 button.
6. **Send the invites** (`docs/friends-test/invite.md`), on a day you have already published.
7. **Day 2:** check the push status list and text anyone who isn't on it.
8. **Day 7:** send the survey (`docs/friends-test/survey.md`, into Google Forms).

## Waiting on you

1. **Go live with Stripe after a week or two of the friends test** (decided 2026-12-15).
   Confirm the dormant checking account is open, activate live mode, redo the coupon and
   code in live mode, then put `sk_live_` on Production. The paywall turns on for everyone
   at that moment. (Sandbox checkout done and T-0131 verified 2026-12-15; the friend code
   was not confirmed, so try it once in live mode.) The landing page says "Free. No
   sign-up." in two places; change that when the paywall goes on.
2. **`~/Desktop/NTK/ntk-push-keys.txt` is still there** (checked 2026-12-15). Once
   `PUSH_ADMIN_KEY` is in your password manager, delete it, or tell a session to.
3. **Open `/me` on your phone** (T-0021). Does the reading record read like a streak or a
   scoreboard? Yes or no is enough.
4. **Look at #128's deploy preview**
   (https://deploy-preview-128--rainbow-sherbet-b2f0e9.netlify.app, open a story):
   "Get the Backstory" at the end of Truths, and the orange "It starts in" label on a
   white background it was never tested on. Then say merge or change.

## Decisions only you can make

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
