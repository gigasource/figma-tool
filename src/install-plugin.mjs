// Copy plugin/ → ~/.claude/plugins/marketplaces/atc/.
// Returns { installedAt, copied: number, updated: number }.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const PLUGIN_INSTALL_DIR = path.join(os.homedir(), '.claude/plugins/marketplaces/atc');

function walk(dir, rel = '') {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, ent.name);
    const sub = rel ? path.join(rel, ent.name) : ent.name;
    if (ent.isDirectory()) out.push(...walk(abs, sub));
    else out.push(sub);
  }
  return out;
}

export function installPlugin(pluginSrcDir, { force = false } = {}) {
  if (!fs.existsSync(pluginSrcDir)) throw new Error(`plugin source missing: ${pluginSrcDir}`);
  fs.mkdirSync(PLUGIN_INSTALL_DIR, { recursive: true });

  let copied = 0;
  let updated = 0;
  for (const rel of walk(pluginSrcDir)) {
    const src = path.join(pluginSrcDir, rel);
    const dst = path.join(PLUGIN_INSTALL_DIR, rel);
    const exists = fs.existsSync(dst);
    if (exists && !force) continue;
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
    fs.chmodSync(dst, fs.statSync(src).mode);
    if (exists) updated++;
    else copied++;
  }
  return { installedAt: PLUGIN_INSTALL_DIR, copied, updated };
}

export { PLUGIN_INSTALL_DIR };
