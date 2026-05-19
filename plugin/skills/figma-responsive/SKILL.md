---
name: figma-responsive
description: Use when the user provides a Figma URL and wants the implementation to support multiple viewport widths — phrases like "responsive Figma implementation", "implement this Figma with 6 breakpoints", "Figma with HTML and PDF reports", "responsive design from Figma". This skill chains the figma-implement workflow then adds Phases 8–12 for breakpoint scaling and report generation. For single-viewport implementation use figma-implement.
---

Full Figma-to-responsive pipeline for `$ARGUMENTS`.

This runs `figma-implement` Phases 0–7 first (base implementation + Gemini 1024 parity), then adds Phases 8–12 for responsive + reports.

All paths + titles below come from `SCREEN_SLUG` / `SCREEN_NAME` env vars derived by Phase 0.5 (see the figma-implement skill). If running `figma-responsive` standalone (without chaining), derive them first from `get_metadata` — same algorithm:
```
NAME = metadata.name
SLUG = NAME.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'').replace(/-+/g,'-')
export SCREEN_SLUG=$SLUG SCREEN_NAME="$NAME"
```

---

## Phase 0–7 — Base implementation

Follow the figma-implement skill verbatim. Outputs expected at end:
- Component tree under `src/components/<slug>/` split by Figma hierarchy.
- Assets in `public/assets/images/<slug>/` + asset module `src/assets/<slug>-images.ts`.
- `review/figma-design.png` and `review/impl_screenshot.png` at base viewport.
- Fonts normalized, gradients converted via `npx -y @atc-group/figma-tool convert-gradient`, anti-alias smoothing on body.
- `review/gemini-comparison-v<N>.md` at ≥ 98 % base parity.

Only proceed to Phase 8 once base parity is accepted.

---

## Phase 8 — Responsive infra

### 8.1 Tailwind breakpoints

Extend `src/index.css` `@theme` block (keep existing tokens):
```css
@theme {
  /* keep existing --font-* tokens */
  --breakpoint-xs: 768px;
  --breakpoint-sm: 900px;
  --breakpoint-base: 1024px;
  --breakpoint-md: 1200px;
  --breakpoint-lg: 1280px;
  --breakpoint-xl: 1440px;
}
```

### 8.2 `useViewportScale` hook

Create `src/hooks/useViewportScale.ts`:
```ts
import { useEffect } from 'react';

const MIN = 768 / 1024;  // 0.75
const MAX = 1440 / 1024; // 1.40625

export function useViewportScale() {
  useEffect(() => {
    const apply = () => {
      const raw = window.innerWidth / 1024;
      const clamped = Math.max(MIN, Math.min(MAX, raw));
      document.documentElement.style.setProperty('--scale', String(clamped));
    };
    apply();
    window.addEventListener('resize', apply);
    return () => window.removeEventListener('resize', apply);
  }, []);
}
```

Call the hook once from `src/App.tsx` before the render return.

### 8.3 Anti-FOUC inline script

Edit `index.html`. Add inside `<head>` **before** any module script:
```html
<script>
  (function () {
    var w = window.innerWidth;
    var s = Math.max(0.75, Math.min(1.40625, w / 1024));
    document.documentElement.style.setProperty('--scale', String(s));
  })();
</script>
```

### 8.4 Tokens reference doc

Create `src/styles/responsive-tokens.md` with the typography + spacing maps (see below). Docs-only, not imported.

---

## Phase 9 — Scale dimensional values

For every component under `src/components/<slug>/`:

**Scale via `calc(var(--scale) * Npx)` for:**
- widths (`w-[Npx]`, `min-w-[Npx]`, `max-w-[Npx]`)
- heights (`h-[Npx]`, `min-h-[Npx]`)
- icon sizes (`size-[Npx]`)
- border radii (`rounded-[Npx]`)
- outer padding of panels/cards (`p-[Npx]`, `pb-[Npx]`, etc. — only when they define the panel size, not internal text spacing)

**Leave untouched (Phase 10 handles these):**
- `text-[Npx]` typography
- `gap-[Npx]`, internal `px-/py-`
- border widths (`border`, `border-2`)
- 1-px separators (`h-[1px]`)

**Root wrapper:** the screen root changes from `max-w-[Npx] max-h-[Npx] mx-auto` → `w-screen h-screen` + `overflow-hidden`.

**Use Tailwind arbitrary class syntax, not inline `style={{}}`** — keeps cascade consistent with the Phase 10 breakpoint variants.

Verification each file: `npx -y @atc-group/figma-tool responsive-check` and check the base-width PNG byte size stays within ±1 % of pre-refactor baseline.

---

## Phase 10 — Typography + spacing breakpoint variants

Mobile-first cumulative: no-prefix = xs band (≥768), add a variant only at the breakpoint where the value changes vs the previous band.

### Typography map (px)
| base | xs | sm | md | lg | xl |
| --- | --- | --- | --- | --- | --- |
| 10 | 10 | 10 | 11 | 11 | 11 |
| 12 | 11 | 11 | 13 | 13 | 14 |
| 13 | 12 | 12 | 14 | 14 | 15 |
| 14 | 13 | 13 | 15 | 16 | 16 |
| 15 | 14 | 14 | 16 | 17 | 17 |
| 16 | 14 | 15 | 17 | 18 | 18 |
| 18 | 16 | 17 | 19 | 20 | 20 |
| 20 | 18 | 18 | 21 | 22 | 22 |

Example `text-[14px]` → `text-[13px] md:text-[15px] lg:text-[16px]`.

### Spacing map (px, canonical set {2,4,6,8,12,16,20,24,28,32,36,40})
| base | xs | sm | md | lg | xl |
| --- | --- | --- | --- | --- | --- |
| 2 | 2 | 2 | 2 | 2 | 2 |
| 4 | 4 | 4 | 4 | 4 | 4 |
| 6 | 4 | 6 | 6 | 8 | 8 |
| 8 | 6 | 8 | 8 | 12 | 12 |
| 10 | 8 | 8 | 12 | 12 | 12 |
| 12 | 8 | 12 | 12 | 16 | 16 |
| 16 | 12 | 16 | 20 | 20 | 24 |

Example `gap-[8px]` → `gap-[6px] sm:gap-[8px] lg:gap-[12px]`.

Touch every `text-[Npx]` and every non-scaled spacing (`gap-*`, `px-*`, `py-*`, `p-*`, `pl-*`, `pr-*`, `pb-*`, `pt-*`) in each component.

---

## Phase 11 — Reports

### 11.1 Playwright check script

Run `npx -y @atc-group/figma-tool responsive-check` (shipped with `@atc-group/figma-tool`).

Create `scripts/responsive-check.mjs` that captures 6 PNGs (16:9 aspect) + 1 self-contained DOM snapshot at 1024.

Key requirements:
- `BREAKPOINTS = [768, 900, 1024, 1200, 1280, 1440]`; `height = Math.round(width * 9 / 16)`.
- At width 1024, build **self-contained** `snapshot.html`: extract computed CSS via `page.evaluate(() => [...document.styleSheets].flatMap(…))`, fetch cross-origin stylesheets through `context.request.get()`, inline all `<img>` sources as `data:…;base64,…`, strip Vite dev scripts (`/@vite/client`, `/@react-refresh`, `/src/main.tsx`).
- Rename local `URL` constant to `BASE_URL` — the global `URL` constructor is needed for resolving CSS `url(...)` refs.
- Output dir: `review/$SCREEN_SLUG/responsive/` (`OUT = path.resolve('review', SLUG, 'responsive')`). Each screen gets its own folder — no clobbering when multiple screens share a repo.
- Clean stale artifacts at start: remove legacy `review/$SCREEN_SLUG/responsive/snapshots/` dir and old `screenshots-report.html`.

Reference implementation: `/Users/anhoev/IdeaProjects/figma-2/scripts/responsive-check.mjs`.

### 11.2 Report generator script

Run `npx -y @atc-group/figma-tool responsive-report` (shipped with `@atc-group/figma-tool`).

Create `scripts/responsive-report.mjs` that emits 2 self-contained files:

**`dom-report.html`** — single file. Embeds `snapshot.html` once as base64 in a `<script type="text/plain-base64">` tag, runtime creates a Blob URL, all 6 iframes share it:
```html
<script id="snap" type="text/plain-base64">${snapshotB64}</script>
<script>
  const html = atob(document.getElementById('snap').textContent);
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  for (const f of document.querySelectorAll('iframe')) f.src = url;
</script>
```

**`<slug>-responsive.pdf`** — Playwright `page.pdf()` with 6 landscape A4 pages, 1 per breakpoint. Images inlined as base64 (required — `file://` URLs get blocked inside `page.setContent`).

Reference implementation: `/Users/anhoev/IdeaProjects/figma-2/scripts/responsive-report.mjs`.

### 11.3 Run pipeline

```bash
# Dev server must be up for the capture pass (snapshot inlines assets by fetching them).
export SCREEN_SLUG=<slug> SCREEN_NAME="<display name>"
pkill -f vite; npm run dev > /tmp/vite.log 2>&1 & sleep 4

npx -y @atc-group/figma-tool responsive-check    # 6 PNG + 1 snapshot.html
npx -y @atc-group/figma-tool responsive-report   # dom-report.html + <slug>-responsive.pdf
```

Expected under `review/$SCREEN_SLUG/responsive/`:
- `screenshots/$SCREEN_SLUG-{768,900,1024,1200,1280,1440}.png` (16:9)
- `snapshot.html` — opens offline, ~1 MB
- `dom-report.html` — opens offline, ~1.3 MB
- `$SCREEN_SLUG-responsive.pdf` — 6 landscape pages, ~1.3 MB

---

## Phase 12 — Gemini responsive review

**Requires `GEMINI_API_KEY`.** The tool auto-loads `.env.local` or `.env` from project root — if neither file has the key and the env var is unset:
1. Ask the user: *"Gemini API key not found. Paste it here (get one at https://aistudio.google.com/app/apikey), or type skip."*
2. If provided, append to `.env` + ensure it is gitignored:
   ```bash
   echo "GEMINI_API_KEY=<pasted-key>" >> .env
   grep -qxF '.env' .gitignore 2>/dev/null || echo '.env' >> .gitignore
   ```
3. Then proceed with the tool below.

`npx -y @atc-group/figma-tool gemini-responsive` (shipped with `@atc-group/figma-tool`) sends `review/$SCREEN_SLUG/figma-design.png` + the 6 breakpoint PNGs to Gemini 3.1 Pro Preview with a focused prompt (overflow / cross-breakpoint consistency / font-step smoothness / regressions).

Run:
```bash
npx -y @atc-group/figma-tool gemini-responsive review/$SCREEN_SLUG/responsive/gemini-response-v1.json
jq -r '.candidates[0].content.parts[0].text' \
  review/$SCREEN_SLUG/responsive/gemini-response-v1.json > review/$SCREEN_SLUG/responsive/gemini-review-v1.md
```

Triage findings into:
1. Overflow/clipping → fix first (usually a non-scaled dimensional token).
2. Font-step > 2 px between adjacent breakpoints → adjust the typography map + component variants.
3. Cramped / sparse spacing → adjust the spacing map + variants.
4. Style micro-tune → backlog, not a responsive blocker.
5. Accepted trade-off → note in acceptance doc.

Loop Phase 11.3 + Phase 12 up to 3 rounds or until cat 1–3 issues are gone.

Final: write `review/$SCREEN_SLUG/responsive/acceptance.md` listing delivered breakpoints, mechanism summary, triage outcomes, and residual follow-ups.

---

## Guard rails

- Stop and escalate: unparseable URL, >20 top-level frames, Gemini 503/auth error that persists after retry, dev server fails to start.
- No git commits (project rule `ko dùng git commit`).
- Kill Vite at end: `pkill -f vite`.
- `useViewportScale` + Tailwind breakpoint values MUST stay in sync. Never change one map without updating the hook clamp and the tokens doc.
