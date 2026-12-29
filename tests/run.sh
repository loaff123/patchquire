#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p dist
node cli.mjs >dist/star.json
node cli.mjs star.json >dist/file.json
cmp dist/star.json dist/file.json
node cli.mjs --steps >dist/steps.json
node cli.mjs --verify dist/star.json
node cli.mjs --svg dist/star.json >dist/star.svg
node tests/core.mjs
if node cli.mjs --verify tests/damaged.json >dist/negative.log 2>&1;then
  echo "Accepted damaged seam" >&2
  exit 1
fi
grep -F 'Report differs from replay' dist/negative.log
if [ "${ORACLE:-1}" = 1 ];then
  for task in oracle ranks star print;do
    python3 -B "tests/$task.py" >"dist/$task-check.json"
    cat "dist/$task-check.json"
  done
fi
if [ "${BENCH:-0}" = 1 ];then
  node --max-old-space-size=128 tests/bench.mjs >dist/bench.json
  cat dist/bench.json
fi
if [ "${BROWSER:-0}" = 1 ];then node tests/browser.mjs;fi
if [ "${SCALE:-0}" = 1 ];then python3 -B tests/scale.py;fi
