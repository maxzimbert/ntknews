# NTK FTUE Cards — Outline

> **Status (2026-12-07):** a draft, not built. Moved here from the editor's untracked notes so it survives until the public
> launch. Its last open question, where the notification ask goes, is settled: friends phase in `docs/tickets/T-0132-alert-second-ask.md`,
> public launch in `docs/tickets/T-0131-alert-onboarding-screens.md` (after the first finished digest, not after "Start reading").
> Its companion, the landing-page recommendations, is at `docs/marketing-page-recommendations.md`.

*First-time user experience: the onboarding card sequence shown when someone opens NTK for the first time. Companion to `docs/marketing-page-recommendations.md` (it cites a section 18 that file does not have).*

## The job

The user has already decided to try NTK. The FTUE is **not** a mini marketing page.

Its job:

> **"Teach me how to get value from this thing in 30 seconds."**

The cards should progressively reveal the **mental model** of NTK, not list features. The onboarding teaches the **philosophy of the product through the features.**

## The aha moment to design around

> **"Oh, I see. This is how I can know what's going on without getting sucked into the news."**

## Format rules

- **5 cards.** Swipeable, with skip available on every card.
- **One image, one headline, 1–3 short sentences** per card. Extremely sparse.
- **Screenshots do most of the explaining.** Use real product screens — ideally a real, compelling day's content — not abstract illustrations.
- **No Jefferson.** The origin story belongs on the marketing site. Onboarding is too early for history about the product itself; users need to learn how to use NTK, not where it came from.

---

## Card 1 — The promise

**Job:** What is NTK? Why should I care? Establish the category: **news + history. Daily. Finite.** Don't explain mechanics yet.

**Visual:** The Digest screen, showing a real, compelling day's digest.

**Recommended (minimal) version:**

> # **The news you need.**
>
> **So you can stop reading the news.**
>
> *A daily news + history briefing in about three minutes.*

Echoes the marketing-page hero almost word for word, so the app feels like the promise being kept. Cards 2–5 then teach *why* it's true.

**Alternate version:**

> ### **Know what matters. Then move on.**
>
> NTK is a daily news and history briefing for people who want to understand what's happening without spending all day following the news.

Does more explaining on one card; reuses the "Know what matters" half of the old site hero.

---

## Card 2 — The Digest

**Job:** Explain the basic unit of the product and establish the **finite daily ritual**. Answers: *"So what do I actually do when I open this?"*

**Visual:** Digest screenshot with the day's stories visible; optional subtle animation moving through them.

> ### **Your news, already sorted.**
>
> Every morning, NTK selects the stories worth knowing and gives you enough context to understand them.
>
> **4–10 stories. About 3 minutes.**

---

## Card 3 — Truths / Probabilities / Possibilities / Lies

**Job:** Explain the thing that makes NTK *NTK*. This is the **hero product feature**.

**Visual:** A story screen, ideally showing the four sections as an interaction (tap/expand between them).

> ### **Every story gets the full picture.**
>
> **Truths.** What happened.
> **Probabilities.** What's likely next.
> **Possibilities.** What could happen.
> **Lies.** What's demonstrably false.
>
> *Because knowing what happened isn't the same as understanding it.*

Keep the Lies definition aligned with the marketing page: *things that can be shown to be false*, not things we disagree with.

---

## Card 4 — Backstory

**Job:** Explain why NTK isn't merely another news summary. This is where the **news + history** proposition gets made explicit. The user should think: *"Oh. This isn't just a better newsletter."*

**Visual:** A Backstory timeline / historical milestones.

> ### **Today's news has a history.**
>
> Every story has a Backstory — the people, decisions, conflicts, and turning points that explain how we got here.
>
> **Read back. Understand more.**

---

## Card 5 — The payoff / personal relationship

**Job:** Tell the user what NTK ultimately wants to do for them over time.

**Visual:** `/me` — beats, progress, personal history of what they've been following.

> ### **Build context, not a habit.**
>
> Follow the subjects you care about. Build knowledge over time. See how today's stories connect to the bigger picture.
>
> **Then go live your life.**

**CTA:** **Start reading →**

---

## Why this sequence

Each card answers the next question a new user has:

| # | Question | Answer |
|---|---|---|
| 1 | What is this? | News + history, daily, finite |
| 2 | How does it work? | A finite daily Digest |
| 3 | Why is it different? | Truths / Probabilities / Possibilities / Lies |
| 4 | Why is it deeper? | Backstory |
| 5 | What does it do for me over time? | Context and understanding, not compulsive consumption |

This beats a feature-order tour (**Digest → Truths → Backstory → Me → Notifications**) because that sequence teaches *features*; this one teaches *the product's point of view*, using the features as evidence.

---

## Open questions

- **Card 1 version.** Minimal ("The news you need. / So you can stop reading the news.") or the fuller "Know what matters. Then move on." Minimal is recommended; it pairs directly with the site hero.
- **Card 5 headline vs. Card 2's ritual.** Card 2 sells a daily ritual; Card 5 says "Build context, not a *habit*." The intended meaning is "not a compulsion," but a sharp reader may see a contradiction. Worth testing an alternate like "Build context, not a feed habit," or "Build understanding, not a scroll."
- **Card 5 visual for a brand-new user.** `/me` will be empty on day one. Show a sample/illustrative populated state, or let the user pick their first beats right there — which would turn the card into setup, not just explanation.
- **Notifications.** Deliberately left out of the five cards. Decide where the morning-notification permission ask goes — likely right after the CTA, framed as "Get tomorrow's NTK at [time]," which reinforces the finite daily ritual rather than reading as a feature.
