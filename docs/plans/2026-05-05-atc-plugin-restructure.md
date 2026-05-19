# `atc` Plugin Restructure Implementation Plan (v0.4.0)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convert `@atc-group/figma-tool` from a per-project-template-copying CLI into a Claude Code **plugin** (`atc` namespace) that ships 4 skills (`figma-implement`, `figma-responsive`, `figma-make-reports`, `figma-update-component`) and 5 callable subcommands (replacing the legacy `.tools/` + `scripts/` files in user projects).

**Architecture:** The npm package gains a `plugin/` directory containing a Claude Code marketplace + plugin manifest plus 4 SKILL.md bodies. `figma-tool init` copies that directory tree into `~/.claude/plugins/marketplaces/atc/`. The 5 ex-scripts move from `templates/.tools/` + `templates/scripts/` to `src/cmds/` and become `figma-tool <subcmd>` (also reachable via `npx -y @atc-group/figma-tool <subcmd>`). Skill bodies replace every `.tools/<x>` / `scripts/<x>` invocation with the new `npx` form. The legacy `templates/` tree is deleted.

**Tech Stack:** Node 18+ ESM, plain `fs`/`path` (no new deps), Claude Code plugin spec (manifest format observed at `~/.claude/plugins/cache/claude-plugins-official/superpowers/5.0.7/.claude-plugin/plugin.json`).

**Repo:** `/Users/anhoev/core/figma-tool` — **not a git repo**. Skip commit steps; verification replaces them.

**Spec:** [/Users/anhoev/core/figma-tool/docs/specs/2026-05-04-atc-plugin-restructure.md](../specs/2026-05-04-atc-plugin-restructure.md)

---

## File Structure

| Path | Action | Responsibility |
|---|---|---|
| `plugin/.claude-plugin/marketplace.json` | Create | Marketplace manifest, lists plugin `atc` |
| `plugin/.claude-plugin/plugin.json` | Create | Plugin manifest, name `atc`, version `0.4.0` |
| `plugin/README.md` | Create | One-page user-facing intro inside the plugin tree |
| `plugin/skills/figma-implement/SKILL.md` | Create | Skill body, converted from `templates/.claude/commands/figma-implement.md` |
| `plugin/skills/figma-responsive/SKILL.md` | Create | Skill body, converted from `templates/.claude/commands/figma-responsive.md` |
| `plugin/skills/figma-make-reports/SKILL.md` | Create | Skill body, converted from `templates/.claude/commands/figma-make-reports.md` |
| `plugin/skills/figma-update-component/SKILL.md` | Create | Moved & rewritten from `templates/.claude/skills/figma-update-component/SKILL.md` |
| `src/cmds/gemini-compare.mjs` | Create | Vision diff (port of `templates/.tools/gemini-compare.sh` to Node) |
| `src/cmds/gemini-responsive.mjs` | Create | Multi-breakpoint vision diff (move of `templates/.tools/gemini-responsive.mjs`) |
| `src/cmds/convert-gradient.mjs` | Create | DEV-panel gradient repair CLI (move of `templates/.tools/convert-gradient.mjs`) |
| `src/cmds/responsive-check.mjs` | Create | Playwright capture (move of `templates/scripts/responsive-check.mjs`) |
| `src/cmds/responsive-report.mjs` | Create | Self-contained HTML + PDF report builder (move of `templates/scripts/responsive-report.mjs`) |
| `src/install-plugin.mjs` | Create | Copies `plugin/` → `~/.claude/plugins/marketplaces/atc/` |
| `src/uninstall.mjs` | Create | Removes `~/.claude/plugins/marketplaces/atc/` (with confirmation) |
| `src/migrate.mjs` | Create | Lists + per-file deletes legacy 0.2.x artifacts in cwd |
| `bin/figma-tool.mjs` | Modify (rewrite) | New router: `init / update / uninstall / migrate / doctor / list / <5 subcmds>` |
| `src/doctor.mjs` | Modify (rewrite) | Checks: plugin dir present, npx resolvable, peer deps in cwd, anti-FOUC, breakpoints |
| `src/copy.mjs` | Delete | Replaced by `install-plugin.mjs` |
| `package.json` | Modify | `version: "0.4.0"`, `files`: `["bin", "src", "plugin", ...]` (drop `templates`) |
| `CHANGELOG.md` | Modify | Add `0.4.0 (2026-05-05)` entry |
| `README.md` | Modify | Rewrite install/usage to plugin model |
| `scripts/smoke-test.sh` | Modify (rewrite) | Smoke test against fake HOME for plugin install + `figma-tool list` + `figma-tool uninstall` |
| `scripts/sync-from-figma2.sh` | Delete | Sources now live in `src/cmds/` directly |
| `templates/` | Delete (entire tree) | Legacy template-copy distribution |

---

## Task 1: Plugin manifests + plugin README

**Files:**
- Create: `plugin/.claude-plugin/marketplace.json`
- Create: `plugin/.claude-plugin/plugin.json`
- Create: `plugin/README.md`

- [ ] **Step 1: Write `plugin/.claude-plugin/marketplace.json`**

```json
{
  "$schema": "https://anthropic.com/claude-code/marketplace.schema.json",
  "name": "atc",
  "description": "ATC Group's Figma-to-code skills for Claude Code",
  "owner": {
    "name": "anhoev",
    "url": "https://github.com/anhoev"
  },
  "plugins": [
    {
      "name": "atc",
      "description": "Figma-to-code pipeline: implement, responsive, make-reports, update-component",
      "source": "./",
      "category": "design"
    }
  ]
}
```

- [ ] **Step 2: Write `plugin/.claude-plugin/plugin.json`**

```json
{
  "name": "atc",
  "description": "Figma-to-code pipeline: implement, responsive, make-reports, update-component skills for Claude Code",
  "version": "0.4.0",
  "author": {
    "name": "anhoev",
    "email": "dev@categen.com"
  },
  "homepage": "https://github.com/anhoev/figma-tool",
  "repository": "https://github.com/anhoev/figma-tool",
  "license": "MIT",
  "keywords": [
    "figma",
    "claude-code",
    "responsive",
    "playwright",
    "gemini",
    "tailwind"
  ]
}
```

- [ ] **Step 3: Write `plugin/README.md`**

```markdown
# atc — Figma-to-code skills for Claude Code

This plugin ships four skills:

- **`atc:figma-implement`** — fetch a Figma design, split components, fix gradients/fonts, render, gemini-compare, iterate.
- **`atc:figma-responsive`** — `figma-implement` plus 6-breakpoint responsive scaling and HTML+PDF reports.
- **`atc:figma-make-reports`** — regenerate the 6 screenshots + `dom-report.html` + PDF for an already-responsive screen.
- **`atc:figma-update-component`** — refresh an existing component's visuals from a Figma node while preserving handlers, hooks, and props.

The skill bodies call CLI subcommands shipped with `@atc-group/figma-tool`: `figma-tool gemini-compare`, `figma-tool gemini-responsive`, `figma-tool convert-gradient`, `figma-tool responsive-check`, `figma-tool responsive-report`.

## Install

```bash
npm i -g @atc-group/figma-tool
figma-tool init
# In Claude Code:
/plugins marketplace add ~/.claude/plugins/marketplaces/atc/
/plugins install atc
```

## Migrate from 0.2.x

```bash
cd <your-project>
figma-tool migrate    # interactive cleanup of legacy .tools/, scripts/, .claude/commands/figma-*.md
```

See [CHANGELOG](../CHANGELOG.md).
```

- [ ] **Step 4: Verify the manifests parse as valid JSON**

```bash
cd /Users/anhoev/core/figma-tool
node -e "JSON.parse(require('fs').readFileSync('plugin/.claude-plugin/marketplace.json', 'utf8'))" && echo MARKETPLACE_OK
node -e "JSON.parse(require('fs').readFileSync('plugin/.claude-plugin/plugin.json', 'utf8'))" && echo PLUGIN_OK
```

Expected output: `MARKETPLACE_OK` and `PLUGIN_OK`.

- [ ] **Step 5: Verify the plugin tree shape matches superpowers reference**

```bash
diff -q <(ls /Users/anhoev/core/figma-tool/plugin/.claude-plugin/) \
        <(ls ~/.claude/plugins/cache/claude-plugins-official/superpowers/5.0.7/.claude-plugin/) || true
```

Expected: difference is `marketplace.json` (we have it, superpowers doesn't — that's fine because superpowers is loaded by name, not via marketplace; our plugin uses marketplace pattern). `plugin.json` should appear in both.

---

## Task 2: Convert `figma-implement` slash command → skill

**Files:**
- Read (don't modify): `templates/.claude/commands/figma-implement.md` (source)
- Create: `plugin/skills/figma-implement/SKILL.md`

- [ ] **Step 1: Read the source file in full**

```bash
cat /Users/anhoev/core/figma-tool/templates/.claude/commands/figma-implement.md
```

Note: this command is ~7.4 KB. Read top to bottom; the body content (Phases 0–7) carries over verbatim except for the script invocations enumerated in Step 3.

- [ ] **Step 2: Replace the slash-command frontmatter with skill frontmatter**

Slash-command frontmatter (current, near the top of the file) looks like:

```yaml
---
description: Implement a Figma design end-to-end — fetch, split components, fix assets/fonts/gradients, compare via Gemini, iterate
argument-hint: <figma-url>
allowed-tools: Bash, Read, Write, Edit, Glob, Grep, mcp__plugin_figma_figma__get_design_context, ...
---
```

Replace it with skill frontmatter (skills only need `name` + `description`; trigger phrasing matters because Claude Code matches on `description`):

```yaml
---
name: figma-implement
description: Use when the user provides a Figma URL and asks Claude to implement / build / generate the design as React + Tailwind code. Triggers on phrases like "implement this Figma", "build this design", "generate code from Figma", or any greenfield Figma-to-code request. For refreshing an existing component instead of building from scratch, use figma-update-component. For responsive support across 6 breakpoints, use figma-responsive.
---
```

- [ ] **Step 3: Rewrite every script invocation in the body**

Apply the following exact substitutions throughout the body (use `Edit` with `replace_all: true` per pair):

| Find | Replace |
|---|---|
| `node .tools/convert-gradient.mjs` | `npx -y @atc-group/figma-tool convert-gradient` |
| `bash .tools/gemini-compare.sh` | `npx -y @atc-group/figma-tool gemini-compare` |
| `.tools/gemini-compare.sh` | `npx -y @atc-group/figma-tool gemini-compare` |
| `node .tools/gemini-responsive.mjs` | `npx -y @atc-group/figma-tool gemini-responsive` |
| `node scripts/responsive-check.mjs` | `npx -y @atc-group/figma-tool responsive-check` |
| `node scripts/responsive-report.mjs` | `npx -y @atc-group/figma-tool responsive-report` |

After substitution, also remove any sentence in the prose that says **"installed by `figma-tool init`"** referring to script files — those scripts no longer get copied. Specifically:
- Drop sentences like *"Skip if `.tools/gemini-responsive.mjs` already exists (installed by `figma-tool init` — use it as-is). Only create when absent."* — replace the whole 2-paragraph "create the script when absent" pattern with: *"Run `figma-tool gemini-responsive` (shipped with `@atc-group/figma-tool`)."*

- [ ] **Step 4: Save the rewritten body to the new path**

Write the result to `plugin/skills/figma-implement/SKILL.md`.

- [ ] **Step 5: Verify the new file is well-formed**

```bash
cd /Users/anhoev/core/figma-tool
head -5 plugin/skills/figma-implement/SKILL.md
grep -c "^---$" plugin/skills/figma-implement/SKILL.md
grep -E "\.tools/|node scripts/|bash .tools" plugin/skills/figma-implement/SKILL.md && echo FAIL || echo NO_LEGACY_PATHS
```

Expected:
- `head -5` shows `---` then `name: figma-implement` then the description line then `---` then a blank/heading line.
- `grep -c "^---$"` outputs `2` (open + close fence — exactly one frontmatter block).
- The legacy-path grep prints `NO_LEGACY_PATHS` (no matches found).

---

## Task 3: Convert `figma-responsive` slash command → skill

**Files:**
- Read (don't modify): `templates/.claude/commands/figma-responsive.md` (source — 10.5 KB)
- Create: `plugin/skills/figma-responsive/SKILL.md`

- [ ] **Step 1: Read the source file in full**

```bash
cat /Users/anhoev/core/figma-tool/templates/.claude/commands/figma-responsive.md
```

- [ ] **Step 2: Replace frontmatter with skill frontmatter**

Use exactly:

```yaml
---
name: figma-responsive
description: Use when the user provides a Figma URL and wants the implementation to support multiple viewport widths — phrases like "responsive Figma implementation", "implement this Figma with 6 breakpoints", "Figma with HTML and PDF reports", "responsive design from Figma". This skill chains the figma-implement workflow then adds Phases 8–12 for breakpoint scaling and report generation. For single-viewport implementation use figma-implement.
---
```

- [ ] **Step 3: Apply the same script-path substitutions as Task 2 Step 3**

Identical find/replace table — use `Edit` with `replace_all: true` for each pair on the body before saving.

- [ ] **Step 4: Update the cross-reference to `/figma-implement`**

The body says things like *"This runs `/figma-implement` Phases 0–7 first..."*. Update those cross-references to match the new skill names: replace `/figma-implement` with `figma-implement` (drop the leading slash) wherever it appears, since `/figma-implement` no longer exists as a slash command. Also update *"Follow `.claude/commands/figma-implement.md` verbatim"* → *"Follow the figma-implement skill verbatim"*.

- [ ] **Step 5: Save and verify**

Write to `plugin/skills/figma-responsive/SKILL.md`. Then:

```bash
cd /Users/anhoev/core/figma-tool
head -5 plugin/skills/figma-responsive/SKILL.md
grep -c "^---$" plugin/skills/figma-responsive/SKILL.md      # expect 2
grep -E "\.tools/|node scripts/|bash .tools|/figma-implement|figma-implement\.md" plugin/skills/figma-responsive/SKILL.md && echo FAIL || echo CLEAN
```

Expected: frontmatter present, exactly one frontmatter block, no legacy paths or stale cross-references.

---

## Task 4: Convert `figma-make-reports` slash command → skill

**Files:**
- Read (don't modify): `templates/.claude/commands/figma-make-reports.md` (source — 2.4 KB, smallest of the three)
- Create: `plugin/skills/figma-make-reports/SKILL.md`

- [ ] **Step 1: Read the source file**

```bash
cat /Users/anhoev/core/figma-tool/templates/.claude/commands/figma-make-reports.md
```

- [ ] **Step 2: Replace frontmatter with skill frontmatter**

Use exactly:

```yaml
---
name: figma-make-reports
description: Use when the user wants to regenerate the 6 responsive screenshots, dom-report.html, and PDF for a screen that has already been processed by figma-responsive — i.e. when only the report artifacts need refreshing, not the implementation. Triggers on phrases like "regenerate the responsive reports", "refresh dom-report", "rebuild the PDF for slug X". Skips the figma-implement and figma-responsive Phases 0–10.
---
```

- [ ] **Step 3: Apply the script-path substitutions from Task 2 Step 3**

- [ ] **Step 4: Save and verify**

Write to `plugin/skills/figma-make-reports/SKILL.md`. Then:

```bash
cd /Users/anhoev/core/figma-tool
head -5 plugin/skills/figma-make-reports/SKILL.md
grep -c "^---$" plugin/skills/figma-make-reports/SKILL.md
grep -E "\.tools/|node scripts/|bash .tools" plugin/skills/figma-make-reports/SKILL.md && echo FAIL || echo CLEAN
```

Expected: same checks pass.

---

## Task 5: Move `figma-update-component` skill into the plugin tree

**Files:**
- Read: `templates/.claude/skills/figma-update-component/SKILL.md` (already exists, was created in 0.3.0 prep)
- Create: `plugin/skills/figma-update-component/SKILL.md`

- [ ] **Step 1: Read the source**

```bash
cat /Users/anhoev/core/figma-tool/templates/.claude/skills/figma-update-component/SKILL.md
```

- [ ] **Step 2: Copy to the new location with the same frontmatter**

The frontmatter is already in skill format. Don't change `name` or `description` — Claude Code's plugin namespace will surface it as `atc:figma-update-component` automatically.

- [ ] **Step 3: Apply script-path substitutions**

The 0.3.0 body refers to `bash .tools/gemini-compare.sh` and assumes `.tools/` is installed in the user project. Apply the same find/replace table from Task 2 Step 3.

Specifically, replace the entire bash block under "**h. Gemini diff.**":

```bash
SCREEN_SLUG=<slug>/update bash .tools/gemini-compare.sh \
  review/<slug>/update/figma-design.png \
  review/<slug>/update/after-<Name>.png \
  review/<slug>/update/gemini-response-<Name>.json
```

with:

```bash
SCREEN_SLUG=<slug>/update npx -y @atc-group/figma-tool gemini-compare \
  review/<slug>/update/figma-design.png \
  review/<slug>/update/after-<Name>.png \
  review/<slug>/update/gemini-response-<Name>.json
```

Also update the **Prerequisites** section: drop `.tools/gemini-compare.sh` from the list and replace with *"`@atc-group/figma-tool` installed globally (`npm i -g @atc-group/figma-tool`) so `npx` calls resolve fast"*.

- [ ] **Step 4: Save and verify**

Write to `plugin/skills/figma-update-component/SKILL.md`. Then:

```bash
cd /Users/anhoev/core/figma-tool
head -5 plugin/skills/figma-update-component/SKILL.md
grep -c "^---$" plugin/skills/figma-update-component/SKILL.md
grep -E "\.tools/|bash .tools" plugin/skills/figma-update-component/SKILL.md && echo FAIL || echo CLEAN
ls plugin/skills/   # expect 4 directories
```

Expected: frontmatter intact, no legacy paths, `ls` shows `figma-implement figma-make-reports figma-responsive figma-update-component`.

---

## Task 6: Move scripts to `src/cmds/` and port the bash one to Node

**Files:**
- Read (don't modify): `templates/.tools/gemini-compare.sh`, `templates/.tools/gemini-responsive.mjs`, `templates/.tools/convert-gradient.mjs`, `templates/scripts/responsive-check.mjs`, `templates/scripts/responsive-report.mjs`
- Create: `src/cmds/gemini-compare.mjs`, `src/cmds/gemini-responsive.mjs`, `src/cmds/convert-gradient.mjs`, `src/cmds/responsive-check.mjs`, `src/cmds/responsive-report.mjs`

- [ ] **Step 1: `mkdir -p src/cmds`**

```bash
mkdir -p /Users/anhoev/core/figma-tool/src/cmds
```

- [ ] **Step 2: Move the three pure-Node scripts verbatim**

The files `gemini-responsive.mjs`, `convert-gradient.mjs`, `responsive-check.mjs`, and `responsive-report.mjs` are already Node ESM modules. Move them with `cp` (don't delete the originals yet — Task 11 cleans up `templates/`):

```bash
cp /Users/anhoev/core/figma-tool/templates/.tools/gemini-responsive.mjs   /Users/anhoev/core/figma-tool/src/cmds/gemini-responsive.mjs
cp /Users/anhoev/core/figma-tool/templates/.tools/convert-gradient.mjs    /Users/anhoev/core/figma-tool/src/cmds/convert-gradient.mjs
cp /Users/anhoev/core/figma-tool/templates/scripts/responsive-check.mjs   /Users/anhoev/core/figma-tool/src/cmds/responsive-check.mjs
cp /Users/anhoev/core/figma-tool/templates/scripts/responsive-report.mjs  /Users/anhoev/core/figma-tool/src/cmds/responsive-report.mjs
```

These scripts use `process.cwd()` for output paths, which is correct — when invoked via `npx` or `figma-tool <cmd>` from the user's project root, they continue to write to `review/<slug>/...` in that root.

- [ ] **Step 3: Verify each moved file still parses**

```bash
cd /Users/anhoev/core/figma-tool
node --check src/cmds/gemini-responsive.mjs && echo OK_GR
node --check src/cmds/convert-gradient.mjs && echo OK_CG
node --check src/cmds/responsive-check.mjs && echo OK_RC
node --check src/cmds/responsive-report.mjs && echo OK_RR
```

Expected: 4 lines `OK_*`.

- [ ] **Step 4: Port `gemini-compare.sh` to `src/cmds/gemini-compare.mjs`**

Read the source first:

```bash
cat /Users/anhoev/core/figma-tool/templates/.tools/gemini-compare.sh
```

Then write `src/cmds/gemini-compare.mjs` with this exact content:

```javascript
#!/usr/bin/env node
// gemini-compare — vision diff between a Figma design PNG and an implementation PNG.
// Reads GEMINI_API_KEY (or .env.local / .env in cwd). Writes JSON response to <out-json>.
// Usage: gemini-compare <figma.png> <impl.png> <out.json>
import fs from 'node:fs';
import path from 'node:path';

function loadEnvFile(p) {
  if (!fs.existsSync(p)) return;
  for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}

for (const name of ['.env.local', '.env']) {
  if (process.env.GEMINI_API_KEY) break;
  loadEnvFile(path.join(process.cwd(), name));
}

if (!process.env.GEMINI_API_KEY) {
  console.error('error: GEMINI_API_KEY not set');
  console.error('add to .env.local or .env in project root:');
  console.error('  echo "GEMINI_API_KEY=<your-key>" >> .env');
  console.error('(or export it inline:  export GEMINI_API_KEY=<your-key>)');
  process.exit(1);
}

const API_KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL ?? 'gemini-3.1-pro-preview';

const [figmaImg, implImg, outJson] = process.argv.slice(2);
if (!figmaImg || !implImg || !outJson) {
  console.error('usage: gemini-compare <figma.png> <impl.png> <out.json>');
  process.exit(1);
}

for (const p of [figmaImg, implImg]) {
  if (!fs.existsSync(p)) { console.error(`error: file not found: ${p}`); process.exit(1); }
}

const promptText = `You are reviewing two screenshots that should match pixel-for-pixel.
The first image is the Figma design (source of truth).
The second image is the current React implementation.
Report layout / color / typography / shadow / micro-detail deltas in priority order, then give a parity rating from 0 to 100. End the response with: PARITY: <number>`;

const body = {
  contents: [{
    parts: [
      { text: promptText },
      { inline_data: { mime_type: 'image/png', data: fs.readFileSync(figmaImg).toString('base64') } },
      { inline_data: { mime_type: 'image/png', data: fs.readFileSync(implImg).toString('base64') } },
    ],
  }],
};

const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${API_KEY}`;
const res = await fetch(url, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

const text = await res.text();
fs.mkdirSync(path.dirname(path.resolve(outJson)), { recursive: true });
fs.writeFileSync(outJson, text);

if (!res.ok) {
  console.error(`gemini-compare: HTTP ${res.status}`);
  console.error(text.slice(0, 500));
  process.exit(2);
}

console.log(`gemini-compare → ${outJson}`);
```

- [ ] **Step 5: Verify the port parses**

```bash
node --check /Users/anhoev/core/figma-tool/src/cmds/gemini-compare.mjs && echo OK_GC
```

Expected: `OK_GC`.

- [ ] **Step 6: Smoke-call the port (skip if no `GEMINI_API_KEY`)**

```bash
cd /Users/anhoev/IdeaProjects/figma-2
[ -n "${GEMINI_API_KEY:-}" ] || source .env 2>/dev/null || source .env.local 2>/dev/null
[ -f review/figma-design.png ] && [ -f review/impl_screenshot.png ] || { echo "no test images, skipping"; exit 0; }
node /Users/anhoev/core/figma-tool/src/cmds/gemini-compare.mjs \
  review/figma-design.png review/impl_screenshot.png /tmp/gc-test.json
```

Expected: prints `gemini-compare → /tmp/gc-test.json`. If no API key or no test images, skip — Task 12 (manual verification) covers the real run.

---

## Task 7: Implement `src/install-plugin.mjs`, `src/uninstall.mjs`, `src/migrate.mjs`

**Files:**
- Create: `src/install-plugin.mjs`
- Create: `src/uninstall.mjs`
- Create: `src/migrate.mjs`

- [ ] **Step 1: Write `src/install-plugin.mjs`**

```javascript
// Copy plugin/ → ~/.claude/plugins/marketplaces/atc/.
// Returns { installedAt, copied: number, updated: number }.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const PLUGIN_INSTALL_DIR = path.join(os.homedir(), '.claude/plugins/marketplaces/atc');

function walk(dir, rel = '') {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, ent.name);
    const sub = rel ? path.join(rel, ent.name) : ent.name;
    if (ent.isDirectory()) out.push(...walk(abs, sub));
    else out.push(sub);
  }
  return out;
}

export function installPlugin(pluginSrcDir, { force = false } = {}) {
  if (!fs.existsSync(pluginSrcDir)) throw new Error(`plugin source missing: ${pluginSrcDir}`);
  fs.mkdirSync(PLUGIN_INSTALL_DIR, { recursive: true });

  let copied = 0;
  let updated = 0;
  for (const rel of walk(pluginSrcDir)) {
    const src = path.join(pluginSrcDir, rel);
    const dst = path.join(PLUGIN_INSTALL_DIR, rel);
    const exists = fs.existsSync(dst);
    if (exists && !force) continue;
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
    fs.chmodSync(dst, fs.statSync(src).mode);
    if (exists) updated++;
    else copied++;
  }
  return { installedAt: PLUGIN_INSTALL_DIR, copied, updated };
}

export { PLUGIN_INSTALL_DIR };
```

- [ ] **Step 2: Write `src/uninstall.mjs`**

```javascript
// Remove ~/.claude/plugins/marketplaces/atc/ entirely. Caller is responsible for confirmation.
import fs from 'node:fs';
import { PLUGIN_INSTALL_DIR } from './install-plugin.mjs';

export function uninstallPlugin() {
  if (!fs.existsSync(PLUGIN_INSTALL_DIR)) {
    return { removed: false, reason: 'not installed' };
  }
  fs.rmSync(PLUGIN_INSTALL_DIR, { recursive: true, force: true });
  return { removed: true, path: PLUGIN_INSTALL_DIR };
}
```

- [ ] **Step 3: Write `src/migrate.mjs`**

```javascript
// Detect legacy 0.2.x / 0.3.0-prep artifacts in a target project and offer to delete them.
// Returns { detected: [...], deleted: [...], skipped: [...] }.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

const LEGACY_PATHS = [
  '.claude/commands/figma-implement.md',
  '.claude/commands/figma-responsive.md',
  '.claude/commands/figma-make-reports.md',
  '.claude/skills/figma-update-component',
  '.tools/gemini-compare.sh',
  '.tools/gemini-responsive.mjs',
  '.tools/convert-gradient.mjs',
  'scripts/responsive-check.mjs',
  'scripts/responsive-report.mjs',
];

export async function migrate(target, { yes = false } = {}) {
  const detected = LEGACY_PATHS
    .map((rel) => path.join(target, rel))
    .filter((p) => fs.existsSync(p));

  if (!detected.length) {
    return { detected: [], deleted: [], skipped: [] };
  }

  console.log(`Found ${detected.length} legacy file(s) under ${target}:`);
  for (const p of detected) console.log(`  ${path.relative(target, p)}`);

  const deleted = [];
  const skipped = [];
  const rl = yes ? null : readline.createInterface({ input, output });
  try {
    for (const p of detected) {
      const rel = path.relative(target, p);
      const ans = yes ? 'y' : (await rl.question(`Delete ${rel}? [y/N] `)).trim().toLowerCase();
      if (ans === 'y' || ans === 'yes') {
        fs.rmSync(p, { recursive: true, force: true });
        deleted.push(rel);
      } else {
        skipped.push(rel);
      }
    }
  } finally {
    if (rl) rl.close();
  }
  return { detected: detected.map((p) => path.relative(target, p)), deleted, skipped };
}
```

- [ ] **Step 4: Verify all three parse**

```bash
cd /Users/anhoev/core/figma-tool
node --check src/install-plugin.mjs && echo OK_INSTALL
node --check src/uninstall.mjs && echo OK_UNINSTALL
node --check src/migrate.mjs && echo OK_MIGRATE
```

Expected: 3 lines `OK_*`.

- [ ] **Step 5: Smoke-test install + uninstall in a fake HOME**

```bash
FAKE_HOME=$(mktemp -d)
cd /Users/anhoev/core/figma-tool
HOME="$FAKE_HOME" node -e "
  import('./src/install-plugin.mjs').then(async (m) => {
    const r = m.installPlugin('plugin');
    console.log('install:', r);
    const u = await import('./src/uninstall.mjs').then((x) => x.uninstallPlugin());
    console.log('uninstall:', u);
  });
"
rm -rf "$FAKE_HOME"
```

Expected: `install:` line shows `installedAt: '<FAKE_HOME>/.claude/plugins/marketplaces/atc'` and `copied > 0`. `uninstall:` line shows `removed: true`.

---

## Task 8: Rewrite `bin/figma-tool.mjs` (CLI router)

**Files:**
- Modify (rewrite): `bin/figma-tool.mjs`

- [ ] **Step 1: Replace the entire file with the new router**

Replace the contents of `bin/figma-tool.mjs` with:

```javascript
#!/usr/bin/env node
// figma-tool CLI — Claude Code plugin installer + ex-script subcommands.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { installPlugin, PLUGIN_INSTALL_DIR } from '../src/install-plugin.mjs';
import { uninstallPlugin } from '../src/uninstall.mjs';
import { migrate } from '../src/migrate.mjs';
import { doctor } from '../src/doctor.mjs';

const __filename = fileURLToPath(import.meta.url);
const PKG_ROOT = path.resolve(path.dirname(__filename), '..');
const PLUGIN_SRC = path.join(PKG_ROOT, 'plugin');
const CMDS_DIR = path.join(PKG_ROOT, 'src/cmds');

const SUBCOMMANDS = {
  'gemini-compare':     'gemini-compare.mjs',
  'gemini-responsive':  'gemini-responsive.mjs',
  'convert-gradient':   'convert-gradient.mjs',
  'responsive-check':   'responsive-check.mjs',
  'responsive-report':  'responsive-report.mjs',
};

function usage() {
  console.log(`figma-tool — install the atc Claude Code plugin and run its scripts

Plugin install:
  figma-tool init                   install plugin to ~/.claude/plugins/marketplaces/atc/ (skip if exists)
  figma-tool update                 force-overwrite the installed plugin
  figma-tool uninstall              remove the installed plugin (asks for confirmation)
  figma-tool list                   print the installed plugin's skill names
  figma-tool doctor [--target <d>]  verify plugin install + project peer deps + breakpoints

Per-project migration:
  figma-tool migrate [--target <d>] [--yes]
                                    delete legacy 0.2.x files (.tools/, scripts/, .claude/commands/figma-*.md, .claude/skills/figma-update-component/)

Ex-script subcommands (run from a project root):
  figma-tool gemini-compare <figma.png> <impl.png> <out.json>
  figma-tool gemini-responsive <out.json> [<figma-design-path>]
  figma-tool convert-gradient [args…]
  figma-tool responsive-check
  figma-tool responsive-report

Activation in Claude Code (one-time after init):
  /plugins marketplace add ~/.claude/plugins/marketplaces/atc/
  /plugins install atc
`);
}

function parseArgs(argv) {
  const out = { _: [], flags: {} };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--target')      out.flags.target = argv[++i];
    else if (a === '--force')  out.flags.force = true;
    else if (a === '--yes' || a === '-y')   out.flags.yes = true;
    else if (a === '-h' || a === '--help')  out.flags.help = true;
    else out._.push(a);
  }
  return out;
}

async function confirm(question) {
  const rl = readline.createInterface({ input, output });
  try {
    const ans = (await rl.question(`${question} [y/N] `)).trim().toLowerCase();
    return ans === 'y' || ans === 'yes';
  } finally { rl.close(); }
}

const { _, flags } = parseArgs(process.argv.slice(2));
const cmd = _[0];

if (flags.help || !cmd) { usage(); process.exit(cmd ? 0 : 1); }

if (cmd === 'init' || cmd === 'update') {
  const force = cmd === 'update' ? true : Boolean(flags.force);
  console.log(`figma-tool ${cmd} → ${PLUGIN_INSTALL_DIR}${force ? ' (force)' : ''}`);
  try {
    const r = installPlugin(PLUGIN_SRC, { force });
    console.log(`  ${r.copied} copied, ${r.updated} updated`);
    console.log(`\nNext steps in Claude Code:`);
    console.log(`  /plugins marketplace add ${PLUGIN_INSTALL_DIR}/`);
    console.log(`  /plugins install atc`);
    process.exit(0);
  } catch (err) {
    console.error(`error: ${err.message}`);
    process.exit(2);
  }
}

if (cmd === 'uninstall') {
  if (!flags.yes && !(await confirm(`Remove ${PLUGIN_INSTALL_DIR}?`))) {
    console.log('aborted'); process.exit(0);
  }
  const r = uninstallPlugin();
  console.log(r.removed ? `removed ${r.path}` : `nothing to remove (${r.reason})`);
  process.exit(0);
}

if (cmd === 'migrate') {
  const target = path.resolve(flags.target ?? process.cwd());
  console.log(`figma-tool migrate → ${target}`);
  const r = await migrate(target, { yes: Boolean(flags.yes) });
  if (!r.detected.length) console.log('no legacy files found');
  else console.log(`\n${r.deleted.length} deleted, ${r.skipped.length} skipped`);
  process.exit(0);
}

if (cmd === 'doctor') {
  const target = path.resolve(flags.target ?? process.cwd());
  console.log(`figma-tool doctor → plugin@${PLUGIN_INSTALL_DIR}, project@${target}\n`);
  process.exit(doctor(target));
}

if (cmd === 'list') {
  // Print skill names from the *installed* plugin if available, else from the bundled source.
  const fs = await import('node:fs');
  const root = fs.existsSync(PLUGIN_INSTALL_DIR) ? PLUGIN_INSTALL_DIR : PLUGIN_SRC;
  const skillsDir = path.join(root, 'skills');
  if (!fs.existsSync(skillsDir)) { console.error('no skills/ dir found'); process.exit(1); }
  for (const name of fs.readdirSync(skillsDir).sort()) console.log(`atc:${name}`);
  process.exit(0);
}

if (SUBCOMMANDS[cmd]) {
  const target = path.join(CMDS_DIR, SUBCOMMANDS[cmd]);
  // Hand off remaining argv. The subcommand reads from process.argv just like a standalone Node script.
  process.argv = [process.argv[0], target, ..._.slice(1)];
  await import(pathToFileURL(target).href);
  process.exit(0);
}

console.error(`unknown command: ${cmd}`);
usage();
process.exit(1);
```

- [ ] **Step 2: Verify the new bin parses**

```bash
node --check /Users/anhoev/core/figma-tool/bin/figma-tool.mjs && echo OK
```

Expected: `OK`.

- [ ] **Step 3: Verify `--help` prints the new banner**

```bash
node /Users/anhoev/core/figma-tool/bin/figma-tool.mjs --help | head -10
```

Expected: includes `figma-tool init` and `Plugin install:` headings.

- [ ] **Step 4: Verify `init` populates the plugin dir**

```bash
FAKE_HOME=$(mktemp -d)
HOME="$FAKE_HOME" node /Users/anhoev/core/figma-tool/bin/figma-tool.mjs init
ls "$FAKE_HOME/.claude/plugins/marketplaces/atc/.claude-plugin/plugin.json"
ls "$FAKE_HOME/.claude/plugins/marketplaces/atc/skills/" | wc -l
rm -rf "$FAKE_HOME"
```

Expected: file exists, 4 skills.

- [ ] **Step 5: Verify `list` shows the 4 skills**

```bash
node /Users/anhoev/core/figma-tool/bin/figma-tool.mjs list
```

Expected: prints `atc:figma-implement`, `atc:figma-make-reports`, `atc:figma-responsive`, `atc:figma-update-component` (alphabetical).

- [ ] **Step 6: Verify a subcommand still resolves**

```bash
node /Users/anhoev/core/figma-tool/bin/figma-tool.mjs convert-gradient --help 2>&1 | head -3
```

Expected: prints the convert-gradient script's own help/usage (it inherits whatever the script does when called with `--help`). The point is the bin successfully imported the cmd file.

---

## Task 9: Rewrite `src/doctor.mjs`

**Files:**
- Modify (rewrite): `src/doctor.mjs`

- [ ] **Step 1: Replace the file**

```javascript
// Read-only diagnostic. Verifies plugin install + project peer deps + responsive infra.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { PLUGIN_INSTALL_DIR } from './install-plugin.mjs';

const REQUIRED_DEPS = ['playwright', 'gradient-parser'];
const REQUIRED_BREAKPOINTS = ['xs', 'sm', 'base', 'md', 'lg', 'xl'];
const EXPECTED_SKILLS = ['figma-implement', 'figma-responsive', 'figma-make-reports', 'figma-update-component'];

function pass(label)        { return { ok: true,  label }; }
function fail(label, hint)  { return { ok: false, label, hint }; }
function warn(label, hint)  { return { ok: null,  label, hint }; }

function readJson(p) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } }

function checkPluginInstall() {
  const checks = [];
  const manifest = path.join(PLUGIN_INSTALL_DIR, '.claude-plugin/plugin.json');
  checks.push(fs.existsSync(manifest)
    ? pass(`plugin manifest @ ${manifest}`)
    : fail('plugin manifest missing', 'run `figma-tool init`'));
  const skillsDir = path.join(PLUGIN_INSTALL_DIR, 'skills');
  for (const s of EXPECTED_SKILLS) {
    const p = path.join(skillsDir, s, 'SKILL.md');
    checks.push(fs.existsSync(p)
      ? pass(`skill ${s}`)
      : fail(`skill ${s} missing`, 'run `figma-tool update`'));
  }
  return checks;
}

function checkPeerDeps(target) {
  const pkg = readJson(path.join(target, 'package.json'));
  if (!pkg) return [warn('package.json not readable in cwd', 'no project peer-dep checks ran')];
  const all = { ...pkg.dependencies, ...pkg.devDependencies };
  return REQUIRED_DEPS.map((dep) =>
    all[dep] ? pass(`peer dep ${dep}@${all[dep]}`)
             : fail(`peer dep ${dep} missing`, `npm i -D ${dep}`));
}

function checkAntiFouc(target) {
  const p = path.join(target, 'index.html');
  if (!fs.existsSync(p)) return warn('index.html not in cwd', 'project peer-dep check skipped');
  const html = fs.readFileSync(p, 'utf8');
  return /--scale/.test(html) && /window\.innerWidth/.test(html) && /\/\s*1024/.test(html)
    ? pass('index.html anti-FOUC script')
    : fail('index.html anti-FOUC script missing', 'see figma-responsive skill Phase 8.3');
}

function checkHook(target) {
  const p = path.join(target, 'src/hooks/useViewportScale.ts');
  return fs.existsSync(p) ? pass('useViewportScale hook') : warn('useViewportScale hook missing', 'see figma-responsive skill Phase 8.2');
}

function checkBreakpoints(target) {
  const p = path.join(target, 'src/index.css');
  if (!fs.existsSync(p)) return [warn('src/index.css not in cwd', 'breakpoint check skipped')];
  const css = fs.readFileSync(p, 'utf8');
  return REQUIRED_BREAKPOINTS.map((bp) =>
    new RegExp(`--breakpoint-${bp}\\s*:`).test(css)
      ? pass(`@theme breakpoint --breakpoint-${bp}`)
      : fail(`@theme breakpoint --breakpoint-${bp} missing`, 'see figma-responsive skill Phase 8.1'));
}

function checkGeminiKey() {
  return process.env.GEMINI_API_KEY
    ? pass('GEMINI_API_KEY set')
    : warn('GEMINI_API_KEY not set', 'required by gemini-compare/gemini-responsive — get a key at https://aistudio.google.com/app/apikey');
}

function checkChromium() {
  const cache = path.join(os.homedir(), 'Library/Caches/ms-playwright');
  if (!fs.existsSync(cache)) return warn('Playwright chromium not found', 'npx playwright install chromium  (macOS path)');
  const dirs = fs.readdirSync(cache).filter((n) => n.startsWith('chromium'));
  return dirs.length ? pass(`Playwright chromium (${dirs[0]})`) : warn('Playwright chromium not found', 'npx playwright install chromium');
}

export function doctor(target) {
  if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) {
    console.error(`target is not a directory: ${target}`);
    return 2;
  }
  const checks = [
    ...checkPluginInstall(),
    ...checkPeerDeps(target),
    checkAntiFouc(target),
    checkHook(target),
    ...checkBreakpoints(target),
    checkGeminiKey(),
    checkChromium(),
  ];
  let failed = 0, soft = 0;
  for (const c of checks) {
    const icon = c.ok === true ? '✓' : c.ok === false ? '✗' : '~';
    console.log(`  ${icon} ${c.label}`);
    if (c.ok === false) { failed++; console.log(`      → ${c.hint}`); }
    else if (c.ok === null) { soft++; console.log(`      → ${c.hint}`); }
  }
  const total = checks.length;
  const passed = total - failed - soft;
  console.log(`\n${passed}/${total} passed${failed ? `, ${failed} failing` : ''}${soft ? `, ${soft} soft-warn` : ''}.`);
  return failed ? 1 : 0;
}
```

- [ ] **Step 2: Verify it parses**

```bash
node --check /Users/anhoev/core/figma-tool/src/doctor.mjs && echo OK
```

- [ ] **Step 3: Run doctor against figma-2 with the plugin installed**

```bash
node /Users/anhoev/core/figma-tool/bin/figma-tool.mjs init
node /Users/anhoev/core/figma-tool/bin/figma-tool.mjs doctor --target /Users/anhoev/IdeaProjects/figma-2 2>&1 | head -25
```

Expected: at least 4 `✓ skill ...` lines, plus the existing `✓ peer dep ...`, `✓ index.html anti-FOUC`, `✓ @theme breakpoint ...` checks.

- [ ] **Step 4: Run doctor against an empty dir to verify failure path**

```bash
TMPDIR=$(mktemp -d)
node /Users/anhoev/core/figma-tool/bin/figma-tool.mjs doctor --target "$TMPDIR" 2>&1 | head -10
rm -rf "$TMPDIR"
```

Expected: `~ package.json not readable in cwd` and similar soft warnings; the plugin checks should still pass.

---

## Task 10: Rewrite `scripts/smoke-test.sh`

**Files:**
- Modify (rewrite): `scripts/smoke-test.sh`

- [ ] **Step 1: Replace the file**

```bash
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
```

- [ ] **Step 2: Run the smoke**

```bash
cd /Users/anhoev/core/figma-tool && npm run smoke 2>&1 | tail -10
```

Expected: ends with `✓ smoke pass`.

---

## Task 11: Cleanup — delete `templates/`, update `package.json`, `README.md`, `CHANGELOG.md`

**Files:**
- Delete: `templates/` (entire tree)
- Delete: `src/copy.mjs` (replaced by `install-plugin.mjs`)
- Delete: `scripts/sync-from-figma2.sh` (sources now live in `src/cmds/`)
- Modify: `package.json`
- Modify: `CHANGELOG.md`
- Modify: `README.md`

- [ ] **Step 1: Delete obsolete files**

```bash
cd /Users/anhoev/core/figma-tool
rm -rf templates
rm src/copy.mjs
rm scripts/sync-from-figma2.sh 2>/dev/null || true
```

- [ ] **Step 2: Edit `package.json`**

Make exactly these field changes:

```json
{
  "version": "0.4.0",
  "files": [
    "bin",
    "src",
    "plugin",
    "README.md",
    "CHANGELOG.md",
    "LICENSE"
  ],
  "scripts": {
    "smoke": "bash scripts/smoke-test.sh"
  }
}
```

Specifically:
- `version`: `"0.3.0"` → `"0.4.0"`
- `files`: replace `"templates"` entry with `"plugin"`
- `scripts`: drop the `sync` entry (the sync script is gone)

- [ ] **Step 3: Add `0.4.0` entry to `CHANGELOG.md`**

Insert at the top, immediately after the heading lines and before the existing `## 0.3.0` (or `## 0.2.1` if 0.3.0 was never published):

```markdown
## 0.4.0 (2026-05-05)

### Changed (breaking)
- **Distribution model rewritten.** `@atc-group/figma-tool` is now a Claude Code **plugin installer** instead of a per-project template copier. `figma-tool init` populates `~/.claude/plugins/marketplaces/atc/` rather than copying files into `cwd`. Activate inside Claude Code with `/plugins marketplace add ~/.claude/plugins/marketplaces/atc/` then `/plugins install atc`.
- **Slash commands removed.** `/figma-implement`, `/figma-responsive`, `/figma-make-reports` no longer exist as slash commands. Their content moved to skills `atc:figma-implement`, `atc:figma-responsive`, `atc:figma-make-reports`, which auto-trigger by description match.
- **`.tools/` and `scripts/` no longer copied.** The 5 ex-scripts (`gemini-compare`, `gemini-responsive`, `convert-gradient`, `responsive-check`, `responsive-report`) now run via `figma-tool <subcmd>` (or `npx -y @atc-group/figma-tool <subcmd>`). Skill bodies invoke them through that path.

### Added
- `atc:figma-update-component` skill (folded in from the unreleased 0.3.0 prep) — refreshes existing component visuals from Figma while preserving handlers/hooks/props.
- `figma-tool migrate` — interactive cleanup of legacy 0.2.x files (`.tools/`, `scripts/`, `.claude/commands/figma-*.md`, `.claude/skills/figma-update-component/`) in a target project.
- `figma-tool uninstall` — remove the installed plugin (asks for confirmation; pass `--yes` to skip).
- `figma-tool <subcmd>` router for `gemini-compare`, `gemini-responsive`, `convert-gradient`, `responsive-check`, `responsive-report`.

### Migration

```bash
npm i -g @atc-group/figma-tool@0.4.0
figma-tool init                          # populates ~/.claude/plugins/marketplaces/atc/
# In Claude Code:
/plugins marketplace add ~/.claude/plugins/marketplaces/atc/
/plugins install atc
# Per project:
cd <your-project>
figma-tool migrate                       # interactive — deletes legacy files
```
```

- [ ] **Step 4: Rewrite `README.md`**

Replace the file with:

```markdown
# @atc-group/figma-tool

CLI installer for the **`atc` Claude Code plugin** — Figma-to-code skills (`figma-implement`, `figma-responsive`, `figma-make-reports`, `figma-update-component`) plus the 5 underlying tool subcommands.

## Install

```bash
npm i -g @atc-group/figma-tool
figma-tool init
```

Then in Claude Code (one-time):

```
/plugins marketplace add ~/.claude/plugins/marketplaces/atc/
/plugins install atc
```

Skills now show up as `atc:figma-implement`, `atc:figma-responsive`, `atc:figma-make-reports`, `atc:figma-update-component`.

Refresh the plugin after a new release:

```bash
npm i -g @atc-group/figma-tool@latest
figma-tool update
```

## Per-project setup

The skills' bodies expect the project to have:

- `playwright` + `gradient-parser` as devDependencies (`npm i -D playwright gradient-parser`)
- `npx playwright install chromium`
- For responsive work: `--scale` anti-FOUC script in `index.html`, `useViewportScale` hook in `src/hooks/`, the 6 `--breakpoint-*` tokens in `src/index.css`'s `@theme` block
- `GEMINI_API_KEY` set (or in `.env.local` / `.env`) for visual diffs

Verify with:

```bash
cd <your-project>
figma-tool doctor
```

## Migrating from 0.2.x / 0.3.0-prep

```bash
cd <your-project>
figma-tool migrate
```

Deletes the now-obsolete `.tools/`, `scripts/`, `.claude/commands/figma-*.md`, `.claude/skills/figma-update-component/` files. Asks per file. Pass `--yes` to skip prompts.

## Subcommands

These can be invoked directly when a skill body wants to call them:

```
figma-tool gemini-compare <figma.png> <impl.png> <out.json>
figma-tool gemini-responsive <out.json> [<figma-design-path>]
figma-tool convert-gradient [args…]
figma-tool responsive-check
figma-tool responsive-report
```

Each runs from the current working directory.

## Smoke test

```bash
cd /Users/anhoev/core/figma-tool
npm run smoke
```

## Source

Plugin manifests + skill markdown live under `plugin/`. Tool subcommands live under `src/cmds/`.

## License

MIT — see [LICENSE](LICENSE).
```

- [ ] **Step 5: Verify package.json + README + CHANGELOG**

```bash
cd /Users/anhoev/core/figma-tool
node -p "require('./package.json').version"            # expect 0.4.0
node -p "require('./package.json').files"              # expect array containing 'plugin', not 'templates'
node -p "Object.keys(require('./package.json').scripts || {})"   # expect ['smoke']
head -10 CHANGELOG.md | grep -q "0.4.0" && echo CHANGELOG_OK
head -3 README.md | grep -q "atc Claude Code plugin" && echo README_OK
```

Expected: `0.4.0`, files array shape OK, `['smoke']`, `CHANGELOG_OK`, `README_OK`.

- [ ] **Step 6: Re-run smoke**

```bash
cd /Users/anhoev/core/figma-tool && npm run smoke 2>&1 | tail -3
```

Expected: `✓ smoke pass`.

---

## Task 12: End-to-end manual verification on `figma-2`

**Files:** None modified — verification only.

- [ ] **Step 1: Reinstall the CLI globally from the local source**

```bash
cd /Users/anhoev/core/figma-tool
npm install -g .
which figma-tool
node -e "console.log(require('/opt/homebrew/lib/node_modules/@atc-group/figma-tool/package.json').version)"
```

Expected: prints the binary path and `0.4.0`.

- [ ] **Step 2: Install the plugin into the user's home**

```bash
figma-tool init
ls ~/.claude/plugins/marketplaces/atc/skills/
```

Expected: `figma-implement figma-make-reports figma-responsive figma-update-component`.

- [ ] **Step 3: Migrate the figma-2 project**

```bash
cd /Users/anhoev/IdeaProjects/figma-2
figma-tool migrate
```

When prompted, answer `y` to delete each legacy file. Expected: ends with `N deleted, 0 skipped` where N matches the count of legacy files in figma-2 (likely all 8 listed in `LEGACY_PATHS`).

- [ ] **Step 4: Run doctor**

```bash
cd /Users/anhoev/IdeaProjects/figma-2
figma-tool doctor
```

Expected: 4 `✓ skill ...` lines + 6 `✓ @theme breakpoint ...` lines + `✓ peer dep playwright` + `✓ peer dep gradient-parser` + `✓ index.html anti-FOUC` + `✓ useViewportScale hook` + `✓ Playwright chromium ...`. `GEMINI_API_KEY` may warn — that's fine.

- [ ] **Step 5: Activate the plugin in Claude Code**

This step is interactive — the user runs it in their Claude Code session, not the agent:

1. Restart Claude Code session in the figma-2 directory.
2. In the prompt, type:

   ```
   /plugins marketplace add ~/.claude/plugins/marketplaces/atc/
   /plugins install atc
   ```

3. Restart the session again so skill discovery refreshes.
4. Confirm the available-skills list (visible in the system reminder at session start) contains four entries prefixed with `atc:`:
   - `atc:figma-implement`
   - `atc:figma-responsive`
   - `atc:figma-make-reports`
   - `atc:figma-update-component`

If the names appear without the `atc:` prefix, the marketplace activation didn't apply — check `~/.claude/plugins/marketplaces/atc/.claude-plugin/marketplace.json` exists and that `/plugins list` lists `atc` as installed.

- [ ] **Step 6: Trigger one skill**

In the activated Claude Code session, ask: *"Update the BottomBar from this Figma URL: <real-url>"*. The `atc:figma-update-component` skill should auto-trigger and the body should call `npx -y @atc-group/figma-tool gemini-compare ...` (or `figma-tool gemini-compare ...`) — both should resolve since the CLI is on PATH.

This is a manual smoke. If the skill triggers and reaches the gemini-compare step without a "command not found" error, the integration works.

---

## Task 13: Publish 0.4.0 to npm

**Files:** None modified — release step.

- [ ] **Step 1: Verify auth**

```bash
npm whoami
```

Expected: `atcgroupdev` (or another authorized user). If 401, the user must `npm login` or refresh their token.

- [ ] **Step 2: Dry-run publish**

```bash
cd /Users/anhoev/core/figma-tool
npm publish --access public --dry-run 2>&1 | tail -20
```

Expected: tarball lists `plugin/.claude-plugin/marketplace.json`, `plugin/.claude-plugin/plugin.json`, the 4 `plugin/skills/*/SKILL.md` files, `bin/figma-tool.mjs`, the 5 files under `src/cmds/`, plus `src/install-plugin.mjs`, `src/uninstall.mjs`, `src/migrate.mjs`, `src/doctor.mjs`. Does **not** list anything under `templates/`.

- [ ] **Step 3: Publish**

```bash
cd /Users/anhoev/core/figma-tool
npm publish --access public
```

Expected: `+ @atc-group/figma-tool@0.4.0`. If npm prompts for browser-based 2FA auth, the user must complete the URL flow in a real terminal session — the agent cannot drive it.

- [ ] **Step 4: Verify the published version**

```bash
sleep 5
npm view @atc-group/figma-tool version
```

Expected: `0.4.0`.

- [ ] **Step 5: Refresh the global install**

```bash
npm install -g @atc-group/figma-tool@0.4.0
ls /opt/homebrew/lib/node_modules/@atc-group/figma-tool/plugin/skills/
```

Expected: 4 skill directories visible from the freshly-pulled global install.

---

## Self-review notes (for the implementer to skim)

- The legacy `.tools/gemini-compare.sh` already had `gemini-3.1-pro-preview` as the default model. The Node port in Task 6 keeps that default verbatim — confirmed against `templates/.tools/gemini-compare.sh:20`.
- The skill name in frontmatter is unprefixed (`name: figma-implement`). Claude Code's plugin namespace adds the `atc:` prefix at discovery time based on `plugin.json`'s `name: "atc"`. Don't write `name: atc:figma-implement` in the SKILL.md — that breaks the namespace handling.
- `figma-tool migrate` writes `console.log` lines that include relative paths only. Don't print absolute paths — they leak `$HOME` and clutter the prompt.
- `bin/figma-tool.mjs`'s subcommand router uses dynamic `import()` of `src/cmds/<file>.mjs`. The cmd file MUST handle `process.argv` itself; do not pre-parse on its behalf. Subcommand args land at `process.argv[2..]` after the bin rewrites `process.argv`.
