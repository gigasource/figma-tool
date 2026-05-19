import gradient from 'gradient-parser';
import fs from 'node:fs';

/**
 * Figma MCP → DEV gradient reconstruction.
 *
 * Two bugs observed in `mcp__plugin_figma_figma__get_design_context`:
 *
 *  1. STOP SIGN STRIPPED
 *     DEV:  `#25D7FF -74.49%, ..., #25D7FF 145.39%`
 *     MCP:  `rgb(37,215,255)  74.486%, ..., 145.39%`   ← out of order
 *     Fix:  detect out-of-order stops; negate if that restores ascending order.
 *
 *  2. ANGLE IN NORMALIZED SQUARE, NOT VISUAL
 *     Figma stores gradient endpoints in normalized (0..1, 0..1) space of the shape.
 *     MCP exports that normalized CSS angle; DEV panel exports the visual angle after
 *     the vector is stretched by (width, height).
 *     Fix:  with shape size, transform vector = (sin θ·w, −cos θ·h), then re-compute
 *     CSS angle = atan2(dx, −dy).
 *
 *     training mode (w=268, h=30):  MCP 180.979° → 188.68° ≈ DEV 189°
 *     order item   (w=268, h=86):  MCP 178.509° → 175.36° ≈ DEV 175°
 */

const DEG = Math.PI / 180;

const round2 = (n) => Number(n.toFixed(2)).toString();

function fixFigmaMcpStops(stops) {
  const p = (s) => parseFloat(s.length.value);
  const fixed = stops.map((s) => ({ ...s, length: { ...s.length } }));

  // Phase 1: out-of-order → negate to restore ascending (catches cases like
  // training mode where stripped minus breaks ordering).
  for (let i = 0; i < fixed.length; i++) {
    const prev = i > 0 ? p(fixed[i - 1]) : -Infinity;
    const next = i < fixed.length - 1 ? p(fixed[i + 1]) : Infinity;
    const cur = p(fixed[i]);
    if (cur < prev || cur > next) {
      const neg = -cur;
      if (neg >= prev && neg <= next) fixed[i].length.value = round2(neg);
      else fixed[i].length.value = round2(cur);
    } else {
      fixed[i].length.value = round2(cur);
    }
  }

  // Phase 2: ambiguous ascending case. MCP also strips minus from first stop
  // when it stays in order after stripping (e.g. separator -5.08% → 5.08%).
  // Signal: last stop > 100% and first stop is small positive (< 10%) — Figma
  // gradients that extend past 100% usually also extend before 0% symmetrically.
  if (fixed.length >= 2) {
    const firstVal = p(fixed[0]);
    const lastVal = p(fixed[fixed.length - 1]);
    const secondVal = p(fixed[1]);
    if (lastVal > 100 && firstVal > 0 && firstVal < 10 && -firstVal < secondVal) {
      fixed[0].length.value = round2(-firstVal);
    }
  }

  return fixed;
}

function unstretchAngle(mcpAngleDeg, width, height) {
  const θ = mcpAngleDeg * DEG;
  const dxN = Math.sin(θ);
  const dyN = -Math.cos(θ); // CSS: 0° = up, so down component flips
  const dxP = dxN * width;
  const dyP = dyN * height;
  // CSS angle = atan2 of gradient direction, measured clockwise from +y-up.
  let deg = Math.atan2(dxP, -dyP) / DEG;
  if (deg < 0) deg += 360;
  return deg;
}

function convertFigmaMcpGradient(mcpGradient, shape) {
  const ast = gradient.parse(mcpGradient);
  const g = ast[0];

  g.colorStops = fixFigmaMcpStops(g.colorStops);

  if (shape && g.orientation?.type === 'angular') {
    const mcpAngle = parseFloat(g.orientation.value);
    const devAngle = unstretchAngle(mcpAngle, shape.width, shape.height);
    g.orientation.value = Math.round(devAngle).toString();
  }

  return gradient.stringify([g]);
}

function extractGradients(src) {
  const out = [];
  const needle = 'linear-gradient(';
  let i = 0;
  while ((i = src.indexOf(needle, i)) !== -1) {
    let depth = 1;
    let j = i + needle.length;
    while (j < src.length && depth > 0) {
      if (src[j] === '(') depth++;
      else if (src[j] === ')') depth--;
      j++;
    }
    if (depth === 0) out.push(src.slice(i, j));
    i = j;
  }
  return out;
}

function processFile(path, shapeMap = {}) {
  const src = fs.readFileSync(path, 'utf8');
  const gradients = extractGradients(src);
  const changes = [];
  let out = src;
  for (const input of gradients) {
    try {
      const shape = shapeMap[input];
      const fixed = convertFigmaMcpGradient(input, shape);
      if (fixed !== input) {
        changes.push({ input, fixed });
        out = out.split(input).join(fixed);
      }
    } catch {
      // skip
    }
  }
  return { changes, updated: out };
}

// ── CLI ──
if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = process.argv[2];
  if (arg && fs.existsSync(arg) && fs.statSync(arg).isFile()) {
    const { changes, updated } = processFile(arg);
    const write = process.argv.includes('--write');
    console.log(`Scanned ${arg} — ${changes.length} gradient(s) changed.\n`);
    for (const c of changes) {
      console.log('- before:', c.input);
      console.log('+ after: ', c.fixed, '\n');
    }
    if (write && changes.length) {
      fs.writeFileSync(arg, updated);
      console.log(`✓ wrote ${changes.length} fix(es) to ${arg}`);
    } else if (changes.length) {
      console.log('(pass --write to apply)');
    }
  } else {
    const cases = [
      {
        name: 'training mode (24941:22227)',
        shape: { width: 268, height: 30 },
        mcp: 'linear-gradient(180.97883919438397deg, rgb(37, 215, 255) 74.486%, rgba(163, 238, 255, 0.32) 32.629%, rgba(47, 217, 255, 0.32) 65.61%, rgb(37, 215, 255) 145.39%)',
        dev: 'linear-gradient(189deg, #25D7FF -74.49%, rgba(163, 238, 255, 0.32) 32.63%, rgba(47, 217, 255, 0.32) 65.61%, #25D7FF 145.39%)',
      },
      {
        name: 'order item (24941:22271)',
        shape: { width: 268, height: 86 },
        mcp: 'linear-gradient(178.5085269968595deg, rgba(99, 255, 239, 0.6) 33.891%, rgba(51, 128, 140, 0.6) 10.936%, rgba(20, 46, 75, 0.6) 110.87%)',
        dev: 'linear-gradient(175deg, rgba(99, 255, 239, 0.60) -33.89%, rgba(51, 128, 140, 0.60) 10.94%, rgba(20, 46, 75, 0.60) 110.87%)',
      },
      {
        name: 'separator line (24941:22292)',
        shape: { width: 256, height: 1 },
        mcp: 'linear-gradient(106.94561277356408deg, rgb(245, 171, 59) 5.0817%, rgb(202, 44, 213) 35.933%, rgb(54, 168, 255) 103.34%)',
        dev: 'linear-gradient(90deg, #F5AB3B -5.08%, #CA2CD5 35.93%, #36A8FF 103.34%)',
      },
    ];
    for (const c of cases) {
      console.log(`── ${c.name} ──`);
      console.log('MCP:      ', c.mcp);
      console.log('DEV:      ', c.dev);
      console.log('Converted:', convertFigmaMcpGradient(c.mcp, c.shape));
      console.log();
    }
  }
}

export { convertFigmaMcpGradient, fixFigmaMcpStops, unstretchAngle, processFile };
