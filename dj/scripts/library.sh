#!/usr/bin/env bash
# library.sh — backs the ListLibrary tool: the library as slim rows, with
# optional search and paging. Args: query limit offset playlist view (each may
# be its literal {{placeholder}} when omitted). See list_library.py.
set -uo pipefail
DIR="${SKILL_DIR:-$(cd "$(dirname "$0")/.." && pwd)}"
LIB="${LINGGEN_APP_DATA:-$DIR}/library.json" # the one spot that names the library (data-root.js)
exec "${LINGGEN_PY:-python3}" "$DIR/scripts/list_library.py" "$LIB" "${1:-}" "${2:-}" "${3:-}" "${4:-}" "${5:-}"
