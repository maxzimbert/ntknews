# Locked decisions

Choices that were argued through and settled. The reasoning is recorded so it
can be **re-examined** — not so it can be ignored, and not so it can be quietly
reversed by a change that seemed convenient at the time.

If you're about to do something on this list, that's fine. Say so out loud
first, and say why the original reasoning no longer holds.

Consolidated 2026-09-15 from the session READMEs in
`~/Desktop/NTK/ReadMes (post 9:10)/`.

---

## Product

**State, not stream.** Always current, never rewards a refresh. Like
Memeorandum or Drudge in *currency* — explicitly not in pull-to-refresh
mechanics.

**No unread counts, ever.** The audience is news-avoidant by definition and
lapses by design. Backlog-as-debt is the exact mechanism of the avoidance.

**The digest must end.** 4–11 cards with a defined last card. Closure is the
product promise.

*Range corrected 2026-09-18, by the editor.* It read 6–10 and was recorded as
locked. It never was: eight was a ballpark target that hardened into a floor
through repetition in the docs, not through a decision. What is actually load
bearing is the **defined last card**, not the count. A four-story edition still
ends, and ending is the entire promise. The ceiling is the real constraint,
because an edition that does not fit one sitting stops being finishable.

This surfaced because a check fired, which is the system working: T-0018
compared the landing page's claim against a four-story edition and went STALE.
The threshold it enforced was wrong. The check was right to fire.

*Ceiling raised 2026-12-10, by the editor,* from 10 to 11. Pulse had been
stopping the Lineup at eight (`LINEUP_MAX` in `ntk-pulse/pulse.html`), two short
of the range recorded here, so the working ceiling was a constant nobody had
decided. Both now say 11. Eleven is for a black swan, a day when one more
story is need to know and cannot wait; the landing page keeps promising four to
10, because that is the ordinary edition. The pipeline's weekday target (`SIZE_WEEKDAY` in
`ntk-pulse/assembly.py`) stays 8 to 10: that is what the machine aims for, not
what the editor may publish.

**Sessions per day is an anti-metric.** If it rises, the thing they were
avoiding has been rebuilt. North star is completion rate plus self-reported
caught-up confidence.

**Analytics measures completion, retention and engagement.** Decided with the editor
2026-12-14. Analytics is split from onboarding: the 2026-09-17 pairing held both
until the measurement question was settled, and this settles it. The three questions
are completion (did they finish the edition), retention (did they come back for
another edition **within a week**: weekly, never a daily streak, since the design
assumes the reader did not read yesterday) and engagement (how deep they went within
an edition). Sessions per day is still an anti-metric: it is reported, labelled as
one, and never set as a goal. Readers stay anonymous: there are no accounts, and no
user ID or alert name is sent to GA. GA4 exports to BigQuery daily and Claude reads
it there. The event list is `docs/analytics.md`.

**Design assumption:** the reader did not read yesterday and will not read
tomorrow.

**The friends test runs free first, then the paywall goes on (2026-12-15).** The editor:
the paywall goes on "after a week or two." The first week measures the format and the
habit. The paywall then tests whether friends will pay, without its friction colouring
the first feedback. During the test NTK publishes **at least once a day**. A friend who
gets the alert must find a new edition. Invites go 1:1 by iMessage, once; after that the
morning alert carries the daily reminder (T-0130, T-0132).

**Truths are free; the rest is paid.** Decided 2026-12-03, by the editor
(T-0131). Today, the digest and every story's Truths stay free.
Probabilities, Possibilities, Lies and Backstory are for subscribers ($7 a
month or $70 a year, both undecided and meant to be tested). No email-for-
access tier: the editor wants subscriptions, which bring email. This partly reverses Goal A's "build it free,
gate later" (Settled, below): the roadmap's test is whether friends will pay,
and a wall is the only way to ask. No accounts: Stripe holds the subscriber
list. Subscribers get one digest email a day, at an hour they set on /me.
This sits against "State, not stream" above: the editor chose it knowingly.
If the email starts to read like a backlog, that rule is the one breaking.

---

## Editorial

**The four sections are lanes, and the lane rules decide ownership.**
Already happened and verifiable → Truths. Most likely next step, 60%+ →
Probabilities. Lower-probability but evidence-tethered → Possibilities. An
identifiable claim that doesn't survive scrutiny → Lies.

**Registers map to depth, not audience.** Register 1 (headlines, ledes, first
sentences) is Grade 3–4. Register 2 (bodies) is Grade 6–7. Register 3
(Backstory) is Grade 8–10. The **Escalation Rule**: register only rises with
depth inside a story, never falls.

**Prime Directive of Register 1:** simplify the syntax, never the reader.
Three named failure modes to avoid — the Kindergarten Teacher (performed
enthusiasm), the Explainer-Splainer ("let's break it down"), and the Euphemizer
(softening stakes instead of sentences).

**The civilian anchor.** Every headline uses a brand name, dollar figure, named
institution, or cultural touchstone the reader already owns. No years as
anchors. One anchor, then stop.

**Write for the pause.** Two to four sentences per Truths item. First sentence
lands the fact, second gives it room.

**Lies stays prosecutorial.** The progress-bias work deliberately left it
alone — diluting it with a "who's fixing this" angle would blunt the one
section meant to be uncompromising.

**Possibilities is bounded by the adjacent possible.** First-order (one direct
combination away from the source articles) ordered before second-order, and
second-order items must name their dependency explicitly. Any scenario
requiring an element not already present in the source articles — a technology
that doesn't exist, an actor with no precedent — is definitionally out.

**Attribution is parenthetical only.** `([Source](URL))`. Naming the outlet
narratively *as well* is double attribution, except when a sentence is
genuinely comparing what different outlets reported.

**Em-dash discipline is prompt-only, on purpose.** Converting an em dash to a
period requires judgment a regex can't supply. Do not "fix" this with a regex.

**Correction, 2026-09-17.** This decision was recorded as though a prompt rule
existed. It did not — there was no em-dash instruction anywhere in `pulse.html`.
Measured output: 33 em dashes across 7 published stories, 24 in a single one.

Worse, the prompts contained 82 em dashes of their own, including throughout
the VOICE worked examples the model is explicitly told to study. It was not
ignoring a rule; it was copying the exemplar faithfully.

Fixed by writing the rule (VOICE RULES 8, plus a line in GLOBAL's structural
rules) **and** rewriting the worked examples to contain none, so the
instruction and the demonstration agree. Punctuation only; wording preserved.

The 52 em dashes in SEC_PROMPTS' instructional text were left alone
deliberately — rewriting editorial instructions to fix a formatting tic risks
damaging meaning for an unproven gain. **Measure the next digest before
touching them.** If output em dashes do not drop sharply, that is the evidence
for a bounded deterministic pass, which is the thing this decision was
originally written to prevent.

**Bold-spacing and section self-labeling get both a prompt rule and a
deterministic code fix** (`fixBoldSpacing`, `stripSectionSelfLabel` in
`pulse.html`) — because testing proved the prompt rule alone was insufficient.
The lesson generalizes: **don't assume a prompt-only rule works without testing
it against real generation.**

---

## Architecture

**Cluster keys are NOT stable identity.** The representative article
`cluster.py` picks can change every run as the 6-hour window rolls. Anything
matching stories across runs uses URL overlap (primary) or fuzzy title matching
(fallback) — never an exact key comparison. This has caused real,
hard-to-diagnose bugs more than once.

**Publish sends the whole lineup state, not an increment.** `build_digest.py`
regenerates the content blocks from scratch each time. There is no "add one
story" path. Don't build one without first solving what happens to the other
stories already live.

**No approval gate between Lineup and Publish.** Explicitly decided against a
checkbox or review step — the intent was to let real failure modes surface
rather than smoothing them over during the testing window.
*Worth re-examining:* defect #2 in `docs/state.md` is exactly the kind of
failure this was meant to expose. It surfaced. The question is now live again.

**`lineup_promote.py` only adds.** It never removes or reshuffles. The
"challenger" mechanism — letting a better story automatically displace a worse
one — was deliberately scoped out and tabled. It is the single largest deferred
piece of work in the project. Don't build it as a side effect of something else.

**Full automation of Draft / Enrich / Generate is deferred.** Repeatedly and
deliberately. Treat any temptation to "just automate one more step" as a signal
to stop and scope it properly.

**Permalink pages must be static.** No discoverability tradeoff is acceptable.
A crawler never executes JS, so content has to sit in raw HTML.

**Static permalinks are shells, not a second product.** Decided 2026-09-29.
A static page carries the full text and its meta tags so crawlers, link
previews and agents can read it, and hands the reader off to the app. Reader
behaviour (navigation, tabs, the beats ladder, Backstory pairing, anything
that feeds expertise) lives in `digest/index.html` only. Static pages are
warranted per surface, not by default: dated digest stories are permanent
public record and get them; Backstory is a relationship between tab and
stories, so a crawlable page per row is a later question, not a first
build. If a static page grows its own features, that is the v2 duplication
again.

**Images are decoded to real files at build time.** `og:image` cannot be a
base64 data URI — virtually no crawler resolves one, and meta tag attributes
aren't built to hold hundreds of KB. Everything *else* on the landing page
stays embedded as base64, deliberately, so the page has zero external file
dependencies.

**The RSS User-Agent presents as a real browser, not a bot.** It used to be a
transparent `NTKPulseBot/…` string. Most bot detection now blocks
self-identified bots regardless of intent. This is an acknowledged tradeoff,
not an oversight.

**Archive starts from launch day forward.** No backfill from git history —
technically reconstructable, but not worth it.

---

## Images and illustration

**No AI-generated hero imagery of real public figures.** Synthetic media of an
identifiable official is a real risk, not a style preference. Wikimedia Commons
search exists for exactly this case.

**No AI slop generally**, and **no live polling/odds feature** — the latter
directly contradicts the product's own anti-horse-race stance, which triage's
rubric lists as a pablum-killer. A competitor doing both is a documented
instance of a deliberately different choice, not a reason to reconsider.

**The digest overlay is a digest-view-only CSS treatment.** The story view
renders the same image plain. That absence is the signal telling a reader
they've moved from the digest screen to the story screen. Baking a
duotone/wash into the stored pixels was explicitly rejected because it would
apply everywhere the image renders and erase that distinction.

**Overlay color is picked by hand, not by category.** A fixed formula
(Lies → terracotta, etc.) was considered and rejected: there's one image per
story, and a formula makes it *less* arresting, not more.

**Recraft model and style are separate axes.** Style presets are V2/V3 only —
sending one with a V4/V4.1 model returns a 400. Enforced in code, not just in
the UI. Size is sent as an aspect-ratio string, never hardcoded pixels, because
valid dimensions differ per model.

---

## Retired and rejected

### The Lifetimes / Still Counting two-strata framework

**Retired 2026-09-17, by the editor.** Backstory is pairings — one entry per
digest story, pairing it to a row. Within that model a row is just a row, and
sorting the 21 into two classes explains nothing about how any of it behaves.

This was already half-decided: the Part 2 README records that the "Lifetimes"
naming was dropped and says not to resurrect it in UI copy. The framework
survived anyway in the docs, in `build_backstory.py`'s `FIRE` list, and in how
problems were described — T-0012 was first written as "the seven Still Counting
rows are unreachable," which reads as a design question about two classes of
row when it is a data gap in seven of them.

**What follows:** describe rows by the property that matters — whether a row
carries sub-genres, whether it has a narrative, whether it got paired today.
Not by which stratum it came from. The vocabulary still exists in
`build_backstory.py` and `docs/backstory.md`; that is a cleanup, not a blocker,
and nothing depends on it.



**The Desk is retired.** Its persistent-clustering-and-ledger architecture was
solving the wrong problem — Max wanted right-now awareness, not persistent-
memory diffing. **Do not tune its clustering further.** The impulse to "just
adjust one more threshold" is precisely what triggered the decision to abandon
it.

**Do not rebuild the Story Ledger inside Pulse as persistent cross-day memory.**
v1 is stateless by design. (Note: a *different* ledger concept — the claim
layer in `README-digest-assembly-and-acquisition.md` — is a live proposal, not
this.)

**`pulse-proxy.js` is not adopted.** A local Node proxy conflicts with the
actual workflow. If direct Recraft calls ever hit a real CORS wall, the correct
fix is a Netlify function matching the existing proxy pattern.

**Don't treat friend-cohort completion metrics as cold-audience validation.**
They measure format, not need.

---

## Settled

**Goal A — public understanding of news.** Decided 2026-09-16, resolving the
tension recorded in `README-digest-assembly-and-acquisition` §6.

In the editor's own terms: get something out the door to a friend group, learn
from feedback, surveys and usage data, iterate, and pursue marketing TBD.

**Why this matters downstream:** Goal A makes reaching people *through* other
surfaces a legitimate outcome rather than a consolation prize, and it
deprioritizes the institution-building instruments — accounts, membership,
paywalls — that Goal B would have required first. Ship-and-learn beats
audience-architecture. When a feature can be built free and gated later, build
it free.

**Publish-time integrity gate: warn, with a choice.** Decided 2026-09-16.
When the Today overview doesn't match the lineup shipping with it, Pulse should
raise a dialog offering two paths — regenerate Today now, or publish with the
current Today anyway. Not a hard block, not a silent pass.

This is a deliberate softening of the earlier "no approval gate" decision
above. The reasoning still holds — gates smooth over failure modes worth
seeing — but this failure has now shipped twice silently, and a dialog that
names the problem while leaving the editor in control satisfies both concerns.

**`ntk-production.html` deleted.** 2026-09-16. Its prompt system was a strict
subset of Pulse's, missing five rules (double-attribution, bold-vs-italic
subheads, bold-spacing, section self-labeling, banned signpost verbs). Nothing
was lost. `pulse.html` is now the only copy.

---

**The app stays dark, and the in-app story view stays.** Decided
2026-09-23, reversing the 2026-09-20 direction the Type Bench audit and
T-0029 recorded. Seen live on PR #16's deploy preview, the cream re-theme
was rejected: the black around the /digest hero and the story hero is the
product's look, and accessibility contrast is not currently a priority large
enough to override it. Deleting `#storyView` (T-0034) was rejected with it —
that view feeds the beats ladder and fires its toasts, and `navOverlay()`
already gives each story its permalink URL without leaving the app. Don't
re-propose either as cleanup; reopen only with a new reason.

---

**Backstory objects are links to their primary source; nothing is hosted on NTK.** Decided
2026-10-02. The matrix mixes public-domain texts with in-copyright ones, and one rule is simpler and
safer than a split. A tap on an object leaves NTK, in a new tab. Each object keeps a short NTK page
(title, author, year, two to four sentences, and a "View the primary document" button), because a
reader landing cold on a dense primary text needs some framing. Ruled out: hosting the text, a
pull-quote per object (T-0045, discarded), and the long 4D page with context paragraphs and "where
it stands now" (T-0048, cut to the short page). The editor reversed the earlier plan to host.

**Beginnings and objects are chosen by rule, not by hand.** Decided 2026-10-02 and 2026-10-05.
The editor curates the digest in Pulse and will not choose Backstory objects or write their text.
`editorial/build_backstory.py`: an object is eligible only with a link the checker has not found
dead. Beginnings are 3 to 6 objects from before the row's start year, spread across time with no
repeated author, and an opinion and its dissent count as one document. The case is every
Beginning plus one or two later objects (the editor's rule: a Beginning that is a digitised
primary source with a retrievable link must be in The case). The matrix has no importance signal,
so picks are adequate, not curated; an `Exclude` flag is the intended override and is not built.
Object permalinks stay positional (`/objects/<n>/`) until launch because the selection is frozen
in `backstory.json`; stable IDs are the pre-launch task. `pick()` is gone.

**A matrix link must be a primary source, and where there is doubt it does not graduate.**
Decided 2026-10-02. Accepted: the document itself, or a library, archive, court or government
record of it, or a publication's own copy. Rejected: Wikipedia, retail and book-listing pages,
flashcard and homework sites, unz.com, Internet Archive lending copies, lookalike domains (a
search returned a copycat of Oyez), and a page about a document rather than the document.
Project Gutenberg links use the read-online form. Oyez is preferred over Justia and Wikipedia where
both carry a case. Hofstadter's page and volume numbers cannot be used to link: they match a
three-volume edition, while the Internet Archive holds the 1958, 1969 and 1973 two-volume editions
as restricted lending copies.

**Backstory text is written from the fetched source where it fits, from the matrix row alone
otherwise, and is unverified until the editor spot-checks it.** Decided 2026-10-05, after a
16-document pilot (`editorial/NTK_Pilot_Generation.xlsx`). One sentence of what happened per
Beginning, with the year shown beside it; two to four sentences per object page. Grounded writing is
used only when the page loads and is the document (not a catalogue page, not truncated); anything
else falls back to the matrix row, with the instruction to say less. `editorial/merge_object_notes.py`
holds back text with a number or year it cannot trace to the matrix row or the source, a dash, a
banned phrase, or a writer who said it was unsure. Names it cannot trace are a note, not a block.
Everything in `editorial/object-notes.json` carries `verified: false` until promoted.

**The Object Matrix stays an xlsx; candidates graduate into it.** Decided 2026-10-02. Research goes
in `editorial/NTK_Backstory_Candidates.xlsx` (or the link review sheet), the editor approves, and
approved rows are copied in. A database was raised and parked (T-0066).

**Publish-time Today gate, amended 2026-10-05 (T-0072).** The 2026-09-16 decision above says warn
with a choice, never a hard block. Pulse now warns, with the choice, when the Today overview is
missing, has no generation time, or was generated on an earlier day. It does block, with no choice,
in two cases where publishing would ship the wrong thing by construction: Generate Today is still
running, and Generate Today failed (a failure is stored as the text and would ship as the essay).

**Backstory is built from the story's own subject. The fixed library supplies, retrieval fills the gaps, and the editor promotes.**
Decided 2026-10-06 with the editor, after three separate problems turned out to be one: the origin
a story shows, the category it is filed under, and the Beginnings behind it were all fixed per row,
and a story's real subject (an AI company, Russia, a county lawsuit) does not fit a fixed row.
Every story has a past. Rules, in code (`editorial/build_origins.py`, `build_pairings.py`):
- *Origin*: retrieved per story from Wikipedia leads and the Truths, checked, fallback to the row's
  own line only when nothing is found. All origins stay `verified: false`.
- *Category*: when no row fits, the editor names a new one in Pulse ("no row fits"). It becomes a
  provisional row (`ntk-pulse/data/provisional-rows.json`), never an entry in `backstory-rows.json`,
  with a model-drafted contest line and two-sentence stakes that are checked or dropped, a trend
  line only if a sourced, verified indicator exists (never a drafted one), Beginnings from the
  history of its subject (`editorial/lenses.json`: tech, the regions and countries the news keeps returning to, NATO and
  the G20 nations; the most recent three linked objects per lens before the origin, at least three in
  all. Most lenses are thin in the matrix today, which the lens report records as demand), and the story's own origin as
  "We are here". A later story with the same name joins it. No
  story in 30 days archives it. Promotion to a real row is never automatic: it needs 3 stories on 2
  days, 3 linked matrix objects, a sourced indicator, and the editor's approval.
- *Beginnings* (next, not built): drawn from the history of what the story is about, not only the
  row: tech stories from tech history, Russia and China stories from those countries' own histories,
  and so on. The matrix is the library and has almost none of this today (about 7 Soviet/Russian and
  8 China objects, all American documents; no tech history). Gaps are filled by retrieval proposing
  candidates into the staging workbook, link-checked and approved, so the matrix grows on demand
  and not by an exercise in adding hundreds. Story-specific Beginnings need a page per story,
  because row pages are shared. The editor accepts that cost (2026-10-06): the goal is a system
  that is defensible and justifiable, and page count is secondary. Every choice (row, origin, each
  Beginning) should carry the evidence a reader or critic could check.
The classifier never reaches a provisional row (no sub-genres); only an editor tag does.

**One Backstory vocabulary.** Decided 2026-10-12 with the editor, after the spine lab showed that
researching a category once beats composing one per story, and the words had multiplied (row,
stratum, provisional category, lens, spine, thread). The words, and nothing else:
- *Category*: the history a story pairs with. One list in three kinds: long American arguments
  (the old held rows), live conflicts (the old fire rows), and subjects created when nothing fits
  ("Outbreak secrecy", "Yemen war"). "Row" survives only as a field name in old code and data.
- *Beginnings*: a category's dated milestones, dated by when the event happened.
- *Objects*: the primary sources that defend the Beginnings, one per Beginning; "the case". The
  Object Matrix is the library research draws on first.
- *Trend line*: one series per category, every value checked on the publisher's page.
- *Subjects*: tags (Israel, tech, weapons, Russia) from `editorial/lenses.json`. Lenses retire as
  something the editor manages; their materials make placement and research precise, and can
  combine (a story on an Israeli AI weapon can pair with "Israel's arms and tech boom").
- Per story: *It starts in YYYY* (one Beginning, never the last 45 days), the Beginnings before it
  and since, and *We are here* (the pairing line).
Publishing rule (the editor): a Beginning publishes without review when its Object is verified
(the link loads, the quoted sentence is on the page, and it is not a news site's copy) or comes
from the matrix. Everything else waits for the editor; the editor's rejections stick. The editor
can also ask for Beginnings by prompt in Pulse; what that finds is checked the same way.

**A category needs objects; Backstory is AP-level.** Decided 2026-10-09 with the editor. A category with no
objects is never published, whoever made it; an automatic one needs two that survive the checks; the story
keeps its row. Backstory is written for an AP-level reader (/today middle school, /digest high school); the
Jamie persona no longer guides it. Tried and reverted the same day: dating milestones by event year, a
fourth "comparable case elsewhere" relation, and not cutting Beginnings by the origin. One live run each
gave thinner pages (3 Beginnings against 4 and 5) and cannot separate the change from run-to-run variance;
revisit with several runs. The event-year idea itself stands (the editor: a milestone is dated by its event).

**News may carry an object when no primary source will, and it is always labelled.** Decided
2026-10-13 by the editor. The matrix rule above is unchanged: a matrix link is a primary source. This
covers objects found by search for a category in Pulse. A news report may be an object's source when the
search found no adequate primary source to carry the text; the search must say why, the object carries
`source_kind: "news"` through publish, and Pulse labels it. It enters only through the editor's tray
(T-0085), never through Compose's automatic milestone search, which includes what it finds without
review. Wikipedia, retail and homework pages stay refused everywhere. Why: a strict primary-only rule
threw away usable history (the Bonwit Teller demolition is documented in contemporary reporting, not in
an online primary record), and the editor would rather show a labelled report than nothing.

**Lenses stay a separate list from the matrix, for now.** Decided 2026-10-06 with the editor.
A lens (a country, an alliance, a technology) is a tag on an object like Column E's Issue (Theme),
but on a different axis: Column E says which American argument an object belongs to; a lens says
who or what it is about. The objects themselves follow the same rules as every other: primary
text, a verified outward link, the link checker. What differs is the selection rule: a row's
Beginnings are spread across time before its start year, a lens's are the three nearest before the
story's origin. The data should be one thing and the two rules should live in code. A `Lens` column
in the matrix (blank NTK Row allowed for purely foreign objects; the loader currently skips them) is
the likely end state, and not done yet: it changes the matrix schema, and `editorial/lenses.json`
works meanwhile. New lens objects arrive through the candidates workbook with a `Lens` column, so
they graduate by the path the editor already trusts. The workbook's `Lenses` tab records the
definitions and how thin each lens is.

**A Backstory misfit is one of two problems: the scope is wrong, or the material is missing. Research
once, compose per story.** Decided 2026-10-28 with the editor, after composing two stories by hand.
Israel's 2026 election was filed under Power and opened in 1764 Virginia: the library holds one Israel
document (Camp David, a war-and-peace object), so no composition could fit it. Missing material. The
ballroom donors category held three gift-law objects; widening the scope to private money and the
presidency found four or five verified objects already in the matrix (the emoluments clause, Citizens
United). Wrong scope. What follows:
- *Scope* is fixed per story, from the shared library, with no web search (T-0110). The category stays
  as the library and the grouping; each story's page picks its own "It starts in", Beginnings and
  objects from it. The editor can remove, revise, or nudge a section (accurate, brief, comprehensive),
  and only that section reruns. This changes the unit of composition in the 2026-10-12 vocabulary
  decision (one category page shared by every story) and keeps its finding that research is done once.
- *Material* is researched only when the library is thin for the story's subject, and what research
  finds joins the shared library so no subject is searched twice (T-0111). Until 2026-10-28 a search
  find stayed inside the one category that found it (21 objects across 9 categories, reused by none),
  and `compose_category.py` searched on every new category, thin library or not.
- Searches are budgeted and counted. The editor's constraint: do not spend on the same web searches
  over and over.
- Built and tried on staging first, inside the pre-publish draft (T-0109). Nothing changes on
  ntknews.org until the editor has run both stories above, and new ones, through it there.
- Raised by the editor and pushed back on: a category named *Trump's corruption*. A category named for
  a verdict tells the reader the conclusion before the evidence, which is the spin the reader assumes.
  Widening the history does that work instead. Not decided either way.

**How per-story Backstory runs, decided with the editor 2026-10-28 to 2026-10-30.** Each choice made after
trying the alternative on staging:
- *No category page for readers.* The editor chose it from a mock of three options: readers see each story's
  page; two stories in one category sit side by side and show their differences when opened. Old row URLs
  keep resolving.
- *Compose and edit in Pulse; GitHub makes only the first draft.* "I am ok to call browser from pulse. I would
  like to keep github out of it." The first draft stays on GitHub because it is the code publish runs and its
  link checks need a server; a second browser copy of it would drift.
- *Staging and prod never meet.* Staging tests Pulse and front-end features; only prod Pulse publishes, from
  prod's draft.
- *Charts: prod's rule for this stage.* One trend line per category, the simple better-or-worse framing, shown
  on each story's page. The per-story chart (T-0112) was built, used once, and parked: its one-page check
  refused most real series.
- *The Object Matrix takes only what the editor approves.* Asked whether everything that ships on a page
  should graduate, the editor said "Only things I have approved." Approved primary sources join at publish;
  news never does. The research ledger is bookkeeping, not a second library of record. *(The news half was
  reversed 2026-11-02: news from the approved publishers may join, marked as news. See below.)*
- *Comparable cases only on the editor's direction.* Pointed research may return an event of the same kind
  elsewhere, labelled. The automatic path still may not (the 2026-10-09 revert stands).

**The editor types the row; the story builds its own Backstory from itself.** Decided with the editor
2026-10-30 (T-0113). "Every story should have a row ... a row I write such as "crypto" or "crime"." The row is
typed in Pulse: an existing row is used as it stands, a new name starts a category. Filing builds the story's
page in the browser; the classifier is no longer the normal path. And, in the editor's words, "Backstory is
scoped from the digest story's headline, description, and truths. Beginnings and object gathering starts from
there and can include more objects and milestones to make and defend the ntk chronology." The row is a library
and a grouping, never the scope. Rows and charts already standing are kept: a fixed row's trend line and a live
conflict's day counter (Gaza, Ukraine–Russia) appear on the pages of the stories filed under them. A category
the editor names needs no objects of its own to exist, since readers see no category page and each story's
page brings its own; the 2026-10-09 rule that a category with no objects is never published applied to
category pages and does not bind these.
**The Backstory contract.** Agreed with the editor 2026-11-02 and written at the top of `docs/backstory.md`:
Backstory is the history that shows how the digest's news came to be the news; ten components, every one
scoped from the story's headline, description and Truths, each proposed by the system and reviewed by the
editor (accept by default, modify by prompt, or remove); the row shelves the story and picks its chart but never
shapes the page. **Day counters are retired everywhere**, reversing "duration leads" (2026-09-16): the editor
found them ineffective wherever they appear. Open: whether a document that ships by default counts as approved
for the Object Matrix.

**News reports from NTK's approved publishers may carry Backstory milestones and documents, and join the
Object Matrix, when no primary source will do.** Decided by the editor 2026-11-02, reversing "news never enters
the matrix" (T-0111, 2026-10-30). The editor's reasoning: much of recent history has no other record yet (no
archive holds what a sitting president said at a rally last year), and contemporary news accounts are good
enough for the Congressional Record and for criminal and civil courts. The order holds: a primary source always
comes first; a news report is a secondary source, disfavoured, used only when no primary source exists, labelled
as news on the page with the reason, and marked "news" in a 16th matrix column, Source Kind. **Approved means
the 91 outlets in `NTK_SOURCES` (`netlify/functions/news.js`)**, the Stream's own publisher bar; news from any
other outlet is refused. Built on T-0114 (not live until that branch ships): Pulse keeps a copy of the list
(`NTK_PUBLISHERS`), Python reads the original (`editorial/publishers.py`).

**When the editor directs, the editor's words win.** Decided by the editor 2026-11-02, after the first test of
the T-0114 review screen: "when I am prompting you in these boxes, you need to give me what I want. The guard
rails are there to help you when I'm not able to supervise or direct you." So the contract's rules (word counts,
"Whether", never this year, It starts in being a milestone) hold only for what the system writes unsupervised.
A part the editor revised by prompt is done as asked and never "repaired" afterwards; a part the editor typed is
kept word for word, through every rebuild. The rules still apply to everything the editor did not touch. Do not
re-tighten this: an editor who has to fight the checks stops using the loop.

**The editor's Are.na library is Backstory's second tier: no publisher rule, no reader label (T-0115).** Decided by
the editor 2026-11-04. The 3,096 dated items exported from Are.na rank after primary documents and before news
reports and web search, at most 10 in any story's shortlist. Every item was chosen by the editor, so the
91-outlet rule (2026-11-02, above) does not apply to them: about 1,100 come from outlets off that list (New
Republic, Talking Points Memo, Politico, the Guardian). Readers see no label on them, chosen over "approved
outlets only" and "allowed, labelled news". This is a deliberate inconsistency: a news report from an approved
outlet that came from a web search is labelled for readers, while the same kind of report from the editor's
library is not. Library items never join the Object Matrix, which stays primary sources.

**A thin build searches the web once on its own.** Decided by the editor 2026-11-04, after a midterm story's
first build came back with one milestone. The matrix holds almost nothing on elections, and a build had no
search unless the editor directed one. Now a build with fewer than 4 milestones, after the matrix and the
editor's library, runs one web search on the gaps it named and rebuilds once. A subject searched in the last
30 days is not searched again. Cost: one web search and one extra build for each thin story. The composer was
left as it is: the editor declined a broader "long pattern" prompt the same day, so earlier cases still reach a
page through research or the editor's direction, not by the composer stretching.

**An empty revision is never accepted.** Same date. The editor's words win (above), but a blank is never the
editor's words: a revise that returns an empty part keeps what was there and says so.

**Staging Pulse and prod Pulse share one browser Lineup.** Left as it is by the editor 2026-11-09. Both are served
from `maxzimbert.github.io`, so they share `localStorage`: the Lineup, settings and keys, and every story's
Backstory edits. Drafts and publishing stay apart (staging cannot publish; prod reads only `main`'s draft), but
clearing or editing the Lineup in one does it in the other. Splitting it (staging-only keys, settings copied once)
was offered and declined.

**The editor's loop, as built (T-0114).** Same date, same test. Three levels, in order of reach:
- *Direct the research*, at the top of the review: the primary way to steer a story's history and to fix a thin
  library. The editor names what the history should reach; the system searches the library and the web, then
  re-chooses milestones, It starts in and documents. Title, contest and stakes are left alone.
- *Revise*, on each part: a smaller, focused change by prompt.
- *Edit words*, on each part: the editor types the text. No model call.
The "feedback on the whole page" box was cut as a weaker copy of Direct the research. The review happens in the
preview under each story; the old category editor ("open") is leaving the story flow.

**The chart sources itself.** Same date ("would be great to try and source it yourself"). After a build, a row
with no trend line gets one web search for a measure tied to the story's contest, at most once per row per day;
the editor's revise on the chart searches again with their words. A line is shown only when both values are
checked on the publisher's page (prod's rule); one per row, shared by every story on it. Cost: one search per
new row.

**A built Backstory is never stripped from a digest story (2026-11-10, T-0122).** On 2026-11-10 the editor
revised one story's Truths from an imported report and republished. Publish compared fingerprints, found the story
had changed since its page was built, and shipped it with no Backstory: the page the editor had built by hand.
The editor: "backstory didn't need to substantively change … stripping out backstory from a digest item is never
ok." The T-0114 rule ("a story changed since it was built ships no Backstory") is withdrawn. A built page ships
as last built; rebuilding is the editor's choice. The accepted cost: "We are here" can be a step behind a story
edited just before publish. The rule is narrow by the editor's choice the same day: it protects a page that was
built. A first build the system itself judges weak may still be held until the editor ships it (T-0117), and a
story never built still ships none. Next: Pulse should judge a change itself and refresh "We are here" alone.

**Backstory is settled in conversation, then built once (2026-11-17, T-0123).** The editor: "we've overengineered the
warnings on backstory … we are on the right track that backstory production falls apart due to scoping issues or
library issues. But I don't think we have solved that yet." At Generate Jefferson, Opus 5.5 proposes one scope, and only that: category,
contest, It starts in, beginnings, objects. No page is written yet. Under each proposal the editor and Opus talk it through, as many turns as it takes; each turn changes the
proposal. The editor presses Build and the page is written from what was settled.
Publish cannot proceed while any proposal is unbuilt: a hard stop, unlike the image and story-count warnings, which
today can be clicked through. This reverses Backstory's standing as additive and never blocking a publish. Opus reasons as a historian at full
strength ("god mode") but cannot place a document that has not been fetched, and the editor's words still win. T-0117
(three scopes, self-review, holds, Ship anyway) and T-0118 (picks) are discarded. Warnings are two: a dead link, and a
story changed since its page was built. Categories stay as they are, with a standing instruction to look at recent ones
first. Still true: a built page is never stripped (T-0122).

**NTK is a need-to-know digest, and "need to know" is not personal impact (2026-11-17).** Talked through with the
editor, after he said the digest "can feel too incremental and headliney instead of powerful 'statements of the
obvious forcefully' about slow moving constant daily topics", and worried that people "won't try ntk or won't see why
it's different and better." The aim is to move from a news digest to a need-to-know digest.
- *For whom*: people who want to get clear on what's news, and how and why it came to be. This is a mission, not a
  persona; it does not replace the reader rules above.
- *What qualifies*: a story is need to know because it holds something up (Nvidia, for its place in the economy),
  because it adds to the historical record (the letters between Trump and Biden: "juicy historical record and this
  is new info that, as a news and history app, is need to know"), or because people will talk about it (a scandal is
  "mildly entertaining", and that counts). Reading it as direct impact on the reader's own life was too literal and
  the editor corrected it: by that test half a good edition fails.
- *What it found*: the 2026-11-10 lineup mostly passes. The card is what fails. Every headline stated the event, and
  the "consequence" was the next event, so nothing said why the story is on the list. The fix is a standing truth
  stated first, the obvious thing the coverage skips because it is not new, then today's fact. That first sentence
  must be plainly true to a reader on either side: a verdict there is spin.
- *Payoffs not yet taken*, each its own decision: the headline rule in `docs/voice.md` section 3 and Jefferson's
  `[HEADLINE]` (if the editor keeps choosing T-0125's option); selection, since assembly's score still rewards
  newness (`new_facts × 1.5`) and the ledger and triage drop the increments a slow topic is made of; slow topics held
  across days (T-0126, proposed, which reopens the cross-day memory decision above); Today opening on the edition's
  standing truths; Lies taking on the lasting lie of a slow topic; the landing page saying in one line why NTK is
  different. The standing truth is also a one-line Backstory on the card itself, which ties the digest to Backstory's
  "how it came to be".
- Built so far: T-0125, a need-to-know option in Pulse's punch-up. The editorial vision is unchanged: the four
  sections, the register ladder and closure all hold.

**The conversation's web search has no cap, and a turn searches the editor's Are.na library with the editor's words
(2026-11-17, T-0123, on staging).** After a turn ended with "my search tool hit its limit" at three searches, the editor:
"why is there a limit? I want you to do what I say." The conversation sends web search with no `max_uses`, and a turn
the API pauses carries on (eight continuations at most, so a runaway still ends). Cost: $0.01 a search plus its
results as Opus input, recorded per story. The editor also asked that the search reach his Are.na files: a proposal
waits for the library to load, and on a turn the Are.na library is searched on its own with the editor's words, up to
15 items beyond the usual 10 (T-0115's cap still holds for the first proposal). Not changed: the after-Build Direct the
research search (8) and the category editor's (5).

**After Build the conversation carries on; revise, edit words and remove stay (2026-11-17, T-0124, on staging).** The
editor started T-0124 with: "please make sure I can still remove things, line edit, revise". So only Direct the research
is replaced by the conversation; T-0124's plan to remove revise by prompt too is withdrawn. A message after Build that
changes the history rewrites the page from the changed proposal, keeping everything not asked about.

**Standing notes stay private; the fun fact is written without them (2026-11-30, T-0129).** Standing notes reach every
model call in Pulse. The one model call outside Pulse is `build_digest.py`'s fun fact at publish, and the only way to give it the
notes is to commit them to `lineup-publish.json` in this public repo. The editor's answer: "Leave them private." Do
not route the notes into the publish payload, or any other committed file, without asking.

**The alert is asked for at most twice, and judged by days returned (2026-12-07, T-0132 now, T-0140 at public launch).**
The editor's bet is that the morning alert is "make or break" for readers coming back. For the friends phase (readers
who arrive from the editor's own text), the ask comes at the first open where alerts can work: the home-screen app on
iPhone, the browser on Android. Their text gave them the reason. One more ask follows, at the end of a later digest,
after a "Not now"; then only the Profile card. The system box opens only from a tap on NTK's card. For a public launch,
T-0140 moves the first ask to the first finished digest and adds a fallback for every other path. The editor parked that
design on 2026-12-07 as over-built for 20 to 60 friends. Success is visits per week, at most one a day, with the alert on
against off; sessions per day stays an anti-metric. Do not add a third ask, count sessions to judge the alert, or leave
the friends-phase timing in place once strangers arrive, without new evidence.

**The morning alert is calm by default; it names the news only when the editor ticks it (2026-12-16).** The editor's
call: alert titles and bodies are generic. They do not tease, open a curiosity gap or sensationalize; they invite the
reader to check in, calmly. The copy is a fixed pool, the bullpen (`docs/push-bullpen.md`): headlines are left-handers,
descriptions right-handers, one of each per alert, rotated so every arm pitches once a cycle and none twice running, with
every appearance logged. A box beside *Publish to digest* in Pulse, "alert names the lead", sends the old alert with the
lead headline for a day that warrants it. It is not saved, so news is a choice made that day. Do not have a model write
alert copy, tie the calm copy to the edition's content, or make news the default, without asking.

**Backstory research starts at certify, not after Generate (2026-12-17, T-0149).** The editor's call, first
raised 2026-11-19. About 7 in 10 certified stories ship, so the search spent on the rest is small next to the wait it
saves on publish day. The search at certify does not use up the subject's 30-day slot: one more search after Generate,
with the Truths, is allowed. Do not move research back after Generate, or let the at-certify search block the later
one, without asking.

**Analogous moments sit beside the beginnings, never among them.** Decided with the editor 2026-12-08 (T-0134).
A Backstory is two things: how the story came to be (beginnings) and earlier events of the same kind (analogous). The
proposal may now carry up to two analogous moments, each with a real document, the same kind of event named, and one
sentence on where the comparison breaks; one with no stated break is not placed. Pulse labels them "Analogous" (the
editor's word: more specific than "parallel"). They are never beginnings, because a reader takes anything on the
timeline for a cause; Opus's Poland proposal on 2026-11-20 had already slipped the 1962 Cuban missile report into
Objects, marked only "not a beginning". This revisits the 2026-10-09 revert of a "comparable case elsewhere" relation
and the 2026-11-04 refusal of a "long pattern" prompt: those let the build stretch on its own; here the editor accepts
or drops each one in the conversation before Build. Build does not put them on the reader's page until the page has a
label for them, which is a design change of its own. Cost: none; it is the same Opus call.

## Open questions, not defaults

These are genuinely unresolved. Don't assume either way.

1. **Is Backstory free or paid?** Free for now, possibly paid later. See
   `docs/backstory.md` for the live disagreement between the roadmap's $5/mo
   narrative tier and the argument that continuity and identity are the
   defensible thing to charge for.
2. **Do the 14 indicator values get automated** (FRED, NOAA) or stay
   hand-maintained annually? Leaning hand-maintained.
3. **Is "the close" machine-selectable at all?** The most taste-dependent slot;
   may need a curated pool rather than a scorer.
