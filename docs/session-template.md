# Starting a session

Type `/session` (or `/session <goal>`, `/session publish`, `/session end`) and the `session`
skill fills this in for you. The block below is what it fills.

Copy the block below into a new session and fill in the brackets. One goal per
session. When the goal ships, end it and start fresh from `docs/todo.md`; a long
session gets summarized and the summary drops what you said early on.

```
Goal: [one outcome, finished when ___ is true. "Edition is out by 6pm", not "work on Backstory"]
Type: [publish day | ship a ticket T-0xxx | decide something | outreach | cleanup from todo.md]
Done looks like: [what I will look at to know: a live page, a merged PR, a sent message, a number]
Budget: [how much API spend or time is fine. "No model calls" is a fine answer]
Don't touch: [anything off limits today, or "nothing"]
Decisions I've already made: [paste any yes/no from todo.md's "Decisions only you can make"]
```

Then the session will read `CLAUDE.md`, `docs/todo.md` and the ticket if there
is one, pull, and say its plan in a line before starting.

## Publish day

```
Goal: today's edition is live and checked.
Type: publish day
```

After Pulse says **Live**, in the same session:

1. `/prepublish`: what got through that shouldn't have.
2. `/voice-review`: every break of `docs/voice.md` in today's copy.
3. Fix what matters by republishing from Pulse; leave the rest as a line in `docs/todo.md`.

## Ending a session

Ask: "wrap up: update docs/todo.md with what's left and commit." Anything not
in `todo.md` or a ticket is lost when the session ends.
