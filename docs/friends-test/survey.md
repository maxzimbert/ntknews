# NTK friends test: one-week survey

**Send:** 7 days after a friend's first open. **Length:** 12 questions, about 3 minutes.
Built to move into Google Forms; each question says its type.

The questions ask what people did, not what they think they would do. Behaviour tells you
more than opinion, and friends are polite. The usage data (`docs/analytics.md`) shows *what*
they did; this survey is for *why*.

Willingness to pay is not asked here. A hypothetical price question mostly measures
politeness. The paywall, after a week or two, is the real test. A short second survey can
follow it (draft at the bottom).

---

**Intro text for the form:**

> Thanks for reading NTK this week. This takes about 3 minutes. Honest beats nice: a
> "this bugged me" helps more than a "looks great." Your name is optional.

---

### Using it

**1. How many days this week did you open NTK?**
*Multiple choice:* 0 · 1–2 · 3–4 · 5 or more

**2. When you opened it, how often did you get to the end of the edition?**
*Multiple choice:* Every time · Most times · About half · Rarely · Never

**3. What usually got you to open it?**
*Multiple choice:* The morning alert · I remembered on my own · Someone mentioned it ·
Something else: ___

**4. Which phone do you read it on, and is the morning alert working?**
*Multiple choice:*
iPhone, and I get the alert · iPhone, no alert (never set it up / turned it off / not sure) ·
Android, and I get the alert · Android, no alert · I read it on a computer

### What it did for you

**5. After you finished an edition, how did you feel about the news that day?**
*Linear scale 1–5:* 1 = more confused or stressed than before · 5 = clear, and done with it

**6. Think of one story you read this week. Could you explain it to a friend in a sentence or two?**
*Multiple choice:* Yes, easily · Roughly · Not really · I can't think of one

**7. Which parts did you actually read?**
*Checkboxes:* Today (the overview) · Truths · Probabilities · Possibilities · Lies ·
Backstory · Listen (audio)

**8. Did anything feel slanted, wrong, or hard to trust? Where?**
*Paragraph*

### Would you keep it

**9. If NTK stopped tomorrow, how would you feel?**
*Multiple choice:* Very disappointed · Somewhat disappointed · Not disappointed

**10. Before NTK, where did you get the news, if anywhere?**
*Short answer*

**11. What's the one thing you would change?**
*Paragraph*

### Last

**12. Can I follow up with a 10-minute call?**
*Multiple choice:* Yes · No
*Then, optional short answer:* Your name (only if you want me to know it's you)

---

## How to read the answers

- **Q9 is the headline number.** "Very disappointed" from 40% or more of readers is the
  usual sign that something has found its audience. With 20 to 60 friends, treat it as a
  direction, not a verdict. `docs/decisions.md` warns against reading friend-cohort numbers
  as cold-audience validation.
- **Q1 and Q2 against the analytics.** If people say they read most days but
  `edition_start` disagrees, believe the data.
- **Q4 sorts out "the alert doesn't work" from "I never set it up."** Readers who answer
  "no alert" are worth a text.
- **Q5 tests the closure promise.** **Q6 tests need-to-know.** A low Q6 with a high Q5
  means it feels good but doesn't stick.
- **Q8 matters most for trust.** Read every answer.

---

## Draft: after the paywall (week 2 or 3)

Send to everyone, subscribed or not, a few days after the paywall goes on.

1. Did you subscribe? *Yes · Not yet · No*
2. If not, what stopped you? *Checkboxes:* The price · Truths are enough for me · I don't
   read it often enough · I don't pay for news · Something else: ___
3. What would it need to do to be worth $7 a month to you? *Paragraph*
