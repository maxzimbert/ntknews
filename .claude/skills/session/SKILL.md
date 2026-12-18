---
name: session
description: Start or end an NTK working session around one goal. Use when the user types /session, says "start a session", "new session", "publish day", "let's set a goal", or "wrap up the session" / "end the session". With a goal after it ("/session ship T-0149"), start on it; with "publish" run the publish-day routine; with "end" close the session out.
---

# One goal per session

The template this runs is `docs/session-template.md`. The point is a short
session with one outcome, so the context window holds that work and nothing
else. A long session gets summarized, and the summary drops what was said early.

## `/session` with nothing after it

Ask one question, nothing else: "What's the goal for this session, finished when what is true?"
Offer two or three likely answers from `docs/todo.md` as buttons (today's publish, the top
"Waiting on you" item a session can help with, a READY ticket). Then continue as below.

## `/session <goal>`

1. `git pull --rebase`. If the checkout is dirty with the editor's own doc edits, commit them first
   (see memory: docs go straight to main).
2. Read `docs/todo.md`, and the ticket if the goal names one. Do not read `docs/state.md`,
   `docs/backlog.md` or old READMEs unless the goal needs them: they cost context and rot.
3. Fill in the template's fields yourself from the goal and from what you read: type, done looks
   like, budget, don't touch. Ask only about a field you cannot fill and that changes the work.
   Budget is the one worth asking about when the work makes model calls (Pulse generation,
   research, agents); "no model calls" is the default for everything else.
4. Say the filled template back in four lines at most, then start. Do not wait for approval
   unless something in it is a guess that would change the work.
5. Stay on the goal. Something else that turns up goes into `docs/todo.md` or a ticket, not into
   this session.

## `/session publish`

Goal: today's edition is live and checked.

1. Ask the editor to publish from Pulse (never publish for him) and say when Pulse shows the
   post-publish box.
2. Run the `prepublish` skill, then the `voice-review` skill, on the live edition.
3. Report what matters to readers first. For each, say whether it is worth a republish.
4. Anything left goes into `docs/todo.md` as one line. Commit it.

## `/session end`

1. Update `docs/todo.md`: delete what got done, add what is waiting on the editor. Commit and push.
2. Say in two lines what shipped and what is left, and that the editor can close the session.
3. If a follow-up is a task of its own, propose it as a new session with a one-line goal, so the
   next session starts from that line and not from this conversation.
