// Capture 6 PNG screenshots + 1 self-contained DOM snapshot at the 1024 base breakpoint.
// snapshot.html inlines all assets (CSS, images, fonts) — works offline, no dev server needed.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BREAKPOINTS = [768, 900, 1024, 1200, 1280, 1440];
const h16by9 = (w) => Math.round((w * 9) / 16);
const BASE_URL = process.env.RESPONSIVE_URL ?? 'http://localhost:5173';
const SLUG = process.env.SCREEN_SLUG || 'screen';
const OUT = path.resolve('review', SLUG, 'responsive');

fs.mkdirSync(path.join(OUT, 'screenshots'), { recursive: true });
// Clean stale artifacts from previous pipeline.
fs.rmSync(path.join(OUT, 'snapshots'), { recursive: true, force: true });
fs.rmSync(path.join(OUT, 'screenshots-report.html'), { force: true });

async function fetchAsDataUrl(request, url) {
  const resp = await request.get(url);
  if (!resp.ok()) return null;
  const buf = await resp.body();
  const type = (resp.headers()['content-type'] || 'application/octet-stream').split(';')[0];
  return `data:${type};base64,${buf.toString('base64')}`;
}

async function inlineCssUrls(request, cssText, baseUrl) {
  // Find url(...) refs inside CSS, fetch + inline as data URLs.
  const urlRe = /url\((['"]?)([^)'"]+)\1\)/g;
  const urls = new Set();
  let m;
  while ((m = urlRe.exec(cssText))) {
    const u = m[2];
    if (u.startsWith('data:')) continue;
    urls.add(new URL(u, baseUrl).href);
  }
  for (const abs of urls) {
    const dataUrl = await fetchAsDataUrl(request, abs);
    if (dataUrl) cssText = cssText.split(abs).join(dataUrl);
  }
  return cssText;
}

async function buildSelfContainedSnapshot(page, context) {
  const request = context.request;

  // 1. Extract computed CSS (same-origin stylesheets).
  const sameOriginCss = await page.evaluate(() =>
    [...document.styleSheets]
      .flatMap((s) => {
        try {
          return [...s.cssRules].map((r) => r.cssText);
        } catch {
          return [];
        }
      })
      .join('\n')
  );

  // 2. Fetch cross-origin stylesheets (e.g. Google Fonts) manually.
  const crossOriginHrefs = await page.evaluate(() =>
    [...document.querySelectorAll('link[rel="stylesheet"]')]
      .map((l) => l.href)
      .filter((h) => {
        try {
          return new URL(h).origin !== location.origin;
        } catch {
          return false;
        }
      })
  );
  const extraCss = [];
  for (const href of crossOriginHrefs) {
    const resp = await request.get(href);
    if (resp.ok()) extraCss.push(await inlineCssUrls(request, await resp.text(), href));
  }

  // 3. Inline images directly in the live DOM (converts <img src="/assets/..." />
  //    to <img src="data:...;base64,..." /> before serialization).
  await page.evaluate(async () => {
    async function toDataUrl(url) {
      const r = await fetch(url);
      const blob = await r.blob();
      return await new Promise((resolve) => {
        const fr = new FileReader();
        fr.onload = () => resolve(fr.result);
        fr.readAsDataURL(blob);
      });
    }
    for (const img of [...document.images]) {
      const src = img.currentSrc || img.src;
      if (src.startsWith('http') || src.startsWith('/')) {
        try {
          img.src = await toDataUrl(src);
          img.removeAttribute('srcset');
        } catch {}
      }
    }
  });

  // 4. Build HTML with everything inlined.
  let html = await page.content();

  // Strip Vite dev-only scripts (will 404 offline).
  html = html.replace(/<script[^>]*src="[^"]*\/@vite\/client"[^>]*>\s*<\/script>/g, '');
  html = html.replace(/<script[^>]*src="[^"]*\/@react-refresh"[^>]*>\s*<\/script>/g, '');
  html = html.replace(/<script type="module" src="[^"]*\/src\/main\.tsx[^"]*"[^>]*>\s*<\/script>/g, '');
  html = html.replace(/<script type="module">[\s\S]*?RefreshRuntime[\s\S]*?<\/script>/g, '');

  // Remove <link rel=stylesheet> and <style> — replaced by inlined CSS.
  html = html.replace(/<link[^>]+rel=["']stylesheet["'][^>]*\/?>/g, '');
  html = html.replace(/<style[^>]*>[\s\S]*?<\/style>/g, '');

  const inlinedCss = await inlineCssUrls(request, sameOriginCss + '\n' + extraCss.join('\n'), BASE_URL);
  html = html.replace('</head>', `<style>${inlinedCss}</style></head>`);

  return html;
}

const browser = await chromium.launch();
try {
  for (const width of BREAKPOINTS) {
    const context = await browser.newContext({ viewport: { width, height: h16by9(width) } });
    const page = await context.newPage();
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.screenshot({
      path: path.join(OUT, 'screenshots', `${SLUG}-${width}.png`),
      fullPage: false,
    });
    if (width === 1024) {
      const html = await buildSelfContainedSnapshot(page, context);
      fs.writeFileSync(path.join(OUT, 'snapshot.html'), html);
    }
    await context.close();
    console.log(`✓ ${width}`);
  }
} finally {
  await browser.close();
}
