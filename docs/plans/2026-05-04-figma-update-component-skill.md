# figma-update-component Skill Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a per-project Claude Code skill (`.claude/skills/figma-update-component/SKILL.md`) that updates an existing component's visuals from a Figma node while preserving its logic, distributed via `@atc-group/figma-tool@0.3.0`.

**Architecture:** SKILL.md is a single markdown file shipped in `templates/.claude/skills/figma-update-component/`. The existing `copyTemplates(...)` walker in `src/copy.mjs` recurses through `templates/` so no copy logic changes are needed — just drop the file in the right place. `doctor.mjs` gets one new check function for the skill file. `bin/figma-tool.mjs` usage banner mentions the new file. Version → `0.3.0`. The skill body itself instructs Claude to call existing `.tools/gemini-compare.sh` + Playwright/MCP — no new subcommands required for this release.

**Tech Stack:** Node.js 18+ ESM, plain `fs` (no deps added). Skill consumed by Claude Code skill discovery (frontmatter `name` + `description`).

**Repo:** `/Users/anhoev/core/figma-tool` (not a git repo — skip commit steps; verification via `npm run smoke` + `figma-tool list`).

**Spec:** [/Users/anhoev/core/figma-tool/docs/specs/2026-05-04-figma-update-component-skill.md](../specs/2026-05-04-figma-update-component-skill.md)

---

## File Structure

| Path | Action | Responsibility |
|---|---|---|
| `templates/.claude/skills/figma-update-component/SKILL.md` | Create | Skill body — frontmatter + workflow Claude follows |
| `src/doctor.mjs` | Modify | Add `checkSkill(target)` |
| `bin/figma-tool.mjs` | Modify | Update usage banner: list new file under "Templates installed" |
| `package.json` | Modify | Bump version `0.2.1` → `0.3.0` |
| `CHANGELOG.md` | Modify | Add `0.3.0 (2026-05-04)` entry |
| `README.md` | Modify | Mention skill in features section |

---

## Task 1: Add SKILL.md template

**Files:**
- Create: `templates/.claude/skills/figma-update-component/SKILL.md`

- [ ] **Step 1: Write the SKILL.md**

```markdown
---
name: figma-update-component
description: Use when the user wants to update an existing React component to match a new or revised Figma design while preserving handlers, hooks, props, and other logic. Triggers on phrases like "cập nhật component từ figma", "update component from figma", "refresh styles from figma", or when the user pastes a Figma node URL alongside a request to update existing code (not build from scratch — for that use /figma-implement).
---

# figma-update-component

Update an existing React component's visuals to match a Figma node, **preserving all logic** (imports, hooks, event handlers, state, props, types).

## When to use

- User points at an existing component file (or asks Claude to find it) AND a Figma URL.
- The intent is *refresh* / *resync*, not *create from scratch*. For greenfield generation use `/figma-implement`.

## Prerequisites

Run `figma-tool doctor` first. The project must already have:
- `.tools/gemini-compare.sh` + `GEMINI_API_KEY`
- Playwright (peer dep) for screenshot capture
- A dev server runnable via `npm run dev`

## Workflow

Follow these steps in order. Use `TodoWrite` to track each.

### 1. Parse Figma URL

Extract `fileKey` and `node-id`. Derive `slug` from the node name (PascalCase → kebab-case).

### 2. Fetch the Figma node

Use the `mcp__figma-context__get_figma_data` MCP tool (or `mcp__figma__get_figma_data`) with the file key and node id. Save the design PNG via `mcp__figma-context__download_figma_images` to `review/<slug>/update/figma-design.png`.

### 3. Match Figma node → component file

- Convert the top-level frame name to PascalCase (e.g. `Bottom Bar` → `BottomBar`).
- Run: `find src -type f \( -name '<Name>.tsx' -o -name '<Name>.jsx' \)`.
- **0 hits:** ask the user "No file matches `<Name>`. Provide path or skip."
- **1 hit:** show the path and ask "Match: `<path>`. Update this? [y/n]". **Always ask** — never auto-update without confirmation.
- **>1 hits:** list, user picks.

### 4. Detect sub-components

Walk the Figma node JSON. For every child frame whose name is PascalCase and not a generic primitive (`Button`, `Icon`, `Text` are too vague — skip), repeat step 3 to find candidate files. Present a checklist:

```
Detected components in <FrameName>:
  [x] BottomBar       → src/components/eod/BottomBar.tsx
  [ ] CalendarPanel   → src/components/eod/CalendarPanel.tsx (skip?)
  [x] ToggleSwitch    → src/components/eod/ToggleSwitch.tsx
Confirm selection? [y/edit/abort]
```

Wait for user confirmation. `edit` = re-prompt with adjusted boxes.

### 5. For each confirmed file: refresh

For each file the user confirmed:

**a. Snapshot current render.** If the dev server is not running, ask the user which URL renders the component (default `/`) and start `npm run dev`. Use Playwright (`mcp__playwright__browser_take_screenshot`) → `review/<slug>/update/before-<Name>.png`.

**b. Identify the logic surface to preserve.** Read the file. Extract:
- All `import` statements
- Type/interface declarations
- Hook calls (`useState`, `useEffect`, `useMemo`, `useCallback`, `useRef`, custom hooks)
- Event handlers and inline closures referenced from JSX
- Props destructuring
- Any non-JSX code in the function body

**c. Use AST-based edit.** Use `@babel/parser` + `@babel/generator` (or `recast`) to parse the file. Walk to the JSX `return` statement. **Do not regex-replace JSX strings — fragile and breaks on inline closures.** If `@babel/parser` is not installed in the target project, install it as a dev dep first: `npm i -D @babel/parser @babel/generator @babel/traverse`.

**d. Generate the refreshed JSX tree** from the Figma node JSON. Reuse the mapping logic from `/figma-implement` Phase 4 (assets, fonts, colors, spacing). For gradients, call `node .tools/convert-gradient.mjs` per the existing convention. Tailwind class strings should match the project's existing conventions (check `src/index.css` `@theme` for breakpoint tokens).

**e. Reassemble.** Replace the JSX subtree in the AST while keeping all surrounding nodes (imports, types, hooks, handlers) intact. Generate code, write back to the file.

**f. Verify build.** Run `npm run lint` and `npx tsc --noEmit`. If either fails, fix the issue (likely a missing import for new icons/components) before continuing.

**g. Re-screenshot.** Restart dev server if needed; capture `review/<slug>/update/after-<Name>.png`.

**h. Gemini diff.** Run:

```bash
SCREEN_SLUG=<slug>/update bash .tools/gemini-compare.sh \
  review/<slug>/update/figma-design.png \
  review/<slug>/update/after-<Name>.png \
  review/<slug>/update/gemini-response-<Name>.json
jq -r '.candidates[0].content.parts[0].text' \
  review/<slug>/update/gemini-response-<Name>.json \
  > review/<slug>/update/gemini-comparison-<Name>.md
```

**i. Loop.** If the report's parity rating is < 98 %, apply fixes in priority order (layout → colors → typography → shadows → micro-details). Re-screenshot, re-diff. Maximum 3 rounds; if still < 98 % after round 3, stop and surface the residual diff to the user.

### 6. Report

Print a summary:

```
Updated 2 component(s):
  src/components/eod/BottomBar.tsx       parity 99.1 %
  src/components/eod/ToggleSwitch.tsx    parity 98.4 %

Artifacts:
  review/<slug>/update/figma-design.png
  review/<slug>/update/before-<Name>.png × N
  review/<slug>/update/after-<Name>.png × N
  review/<slug>/update/gemini-comparison-<Name>.md × N

Logic preserved (no changes outside JSX subtree).
```

## Failure modes

| Symptom | Likely cause | Action |
|---|---|---|
| `find` returns 0 matches | Figma node renamed | Ask user for explicit path |
| AST parse fails | Non-standard JSX (e.g. `tsx` with experimental syntax) | Fall back to asking the user to confirm the JSX subtree boundaries; abort if still ambiguous |
| `tsc --noEmit` fails after edit | Missing import for new icon/component | Add the import; if package not installed, ask user before `npm i` |
| Gemini parity < 98 % after 3 rounds | Genuine non-visual delta or Figma drift | Stop — surface the residual diff for human review |
| User has no `GEMINI_API_KEY` | env not set | Ask user to paste; write to `.env.local` (gitignored) |

## Constraints

- **Never** modify code outside the JSX subtree. If a refresh requires a new prop or a new handler, surface this to the user as a separate decision — do not silently mutate the component contract.
- **Never** auto-install npm packages without confirmation.
- **Never** delete the file or replace it wholesale (that's `/figma-implement`'s job, not this skill's).
```

- [ ] **Step 2: Verify the file is picked up by `figma-tool list`**

```bash
cd /Users/anhoev/core/figma-tool
node bin/figma-tool.mjs list | grep skills
```

Expected output:

```
.claude/skills/figma-update-component/SKILL.md
```

- [ ] **Step 3: Verify the file is copied by a smoke `init`**

```bash
cd /Users/anhoev/core/figma-tool
TMPDIR=$(mktemp -d)
mkdir -p "$TMPDIR/test-target"
node bin/figma-tool.mjs init --target "$TMPDIR/test-target"
ls "$TMPDIR/test-target/.claude/skills/figma-update-component/SKILL.md"
rm -rf "$TMPDIR"
```

Expected: file exists, `init` reports `+ .claude/skills/figma-update-component/SKILL.md` in its output.

---

## Task 2: Add doctor check for skill file

**Files:**
- Modify: `src/doctor.mjs:9` (constants block) and `src/doctor.mjs:88` (checks array)

- [ ] **Step 1: Add the skill file constant near the existing `REQUIRED_COMMANDS`**

Edit `src/doctor.mjs:9` to add a new constant directly after `REQUIRED_COMMANDS`:

```javascript
const REQUIRED_COMMANDS = ['figma-implement.md', 'figma-responsive.md', 'figma-make-reports.md'];
const REQUIRED_SKILLS = ['figma-update-component/SKILL.md'];
```

- [ ] **Step 2: Add a check function below `checkCommands`**

Insert after `checkCommands` (currently around `src/doctor.mjs:68`):

```javascript
function checkSkills(target) {
  return REQUIRED_SKILLS.map((rel) => {
    const p = path.join(target, '.claude/skills', rel);
    return fs.existsSync(p)
      ? pass(`skill ${rel}`)
      : fail(`skill ${rel} missing`, 'run `figma-tool update` to install the new skill');
  });
}
```

- [ ] **Step 3: Wire the check into the `doctor()` checks array**

In the `checks` array inside `doctor()` (around `src/doctor.mjs:93`), add `...checkSkills(target),` immediately after `...checkCommands(target),`:

```javascript
const checks = [
  ...checkPeerDeps(target),
  checkAntiFouc(target),
  checkHook(target),
  ...checkBreakpoints(target),
  ...checkCommands(target),
  ...checkSkills(target),
  checkGeminiKey(),
  checkChromium(),
];
```

- [ ] **Step 4: Verify doctor reports the new check**

Run against a target that has the skill installed (use the smoke install dir if still present, or re-run Task 1 step 3 first):

```bash
TMPDIR=$(mktemp -d)
mkdir -p "$TMPDIR/test-target"
cd "$TMPDIR/test-target" && npm init -y >/dev/null
cd /Users/anhoev/core/figma-tool
node bin/figma-tool.mjs init --target "$TMPDIR/test-target" --no-hint
node bin/figma-tool.mjs doctor --target "$TMPDIR/test-target" 2>&1 | grep -E "skill |skill "
rm -rf "$TMPDIR"
```

Expected: `✓ skill figma-update-component/SKILL.md`.

- [ ] **Step 5: Verify doctor fails the check when the skill is absent**

```bash
TMPDIR=$(mktemp -d)
mkdir -p "$TMPDIR/test-target/.claude/commands"
cd "$TMPDIR/test-target" && npm init -y >/dev/null
# Hand-create only the slash commands (skip the skill) to simulate a stale install
touch .claude/commands/figma-implement.md .claude/commands/figma-responsive.md .claude/commands/figma-make-reports.md
cd /Users/anhoev/core/figma-tool
node bin/figma-tool.mjs doctor --target "$TMPDIR/test-target" 2>&1 | grep -E "skill"
rm -rf "$TMPDIR"
```

Expected: `✗ skill figma-update-component/SKILL.md missing` with hint `run `figma-tool update` to install the new skill`.

---

## Task 3: Update CLI usage banner

**Files:**
- Modify: `bin/figma-tool.mjs:34-43` (the "Templates installed:" block in `usage()`)

- [ ] **Step 1: Add the skill path to the banner**

Edit `bin/figma-tool.mjs:34-43`:

```javascript
function usage() {
  console.log(`figma-tool — copy Claude-Code Figma pipeline into a project

Usage:
  figma-tool init   [--target <dir>] [--force] [--no-hint]   copy templates (skip existing unless --force)
  figma-tool update [--target <dir>] [--no-hint]             alias for init --force
  figma-tool doctor [--target <dir>]                         verify target project is wired up
  figma-tool list                                            print bundled template tree

Templates installed:
  .claude/commands/figma-implement.md
  .claude/commands/figma-responsive.md
  .claude/commands/figma-make-reports.md
  .claude/skills/figma-update-component/SKILL.md
  .tools/convert-gradient.mjs
  .tools/gemini-compare.sh
  .tools/gemini-responsive.mjs
  scripts/responsive-check.mjs
  scripts/responsive-report.mjs
`);
}
```

- [ ] **Step 2: Verify the banner shows the new line**

```bash
cd /Users/anhoev/core/figma-tool
node bin/figma-tool.mjs --help 2>&1 | grep skills
```

Expected: `  .claude/skills/figma-update-component/SKILL.md`.

---

## Task 4: Bump version to 0.3.0

**Files:**
- Modify: `package.json:3`

- [ ] **Step 1: Edit version**

Change `package.json:3`:

```json
  "version": "0.3.0",
```

- [ ] **Step 2: Verify**

```bash
node -p "require('/Users/anhoev/core/figma-tool/package.json').version"
```

Expected output: `0.3.0`.

---

## Task 5: Add CHANGELOG entry

**Files:**
- Modify: `CHANGELOG.md` (insert above the existing `0.2.1` entry)

- [ ] **Step 1: Insert the new entry**

Insert immediately after the heading line `All notable changes to ...` and before `## 0.2.1 ...`:

```markdown
## 0.3.0 (2026-05-04)

### Added
- `.claude/skills/figma-update-component/SKILL.md` — new Claude Code skill that refreshes an existing React component's visuals from a Figma node while preserving handlers, hooks, props, and types. Triggered automatically when the user pastes a Figma URL alongside an existing file path. Distributed alongside slash commands; install with `figma-tool init` (new projects) or `figma-tool update` (existing).
- `figma-tool doctor` now verifies the skill file is present in the target project.

### Changed
- CLI `--help` banner lists the new skill under "Templates installed".

```

- [ ] **Step 2: Verify**

```bash
head -20 /Users/anhoev/core/figma-tool/CHANGELOG.md
```

Expected: the `## 0.3.0 (2026-05-04)` entry sits at the top, above `## 0.2.1`.

---

## Task 6: Update README

**Files:**
- Modify: `README.md` — add a brief mention of the skill in the features/install section.

- [ ] **Step 1: Read the README to find the right insertion point**

```bash
grep -n "figma-implement\|figma-responsive\|figma-make-reports" /Users/anhoev/core/figma-tool/README.md
```

Identify the section that lists the slash commands (likely a "What's bundled" or "Features" header). The skill is the same kind of artifact — list it next to the slash commands.

- [ ] **Step 2: Add a one-line description**

Append a bullet under the existing slash-command list (use whatever bullet style is already in use):

```markdown
- **Skill `figma-update-component`** — auto-triggers when you paste a Figma URL alongside an existing component file path; refreshes JSX/className from Figma while preserving handlers, hooks, and props.
```

- [ ] **Step 3: Verify the bullet renders correctly in the right section**

```bash
grep -A2 "figma-update-component" /Users/anhoev/core/figma-tool/README.md
```

Expected: the bullet appears once, in the bundled-artifacts section.

---

## Task 7: Smoke test against figma-2

**Files:** No code changes — verification only.

- [ ] **Step 1: Run `figma-tool update` against the figma-2 project**

```bash
cd /Users/anhoev/IdeaProjects/figma-2
node /Users/anhoev/core/figma-tool/bin/figma-tool.mjs update
```

Expected output: includes `~ .claude/skills/figma-update-component/SKILL.md` (it's a fresh file in this project, so it shows under `+` not `~` — verify whichever appears).

- [ ] **Step 2: Verify the skill file is in place**

```bash
cat /Users/anhoev/IdeaProjects/figma-2/.claude/skills/figma-update-component/SKILL.md | head -5
```

Expected: starts with `---\nname: figma-update-component\n...`.

- [ ] **Step 3: Run doctor**

```bash
cd /Users/anhoev/IdeaProjects/figma-2
node /Users/anhoev/core/figma-tool/bin/figma-tool.mjs doctor
```

Expected: the skill check passes (`✓ skill figma-update-component/SKILL.md`). Other checks may fail/warn — that's fine for this verification.

- [ ] **Step 4: Verify Claude Code can discover the skill**

In Claude Code (the user's interactive session, not this agent run):

1. Restart the Claude Code session in `figma-2` so skill discovery picks up the new file.
2. Type a trigger phrase, e.g. *"Update the BottomBar from this Figma URL: <paste>"*
3. Confirm the `figma-update-component` skill name appears in the available-skills list (it shows up in `<system-reminder>` blocks at session start).

This step is a manual user verification — the agent cannot trigger Claude's discovery from inside one session.

---

## Task 8: Existing smoke-test script still passes

**Files:** No code changes — verification only.

- [ ] **Step 1: Run the bundled smoke test**

```bash
cd /Users/anhoev/core/figma-tool
npm run smoke
```

Expected: passes. If the script hard-codes a list of expected files, it may need to be updated — Task 9 covers that.

- [ ] **Step 2: If smoke test fails because of file count mismatch, update `scripts/smoke-test.sh`**

```bash
grep -n "skills\|expected\|count" /Users/anhoev/core/figma-tool/scripts/smoke-test.sh
```

If it counts files or checks a specific list, add `.claude/skills/figma-update-component/SKILL.md` to the expected set. Re-run `npm run smoke`. If the script does not check counts (just verifies `init` exits 0), no edit needed.

---

## Task 9: Publish 0.3.0

**Files:** No code changes — release step.

- [ ] **Step 1: Verify npm auth**

```bash
npm whoami
```

If this returns 401 (current state), the user must `npm login` or refresh their token at https://www.npmjs.com/settings/anhoev/tokens before proceeding. **Do not proceed past this step until `npm whoami` returns the username.**

- [ ] **Step 2: Dry-run publish**

```bash
cd /Users/anhoev/core/figma-tool
npm publish --access public --dry-run
```

Expected: tarball contents include `templates/.claude/skills/figma-update-component/SKILL.md`. Package size around 21–23 kB.

- [ ] **Step 3: Real publish**

```bash
cd /Users/anhoev/core/figma-tool
npm publish --access public
```

Expected: `+ @atc-group/figma-tool@0.3.0`.

- [ ] **Step 4: Verify the published version**

```bash
sleep 5  # registry propagation
npm view @atc-group/figma-tool version
```

Expected output: `0.3.0`.

- [ ] **Step 5: Update the locally-installed global**

```bash
npm install -g @atc-group/figma-tool@0.3.0
ls /opt/homebrew/lib/node_modules/@atc-group/figma-tool/templates/.claude/skills/figma-update-component/SKILL.md
```

Expected: the file is present in the freshly-installed global package — confirms the bundle shipped correctly.

---

## Out of scope (future)

These are intentionally **not** in this plan; track separately as `0.4.0` work:

- Port `.tools/gemini-compare.sh` → `src/cmds/gemini-compare.mjs` and expose as `figma-tool gemini-compare` subcommand.
- Add `figma-tool figma-fetch` subcommand wrapping the Figma MCP/API node dump.
- Add `figma-tool screenshot` subcommand wrapping Playwright capture.
- Replace `.tools/` and `scripts/` template copies with `npx @atc-group/figma-tool <subcmd>` calls inside the slash command markdown bodies.
- Implement the AST-based JSX-vs-logic split as a reusable `src/cmds/refresh-jsx.mjs` library so the SKILL.md body can call it instead of asking Claude to do the AST work each time.

The current plan ships the skill as a **markdown-only** artifact. Claude follows the workflow using existing tools (Figma MCP, Playwright MCP, the legacy `.tools/gemini-compare.sh`). Once the npx subcommand layer lands in 0.4.0, the SKILL.md body can be updated in-place to call `npx @atc-group/figma-tool <subcmd>` instead.
