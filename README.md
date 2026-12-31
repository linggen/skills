# Linggen Skills

> **This repository is read-only and stays at version 3.2.** Linggen 3.2.1 and earlier still install their apps from here. From 3.3, the apps come with [Linggen](https://linggen.dev) and are no longer developed here. The engine is open source at [linggen/linggen](https://github.com/linggen/linggen), with [an example app](https://github.com/linggen/linggen/tree/main/examples) to build your own from.

Skills for **[Linggen](https://linggen.dev)** — your personal AI assistant. Ready in seconds, runs locally, works with any model.

## Available Skills

| Skill | Description |
|-------|-------------|
| **[cfo](./cfo/)** | Personal CFO — a private, on-device finance analyst. Import bank/credit CSV or PDF exports for spend reports and insights. |
| **[dj](./dj/)** | Disc Jockey — describe a vibe and DJ curates the tracklist, downloads it into a tagged library, and pushes it to your phone. |
| **[pulse](./pulse/)** | GTM brain for solo founders — gathers signal from X/HN/Reddit/Bluesky, monitors mentions, drafts posts. |
| **[apple-shifu](./apple-shifu/)** | System health analyst. Scans disk, apps, caches, and system info. `--web` opens an interactive dashboard. |

## Install

### Via Linggen Agent

Skills are automatically installed when you run `ling init --global`.

### Manual (Claude Code / Codex)

1. Download this repo (or the specific skill folder you want).

2. Copy the skill into your assistant's skills directory:

- Claude Code: `~/.claude/skills/`
- Codex: `~/.codex/skills/`

## Usage

- **Apple Shifu**: `/apple-shifu` or `/apple-shifu --web` for the interactive dashboard

## Notes

- Linggen runs locally (default API URL: `http://localhost:9527`).
- To change the API URL, set `LINGGEN_API_URL` in your environment or in a workspace `.linggen/config` file.

## License

Code is Apache-2.0 (`LICENSE`). Exception: the story of Lingjing — `lingjing/story/` and the story text and original art in `lingjing/worlds/` — is © 2026 沈小满 (Shen Xiaoman), CC BY-NC-ND 4.0; see the `LICENSE.md` in each.
