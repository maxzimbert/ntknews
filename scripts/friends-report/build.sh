#!/bin/bash
# Prints one report query, ready to run through the BigQuery connector.
# bash scripts/friends-report/build.sh 1|2|3 [SINCE=YYYYMMDD] [EDITION=YYYY-MM-DD]
cd "$(dirname "$0")"
q=$(ls $1-*.sql); since=${2:-20270103}; edition=${3:-}
{ cat base.sql; cat "$q"; } | grep -v '^--' | sed -e "s/{{SINCE}}/$since/" -e "s/{{EDITION}}/$edition/"
