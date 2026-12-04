# Claude Code Instructions

This is the Linggen skills repository — the standalone source of truth for the skills that ship with [Linggen](https://linggen.dev). Most are app skills (SKILL.md + a web UI under `scripts/` served at `/apps/<name>/`).

## Edit workflow — three synced surfaces

Edit HERE first, commit and push, then bring the other two surfaces up to that commit:

1. `skills/<name>/…` — this repo (standalone source of truth)
2. `~/.linggen/skills/<name>/…` — what the running daemon serves. Install ONLY with `scripts/install-skill.sh <name>` after pushing — never copy files by name. It installs the whole skill from `origin/main` (`--ref HEAD` for a local commit), refuses if any JS fails `node --check` or imports a name its neighbour doesn't export, never touches user state, and reloads skills when SKILL.md changed (then a NEW chat to bind). Page changes: reload the app iframe. `--check` shows drift (prunable vs untracked extras); `--dry-run` what would change.
   Prune (default; `--no-prune` skips): removes an install file only if it's gone from the ref, was once tracked under `<skill>/`, is byte-identical to a blob git held, and isn't user state — never-tracked or edited files stay.
3. `linggen/linggen-app/vendor/skills` — git submodule of this repo. After pushing here: `git pull origin main` inside the submodule, then commit the pointer bump in linggen-app.

Never edit `~/.linggen` or `vendor/skills` directly.

Never `rsync --delete` (or rm-and-copy) into `~/.linggen/skills/<name>/` — the install holds user state git never has (`config.json`, `data/`, `state/`). One such sync on 2026-09-10 wiped Pulse's config and six skills' data; copying by name blanked Lingjing twice on 2026-09-25 (a file landed without the neighbour it imports). `install-skill.sh` exists for both.

## Conventions

- **One Ling, one app** (a global constraint; the engine's `doc/product-spec.md` design principle 10): the apps are folders of one Linggen, and Ling is the same person in each, typed or spoken. A skill says what she does there and adds its tools; it never writes a second text of who she is. A new app's design says what Ling can do in it, and what she can do with it from elsewhere.
- **All data follows the account** (a global constraint; the engine's `doc/product-spec.md` design principle 9): an app's data, save and phone sync belong to one linggen.dev account. An app never decides who may see data: it reads and writes where the engine tells it for the person asking, and a sync verb that cannot say whose data it carries is not added. An app declares `data: per-account` (`tests/account-apps.mjs` lists them) once `node scripts/account-walk.mjs <a ling binary>` has walked it: a real engine on a scratch home, the app used by a second account at the Mac and by another account's phone. Run the walk again after changing where an app reads or writes, and at the release gate.
- **In an app that declares it:** where data is comes from its root module alone; a page sends every `/api/bash` command through `page-account.js` (it names the app, and runs only for the account the page was opened for); a script asks `doorIsOurs` (`mac-door.mjs`) before it tells the engine anything on loopback; a file the page is served goes under `data/`; what is the person's beside `data/` (the home account's `config.json`, `library.json`) lives in `data/` for any other account, and is named in `keep:`.
- Syntax-check JS with `node --check` before committing (install-skill.sh refuses otherwise); there is no build step — files are served as-is.
- Live-check Lingjing with ?save=test; never open the plain page in a check.
- Before committing: `./scripts/check.sh` (CI runs the same on every push) — or piecemeal, `node --test tests/*.test.mjs` at the repo root (every SKILL.md frontmatter in the engine's shape; every script parses, every `.sh` passes `bash -n`, every page's local assets exist), plus the skill's own `node --test <skill>/tests/*.test.mjs`.
- Skill JS runs in a sandboxed iframe: no `window.confirm/prompt` (silent no-ops in the app shell) — use the shared dialog helpers.
- Files written via `/api/bash` must end with a trailing newline (sentinel-strip gotcha).
- Chat panels mount through the engine's `/shared/chat-bridge.js` (`LinggenUI.mount`); sessions, models and cloud calls come from `/shared/api.js`, and `/shared/app-mode.js` drives the shell's Settings overlay. Don't copy these into a skill — keep only calls that are the skill's own in a local module (`pulse-api.js`, `memory-api.js`). App pages get `?app_mode=1`, and `&in_launcher=1` when hosted inside the unified launcher.
- Don't trust the model for mechanical invariants (ids, schema fields, timestamps) — derive them page-side at ingest.
- Tool `cmd:` template args keep their position: an omitted (or null) arg becomes its declared `default:`, else an empty quoted word `''` — so a script reads empty as "not given" and defaults it itself. Only a placeholder whose name isn't declared under `args:` survives literally (`{{max}}`); declare every placeholder.
- Never `sq()` a path containing `$HOME` — single quotes kill expansion, and the command then writes to a literal `'$HOME'` dir under the bash cwd instead of failing. Resolve the home dir once via `home()` (bash.js) and build absolute paths (this silently ate every DJ thumbnail until 2026-08-04).

## Parallel work

- One worktree per session or agent (`git worktree add ../skills-wt-<topic> origin/main`); nobody edits in the shared checkout.
- Before pushing: `git fetch` + `git rebase origin/main`, then `./scripts/check.sh`; a rejected push means rebase again — never `--force`, never copy files from an old worktree onto a new base (that silently reverted accepted work on 2026-10-21). Regenerate generated files (bundles, tables) after a rebase instead of merging them.
- Install (`scripts/install-skill.sh`) only what is pushed to origin/main — the live install is shared.
