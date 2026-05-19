#!/usr/bin/env node
// figma-tool CLI — Claude Code plugin installer + ex-script subcommands.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { installPlugin, PLUGIN_INSTALL_DIR } from '../src/install-plugin.mjs';
import { uninstallPlugin } from '../src/uninstall.mjs';
import { migrate } from '../src/migrate.mjs';
import { doctor } from '../src/doctor.mjs';

const __filename = fileURLToPath(import.meta.url);
const PKG_ROOT = path.resolve(path.dirname(__filename), '..');
const PLUGIN_SRC = path.join(PKG_ROOT, 'plugin');
const CMDS_DIR = path.join(PKG_ROOT, 'src/cmds');

const SUBCOMMANDS = {
  'gemini-compare':     'gemini-compare.mjs',
  'gemini-responsive':  'gemini-responsive.mjs',
  'convert-gradient':   'convert-gradient.mjs',
  'responsive-check':   'responsive-check.mjs',
  'responsive-report':  'responsive-report.mjs',
};

function usage() {
  console.log(`figma-tool — install the atc Claude Code plugin and run its scripts

Plugin install:
  figma-tool init                   install plugin to ~/.claude/plugins/marketplaces/atc/ (skip if exists)
  figma-tool update                 force-overwrite the installed plugin
  figma-tool uninstall              remove the installed plugin (asks for confirmation)
  figma-tool list                   print the installed plugin's skill names
  figma-tool doctor [--target <d>]  verify plugin install + project peer deps + breakpoints

Per-project migration:
  figma-tool migrate [--target <d>] [--yes]
                                    delete legacy 0.2.x files (.tools/, scripts/, .claude/commands/figma-*.md, .claude/skills/figma-update-component/)

Ex-script subcommands (run from a project root):
  figma-tool gemini-compare <figma.png> <impl.png> <out.json>
  figma-tool gemini-responsive <out.json> [<figma-design-path>]
  figma-tool convert-gradient [args…]
  figma-tool responsive-check
  figma-tool responsive-report

Activation in Claude Code (one-time after init):
  /plugins marketplace add ~/.claude/plugins/marketplaces/atc/
  /plugins install atc
`);
}

function parseArgs(argv) {
  const out = { _: [], flags: {} };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--target')      out.flags.target = argv[++i];
    else if (a === '--force')  out.flags.force = true;
    else if (a === '--yes' || a === '-y')   out.flags.yes = true;
    else if (a === '-h' || a === '--help')  out.flags.help = true;
    else out._.push(a);
  }
  return out;
}

async function confirm(question) {
  const rl = readline.createInterface({ input, output });
  try {
    const ans = (await rl.question(`${question} [y/N] `)).trim().toLowerCase();
    return ans === 'y' || ans === 'yes';
  } finally { rl.close(); }
}

const { _, flags } = parseArgs(process.argv.slice(2));
const cmd = _[0];

if (flags.help || !cmd) { usage(); process.exit(cmd ? 0 : 1); }

if (cmd === 'init' || cmd === 'update') {
  const force = cmd === 'update' ? true : Boolean(flags.force);
  console.log(`figma-tool ${cmd} → ${PLUGIN_INSTALL_DIR}${force ? ' (force)' : ''}`);
  try {
    const r = installPlugin(PLUGIN_SRC, { force });
    console.log(`  ${r.copied} copied, ${r.updated} updated`);
    console.log(`\nNext steps in Claude Code:`);
    console.log(`  /plugins marketplace add ${PLUGIN_INSTALL_DIR}/`);
    console.log(`  /plugins install atc`);
    process.exit(0);
  } catch (err) {
    console.error(`error: ${err.message}`);
    process.exit(2);
  }
}

if (cmd === 'uninstall') {
  if (!flags.yes && !(await confirm(`Remove ${PLUGIN_INSTALL_DIR}?`))) {
    console.log('aborted'); process.exit(0);
  }
  const r = uninstallPlugin();
  console.log(r.removed ? `removed ${r.path}` : `nothing to remove (${r.reason})`);
  process.exit(0);
}

if (cmd === 'migrate') {
  const target = path.resolve(flags.target ?? process.cwd());
  console.log(`figma-tool migrate → ${target}`);
  const r = await migrate(target, { yes: Boolean(flags.yes) });
  if (!r.detected.length) console.log('no legacy files found');
  else console.log(`\n${r.deleted.length} deleted, ${r.skipped.length} skipped`);
  process.exit(0);
}

if (cmd === 'doctor') {
  const target = path.resolve(flags.target ?? process.cwd());
  console.log(`figma-tool doctor → plugin@${PLUGIN_INSTALL_DIR}, project@${target}\n`);
  process.exit(doctor(target));
}

if (cmd === 'list') {
  // Print skill names from the *installed* plugin if available, else from the bundled source.
  const fs = await import('node:fs');
  const root = fs.existsSync(PLUGIN_INSTALL_DIR) ? PLUGIN_INSTALL_DIR : PLUGIN_SRC;
  const skillsDir = path.join(root, 'skills');
  if (!fs.existsSync(skillsDir)) { console.error('no skills/ dir found'); process.exit(1); }
  for (const name of fs.readdirSync(skillsDir).sort()) console.log(`atc:${name}`);
  process.exit(0);
}

if (SUBCOMMANDS[cmd]) {
  const target = path.join(CMDS_DIR, SUBCOMMANDS[cmd]);
  // Hand off remaining argv. The subcommand reads from process.argv just like a standalone Node script.
  process.argv = [process.argv[0], target, ..._.slice(1)];
  await import(pathToFileURL(target).href);
  process.exit(0);
}

console.error(`unknown command: ${cmd}`);
usage();
process.exit(1);
