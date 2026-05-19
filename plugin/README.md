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
