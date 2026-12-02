#!/usr/bin/env bash
# library.sh — backs the ListLibrary tool: the library as slim rows, with
# optional search and paging. Args: query limit offset playlist view (each may
# be its literal {{placeholder}} when omitted). See list_library.py.
set -uo pipefail
DIR="${SKILL_DIR:-$(cd "$(dirname "$0")/.." && pwd)}"
D="${LINGGEN_APP_DATA:-$DIR/data}" # the one spot that names the data folder (data-root.js)
if [ "${D%/}" = "$DIR/data" ]; then LIB="$DIR/library.json"; else LIB="$D/library.json"; fi # the home account keeps it beside the skill folder
exec "${LINGGEN_PY:-python3}" "$DIR/scripts/list_library.py" "$LIB" "${1:-}" "${2:-}" "${3:-}" "${4:-}" "${5:-}"
