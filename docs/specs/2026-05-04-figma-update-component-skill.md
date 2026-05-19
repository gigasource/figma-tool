# Skill: figma-update-component

**Date:** 2026-05-04
**Status:** Design — pending implementation

## Context

User has existing React component file(s) on disk with logic (handlers, state, props). Figma design changed (style/structure tweaks). User wants visual refresh of the component **without losing business logic**. Differs from `/figma-implement` which generates components from scratch.

This skill is the 4th workflow alongside `/figma-implement`, `/figma-responsive`, `/figma-make-reports` — distributed via `@atc-group/figma-tool`.

## Goals

1. Pull latest Figma node by URL.
2. Match Figma node → existing component file (best-guess, then user-confirm).
3. Detect sub-components in the Figma frame, present a checklist; user picks which files to update.
4. For each picked file: refresh JSX structure + Tailwind classNames to match Figma. **Preserve** imports, props interface, state, effects, event handlers.
5. Iterate via Gemini visual diff loop until ≥98 % parity.

## Inputs

- **Figma URL** (with `node-id`).
- (optional) `--scale 1024` if dev server uses viewport scaling.

## Output

- Modified component file(s), formatted, lint-clean.
- `review/<slug>/update/` containing: `figma-design.png`, `before.png`, `after.png`, gemini comparison markdown.

## Architecture

### Skill artifact

`.claude/skills/figma-update-component/SKILL.md` (per-project, lives next to `.claude/commands/`) — single markdown file with:

```yaml
---
name: figma-update-component
description: Use when the user wants to update an existing component to match a new Figma design while preserving handlers, state, and props. Triggers on "cập nhật component từ Figma", "update component from Figma", "refresh styles from Figma", or when user provides a Figma URL alongside an existing file path.
---
```

Body = step-by-step workflow Claude follows (see Workflow below).

### Distribution

Extend existing `figma-tool init` (and `figma-tool update`) to copy `templates/.claude/skills/figma-update-component/SKILL.md` → `<target>/.claude/skills/figma-update-component/SKILL.md` alongside `.claude/commands/`.

- Idempotent: `init` skips if exists, `update` overwrites with prompt.
- User can read/edit the file in their repo (visibility goal).
- No separate `install-skill` subcommand — keeps CLI surface small.

### Runtime dependencies (called via npx)

This skill assumes the npx subcommand refactor is in place (or shells out to legacy `.tools/` if installed). All called as `npx -y @atc-group/figma-tool <subcmd>`:

- `figma-fetch <url> <out-dir>` — wraps Figma MCP / API to dump node JSON + design PNG. (New)
- `gemini-compare <figma.png> <impl.png> <out.json>` — already exists, just re-package.
- `screenshot <selector> <out.png>` — Playwright screenshot of running dev server. (New, or reuse responsive scripts.)

If the user has not adopted the npx refactor yet, fallback path: skill detects `.tools/gemini-compare.sh` in cwd and uses it.

## Workflow (skill body)

The SKILL.md instructs Claude to:

1. **Parse Figma URL** → extract `fileKey` + `node-id`. Derive `slug` from node name.
2. **Fetch Figma node** → `npx @atc-group/figma-tool figma-fetch <url> review/<slug>/update/`. Outputs `figma-design.png` + `node.json`.
3. **Extract candidate name** from node: top-level frame name → PascalCase (e.g. `Bottom Bar` → `BottomBar`).
4. **Search project** for `<Name>.tsx` / `<Name>.jsx`:
   - `find src -type f \( -name '<Name>.tsx' -o -name '<Name>.jsx' \)`
   - If 0 matches → ask user: "No file matches `<Name>`. Provide path or skip."
   - If 1 match → present to user: "Match: `<path>`. Update this? [y/n]"
   - If >1 matches → list, user picks.
5. **Detect sub-components** in node JSON: walk children, collect frames with names that look component-y (PascalCase, distinct from atomic primitives). For each, repeat step 4. Present a checklist:
   ```
   Detected components in <FrameName>:
     [x] BottomBar       → src/components/eod/BottomBar.tsx
     [ ] CalendarPanel   → src/components/eod/CalendarPanel.tsx (skip?)
     [x] ToggleSwitch    → src/components/eod/ToggleSwitch.tsx
   Confirm selection? [y/edit/abort]
   ```
6. **For each confirmed file:**
   a. Snapshot current render: start dev server if not running, navigate to a page that renders the component, screenshot → `review/<slug>/update/before-<Name>.png`.
   b. Read the file. Identify the **logic surface to preserve**: imports, hooks (`useState`, `useEffect`, `useMemo`, `useCallback`), event handlers (`onClick`, `onChange`, etc.), props destructuring, exported types/interfaces.
   c. Extract the **JSX visual surface**: return statement(s), inner JSX tree, className strings, inline styles.
   d. Generate a refreshed JSX tree from the Figma node JSON (use existing `/figma-implement` mapping logic — fonts, colors, spacing, gradients via `convert-gradient.mjs`).
   e. Reassemble: original logic + new JSX. Run `npm run lint` and `tsc -b` (or `tsc --noEmit`).
   f. Re-screenshot → `after-<Name>.png`.
   g. Run `gemini-compare figma-design.png after-<Name>.png` → `gemini-comparison-<Name>.md`.
   h. If parity < 98 %, apply fixes from comparison (priority: layout → colors → typography → shadows). Loop max 3 rounds.
7. **Report:** print updated files + paths to before/after PNGs + final gemini parity %.

## Files to create/modify in `@atc-group/figma-tool`

### New

- `templates/.claude/skills/figma-update-component/SKILL.md` — skill body.
- `src/cmds/figma-fetch.mjs` — wrap Figma MCP/API node dump.
- `src/cmds/screenshot.mjs` — Playwright wrapper, takes selector + url + out path.

### Modify

- `bin/figma-tool.mjs` — add subcommands: `figma-fetch`, `screenshot`, `gemini-compare`, `gemini-responsive`, `convert-gradient`. Keep existing `init/update/list/doctor`. Extend `init`/`update` to also copy `.claude/skills/`.
- `src/copy.mjs` — extend file list to include `.claude/skills/figma-update-component/SKILL.md`.
- `src/doctor.mjs` — verify skill file present in target.
- `package.json` — bump to `0.3.0` (minor: new feature). Add deps if needed (`playwright` as optional peer).
- `CHANGELOG.md` — entry under `0.3.0`.

### Out of scope (separate task)

- Full npx refactor of existing slash commands (replace `.tools/` copies with npx calls). Do as **0.4.0** after this skill validated.

## Risks / open issues

1. **JSX-vs-logic split is fragile.** If a handler is inlined inside JSX (e.g. `onClick={() => setX(x+1)}`), naïve regen blows it away. Mitigation: AST-based replace (use `recast` or `@babel/parser` + `@babel/generator`) instead of string substitution. Not regex.
2. **Sub-component detection heuristic.** "PascalCase frame == component" misses cases. Mitigation: user confirms in step 5; auto-detect is hint, not authority.
3. **Dev server URL for screenshotting.** Skill needs to know which page renders the component. Mitigation: ask user once: "What URL renders this component? (default: `/`)". Cache in `review/<slug>/update/config.json` for re-runs.
4. **Multiple instances of same component.** If `BottomBar` appears on 5 screens, screenshotting one route covers it; visual delta should be identical. Document this as expected.
5. **Tailwind v4 vs v3.** Existing project may use either. Reuse detection from `figma-tool doctor`.

## Verification

```bash
# 1. Install skill (via init / update)
cd ~/IdeaProjects/figma-2
figma-tool update
ls .claude/skills/figma-update-component/          # SKILL.md present

# 2. Trigger skill in figma-2 project
cd ~/IdeaProjects/figma-2
# In Claude Code, paste a Figma URL with a frame matching an existing component:
#   "Update from Figma: https://figma.com/design/<key>?node-id=<n>"
# Skill should:
#   - Fetch design.png
#   - Detect BottomBar.tsx match, ask to confirm
#   - List sub-components, ask checklist
#   - Update files, regen screenshots, gemini-compare
#   - Print parity %

# 3. Verify logic preserved
git diff src/components/eod/BottomBar.tsx
# expect: className/JSX changes, but useState/handlers untouched

# 4. Visual parity
open review/<slug>/update/figma-design.png review/<slug>/update/after-BottomBar.png
```

## Implementation order

1. Add `templates/.claude/skills/figma-update-component/SKILL.md` (stub body) + extend `init`/`update` to copy it.
2. Add `figma-fetch` + `screenshot` subcommands.
3. Re-package `gemini-compare` as subcommand (move from `templates/.tools/gemini-compare.sh` → `src/cmds/gemini-compare.mjs`, port shell→node).
4. Write SKILL.md body referencing the subcommands.
5. Smoke test on figma-2: pick `BottomBar` frame, run end-to-end.
6. Bump 0.3.0, publish.

Phase 1–2 are independently testable; phase 3 onwards depends on the full chain.

## Decisions log

| Q | Choice | Rationale |
|---|--------|-----------|
| Match strategy | b1 + user confirm | name-match common, user gate for safety |
| Update scope | c2 (visual only) | preserve handlers/state |
| Multi-file | d3 (detect + checklist) | safest, user-driven |
| Distribution | B (per-project) | user wants visibility in repo, copies via existing `init`/`update` |
