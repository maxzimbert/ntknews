---
id: T-0144
title: A Backstory category with no story in 30 days is archived at publish
status: BUILT
tags: [backstory, defect]
anchor: editorial/backstory_draft.py:41
---

## What

Backstory categories (the topics composed in Pulse beyond the fixed rows,
stored in `ntk-pulse/data/provisional-rows.json`) were meant to archive
after 30 days with no story filed under one. That rule lived in
`editorial/build_pairings.py`, and publish stopped running that script at
T-0114. It now runs `editorial/backstory_draft.py apply`. Measured
2026-12-14 on `origin/main`: 22 categories marked current, none archived,
the oldest with its last story on 2026-10-06. Pulse's half still worked. It
records each category's `last_story` when a story is filed, and brings an
archived category back. Only the archiving was gone. The one place the old
rule still ran was T-0010's check, through `build_pairings.py --mock`, which
is why running the checks left that file changed (fixed 2026-12-14,
`9536b6ee`).

**Built:** `backstory_draft.py apply` archives every current category whose
last story (or, with none, its creation date) is 30 days or more before the
publish date. It runs whether or not this publish carries a Backstory, and
writes the file only when it ships one or archives something. Run on copies
of 2026-12-14's data: 11 of the 22 archived, from AI to Presidential
Transitions. Not yet run on a real publish.

## Why

The editor, 2026-12-14: Backstory needs an archive "for the use case of a
story is in the news a lot but eventually tapers off." Part of a broader
cleanup of Backstory in Pulse.

Archiving only changes how things look in Pulse. Readers never saw a stale
category: each Backstory card on the app belongs to one of the day's
stories, and archived category pages still load. In Pulse an archived
category moves to the bottom of the list, dimmed, so the list shows what's
in the news now. Filing a new story under one brings it back (T-0095). That
is why 30 days was kept, not shortened. A wrong archive costs one click.

Ruled out: running `build_pairings.py` at publish again to get its expiry
back. It also reclassifies and rebuilds pairings, which T-0114 deliberately
took away from publish. The rule now lives in two places. The copy in
`build_pairings.py` runs only in T-0010's check, which tests a script
publish no longer runs. That belongs to the broader cleanup.

## Check

```sh
set -e
grep -q 'archive_stale(store' editorial/backstory_draft.py
python3 - <<'PY'
import json, subprocess, sys, tempfile, pathlib
sys.path.insert(0, 'editorial')
from backstory_draft import archive_stale, EXPIRE_DAYS
assert EXPIRE_DAYS == 30
rows = lambda: {"rows": [
    {"id": "p-old", "title": "Old", "status": "provisional", "created": "2026-09-01", "last_story": "2026-11-01"},
    {"id": "p-edge", "title": "Edge", "status": "provisional", "created": "2026-11-14"},
    {"id": "p-new", "title": "New", "status": "provisional", "created": "2026-09-01", "last_story": "2026-11-20"},
    {"id": "p-m", "title": "Merged", "status": "merged", "last_story": "2026-01-01"}]}
st = rows()
assert archive_stale(st, "2026-12-14") == ["Old", "Edge"], st
assert [r["status"] for r in st["rows"]] == ["archived", "archived", "provisional", "merged"]

# The publish step itself archives, with no Backstory shipped and nothing else changed.
d = pathlib.Path(tempfile.mkdtemp())
(d/"draft.json").write_text(json.dumps({"stories": [], "ship": {}}))
(d/"lineup.json").write_text(json.dumps({"stories": []}))
(d/"bs.json").write_text(json.dumps({"rows": [], "todays_pairings": []}))
(d/"prov.json").write_text(json.dumps(rows()))
r = subprocess.run([sys.executable, "editorial/backstory_draft.py", "apply", "--draft", str(d/"draft.json"),
    "--lineup", str(d/"lineup.json"), "--backstory", str(d/"bs.json"), "--provisional", str(d/"prov.json"),
    "--today", "2026-12-14"], capture_output=True, text=True)
assert r.returncode == 0, r.stderr[-600:]
got = {x["id"]: x["status"] for x in json.loads((d/"prov.json").read_text())["rows"]}
assert got == {"p-old": "archived", "p-edge": "archived", "p-new": "provisional", "p-m": "merged"}, got
print("T-0144 check passed")
PY
```

`manual:` after the next real publish, `ntk-pulse/data/provisional-rows.json`
on `main` has archived categories, and Pulse lists them dimmed at the bottom.
