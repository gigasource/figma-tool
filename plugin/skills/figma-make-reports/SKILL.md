---
name: figma-make-reports
description: Use when the user wants to regenerate the 6 responsive screenshots, dom-report.html, and PDF for a screen that has already been processed by figma-responsive — i.e. when only the report artifacts need refreshing, not the implementation. Triggers on phrases like "regenerate the responsive reports", "refresh dom-report", "rebuild the PDF for slug X". Skips the figma-implement and figma-responsive Phases 0–10.
---

Run the responsive report pipeline for `$ARGUMENTS`.

Generates screenshots + HTML/PDF reports under `review/$SCREEN_SLUG/responsive/` using the pre-installed scripts.

## Usage

```
figma-make-reports <screen-slug> [<display-name>]
```

- `<screen-slug>` — kebab-case slug (e.g. `payment-itemlist`). Used as the folder under `review/` and the PNG / PDF filename prefix.
- `<display-name>` — human label used in report titles. Defaults to the slug with hyphens converted to spaces, title-cased.

If no args given, reads the existing `SCREEN_SLUG` / `SCREEN_NAME` env or falls back to `screen` / `Screen`.

## Pipeline

If the target project has the `"report"` script in `package.json`:
```json
"scripts": {
  "report": "npx -y @atc-group/figma-tool responsive-check && npx -y @atc-group/figma-tool responsive-report"
}
```

one-liner:
```bash
pkill -f vite; npm run dev > /tmp/vite.log 2>&1 & sleep 4
SCREEN_SLUG=<slug> SCREEN_NAME="<display name>" npm run report
pkill -f vite
```

Otherwise run the two scripts manually:
```bash
export SCREEN_SLUG="${1:-${SCREEN_SLUG:-screen}}"
export SCREEN_NAME="${2:-${SCREEN_NAME:-$SCREEN_SLUG}}"

pkill -f vite; npm run dev > /tmp/vite.log 2>&1 & sleep 4

npx -y @atc-group/figma-tool responsive-check    # 6 PNG + 1 snapshot.html
npx -y @atc-group/figma-tool responsive-report   # dom-report.html + <slug>-responsive.pdf

pkill -f vite
```

## Expected outputs

Under `review/$SCREEN_SLUG/responsive/`:

- `screenshots/$SCREEN_SLUG-{768,900,1024,1200,1280,1440}.png` (16:9)
- `snapshot.html` — opens offline, ~1 MB
- `dom-report.html` — opens offline, ~1.3 MB
- `$SCREEN_SLUG-responsive.pdf` — 6 landscape pages, ~1.3 MB

## Preconditions

- `scripts/responsive-check.mjs` + `scripts/responsive-report.mjs` exist (installed via `figma-tool init`).
- `useViewportScale` hook + `@theme` breakpoints already wired up (Phases 8–10 of `figma-responsive`).
- `playwright` installed (`npm i -D playwright` + `npx playwright install chromium` first time).

## Guard rails

- Always `pkill -f vite` at the end.
- Don't re-create the scripts — they live in [scripts/](scripts/) from `figma-tool init`.
- Project rule: no git commit.
