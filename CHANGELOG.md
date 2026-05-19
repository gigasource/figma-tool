# Changelog

All notable changes to `@atc-group/figma-tool`. Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## 0.4.0 (2026-05-05)

### Changed (breaking)
- **Distribution model rewritten.** `@atc-group/figma-tool` is now a Claude Code **plugin installer** instead of a per-project template copier. `figma-tool init` populates `~/.claude/plugins/marketplaces/atc/` rather than copying files into `cwd`. Activate inside Claude Code with `/plugins marketplace add ~/.claude/plugins/marketplaces/atc/` then `/plugins install atc`. Skills surface as `atc:figma-implement`, `atc:figma-responsive`, `atc:figma-make-reports`, `atc:figma-update-component`.
- **Slash commands removed.** `/figma-implement`, `/figma-responsive`, `/figma-make-reports` no longer exist. Their content moved to the same-named skills which auto-trigger by description match.
- **`.tools/` and `scripts/` no longer copied.** The 5 ex-scripts (`gemini-compare`, `gemini-responsive`, `convert-gradient`, `responsive-check`, `responsive-report`) now run via `figma-tool <subcmd>` (or `npx -y @atc-group/figma-tool <subcmd>`). Skill bodies invoke them through that path.
- **Default Gemini model bumped** to `gemini-3.1-pro-preview` (was `gemini-2.5-pro` in 0.2.x). Override via `GEMINI_MODEL`.

### Added
- `atc:figma-update-component` skill — refreshes existing component visuals from Figma while preserving handlers/hooks/props (folded in from the unreleased 0.3.0 prep work).
- `figma-tool migrate` — interactive cleanup of legacy 0.2.x files in a target project.
- `figma-tool uninstall` — remove the installed plugin (`--yes` to skip confirmation).
- `figma-tool <subcmd>` router for the 5 ex-scripts.
- npm package `exports` field — `convertFigmaMcpGradient` importable from `@atc-group/figma-tool/convert-gradient` after `npm i @atc-group/figma-tool`.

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

### Note

`0.3.0` was prepared but never published — its per-project skill format is superseded by the `atc:figma-update-component` skill in this release.

## 0.2.1 (2026-05-04)

### Changed
- Default Gemini model bumped from `gemini-2.5-pro` to `gemini-3.1-pro-preview` in `.tools/gemini-compare.sh` and `.tools/gemini-responsive.mjs`. Override via `GEMINI_MODEL` env var unchanged.

## 0.2.0 (2026-04-17)

### Added
- `/figma-make-reports <slug> [name]` slash command — regenerate screenshots + `dom-report.html` + PDF without re-running the full `/figma-responsive` pipeline.
- `figma-tool doctor [--target <dir>]` — verify a target project has the peer deps, the `--scale` anti-FOUC script in `index.html`, the `useViewportScale` hook, and the 6 `@theme` breakpoints.
- Post-`init` hint: prints the three follow-up commands (peer deps / chromium / doctor). Suppress with `--no-hint`.
- `npm run smoke` — self-contained smoke test for `init` / second-init / `update` / `list`.

### Changed
- Scripts + Gemini tool write under `review/<SCREEN_SLUG>/` so multiple screens coexist in one repo.
- Slash commands skip creating `scripts/responsive-*.mjs` + `.tools/gemini-responsive.mjs` when the files already exist (installed by `figma-tool init`).
- `package.json` — repo/homepage/bugs metadata, npm-conventional fields.

### Removed
- Deprecated `.tools/gemini-responsive.sh` and `.tools/gemini-responsive-focused.mjs` (superseded by `.tools/gemini-responsive.mjs`).

## 0.1.0 (2026-04-17)

### Added
- Initial package with `/figma-implement` + `/figma-responsive` slash commands, `.tools/` utilities, and responsive capture scripts.
- `figma-tool init` / `update` / `list` CLI.
- Source-of-truth sync from `figma-2` project via `scripts/sync-from-figma2.sh`.
