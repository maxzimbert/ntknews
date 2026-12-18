# NTK News — orientation

Read this first. It is the entry point for every session, human or model.
If something here contradicts a README in `~/Desktop/NTK/ReadMes (post 9:10)/`,
**this wins** — those files are per-conversation records, frozen at the moment
each chat ended, and several are now wrong about the code.

Last verified against the repo: **2026-10-05**.

---

## What NTK is

A daily news digest for people who have opted out of news. One editor (Max
Zimbert). Nonprofit posture. Every story is written in four sections —
**Truths / Probabilities / Possibilities / Lies** — at a deliberately plain
reading level. The reader persona is "Jamie": time-poor, news-avoidant,
assumes most outlets are spinning her.

Since 2026-11-17 the aim is a **need-to-know** digest: for people who want to
get clear on what's news and how and why it came to be. A story is need to know
because it holds something up, adds to the historical record, or will be talked
about, not only because it touches the reader's own life. The card should say
which: a standing truth first, then today's fact (`docs/decisions.md`).

The product promise is **closure**. The digest ends. There are no unread
counts and no infinite scroll, on purpose. Sessions-per-day is an anti-metric.

Live at `ntknews.org` (Netlify, continuous deploy from `main`, no build step).

---

## How work reaches production

**Historically:** copy-paste from a Claude chat into GitHub's web editor. That
workflow is the direct cause of the version drift documented throughout this
file — no history, no diff, no way to know which copy was newer.

**Now:** this repo is cloned at `~/Desktop/NTK/ntknews`. Work here, commit here.

**Two automated bots commit to `main` on their own schedule.** `pulse-scan`
runs every 20 minutes and `pulse` every 4 hours, both writing to
`ntk-pulse/data/`. The working tree goes stale fast.

```bash
git pull --rebase
```

Run that before you start and before you push. Always.

---

## The file map

Two files are the app: `digest/index.html` and `index.html`. Everything else
that looks like one is either inert (below) or was removed.

### Live — changes here reach readers

| Path | What it is |
|---|---|
| `digest/index.html` | **The app.** Today / Digest / Backstory / Profile, real URL routing. ~4,000 lines, one file. |
| `index.html` | Marketing landing page at `ntknews.org/`. Its hero mirrors the current lead story. |
| `ntk-pulse/pulse.html` | **The CMS.** Where the editor certifies stories, generates the four sections, and publishes. Browser-only. Also builds each story's Backstory to the contract and holds the editor's review, in the browser (T-0114). |
| `ntk-pulse/*.py` | The pipeline. See `docs/architecture.md`. |
| `editorial/NTK_Backstory_Object_Matrix.xlsx` | The Backstory's source of truth for objects: 384 primary documents (2026-10-30), each tagged to a row and sub-genre, 334 with a verified link in column O. Candidates are staged in `NTK_Backstory_Candidates.xlsx`, approved by the editor, then copied in. Documents the editor approves in Pulse join at publish (`graduate_finds.py`; NTK Row may be blank for one outside the fixed rows). |
| `editorial/backstory_draft.py` | At publish, ships each story's Backstory as built and reviewed in Pulse, or none (T-0114). See `docs/architecture.md`, "Backstory: build, review, publish". |
| `editorial/publishers.py` | NTK's 91 approved publishers, read from `NTK_SOURCES` in `netlify/functions/news.js`: the only outlets a Backstory news report may come from. |
| `editorial/graduate_finds.py` | At publish, adds the documents the editor added to the Object Matrix (primary sources; news from the approved publishers, marked news in column P) and records them in `editorial/matrix-additions.json`. |
| `editorial/arena_pull.py`, `export_library.py` | The editor's Are.na library (T-0115): pulled to a local `arena.db`, exported to `ntk-pulse/data/arena-library.json` for Pulse. Backstory's second tier, after primary documents. Refreshed by hand. |
| `editorial/research-ledger.json` | Written by Pulse: subjects searched and when, research finds, what waits for the editor, rejections. Bookkeeping, not a library of record. |
| `editorial/build_backstory.py` | Builds `digest/data/backstory.json` from the matrix: eligible objects (linked, not dead), Beginnings, The case. Not run in CI. `build_backstory_pages.py` writes the static pages, including one per composed story at `/backstory/s-<id>/`. |
| `editorial/check_links.py`, `merge_object_notes.py` | The link checker (writes `object-links-health.json`) and the validator for generated Backstory text (`object-notes.json`). |
| `share-cards/` | Share-image templates and renderer. The publish build renders each story's link-preview card (`share/og.jpg`, T-0107) and the app's edition card (`<date>/share/og-edition.jpg`, T-0108) with it; the rest of the package is not wired yet. |
| `netlify.toml` | Routing. Five rules, all load-bearing. |
| `netlify/functions/news.js` | The only server-side code in the stack. |

### Inert — kept so old links resolve, routed to by nothing

| Path | Why it's still here |
|---|---|
| `digest/v2/index.html` | The pre-routing app. Dated editions under `digest/v2/2026-08-*/` still resolve as static files. Do not edit. Do not delete. |
| `digest/v2/data/`, `digest/v2/js/` | Same. See the warning in `docs/backstory.md` — a live script still writes here. |

### Removed 2026-12-10

`ntknews-index.html` · `ntknews-momtest.html` · `editor.html` ·
`article-generator.html` · `ntk-desk/` (and `desk.yml`) · `rss-scanner/`

Nothing routed to them, but Netlify still served every one publicly. They
live in git history: the tag `orphans-before-removal` is the last commit that
has them (`git show orphans-before-removal:editor.html`). `ntk-desk/` was a
**retired** system kept as a lessons-learned artifact. Do not revive it, and
do not tune its clustering; that decision is recorded in `docs/decisions.md`.

---

## The docs

| File | What it holds |
|---|---|
| `docs/architecture.md` | How the pipeline actually runs, end to end. |
| `docs/state.md` | Narrative state — what is live right now. **Rots fastest — check the date at the top.** |
| `docs/tickets/` | **Open work, each with a check that can fail.** Start here. |
| `docs/log.md` | Dated notes on what turned out to be wrong. Corpus material. |
| `docs/decisions.md` | Choices that were made deliberately and should not be silently re-decided. |
| `docs/backstory.md` | The Backstory feature and its build plan. |
| `docs/expertise.md` | Expertise: the pitch, what prod does and does not do, how to inspect it, the open status-legibility decision. |
| `docs/backlog.md` | What's next, roughly prioritized. A working list, not a commitment. |
| `docs/todo.md` | What is waiting on the editor, and cleanups waiting for a go. Add to it when a session leaves the editor something to do. |
| `docs/session-template.md` | What to paste when starting a session: one goal, what done looks like, the publish-day checks. |
| `docs/voice.md` | Editorial rules — the register ladder, the em-dash ban, what each prompt is held to. Read before touching a prompt. |
| `docs/design-system.md` | Visual rules — type scale, colour, the certainty ladder, dark grounds. Read before touching CSS on a consumer surface. |

---

## The flow

Open work lives in `docs/tickets/`. Each ticket carries an executable check, so
a claim about this codebase can fail rather than quietly rot. Run them:

```bash
bash scripts/rot.sh
```

`OPEN` is expected — that is work not done yet. `STALE` means something marked
VERIFIED stopped being true, and it exits 1. The same script runs daily and on
every PR (`.github/workflows/rot.yml`).

To open one, ask for it — "open a ticket for X" — and the `ticket` skill writes
it in house format, check block included. Do not format these by hand.

Then: branch `T-00xx-short-slug`, PR, look at the Netlify deploy preview, merge,
delete. Put the ticket ID in the commit subject so `git log` answers "why does
this line exist."

If you built something without saying up front how you'd know it worked — which
is normal — derive the check at the end from the diff. The question is not "did
we meet the criteria," it is **what would I check to know this still works six
months from now.**

If something surprised you, three lines in `docs/log.md`. Only if it would
change someone's behaviour.

---

## Rules for working in this repo

1. **`git pull --rebase` before you touch anything.** Bots commit every 20
   minutes.
2. **Read `docs/decisions.md` before proposing a change.** Much of what looks
   like an oversight here is a decision someone already argued through. The
   reasoning is recorded so it can be re-examined — not so it can be ignored.
3. **Do not delete inert files.** `digest/v2/` holds real reader-facing URLs.
4. **Test generated output by running it, not by reading it.** This codebase
   has a documented history of silent failures: regex substitutions that
   no-op, Python escapes that corrupt JS strings, prompt-only fixes that look
   sufficient and aren't. Run `node --check` on modified JS. Run the real
   pipeline against fixtures for Python.
5. **Never commit API keys.** Anthropic and Recraft keys live in the editor's
   browser `localStorage` and in GitHub Actions secrets. Nowhere else.
6. **A ticket's check must be run, not just written.** `bash scripts/rot.sh
   T-00xx` before you commit it, and read the output — a check that reports the
   wrong number carries the authority of having executed and is worse than no
   check. Never weaken a check to make it pass.
7. **Say when something is unverified.** Several READMEs in this project
   asserted things with more confidence than the evidence supported, and the
   cost was real debugging time. "I haven't checked this" is a useful sentence.

8. **A matrix link is a primary source, and a link you doubt does not go in.** No Wikipedia,
   retail pages or lending copies. A news report may stand in when no primary source exists, only from
   the 91 approved publishers (`NTK_SOURCES` in `netlify/functions/news.js`), and marked as news
   (`docs/decisions.md`, 2026-11-02). Run `python3 editorial/check_links.py` after changing links;
   an agent's "verified" is a claim until the page has been fetched and read.
9. **Generated Backstory text is unverified until the editor has checked it.** It lives in
   `editorial/object-notes.json` with `verified: false`.
10. **Do not assume you have the checkout to yourself.** Another session may be on a different
    branch. Use `git worktree add /tmp/<name> origin/main` for your own work.

---

## Working with Max

Recorded from prior sessions, and worth honoring:

- **Push back when you disagree.** Sycophancy is explicitly unwanted.
- **Name cost tradeoffs plainly.** API spend is a live constraint.
- **Small ships beat comprehensive plans.** If a discussion has gone three
  turns without a concrete next step, produce something.
- **The editorial vision is stable and considered.** The four-section
  framework, the register ladder, the reader profile — these are not
  up for casual redesign.
