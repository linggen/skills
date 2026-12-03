#!/bin/sh
# Runs the cases of apply-cases.json, or a timing, in the Mac's own JavaScriptCore (the same engine as a phone's).
#   jsc-apply-run.sh modules                      the lesson's modules against every case
#   jsc-apply-run.sh bundle <lingyu-rules.js>     the phone bundle against every case
#   jsc-apply-run.sh time-modules <log.jsonl>     open + a view on this log, through the modules
#   jsc-apply-run.sh time-bundle <lingyu-rules.js> <log.jsonl>
# Exit 0: all pass. Exit 3: there is no jsc on this machine (nothing was run). Else: a case failed.
JSC=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
HERE=$(cd "$(dirname "$0")" && pwd)
SKILL="$HERE/.."
[ -x "$JSC" ] || { echo "jsc not found at $JSC" >&2; exit 3; }
MODE=$1
shift
case "$MODE" in
  modules)      exec "$JSC" -m "$HERE/jsc-apply-harness.mjs" -- modules "$HERE/apply-cases.json" "$SKILL/scripts/first-meeting.json" "$SKILL/scripts/scenes.json" "$SKILL/references/ladder/en-general.json" "$SKILL"/references/*.md ;;
  bundle)       exec "$JSC" -m "$HERE/jsc-apply-harness.mjs" -- bundle "$HERE/apply-cases.json" "$1" ;;
  time-modules) exec "$JSC" -m "$HERE/jsc-apply-harness.mjs" -- time-modules "$1" "$SKILL/scripts/first-meeting.json" "$SKILL/scripts/scenes.json" "$SKILL/references/ladder/en-general.json" "$SKILL"/references/*.md ;;
  time-bundle)  exec "$JSC" -m "$HERE/jsc-apply-harness.mjs" -- time-bundle "$2" "$1" ;;
  *) echo "usage: jsc-apply-run.sh modules | bundle <rules.js> | time-modules <log> | time-bundle <rules.js> <log>" >&2; exit 2 ;;
esac
