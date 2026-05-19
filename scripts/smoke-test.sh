#!/usr/bin/env bash
# Smoke test for @atc-group/figma-tool plugin install/uninstall.
set -euo pipefail

REPO=$(cd "$(dirname "$0")/.." && pwd)
FAKE_HOME=$(mktemp -d)
trap 'rm -rf "$FAKE_HOME"' EXIT

cd "$FAKE_HOME"

EXPECTED_SKILLS=(
  figma-implement
  figma-make-reports
  figma-responsive
  figma-update-component
)

echo "== init =="
out=$(HOME="$FAKE_HOME" node "$REPO/bin/figma-tool.mjs" init)
echo "$out"
[ -f "$FAKE_HOME/.claude/plugins/marketplaces/atc/.claude-plugin/plugin.json" ] || { echo "FAIL: plugin.json missing"; exit 1; }
[ -f "$FAKE_HOME/.claude/plugins/marketplaces/atc/.claude-plugin/marketplace.json" ] || { echo "FAIL: marketplace.json missing"; exit 1; }
for s in "${EXPECTED_SKILLS[@]}"; do
  [ -f "$FAKE_HOME/.claude/plugins/marketplaces/atc/skills/$s/SKILL.md" ] || { echo "FAIL: skill $s missing"; exit 1; }
done

echo "== init (second pass, all skip) =="
out=$(HOME="$FAKE_HOME" node "$REPO/bin/figma-tool.mjs" init)
echo "$out" | grep -q "0 copied, 0 updated" || { echo "FAIL: expected 0 copied / 0 updated on second init"; echo "$out"; exit 1; }

echo "== update (force overwrite) =="
out=$(HOME="$FAKE_HOME" node "$REPO/bin/figma-tool.mjs" update)
echo "$out" | grep -q "updated" || { echo "FAIL: expected 'updated' on update"; echo "$out"; exit 1; }

echo "== list =="
out=$(HOME="$FAKE_HOME" node "$REPO/bin/figma-tool.mjs" list)
[ "$(echo "$out" | wc -l | tr -d ' ')" = "${#EXPECTED_SKILLS[@]}" ] || { echo "FAIL: list returned wrong count"; echo "$out"; exit 1; }
for s in "${EXPECTED_SKILLS[@]}"; do
  echo "$out" | grep -qx "atc:$s" || { echo "FAIL: list missing atc:$s"; echo "$out"; exit 1; }
done

echo "== uninstall =="
out=$(HOME="$FAKE_HOME" node "$REPO/bin/figma-tool.mjs" uninstall --yes)
echo "$out" | grep -q "removed" || { echo "FAIL: expected 'removed' on uninstall"; echo "$out"; exit 1; }
[ ! -e "$FAKE_HOME/.claude/plugins/marketplaces/atc" ] || { echo "FAIL: plugin dir still exists after uninstall"; exit 1; }

echo "✓ smoke pass"
