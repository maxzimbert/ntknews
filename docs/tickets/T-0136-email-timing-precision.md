---
id: T-0136
title: Improve email delivery timing from GitHub scheduler to more precision
status: PROPOSED
tags: [infra, defect]
anchor: .github/workflows/digest-email.yml
---

## What

A subscriber who sets 12pm on /me expects the daily email (T-0133) at 12:00, give or take a few minutes. Today it lands somewhere between about 12:07 and 12:40.

The cause is the scheduler, not the sender. `.github/workflows/digest-email.yml` runs on `cron: '7 * * * *'`, and GitHub starts scheduled runs when it has capacity. Delays of 5 to 30 minutes are common, the top of the hour is the busiest, and a run is occasionally dropped. The sender then takes a minute or two. `scripts/digest-email.mjs` accepts any run within 3 hours of the chosen hour (`WINDOW_HOURS`), so the email is guaranteed, but not its time.

Raised by the editor 2026-12-09, the day the first test email went out. "Not sure is a deal breaker, but a flaw." Exploratory: nothing changed yet.

Options, best first:

1. **Resend schedules the email (`scheduled_at`).** Right after a publish, one run queues each subscriber's email with a delivery time of their exact next hour, and Resend sends it at that minute. When GitHub runs stops mattering. Expected precision: about a minute, plus inbox delivery. No added cost.
   - The cost is cancellation. An email queued for tomorrow at 7am must be cancelled if the subscriber unsubscribes, or requeued if they change their hour on /me. Resend can cancel a scheduled email by id. So the id goes into Stripe customer metadata (beside `email_last`), and the unsubscribe route and the `prefs` action in `netlify/functions/subscription.js` cancel or requeue it.
   - Unverified: how far ahead Resend allows scheduling, and whether the free plan allows it at all. Check before deciding. A publish in the afternoon followed by a 7am subscriber needs about 16 hours of lead.
   - The trigger moves from hourly to "after each publish" (a step in `pulse-publish.yml`, or a dispatch from it). A safety-net hourly run stays for anyone missed.
2. **A Netlify scheduled function instead of GitHub Actions.** It typically starts within a minute of the cron time. But Netlify runs scheduled functions only on the production deploy. During the test phase, production deliberately has no `STRIPE_SECRET_KEY` (T-0131), so this fits only after the live key exists. There's also a 30-second limit per run, unless it becomes a background function.
3. **An outside timer.** A free cron service (e.g. cron-job.org) calls the workflow's `workflow_dispatch` at exactly :00. It's punctual and simple, but adds one more account and a GitHub token held by a third party.

Cheap interim, if none of these is done soon: run at `:50` and send to subscribers whose hour is the next one. The landing window becomes about 11:50 to 12:20 instead of 12:07 to 12:40. It's better centred, but no more precise.

## Why

The product promise for the email is "at the hour you set". A promise kept 20 to 40 minutes late reads as unreliable to exactly the reader NTK is for: someone who has opted out of news, and gives it one slot a day.

The recommendation is option 1, because precision then lives with the email provider and never depends on a scheduler again. It is not done yet, because it touches the unsubscribe and /me paths, which were only just tested. Building it on unverified Resend limits would repeat the pattern `CLAUDE.md` warns about.

Ruled out: running the GitHub cron more often (every 5 or 10 minutes). Each run still waits in the same queue, so precision barely improves, while the job's Stripe reads grow 6 to 12 times.

## Check

```sh
# Passes once delivery no longer depends on when the hourly GitHub run starts:
# the sender schedules with the provider (scheduled_at), or the hourly cron is gone.
grep -q 'scheduled_at' scripts/digest-email.mjs || ! grep -q "cron: '7 \* \* \* \*'" .github/workflows/digest-email.yml
```

Manual, before VERIFIED: three test subscribers at three different hours each receive the email within 5 minutes of their hour, on two days.
