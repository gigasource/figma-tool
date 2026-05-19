// Remove ~/.claude/plugins/marketplaces/atc/ entirely. Caller is responsible for confirmation.
import fs from 'node:fs';
import { PLUGIN_INSTALL_DIR } from './install-plugin.mjs';

export function uninstallPlugin() {
  if (!fs.existsSync(PLUGIN_INSTALL_DIR)) {
    return { removed: false, reason: 'not installed' };
  }
  fs.rmSync(PLUGIN_INSTALL_DIR, { recursive: true, force: true });
  return { removed: true, path: PLUGIN_INSTALL_DIR };
}
