---
name: figma-implement
description: Use when the user provides a Figma URL and asks Claude to implement / build / generate the design as React + Tailwind code. Triggers on phrases like "implement this Figma", "build this design", "generate code from Figma", or any greenfield Figma-to-code request. For refreshing an existing component instead of building from scratch, use figma-update-component. For responsive support across 6 breakpoints, use figma-responsive.
---

Run the full Figma-to-code pipeline for `$ARGUMENTS`.

All subsequent scripts read `SCREEN_SLUG` and `SCREEN_NAME` env vars to target paths + labels. Export them after Phase 0.5 before invoking any script.

## Phase 0 — Parse & plan

1. Parse URL `https://figma.com/design/:fileKey/:fileName?node-id=a-b`:
   - `fileKey` = segment after `/design/`
   - `nodeId` = query `node-id` with `-` → `:` (e.g. `24941-22123` → `24941:22123`)
2. `TodoWrite` with: Fetch → Derive slug → Assets → Components → Fix gradients/fonts → Render → Gemini compare → Iterate.

## Phase 0.5 — Derive slug from Figma metadata

After `get_metadata` returns the root node, compute:
```
NAME = metadata.name                       // e.g. "Payment/ItemList", "EOD Screen"
SLUG = NAME
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/(^-|-$)/g, '')
  .replace(/-+/g, '-')                     // → "payment-itemlist", "eod-screen"
```

Persist both as shell env:
```bash
export SCREEN_SLUG=<slug>
export SCREEN_NAME="<name>"
```

Record the pair in the TodoWrite so every downstream phase uses the same values.

## Phase 1 — Fetch Figma

Parallel calls:
- `mcp__plugin_figma_figma__get_design_context(fileKey, nodeId)` — reference code + screenshot
- `mcp__plugin_figma_figma__get_metadata(fileKey, nodeId)` — frame hierarchy w/ widths/heights (critical for gradient angle reconstruction)
- `mcp__figma-screenshot__screenshot_to_disk(fileKey, nodeId, "/abs/path/review/${SCREEN_SLUG}/figma-design.png", scale=2)`

Parse metadata — record each frame's `name`, `width`, `height`. Build component split plan: one file per named frame of meaningful size (> 100×50 or containing 3+ children).

## Phase 2 — Download & verify assets

For each `https://www.figma.com/api/mcp/asset/<uuid>` URL in the MCP output:

1. `curl -s -o public/assets/images/<slug>/icon-<name>.png <url>` — download all to a subfolder.
2. **Extension detection** — MCP returns some assets mislabelled as `.png` that are actually SVG. Run `file -b <path>` on each and rename `.png → .svg` when output contains `SVG`:
   ```
   for f in *.png; do
     if file -b "$f" | grep -q SVG; then mv "$f" "${f%.png}.svg"; fi
   done
   ```
3. Create `src/assets/<slug>-images.ts` exporting one const per asset using the final path + extension.

## Phase 3 — Build components (split by Figma hierarchy)

Create one `.tsx` per meaningful Figma frame under `src/components/<slug>/`. Each file starts with:
```
// Figma: <frame name> (<node-id>)
```

**Typography normalization** — Figma MCP emits `font-['Mulish:Bold',sans-serif]` where `Mulish:Bold` doesn't match Google Font `Mulish` → fallback sans-serif renders too bold. Normalize ALL such classes to the base family:
- `font-['Mulish:Bold',sans-serif]` → `font-['Mulish',sans-serif]`
- `font-['Mulish:SemiBold',sans-serif]` → `font-['Mulish',sans-serif]`
- same for `Regular`, `Bold_Italic`, `Medium_Italic`
- Weight/style stays on the separate `font-bold`, `italic` etc. classes.

**Line-height** — CSS `leading-normal` is 1.5 (too loose) vs Figma `leading-[normal]` which is CSS native `normal` (~1.2). Keep `leading-[normal]` verbatim as emitted by MCP.

**SVG `<img>` trap** — If an SVG with `preserveAspectRatio="none"` + `width/height=100%` is rendered through `<img src={svg}>` with `self-stretch` / `w-px`, the `<img>`'s intrinsic ratio can force parent row height to 150+px. For simple dashed dividers replace with `<div className="self-stretch border-l border-dashed border-[#979797]" />`.

## Phase 4 — Fix gradients from Figma MCP

Figma MCP `get_design_context` has two known bugs:
1. **Stop minus signs stripped** — DEV `-74.49%` becomes MCP `74.486%` (breaks ascending order → CSS clamps → banner becomes solid color).
2. **Angle is normalized** (pre-stretch, shape-square); DEV panel shows the visual angle after the vector is stretched by (w, h).

Run the converter to fix stop signs in-place (file-mode handles stops only — angle needs shape dims per-node):
```
npx -y @atc-group/figma-tool convert-gradient src/components/$SCREEN_SLUG/<MainView>.tsx --write
# <MainView>.tsx is whichever root .tsx Phase-3 produced for the root frame
# (component files follow Figma frame names, not a fixed "PaymentScreenView" slug).
```

For each gradient with out-of-order stops, look up the owning frame's `width × height` in the Figma metadata (Phase 1) and compute the DEV angle via the API form:
```
import { convertFigmaMcpGradient } from '@atc-group/figma-tool/convert-gradient';
convertFigmaMcpGradient(mcpString, { width, height });
```
Replace the MCP angle with the returned rounded integer. Formula documented in the tool file; cross-check against Figma DEV panel if pixel-perfect needed.

## Phase 5 — Font smoothing

Ensure `src/index.css` body has:
```css
-webkit-font-smoothing: antialiased;
-moz-osx-font-smoothing: grayscale;
```
Add if missing.

## Phase 6 — Render & screenshot

1. `pkill -f vite; npm run dev > /tmp/vite.log 2>&1 & sleep 3`
2. `mcp__playwright__browser_resize(1024, 600)` (or the design's actual width × height)
3. `mcp__playwright__browser_navigate("http://localhost:5173/")`
4. `mcp__playwright__browser_take_screenshot(filename="impl.png")` → copy to `review/$SCREEN_SLUG/impl_screenshot.png`.

## Phase 7 — Gemini visual diff (loop)

**Requires `GEMINI_API_KEY`.** The tools auto-load `.env.local` or `.env` from project root — if neither file has the key and the env var is unset:
1. Ask the user: *"Gemini API key not found. Paste it here (get one at https://aistudio.google.com/app/apikey), or type skip."*
2. If provided, append to `.env` and add `.env` to `.gitignore` if missing:
   ```bash
   echo "GEMINI_API_KEY=<pasted-key>" >> .env
   grep -qxF '.env' .gitignore 2>/dev/null || echo '.env' >> .gitignore
   ```
3. Then proceed to the compare tool below.

```
npx -y @atc-group/figma-tool gemini-compare review/$SCREEN_SLUG/figma-design.png review/$SCREEN_SLUG/impl_screenshot.png review/$SCREEN_SLUG/gemini-response-v<N>.json
jq -r '.candidates[0].content.parts[0].text' review/$SCREEN_SLUG/gemini-response-v<N>.json > review/$SCREEN_SLUG/gemini-comparison-v<N>.md
```

Read the comparison. Apply fixes in priority order: layout → colors/gradients → typography → shadows → micro-details. Loop Phase 6 + 7 up to 3 rounds or until Gemini reports ≥ 98% match.

Show the user:
- Path to final `review/gemini-comparison-v<N>.md`
- Component files created (paths only)
- Any remaining known deviations + why

## Guard rails

- Stop and ask the user if: (a) Figma URL is unparseable, (b) a Figma node has 20+ children requiring deeper recursion, (c) Gemini API key env not set, (d) dev server fails to start after 10 s.
- Don't commit or push — always local-only.
- Keep `pkill -f vite` at the end to leave the machine clean.
