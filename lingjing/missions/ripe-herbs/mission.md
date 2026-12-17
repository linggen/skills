---
name: ripe-herbs
description: Check the field hourly and offer newly ripe herbs to Yinyue.
schedule: "0 * * * *"
run-if: 'bash "$SKILL_DIR/scripts/run-js.sh" "$SKILL_DIR/scripts/ripe-herbs.mjs" --check'
enabled: true
cwd: ~/.linggen/skills/lingjing
kickoff-stop: [DONE]
kickoff:
  - Check for ripe herbs.
allowed-tools:
  - RipeHerbs
---

# Ripe herbs

Call `RipeHerbs` once. Never ask a question or call another tool. The tool
checks local quiet hours and offers facts to Yinyue; do not compose a message.
End with `DONE` on its own line.
