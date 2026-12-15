#!/usr/bin/env python3
"""
The Backstory draft at publish (T-0109, T-0114): Pulse builds each story's page into backstory-draft.json; publish ships it.

  apply  at publish (T-0114, the contract): each story ships the page the editor built and reviewed in
         Pulse. A story that changed after its page was built ships that page as last built (T-0122:
         a built Backstory is never stripped from a digest story). A story never built ships none.
         Nothing is chosen at publish.

bs_hash is written by Pulse (one implementation, in JavaScript) over the fields that decide a story's
Backstory: its text, the row the editor filed it under, and that category's record as Pulse sends it.
This script only compares the strings.

  python3 editorial/backstory_draft.py apply [--github-output "$GITHUB_OUTPUT"]

Stdlib only.
"""
import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DRAFT = ROOT / "ntk-pulse" / "data" / "backstory-draft.json"
LINEUP = ROOT / "ntk-pulse" / "data" / "lineup-publish.json"
BACKSTORY = ROOT / "digest" / "data" / "backstory.json"
PROVISIONAL = ROOT / "ntk-pulse" / "data" / "provisional-rows.json"
ORIGINS = ROOT / "editorial" / "origins.json"


def log(msg):
    print(msg, file=sys.stderr)


def load(p):
    return json.loads(Path(p).read_text())


def dump(p, d, indent=2):
    Path(p).write_text(json.dumps(d, indent=indent, ensure_ascii=False) + "\n")


# T-0144: a category with no story filed under it for this many days is archived. A topic that was in the
# news a lot tapers off; archived, it drops to the bottom of Pulse's list, dimmed, and its page still resolves.
# Filing a story under it in Pulse brings it back. This ran in build_pairings.py, which publish stopped running
# at T-0114, so from then until this nothing was archived.
EXPIRE_DAYS = 30


def archive_stale(store, today):
    """Archive each provisional category whose last story (or, with none, its creation) is EXPIRE_DAYS or more
    before today. Returns the titles archived. Merged and archived categories are left alone."""
    from datetime import date, timedelta
    cutoff = (date.fromisoformat(today) - timedelta(days=EXPIRE_DAYS)).isoformat()
    done = []
    for r in store.get("rows") or []:
        last = str(r.get("last_story") or r.get("created") or "")[:10]
        if r.get("status") == "provisional" and last and last <= cutoff:
            r["status"] = "archived"
            done.append(r.get("title") or r.get("id"))
    return done


def apply(args):
    """T-0114, the contract: each story ships the Backstory built for it in Pulse, or none. A story ships when the
    draft holds a page built to the contract (composed v2). When its bs_hash no longer matches the Lineup's, the
    story changed after the page was built, and the page ships as last built (T-0122, the editor, 2026-11-10:
    "stripping out backstory from a digest item is never ok"). Only an unbuilt story goes out with no Backstory.
    Nothing is chosen at publish.
    The draft's trend lines for rows (ship.row_indicators) go onto the rows."""
    lineup, bs = load(args.lineup), load(args.backstory)
    draft = load(args.draft) if Path(args.draft).exists() else {"stories": [], "ship": {}}
    ship = draft.get("ship") or {}
    by = {d["story_id"]: d for d in draft.get("stories", [])}
    pairs = {p["story_id"]: p for p in ship.get("todays_pairings", [])}
    out, left, behind = [], [], []
    for st in lineup.get("stories", []):
        k, d = st["key"], by.get(st["key"])
        c = (d or {}).get("composed") or {}
        if not d or c.get("v") != 2:
            left.append(f"{k}: not built")
            continue
        if not st.get("bs_hash") or d.get("bs_hash") != st["bs_hash"]:
            behind.append(k)
        p = dict(pairs.get(k) or d.get("pairing") or {})
        if not p.get("row"):
            left.append(f"{k}: no row")
            continue
        p["composed"] = {kk: v for kk, v in c.items() if kk not in ("notes", "usage", "shortlist", "model", "terms", "research_items", "problems")}
        p["line"] = c.get("here") or p.get("line") or ""
        out.append(p)
    if ship.get("provisional_rows") is not None and out:
        bs["rows"] = [r for r in bs["rows"] if r.get("stratum") != "provisional"] + ship["provisional_rows"]
    for r in bs["rows"]:
        ind = (ship.get("row_indicators") or {}).get(r["id"])
        if ind:
            r["indicator"], r["indicator_by"] = ind, "pulse"     # kept by build_backstory.py's carry()
    bs["todays_pairings"] = out
    bs["pairings_generated"] = ship.get("pairings_generated") or datetime.now(timezone.utc).isoformat(timespec="seconds")
    dump(args.backstory, bs)
    shipped_store = bool(out and ship.get("provisional_store"))
    store = ship["provisional_store"] if shipped_store else (load(args.provisional) if Path(args.provisional).exists() else None)
    gone = archive_stale(store, args.today or datetime.now(timezone.utc).date().isoformat()) if store else []
    if shipped_store or gone:
        dump(args.provisional, store)
    if gone:
        log(f"Categories archived, no story in {EXPIRE_DAYS} days: " + ", ".join(gone))
    log(f"Backstory: {len(out)} of {len(lineup.get('stories', []))} stories ship a page"
        + ("; shipped as last built, the story changed since:\n  " + "\n  ".join(behind) if behind else "")
        + ("; without one:\n  " + "\n  ".join(left) if left else ""))
    if args.github_output:
        with open(args.github_output, "a") as f:
            f.write(f"shipped={len(out)}\n")
    print(f"shipped {len(out)}")


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    a = sub.add_parser("apply")
    a.add_argument("--draft", default=str(DRAFT))
    a.add_argument("--lineup", default=str(LINEUP))
    a.add_argument("--backstory", default=str(BACKSTORY))
    a.add_argument("--provisional", default=str(PROVISIONAL))
    a.add_argument("--today", default=None, help="test hook: the publish date, YYYY-MM-DD")
    a.add_argument("--origins", default=str(ORIGINS))
    a.add_argument("--github-output")
    args = ap.parse_args()
    apply(args)


if __name__ == "__main__":
    main()
