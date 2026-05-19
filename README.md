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

## Migrating from 0.2.x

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
