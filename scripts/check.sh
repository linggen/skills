#!/usr/bin/env bash
# Every check CI runs, runnable before a push: ./scripts/check.sh
#   ./scripts/check.sh --repo          only the repo-wide tests (tests/*.test.mjs)
#   ./scripts/check.sh --skill <name>  only that skill's tests — what its release-test.json runs
# Repo-wide tests, each skill's node tests, run-*.mjs and run-*.pl runners, dj's Python tests.
# Only *.test.mjs, run-*.{mjs,pl} and test_*.py run — helpers like health/tests/preview-server.mjs never do.
# First: tools/check-clobber.mjs — the commits not yet on origin/main (CI: the pushed range) must not
# silently revert recent work (a commit from a stale base or an old worktree's files; 10-21 d36ee70a).
set -uo pipefail
cd "$(dirname "$0")/.."

# One time zone for every run, the Mac's and CI's alike: UTC. A test that hangs on the zone (a save seeded at a wall-clock
# time — lingjing/tests/day-one-place.test.mjs) then fails on the Mac as it would in CI; until 2026-12-14 the Mac ran in its
# own zone and CI sat red for weeks unseen. CHECK_TZ runs the whole check in another zone (a sweep: CHECK_TZ=Asia/Shanghai).
export TZ=${CHECK_TZ:-UTC}

# Test files run in parallel: node's default on CI (one runner per job); at most 3 at a time on a
# dev machine, where agents run several of these checks at once (2026-12-11/12: three at a time drove
# a 12-core Mac to load 80–127 and failed timing tests). CHECK_JOBS overrides either.
# The slow bot sweeps (lingjing/tests/_slow.mjs: 兽潮 nights, balance by bot) run with SLOW=1 only. CI — the run every
# push gets, and skills go out with a release batch — turns them on; the everyday run on the Mac leaves them off. Before a
# release on the Mac: SLOW=1 ./scripts/check.sh (Hanli 2026-12-15 「不然你每次测试都跑一遍」; decided 2026-12-17).
export SLOW=${SLOW:-$([ -n "${CI:-}" ] && echo 1 || echo 0)}

jobs=${CHECK_JOBS:-$([ -n "${CI:-}" ] && echo "" || echo 3)}
par=()
[ -n "$jobs" ] && par=(--test-concurrency="$jobs")

fail=0
step() {
  echo "── $*"
  if ! "$@"; then
    echo "FAILED: $*"
    fail=1
  fi
}

only="" whole=1
case "${1:-}" in
  --repo) whole=0 ;;
  --skill) [ -d "${2:-}/tests" ] || { echo "check: --skill needs a skill with a tests/ folder" >&2; exit 2; }; only="$2"; whole=0 ;;
  "") ;;
  *) echo "check: unknown argument $1 (--repo | --skill <name>)" >&2; exit 2 ;;
esac

[ "$whole" = 1 ] && step node tools/check-clobber.mjs
[ -z "$only" ] && step node --test ${par[@]+"${par[@]}"} tests/*.test.mjs
for dir in */tests; do
  skill=${dir%/tests}
  [ "$whole" = 1 ] || [ "$skill" = "$only" ] || continue
  if compgen -G "$dir/*.test.mjs" >/dev/null; then
    step node --test ${par[@]+"${par[@]}"} "$dir"/*.test.mjs
  fi
  for runner in "$dir"/run-*.mjs; do
    [ -e "$runner" ] || continue
    step node "$runner"
  done
  for runner in "$dir"/run-*.pl; do
    [ -e "$runner" ] || continue
    step perl "$runner"
  done
  if compgen -G "$dir/test_*.py" >/dev/null; then
    step python3 -m unittest discover -s "$dir"
  fi
done

[ "$fail" = 0 ] && echo "all checks passed" || echo "some checks failed"
exit "$fail"
