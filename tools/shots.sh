#!/bin/sh
# sequential headless screenshots: name|query
D="$(cd "$(dirname "$0")/.." && pwd)"; cd "$D/test"
OUT="$D/tmp/shots"; mkdir -p "$OUT"
for spec in "$@"; do
  name=${spec%%|*}; q=${spec#*|}
  timeout 400 google-chrome --headless=new --disable-gpu --window-size=1600,900 --virtual-time-budget=60000 --no-sandbox --hide-scrollbars --screenshot="$OUT/$name.png" "file://$PWD/test.html$q" >/dev/null 2>&1
  echo "$name $(stat -c %s "$OUT/$name.png" 2>/dev/null)"
done
