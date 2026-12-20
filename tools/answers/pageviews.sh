#!/bin/sh
# Streams one month of Wikimedia's public pageview dump (~4 GB, not stored) and keeps English Wikipedia totals
# (articles with 20+ views) in .cache/dump/enwiki-YYYYMM.tsv for build.mjs. Takes 20-40 minutes.
# Usage: sh tools/answers/pageviews.sh 2026 11
set -e
Y=$1; M=$2; OUT="$(dirname "$0")/.cache/dump"; mkdir -p "$OUT"
curl -s -A 'BookillionAnswerBuilder/1.0 (offline answer-list builder)' "https://dumps.wikimedia.org/other/pageview_complete/monthly/$Y/$Y-$M/pageviews-$Y$M-user.bz2" | bzcat |
  LC_ALL=C awk '$1=="en.wikipedia"{ if($2!=t){ if(t!="" && s>=20) print t"\t"s; t=$2; s=0 } s+=$(NF-1) } $1>"en.wikipedia"{ exit } END{ if(s>=20) print t"\t"s }' > "$OUT/enwiki-$Y$M.tsv.part"
mv "$OUT/enwiki-$Y$M.tsv.part" "$OUT/enwiki-$Y$M.tsv"
