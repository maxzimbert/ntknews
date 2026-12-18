# Friends test punch card: land Jan 4 ready

Made 2026-12-17 from `docs/todo.md`, `docs/friends-test/`, `docs/decisions.md` (2026-12-15) and the tickets
it names. Tick a box by changing `[ ]` to `[x]`, or tell a session "tick X on the punch card". **You** means
only you can do it. **Session** means type the line in quotes into a new Claude session.

The test: 20 to 60 friends, about 75% iPhone. Invited once by 1:1 iMessage on Jan 4. After that, the
morning alert is the only reminder, so a friend who gets the alert has to find a new edition. Free for the
first week or two, then the paywall goes on.

---

## Before Jan 3 (any day)

- [ ] **You: walk the friend path on your iPhone** (15 min). Do it as a friend would, from a clean start:
  1. On the home screen, press and hold the NTK icon and delete it (if you have one).
  2. Text yourself Text 2 from `docs/friends-test/invite.md` and follow it exactly: open
     ntknews.org/digest in Safari, Share, Add to Home Screen, open NTK from the home screen, tap Allow.
  3. Profile: type a first name in the Morning alert box. Use "Max-test" so you can tell it apart.
  4. Open Today, open a story, tap the 📣 button, and send yourself one line.
  5. Note anything that confused you. That is what your friends will hit, with nobody to ask.
  Done when: all five steps work, or a session has a list of what didn't.
- [ ] **You: open `/me` on your phone (T-0021).** Does the reading record feel like a streak or a scoreboard? Yes or no.
- [ ] **You: merge or change #128.** "Get the Backstory — It Starts in YYYY" at the end of Truths, in the
  section header type (changed 2026-12-17 as you asked). Session: "merge #128".
- [ ] **You: verify T-0141 (photo search).** In Pulse, open a story's photo search and type "G20". Read the small
  grey date under each of the first five tiles. Done when they are recent (the latest summit), not 2014 or 2021.
  Then tell a session "T-0141 works" or "T-0141 still shows old photos".
- [ ] **Session: T-0149 (Backstory research at certify).** Being built in its own session. Done when you have
  looked at its preview and it is merged, so publish days are faster from Jan 3.
- [ ] **You: decide the dropped scheduled runs** (`docs/todo.md`, "Decisions only you can make"). GitHub
  sometimes skips the Pulse scans; once that produced a 96-story edition. With daily publishing, a skipped scan
  means a thin Stream that morning. Either say "build the Cloudflare timer" (you create the account and paste a
  token) or "leave it" and live with the odd thin day.
- [ ] **You: write the invite list.** Name, iPhone or Android, for 20 to 60 people. Keep it off the repo (it's
  public). Done when you know who gets a text on Jan 4.
- [ ] **You: find one Android friend to check with on day 2.** Android alerts have never been confirmed (T-0130).
- [ ] **You: move the survey into Google Forms** (`docs/friends-test/survey.md`, 12 questions). Due before Jan 10;
  doing it now means day 7 is one tap.
- [ ] **You: try NewsAPI on one standing topic** (optional, for fun). Session: "use NewsAPI to show me the events
  for affordability over the last 30 days". If the grouping looks like a topic you'd follow, it may be how
  standing topics (T-0126) get built.

## Jan 3: first day of daily publishing

A reminder runs at 9am (scheduled task `ntk-friends-test-jan-3`), if the app is open.

- [ ] **You: publish.** Session: `/session publish`. Pulse's post-publish box reminds you to run `/prepublish`
  and `/voice-review`.
- [ ] **Session: "build the automatic post-publish review"** (you put this off until today). A scheduled task runs
  `voice-review` on each new edition. It costs one session of model spend per edition. Say yes or no.
- [ ] **Session: `friends-report`, once, as a baseline.** No friend traffic yet, so it should show only you and
  your board member.
- [ ] **You: check the morning alert arrived** on your phone after the publish.

## Jan 4: invites go out

- [ ] **You: publish first.** The invite only goes out on a day that already has a fresh edition.
- [ ] **You: send the three texts** from `docs/friends-test/invite.md` to each friend: iPhone or Android version of
  Text 2, the friend's name swapped in, and any line that doesn't sound like you changed.
- [ ] **You: keep publishing every day** for the length of the test (`docs/decisions.md`, 2026-12-15).

## Jan 5: day 2

- [ ] **Session: "who has the alert set up?"** It reads the push status list (`push.js?mode=status`), which names
  who receives alerts by the first name they typed, and who dropped off (`gone`). You'll paste the admin key from
  your password manager.
- [ ] **You: text anyone missing:** "Did the alert setup work? Happy to walk you through it."
- [ ] **You: ask your Android friend** whether the alert came.
- [ ] **Session: `friends-report`.** Who started, who finished, Backstory opens. Counts, not percentages, while
  the numbers are small.

## Jan 10: day 7

- [ ] **You: send the survey link** in each friend's thread.
- [ ] **Session: `friends-report`.** The first day retention means anything: of readers who finished an edition,
  how many came back within 7 days.

## Mid-January: the paywall (after a week or two)

- [ ] **You: go live with Stripe** (`docs/todo.md`, "Waiting on you" item 1): confirm the checking account is open,
  activate live mode, redo the coupon and code in live mode, put `sk_live_` on Production, and try the friend code
  once.
- [ ] **Session: change "Free. No sign-up."** on the landing page (in two places) the same day.

---

**If something on this card turns out wrong, fix the card.** A session that changes a date or a step updates it here
and in `docs/todo.md`.
