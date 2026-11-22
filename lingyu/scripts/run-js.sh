#!/bin/bash
# run-js.sh — run a JS script under whatever runtime this machine has.
# The same search as health/scripts/run-js.sh: the bundled bun (~/.linggen/bin/bun), then bun or node
# on PATH, then the usual Homebrew and system places — the daemon's PATH is minimal when launched from
# the app, so PATH alone cannot be trusted. With none found it answers in the door's own shape: a code.
set -euo pipefail

for rt in "$HOME/.linggen/bin/bun" \
          "$(command -v bun 2>/dev/null || true)" \
          "$(command -v node 2>/dev/null || true)" \
          /opt/homebrew/bin/node /usr/local/bin/node; do
  if [ -n "$rt" ] && [ -x "$rt" ]; then
    exec "$rt" "$@"
  fi
done

echo '{"ok":false,"refused":[{"path":"","why":"no_runtime"}]}'
exit 0
