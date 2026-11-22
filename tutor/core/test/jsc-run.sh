#!/bin/sh
# Runs every case of cases.json in the Mac's own JavaScriptCore (the same engine as a phone's).
# Exit 0: all cases pass. Exit 3: there is no jsc on this machine (nothing was run). Else: a case failed.
JSC=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
HERE=$(cd "$(dirname "$0")" && pwd)
[ -x "$JSC" ] || { echo "jsc not found at $JSC" >&2; exit 3; }
exec "$JSC" -m "$HERE/jsc-harness.mjs" -- "$HERE/../cases.json"
