# To-do

Last updated **2026-12-10**. One list, so loose ends stop living in chat sessions.
Tickets keep the detail; this says what is waiting and on whom. Cross things off by
deleting the line. A session that leaves you something to do adds it here.

---

## Waiting on you

1. **Check your inbox at noon Pacific, Fri 2026-12-11.** After today's publish the email
   job queued your copy for 12:00, and Resend accepted the timed send. If it arrives, tell
   any session to mark T-0133 and T-0136 verified.
2. **Try the paywall in Stripe's sandbox** (about an hour, T-0131). Create the Stripe
   account, put the `sk_test_` key on deploy previews in Netlify, subscribe with card
   4242 4242 4242 4242, then make the friend code and use it once. A session then confirms
   it on the preview and marks T-0131 verified.
3. **Go live with Stripe** when you are ready to send friends the code. Confirm the dormant
   checking account is open, activate live mode, redo the coupon and code in live mode,
   then put `sk_live_` on Production. The paywall turns on for everyone at that moment.
4. **Delete `~/Desktop/NTK/ntk-push-keys.txt`** after saving `PUSH_ADMIN_KEY` in your
   password manager. Still there on 2026-12-10.
5. **Open `/me` on your phone** (T-0021). Does the reading record read like a streak or a
   scoreboard? Yes or no is enough.
6. **Merge #135**, which removes six orphan pages Netlify still served publicly.
7. **Look at #128's deploy preview** ("Get the Backstory" at the end of Truths): the orange
   "It starts in" label now sits on a white background it was never tested on.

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
