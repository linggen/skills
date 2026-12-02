#!/usr/bin/env bash
# install.sh — one-time DJ setup. Idempotent; runs with $SKILL_DIR set on every
# install path (ling init, WebUI Install, ling skills install, first startup).
# Binaries (yt-dlp/ffmpeg) are NOT fetched here — that's lazy on the first
# download (scripts/bin-setup.sh, called by the page) so install never blocks
# on a network pull.
set -euo pipefail

DIR="${SKILL_DIR:-$HOME/.linggen/skills/dj}"

# Seed the user's config from the shipped example — never overwrite an existing
# one (preserves their library path and bitrate).
if [ ! -f "$DIR/config.json" ] && [ -f "$DIR/config.example.json" ]; then
  cp "$DIR/config.example.json" "$DIR/config.json"
fi

# The library index the page maintains and the ListLibrary tool reads.
LIB="${LINGGEN_APP_DATA:-$DIR}/library.json" # the one spot that names the library (data-root.js)
if [ ! -f "$LIB" ]; then
  mkdir -p "$(dirname "$LIB")"
  printf '{"tracks":[],"playlists":[],"phone":{"files":[],"playlists":[]}}\n' > "$LIB"
fi

# Default music output dir (config may point elsewhere; this is the fallback).
mkdir -p "${LINGGEN_SYNC_DIR:-$HOME/Music/DJ}" # the music folder (data-root.js: LINGGEN_SYNC_DIR)

echo "dj: ready ($DIR)"
