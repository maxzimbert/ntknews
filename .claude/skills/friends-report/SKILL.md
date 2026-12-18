---
name: friends-report
description: Report how NTK's readers behaved, from GA data in BigQuery. Use when the user says "friends report", "how's the friends test going", "day 2 / day 7 numbers", "did anyone come back", "who read what", "how many finished", or asks about readers, completion, retention or Backstory opens.
---

# Friends-test report

The questions and the events behind them are in `docs/analytics.md`. The queries are in
`scripts/friends-report/`. Run them; do not write new SQL in conversation unless the user asks
a question these three cannot answer.

## Run

Build each query, then run it with the BigQuery connector's `execute_sql_readonly`, project
`ntk-analytics-517921`. The default start date is 2027-01-03, the first day of the test.

```bash
bash scripts/friends-report/build.sh 1            # per edition: readers, finished, Backstory, alert
bash scripts/friends-report/build.sh 2            # retention within 7 days, and the anti-metric
bash scripts/friends-report/build.sh 3 20270103 2027-01-04   # per story, for one edition
```

The second argument is the start date (YYYYMMDD) and the third is the edition (YYYY-MM-DD).
For query 3, use the latest edition from query 1 unless the user names one.

## Report

Five lines at most, in this order:

1. **Completion:** of readers who started the latest edition, how many finished.
2. **Retention:** of readers who finished an edition, how many came back within 7 days. Before day 7
   of the test this number is not meaningful yet. Say so; do not report it as zero.
3. **Backstory:** how many readers opened one, and on which stories.
4. **The weakest story** by read-through, by headline. Report by story, never by position.
5. **Anti-metric:** sessions per reader per day, labelled as an anti-metric. It is never a goal. If it
   rises, say that is a warning, not a win.

Then the table from query 3 if the user asks for detail.

## Rules

- Readers are anonymous browser IDs. Never try to work out who a reader is. If the user names a
  friend, say the data cannot tell.
- Editor traffic is excluded (`traffic_type=internal`), but the editor's iPhone home-screen app is
  not marked, so visits through it count as a reader's (`docs/analytics.md`). Say this when the
  numbers are small enough for one reader to matter.
- GA exports to BigQuery once a day, so today's data is not there yet. The latest table is yesterday's.
- With fewer than five readers, give counts, not percentages.
