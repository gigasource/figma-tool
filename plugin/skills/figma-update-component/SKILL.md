---
name: figma-update-component
description: Use when the user wants to update an existing React component to match a new or revised Figma design while preserving handlers, hooks, props, and other logic. Triggers on phrases like "cập nhật component từ figma", "update component from figma", "refresh styles from figma", or when the user pastes a Figma node URL alongside a request to update existing code (not build from scratch — for that use figma-implement).
---

# figma-update-component

Update an existing React component's visuals to match a Figma node, **preserving all logic** (imports, hooks, event handlers, state, props, types).

## When to use

- User points at an existing component file (or asks Claude to find it) AND a Figma URL.
- The intent is *refresh* / *resync*, not *create from scratch*. For greenfield generation use `figma-implement`.

## Prerequisites

Run `figma-tool doctor` first. The project must already have:
- `@atc-group/figma-tool` installed globally (`npm i -g @atc-group/figma-tool`) so `npx` calls resolve fast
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

**d. Generate the refreshed JSX tree** from the Figma node JSON. Reuse the mapping logic from `figma-implement` Phase 4 (assets, fonts, colors, spacing). For gradients, call `npx -y @atc-group/figma-tool convert-gradient` per the existing convention. Tailwind class strings should match the project's existing conventions (check `src/index.css` `@theme` for breakpoint tokens).

**e. Reassemble.** Replace the JSX subtree in the AST while keeping all surrounding nodes (imports, types, hooks, handlers) intact. Generate code, write back to the file.

**f. Verify build.** Run `npm run lint` and `npx tsc --noEmit`. If either fails, fix the issue (likely a missing import for new icons/components) before continuing.

**g. Re-screenshot.** Restart dev server if needed; capture `review/<slug>/update/after-<Name>.png`.

**h. Gemini diff.** Run:

```bash
SCREEN_SLUG=<slug>/update npx -y @atc-group/figma-tool gemini-compare \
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
- **Never** delete the file or replace it wholesale (that's `figma-implement`'s job, not this skill's).
