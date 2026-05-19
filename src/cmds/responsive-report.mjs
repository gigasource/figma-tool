// Emit 2 artifacts:
//   - dom-report.html: self-contained, 6 iframes share one embedded snapshot via blob URL.
//   - <slug>-responsive.pdf: 1 landscape page per breakpoint, screenshot fills the page.
// SCREEN_SLUG / SCREEN_NAME env vars parameterize paths + titles (default: "screen" / "Screen").
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BREAKPOINTS = [768, 900, 1024, 1200, 1280, 1440];
const h16by9 = (w) => Math.round((w * 9) / 16);
const SLUG = process.env.SCREEN_SLUG || 'screen';
const NAME = process.env.SCREEN_NAME || 'Screen';
const OUT = path.resolve('review', SLUG, 'responsive');

// ── dom-report.html (self-contained, single file) ─────────────────
// Snapshot inlined once as base64; runtime decodes into a shared blob URL, all iframes point at it.
const snapshotB64 = fs.readFileSync(path.join(OUT, 'snapshot.html')).toString('base64');

const iframeCell = (w) => `
  <div style="display:flex;flex-direction:column;gap:8px;align-items:flex-start">
    <h3 style="color:#eee;font:14px/1 -apple-system,sans-serif;margin:0">${w}\u00d7${h16by9(w)}</h3>
    <iframe data-bp="${w}" width="${w}" height="${h16by9(w)}" style="border:1px solid #444;background:#000"></iframe>
  </div>`;

const domHtml = `<!doctype html>
<html><head><meta charset="utf-8"><title>${NAME} — DOM iframes</title></head>
<body style="background:#222;padding:24px;font:14px/1.4 -apple-system,sans-serif">
  <h1 style="color:#fff;margin:0 0 16px">${NAME} — DOM iframes</h1>
  <div style="display:flex;flex-wrap:wrap;gap:32px">
    ${BREAKPOINTS.map(iframeCell).join('\n')}
  </div>
  <script id="snap" type="text/plain-base64">${snapshotB64}</script>
  <script>
    const b64 = document.getElementById('snap').textContent;
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const blob = new Blob([bytes], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    for (const f of document.querySelectorAll('iframe')) f.src = url;
  </script>
</body></html>`;

fs.writeFileSync(path.join(OUT, 'dom-report.html'), domHtml);
console.log('✓ dom-report.html (self-contained)');

// ── ${SLUG}-responsive.pdf ───────────────────────────────────────
const pdfHtml = `<!doctype html>
<html><head><meta charset="utf-8">
<style>
  body { margin: 0; font: 14px -apple-system, sans-serif; }
  section { page-break-after: always; padding: 10mm; box-sizing: border-box; height: 100vh; display: flex; flex-direction: column; }
  section:last-child { page-break-after: auto; }
  h2 { margin: 0 0 6mm; font-size: 14pt; }
  img { width: 100%; height: auto; object-fit: contain; border: 1px solid #888; }
</style></head>
<body>
${BREAKPOINTS.map((w) => {
  const b64 = fs.readFileSync(path.join(OUT, 'screenshots', `${SLUG}-${w}.png`)).toString('base64');
  return `  <section>
    <h2>${NAME} @ ${w}\u00d7${h16by9(w)}</h2>
    <img src="data:image/png;base64,${b64}" alt="${w}x${h16by9(w)}" />
  </section>`;
}).join('\n')}
</body></html>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.setContent(pdfHtml, { waitUntil: 'load' });
  await page.pdf({
    path: path.join(OUT, `${SLUG}-responsive.pdf`),
    format: 'A4',
    landscape: true,
    printBackground: true,
    margin: { top: '0mm', bottom: '0mm', left: '0mm', right: '0mm' },
  });
} finally {
  await browser.close();
}
console.log(`✓ ${SLUG}-responsive.pdf`);
