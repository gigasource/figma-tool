// Detect legacy 0.2.x / 0.3.0-prep artifacts in a target project and offer to delete them.
// Returns { detected: [...], deleted: [...], skipped: [...] }.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

const LEGACY_PATHS = [
  '.claude/commands/figma-implement.md',
  '.claude/commands/figma-responsive.md',
  '.claude/commands/figma-make-reports.md',
  '.claude/skills/figma-update-component',
  '.tools/gemini-compare.sh',
  '.tools/gemini-responsive.mjs',
  '.tools/convert-gradient.mjs',
  'scripts/responsive-check.mjs',
  'scripts/responsive-report.mjs',
];

export async function migrate(target, { yes = false } = {}) {
  const detected = LEGACY_PATHS
    .map((rel) => path.join(target, rel))
    .filter((p) => fs.existsSync(p));

  if (!detected.length) {
    return { detected: [], deleted: [], skipped: [] };
  }

  console.log(`Found ${detected.length} legacy file(s) under ${target}:`);
  for (const p of detected) console.log(`  ${path.relative(target, p)}`);

  const deleted = [];
  const skipped = [];
  const rl = yes ? null : readline.createInterface({ input, output });
  try {
    for (const p of detected) {
      const rel = path.relative(target, p);
      const ans = yes ? 'y' : (await rl.question(`Delete ${rel}? [y/N] `)).trim().toLowerCase();
      if (ans === 'y' || ans === 'yes') {
        fs.rmSync(p, { recursive: true, force: true });
        deleted.push(rel);
      } else {
        skipped.push(rel);
      }
    }
  } finally {
    if (rl) rl.close();
  }
  return { detected: detected.map((p) => path.relative(target, p)), deleted, skipped };
}
