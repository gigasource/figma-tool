// Read-only diagnostic. Verifies plugin install + project peer deps + responsive infra.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { PLUGIN_INSTALL_DIR } from './install-plugin.mjs';

const REQUIRED_DEPS = ['playwright', 'gradient-parser'];
const REQUIRED_BREAKPOINTS = ['xs', 'sm', 'base', 'md', 'lg', 'xl'];
const EXPECTED_SKILLS = ['figma-implement', 'figma-responsive', 'figma-make-reports', 'figma-update-component'];

function pass(label)        { return { ok: true,  label }; }
function fail(label, hint)  { return { ok: false, label, hint }; }
function warn(label, hint)  { return { ok: null,  label, hint }; }

function readJson(p) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } }

function checkPluginInstall() {
  const checks = [];
  const manifest = path.join(PLUGIN_INSTALL_DIR, '.claude-plugin/plugin.json');
  checks.push(fs.existsSync(manifest)
    ? pass(`plugin manifest @ ${manifest}`)
    : fail('plugin manifest missing', 'run `figma-tool init`'));
  const skillsDir = path.join(PLUGIN_INSTALL_DIR, 'skills');
  for (const s of EXPECTED_SKILLS) {
    const p = path.join(skillsDir, s, 'SKILL.md');
    checks.push(fs.existsSync(p)
      ? pass(`skill ${s}`)
      : fail(`skill ${s} missing`, 'run `figma-tool update`'));
  }
  return checks;
}

function checkPeerDeps(target) {
  const pkg = readJson(path.join(target, 'package.json'));
  if (!pkg) return [warn('package.json not readable in cwd', 'no project peer-dep checks ran')];
  const all = { ...pkg.dependencies, ...pkg.devDependencies };
  return REQUIRED_DEPS.map((dep) =>
    all[dep] ? pass(`peer dep ${dep}@${all[dep]}`)
             : fail(`peer dep ${dep} missing`, `npm i -D ${dep}`));
}

function checkAntiFouc(target) {
  const p = path.join(target, 'index.html');
  if (!fs.existsSync(p)) return warn('index.html not in cwd', 'project peer-dep check skipped');
  const html = fs.readFileSync(p, 'utf8');
  return /--scale/.test(html) && /window\.innerWidth/.test(html) && /\/\s*1024/.test(html)
    ? pass('index.html anti-FOUC script')
    : fail('index.html anti-FOUC script missing', 'see figma-responsive skill Phase 8.3');
}

function checkHook(target) {
  const p = path.join(target, 'src/hooks/useViewportScale.ts');
  return fs.existsSync(p) ? pass('useViewportScale hook') : warn('useViewportScale hook missing', 'see figma-responsive skill Phase 8.2');
}

function checkBreakpoints(target) {
  const p = path.join(target, 'src/index.css');
  if (!fs.existsSync(p)) return [warn('src/index.css not in cwd', 'breakpoint check skipped')];
  const css = fs.readFileSync(p, 'utf8');
  return REQUIRED_BREAKPOINTS.map((bp) =>
    new RegExp(`--breakpoint-${bp}\\s*:`).test(css)
      ? pass(`@theme breakpoint --breakpoint-${bp}`)
      : fail(`@theme breakpoint --breakpoint-${bp} missing`, 'see figma-responsive skill Phase 8.1'));
}

function checkGeminiKey() {
  return process.env.GEMINI_API_KEY
    ? pass('GEMINI_API_KEY set')
    : warn('GEMINI_API_KEY not set', 'required by gemini-compare/gemini-responsive — get a key at https://aistudio.google.com/app/apikey');
}

function checkChromium() {
  const cache = path.join(os.homedir(), 'Library/Caches/ms-playwright');
  if (!fs.existsSync(cache)) return warn('Playwright chromium not found', 'npx playwright install chromium  (macOS path)');
  const dirs = fs.readdirSync(cache).filter((n) => n.startsWith('chromium'));
  return dirs.length ? pass(`Playwright chromium (${dirs[0]})`) : warn('Playwright chromium not found', 'npx playwright install chromium');
}

export function doctor(target) {
  if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) {
    console.error(`target is not a directory: ${target}`);
    return 2;
  }
  const checks = [
    ...checkPluginInstall(),
    ...checkPeerDeps(target),
    checkAntiFouc(target),
    checkHook(target),
    ...checkBreakpoints(target),
    checkGeminiKey(),
    checkChromium(),
  ];
  let failed = 0, soft = 0;
  for (const c of checks) {
    const icon = c.ok === true ? '✓' : c.ok === false ? '✗' : '~';
    console.log(`  ${icon} ${c.label}`);
    if (c.ok === false) { failed++; console.log(`      → ${c.hint}`); }
    else if (c.ok === null) { soft++; console.log(`      → ${c.hint}`); }
  }
  const total = checks.length;
  const passed = total - failed - soft;
  console.log(`\n${passed}/${total} passed${failed ? `, ${failed} failing` : ''}${soft ? `, ${soft} soft-warn` : ''}.`);
  return failed ? 1 : 0;
}
