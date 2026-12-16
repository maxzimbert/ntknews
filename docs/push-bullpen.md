# The morning alert bullpen

The roster of calm copy the morning alert carries, and how it rotates. The code is
`netlify/push-bullpen.js`; change the roster there and here together. Decided
2026-12-16 (`docs/decisions.md`).

## Two kinds of alert

| Mode | When | Title | Body |
|---|---|---|---|
| **calm** (default) | Every publish, unless the editor ticks the box | a left-hander | a right-hander |
| **news** | Editor ticks **alert names the lead** beside *Publish to digest* in Pulse | Today's digest is out | the lead story's headline |

The tick is not saved. A reload or the next day starts calm again, so a news alert is
always a choice made that day. An `edition.json` with no `alertMode`, which is every
edition before 2026-12-16, is calm.

## What the copy is held to

- **Generic.** It says nothing about what is in today's edition, so it cannot tease.
- **No curiosity gap.** No "you'll want to see this", no "here's what happened", no
  question the tap answers.
- **No urgency or sensation.** No "breaking", "big", "don't miss", no exclamation marks.
- **An invitation to check in.** Calm, and it may point at the closure promise
  (it ends, it's short).
- **Any lefty reads with any righty.** The two are drawn on their own.
- House rules: no em dashes, plain words (`docs/voice.md`, register 1).
- Short: a title of about 30 characters, a body under 60, so the lock screen shows all of it.

## The roster

Headlines are the left-handers. Descriptions are the right-handers.

### Left-handers (title)

| # | Line |
|---|---|
| L01 | Today's digest is ready |
| L02 | Your NTK digest is here |
| L03 | Today's edition is out |
| L04 | The digest is up for today |
| L05 | NTK for today |
| L06 | Today's need-to-know |
| L07 | A new edition is ready |
| L08 | Today's stories are in |
| L09 | The day's digest is out |

### Right-handers (body)

| # | Line |
|---|---|
| R01 | A few stories, plainly told. Read it when it suits you. |
| R02 | Check in when you have a few minutes. It has an end. |
| R03 | One short read, start to finish. |
| R04 | Here when you're ready. It won't take long. |
| R05 | What's happening, and how it came to be. |
| R06 | A short read. When you reach the end, you're caught up. |
| R07 | Take a look when you have a moment. |
| R08 | One edition a day. This is today's. |
| R09 | No rush. It's here when you are. |

9 × 9 = 81 possible pairs. In the code the apostrophes are typographic (’).

## The rotation

Each side is a finite bullpen, run on its own:

1. **Every arm pitches once a cycle.** The side's IDs are shuffled into a bag. Each calm
   alert takes the next arm out. When the bag is empty it is refilled and reshuffled.
2. **Nobody pitches two days running.** The arm that closed one cycle is moved off the
   front of the next.
3. **News days use no one from the pen.** The bag does not move; the day is still logged.
4. **One pair per edition.** The pair is drawn and logged before sending, so a retry or a
   second deploy that day cannot draw again. An editor's forced resend does draw again,
   and is logged as `forced`.
5. **Cutting an arm is safe.** An ID no longer on the roster is dropped from the bag.
   Adding one takes effect at the next refill.

With nine arms a side, a given title comes back every nine calm alerts, and the pair
repeats exactly only when both bags line up again, which shuffling makes rare.

## The box score

Every appearance is kept in the `ntk-push` Blobs store under `state/bullpen`: the last
400, each with the edition date, mode, the lefty and righty IDs (null on a news day),
when it was sent, and whether it was forced. The push status page
(`/.netlify/functions/push?mode=status&key=…`) shows a `bullpen` block: who is still to
pitch this cycle on each side, and the last 30 appearances, newest first.
`lastEdition` there also carries the title and body that went out.

Tested 2026-12-16 against stand-ins for web-push, Blobs and fetch: 100 editions, every
tenth a news day. All 90 calm alerts came from the roster, each lefty pitched exactly 10
times, no arm pitched twice in a row, news alerts carried the lead, a same-day retry drew
nothing. **Not yet seen on a phone.**
