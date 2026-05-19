# Spec: `atc` Claude Code plugin restructure

**Date:** 2026-05-04
**Status:** Design — pending implementation
**Supersedes:** `2026-05-04-figma-update-component-skill.md` (the per-project skill from that spec gets folded into this plugin and the per-project distribution is dropped)

## Context

`@atc-group/figma-tool` 0.2.x ships templates (`.claude/commands/`, `.tools/`, `scripts/`) into each project via `figma-tool init`. The 0.3.0 work added a per-project skill `.claude/skills/figma-update-component/SKILL.md`.

User feedback:
1. Convert the 3 slash commands (`/figma-implement`, `/figma-responsive`, `/figma-make-reports`) into skills.
2. Group the 4 skills (3 converted + the new `figma-update-component`) under one Claude Code plugin namespace `atc`, so they appear as `atc:figma-implement`, `atc:figma-responsive`, `atc:figma-make-reports`, `atc:figma-update-component` in skill discovery.
3. Delete the slash commands.
4. Stop polluting target projects with copied `.tools/` + `scripts/` files — call them via `npx @atc-group/figma-tool <subcmd>` from inside skill bodies.

The 0.3.0 release was prepared but **not published** — its per-project skill format is obsolete and is replaced by the plugin's `atc:figma-update-component` skill in 0.4.0.

## Goals

1. Ship `@atc-group/figma-tool@0.4.0` containing both:
   - A Claude Code **plugin** (manifest + 4 skills + marketplace metadata) that installs to `~/.claude/plugins/marketplaces/atc/`.
   - The existing **CLI tool** (`figma-tool` binary), now with subcommands replacing what `.tools/` + `scripts/` used to do.
2. Skill bodies invoke scripts via `npx -y @atc-group/figma-tool <subcmd>` — no per-project file copies for the script layer.
3. `figma-tool init` (and `update`) become **plugin-installers**: they create/update `~/.claude/plugins/marketplaces/atc/`, NOT files in the user's project.
4. Provide a clear migration path for existing 0.2.x users (delete the now-obsolete `.tools/`, `scripts/`, `.claude/commands/figma-*.md`, `.claude/skills/figma-update-component/` from their project).

## Non-goals

- Backwards compatibility for `/figma-implement` / `/figma-responsive` / `/figma-make-reports` slash commands. They are **deleted**.
- Backwards compatibility for `.tools/gemini-compare.sh` etc. as standalone executables in user projects. They are **removed**; users call `npx @atc-group/figma-tool gemini-compare ...` instead.
- Multi-marketplace publication. Single marketplace `atc` listing one plugin `atc`.

## Architecture

### Plugin layout (lives at `~/.claude/plugins/marketplaces/atc/`)

```
atc/
├── .claude-plugin/
│   ├── marketplace.json     # marketplace manifest pointing to ./
│   └── plugin.json          # plugin manifest, name = "atc"
├── README.md                # short user-facing
└── skills/
    ├── figma-implement/
    │   └── SKILL.md
    ├── figma-responsive/
    │   └── SKILL.md
    ├── figma-make-reports/
    │   └── SKILL.md
    └── figma-update-component/
        └── SKILL.md
```

**`.claude-plugin/marketplace.json`:**

```json
{
  "$schema": "https://anthropic.com/claude-code/marketplace.schema.json",
  "name": "atc",
  "description": "ATC Group's Figma-to-code skills for Claude Code",
  "owner": { "name": "anhoev", "url": "https://github.com/anhoev" },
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

**`.claude-plugin/plugin.json`:**

```json
{
  "name": "atc",
  "description": "Figma-to-code pipeline: implement, responsive, make-reports, update-component",
  "version": "0.4.0",
  "author": { "name": "anhoev", "email": "dev@categen.com" },
  "homepage": "https://github.com/anhoev/figma-tool",
  "repository": "https://github.com/anhoev/figma-tool",
  "license": "MIT",
  "keywords": ["figma", "claude-code", "responsive", "playwright", "gemini"]
}
```

### npm package layout (the `@atc-group/figma-tool` source repo)

```
figma-tool/                         # /Users/anhoev/core/figma-tool
├── bin/figma-tool.mjs              # CLI: install / update / uninstall / list / doctor / <subcmd>
├── src/
│   ├── install-plugin.mjs          # copy plugin/ → ~/.claude/plugins/marketplaces/atc/
│   ├── uninstall.mjs               # cleanup helpers (plugin dir + legacy project files)
│   ├── doctor.mjs                  # verify plugin install + npx resolution
│   └── cmds/
│       ├── gemini-compare.mjs      # ports gemini-compare.sh
│       ├── gemini-responsive.mjs   # moved from templates/.tools/
│       ├── convert-gradient.mjs    # moved from templates/.tools/
│       ├── responsive-check.mjs    # moved from templates/scripts/
│       └── responsive-report.mjs   # moved from templates/scripts/
├── plugin/                         # source-of-truth for what gets copied to ~/.claude/plugins/marketplaces/atc/
│   ├── .claude-plugin/
│   │   ├── marketplace.json
│   │   └── plugin.json
│   └── skills/.../SKILL.md         # 4 skills
├── package.json                    # version 0.4.0; adds bin subcommands
├── README.md
└── CHANGELOG.md
```

**`bin/figma-tool.mjs`** — new top-level commands:

| Command | Purpose |
|---|---|
| `figma-tool init` | Create `~/.claude/plugins/marketplaces/atc/` from `plugin/` (idempotent — skips if exists) |
| `figma-tool update` | `init --force` — overwrite existing install |
| `figma-tool uninstall` | Remove `~/.claude/plugins/marketplaces/atc/` (asks for confirmation) |
| `figma-tool migrate` | Detects legacy 0.2.x files in `cwd` (`.tools/gemini-compare.sh`, `.claude/commands/figma-*.md`, `scripts/responsive-*.mjs`, `.claude/skills/figma-update-component/`) and offers to delete them |
| `figma-tool doctor` | Verify: (a) plugin dir present, (b) `npx -y @atc-group/figma-tool --version` resolves, (c) target project has peer deps the npx scripts need |
| `figma-tool list` | Print plugin contents (skills) |
| `figma-tool gemini-compare <figma.png> <impl.png> <out.json>` | Run vision diff |
| `figma-tool gemini-responsive <output.json> [<figma-design-path>]` | Run responsive vision diff |
| `figma-tool convert-gradient <css-input>` | Reconstruct DEV-panel gradients (stdin/stdout) |
| `figma-tool responsive-check` | Capture 6 PNGs + DOM snapshot at 1024 |
| `figma-tool responsive-report` | Build dom-report.html + responsive PDF |

### Skill bodies (high level)

Each `skills/<name>/SKILL.md` has YAML frontmatter:

```yaml
---
name: figma-implement   # rendered as atc:figma-implement once Claude Code resolves the plugin namespace
description: <one paragraph trigger description>
---
```

Body content = the existing slash-command markdown, **rewritten** so:
- `node .tools/convert-gradient.mjs` → `npx -y @atc-group/figma-tool convert-gradient`
- `bash .tools/gemini-compare.sh` → `npx -y @atc-group/figma-tool gemini-compare`
- `node .tools/gemini-responsive.mjs` → `npx -y @atc-group/figma-tool gemini-responsive`
- `node scripts/responsive-check.mjs` → `npx -y @atc-group/figma-tool responsive-check`
- `node scripts/responsive-report.mjs` → `npx -y @atc-group/figma-tool responsive-report`

Files referenced inside the user's project (e.g. `src/index.css`, `index.html`, `src/hooks/useViewportScale.ts`, `review/<slug>/`) stay as-is — those are user-project artifacts, not pipeline tools.

### Distribution & activation

User flow:

```bash
npm i -g @atc-group/figma-tool@0.4.0   # installs CLI + bundles plugin source
figma-tool init                         # populates ~/.claude/plugins/marketplaces/atc/
# In Claude Code:
/plugins marketplace add ~/.claude/plugins/marketplaces/atc/   # one-time per Claude Code install
/plugins install atc                                            # activate the plugin
# Skills now show up as atc:figma-implement etc.
```

Re-running `figma-tool update` after a new npm release refreshes `~/.claude/plugins/marketplaces/atc/`. Claude Code picks up changes after restart.

For projects with legacy 0.2.x files, run `figma-tool migrate` once per project.

### Peer-dep model

`@atc-group/figma-tool` keeps Playwright + gradient-parser as `peerDependencies` (so npx resolution doesn't drag them into a global install). The `figma-tool doctor` check runs against `process.cwd()` and tells the user to `npm i -D playwright gradient-parser` if missing — same check shape as today, but now triggered when running `npx @atc-group/figma-tool responsive-check` in a project that hasn't installed them.

## Files to create / modify

### npm package (`/Users/anhoev/core/figma-tool/`)

**Create:**
- `plugin/.claude-plugin/marketplace.json`
- `plugin/.claude-plugin/plugin.json`
- `plugin/README.md`
- `plugin/skills/figma-implement/SKILL.md`           — converted from `templates/.claude/commands/figma-implement.md`
- `plugin/skills/figma-responsive/SKILL.md`          — converted from `templates/.claude/commands/figma-responsive.md`
- `plugin/skills/figma-make-reports/SKILL.md`        — converted from `templates/.claude/commands/figma-make-reports.md`
- `plugin/skills/figma-update-component/SKILL.md`    — moved from `templates/.claude/skills/figma-update-component/SKILL.md`, npx-rewritten
- `src/install-plugin.mjs`
- `src/uninstall.mjs`
- `src/migrate.mjs`
- `src/cmds/gemini-compare.mjs`                      — port of `.tools/gemini-compare.sh`
- `src/cmds/gemini-responsive.mjs`                   — moved & adapted from `templates/.tools/`
- `src/cmds/convert-gradient.mjs`                    — moved from `templates/.tools/`
- `src/cmds/responsive-check.mjs`                    — moved from `templates/scripts/`
- `src/cmds/responsive-report.mjs`                   — moved from `templates/scripts/`

**Modify:**
- `bin/figma-tool.mjs`            — replace `init/update/list/doctor` semantics, add subcommand router for the 5 cmds
- `src/copy.mjs`                  — repurpose for plugin install, NOT project copy. May rename to `install-plugin.mjs` and delete `copy.mjs`.
- `src/doctor.mjs`                — rewrite checks: plugin dir, npx resolvability, peer deps in cwd
- `package.json`                  — `version: "0.4.0"`, drop `peerDependencies` if any are now bundled, ensure `bin` field still exposes `figma-tool`, add `files` entry for `plugin/` and `src/`
- `CHANGELOG.md`                  — add 0.4.0 entry summarising the restructure
- `README.md`                     — rewrite install + usage sections
- `scripts/smoke-test.sh`         — rewrite to verify plugin install, not template copy
- `scripts/sync-from-figma2.sh`   — likely deletable; the script bodies now live in `src/cmds/` directly

**Delete (entire trees):**
- `templates/.claude/commands/`            — all 3 slash commands
- `templates/.claude/skills/`              — old per-project skill location
- `templates/.tools/`                      — gemini-compare.sh, gemini-responsive.mjs, convert-gradient.mjs (sources moved to `src/cmds/`)
- `templates/scripts/`                     — responsive-check.mjs, responsive-report.mjs
- `templates/` directory itself once empty

## Risks / open issues

1. **Marketplace activation step is manual.** `figma-tool init` populates `~/.claude/plugins/marketplaces/atc/`, but the user still has to run `/plugins marketplace add` and `/plugins install atc` inside Claude Code. Mitigation: clear post-init hint that prints both commands. Auto-running them isn't possible from the CLI side.

2. **Existing 0.2.x users have files we left behind in their projects.** A 0.4.0 install does NOT delete them. Mitigation: `figma-tool migrate` lists candidates and asks per-file before deleting.

3. **`npx -y @atc-group/figma-tool <subcmd>` is slow on cold cache** (~1–2 s startup). Mitigation: document `npm i -g @atc-group/figma-tool` so the binary resolves locally. The skill body can prefer `figma-tool <subcmd>` when it's on PATH and fall back to `npx`. Decide implementation detail in the plan, not here.

4. **Plugin name collision.** `atc` is short — if someone else's plugin uses the same name, `/plugins install atc` is ambiguous. Acceptable risk given the personal scope; can rebrand to `atc-figma` if it becomes a real conflict.

5. **`SKILL.md` size.** `figma-responsive.md` is 10 KB. Claude Code skill discovery loads metadata (frontmatter + description) at session start, but the body only when the skill is invoked — so size is OK. Confirmed by the existing `superpowers:brainstorming` skill which is similarly large.

6. **`plugin.json` schema drift.** Anthropic may add required fields. Mitigation: copy structure verbatim from `~/.claude/plugins/cache/claude-plugins-official/superpowers/5.0.7/.claude-plugin/plugin.json` (already inspected, all fields present in our spec).

7. **CI / smoke-test environment.** The current `smoke-test.sh` runs in a tmp dir with `npm init -y` — it tests project init. The 0.4.0 smoke needs to test plugin install + npx resolution, which require a real `npx` path and HOME-relative dir. Use `mktemp -d` as a fake HOME for the test.

## Verification

```bash
# 1. Build / smoke
cd /Users/anhoev/core/figma-tool
npm run smoke   # should: install plugin to fake HOME, list it, uninstall it cleanly

# 2. Real install
npm i -g .                                # installs CLI from local source
figma-tool init                           # populates ~/.claude/plugins/marketplaces/atc/
ls ~/.claude/plugins/marketplaces/atc/.claude-plugin/{marketplace,plugin}.json
ls ~/.claude/plugins/marketplaces/atc/skills/    # expect 4 dirs

# 3. Activate in Claude Code
# /plugins marketplace add ~/.claude/plugins/marketplaces/atc/
# /plugins install atc
# Restart session.
# Verify skill list shows: atc:figma-implement, atc:figma-responsive, atc:figma-make-reports, atc:figma-update-component

# 4. Trigger one skill
# In Claude Code: "implement this Figma URL: <real-url>"
# Skill atc:figma-implement should auto-trigger; its body runs `npx @atc-group/figma-tool <subcmd>` calls.

# 5. Migration on figma-2
cd ~/IdeaProjects/figma-2
figma-tool migrate                        # asks per-file, deletes legacy .tools/, scripts/, .claude/commands/figma-*.md, .claude/skills/figma-update-component/

# 6. Doctor in figma-2
cd ~/IdeaProjects/figma-2
figma-tool doctor                         # verifies plugin install + peer deps + index.html anti-FOUC + breakpoints
```

## Implementation order (high level — full plan in a separate doc)

1. **Scaffold the plugin tree** under `plugin/` and write all 4 SKILL.md bodies (npx-rewritten).
2. **Move scripts** to `src/cmds/`, port `gemini-compare.sh` → `gemini-compare.mjs`.
3. **Rewrite `bin/figma-tool.mjs`** to dispatch the 5 subcommands and the new `init/update/uninstall/migrate/doctor` semantics.
4. **Rewrite `src/doctor.mjs`** + smoke test for the new model.
5. **Delete `templates/`** entirely; update `package.json` `files` array.
6. **Smoke + manual end-to-end verification.**
7. **Bump 0.4.0, publish.**

## Decisions log

| Question | Choice | Rationale |
|---|---|---|
| Plugin namespace | `atc:` real plugin | User picked Q1 = (2). Real namespace > prefix. |
| Slash commands | Delete | User picked Q2 = (a). Skill auto-trigger replaces explicit `/cmd`. |
| 0.3.0 release | Skip publish, fold into 0.4.0 | Avoid shipping a soon-obsolete format. |
| Script distribution | Inside npm package, called via `npx`/`figma-tool` subcommand | Matches "no project copies" intent. |
| Plugin install location | `~/.claude/plugins/marketplaces/atc/` | Matches existing pattern (caveman, superpowers). User can still cd there to read SKILL.md. |
| Migration | Separate `figma-tool migrate` command | Don't mutate user files implicitly during install. |
