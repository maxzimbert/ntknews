---
id: T-0127
title: Stories assembly.py slots into the lineup keep their source URLs after the scan re-clusters
status: VERIFIED
tags: [pulse, defect]
anchor: ntk-pulse/assembly.py
---

## What

Reported by the editor 2026-11-30: every slotted story in Pulse's candidate list (Unavoidable, Money & Me, Body & Mind and so on) read "0 sources on file", including Spain's election and the Hormuz tankers, both heavily covered. Measured that day in `lineup.json`: 10 of 10 stories `assembly.py` picked matched no cluster and had no `urls`; 46 of 46 stories `lineup_promote.py` promoted had both.

The cause: a cluster's key is its representative article's ID (`cluster.py:386`). `pulse-scan` re-clusters every 20 minutes, and as a story grows a different article becomes the representative, so the key changes. The Spain story was `6129b579…` at the 06:39 assembly and `ccee2678…` (26 articles) by 15:54. Pulse falls back to the `urls` recorded with a story (T-0082, T-0105), but `assembly.py` never wrote any. `lineup_promote.py` did (line 287). Now `assembly.py` records `"urls": sorted(cluster_urls(cluster))`, using the same function. Running it against live data on 2026-11-30 gave 9 of 9 stories with URLs.

## Why

These were the edition's most important stories, chosen by slot, and every day they were orphaned within hours of assembly. The editor either added them unsourced, found sources by hand, or passed over them, and the rule is that what the machine recommends must be sourced. T-0105's label was doing its job. It was the symptom, and nobody had asked why the slotted stories kept hitting it.

Ruled out: making cluster keys stable across runs. That would be the deeper fix, but keys are used by the ledger, triage cache and digest permalinks, so changing them carries real risk. Recording URLs matches what the promoted path already does and what Pulse already reads.

Side effect, not separately verified: `lineup_promote.already_represented` checks URL overlap first, and slotted stories previously had none, so it could only match them by title. It can now catch a promotion that duplicates a slotted story. The 2026-11-30 list had two Nvidia/Huang entries, which this may have prevented.

Today's ten rows stay unsourced until the next 4-hourly `pulse` run rebuilds the lineup.

## Check

```sh
# Run the real assembly against a copy of the live data. Every slotted story
# must carry the canonical URL set of the cluster it was built from.
d=$(mktemp -d); cp ntk-pulse/*.py "$d"/; cp -R ntk-pulse/data "$d"/data
(cd "$d" && python3 assembly.py >/dev/null 2>&1) || { echo "assembly failed"; exit 1; }
python3 - "$d" <<'PY' || exit 1
import json, sys
sys.path.insert(0, sys.argv[1])
from lineup_promote import cluster_urls
d = sys.argv[1]
L = json.load(open(f"{d}/data/lineup.json"))
C = {c["key"]: c for c in json.load(open(f"{d}/data/clusters.json"))["clusters"]}
st = [s for s in L["stories"] if s.get("slot") != "promoted"]
bad = [s["title"][:50] for s in st
       if not s.get("urls") or (s["key"] in C and set(s["urls"]) != cluster_urls(C[s["key"]]))]
print(f"{len(st)} slotted, {len(bad)} without their cluster's URLs")
if not st or bad: print(bad); sys.exit(1)
PY
rm -rf "$d"
```
