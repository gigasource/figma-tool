#!/usr/bin/env node
// gemini-compare — vision diff between a Figma design PNG and an implementation PNG.
// Reads GEMINI_API_KEY (or .env.local / .env in cwd). Writes JSON response to <out-json>.
// Usage: gemini-compare <figma.png> <impl.png> <out.json>
import fs from 'node:fs';
import path from 'node:path';

function loadEnvFile(p) {
  if (!fs.existsSync(p)) return;
  for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}

for (const name of ['.env.local', '.env']) {
  if (process.env.GEMINI_API_KEY) break;
  loadEnvFile(path.join(process.cwd(), name));
}

if (!process.env.GEMINI_API_KEY) {
  console.error('error: GEMINI_API_KEY not set');
  console.error('add to .env.local or .env in project root:');
  console.error('  echo "GEMINI_API_KEY=<your-key>" >> .env');
  console.error('(or export it inline:  export GEMINI_API_KEY=<your-key>)');
  process.exit(1);
}

const API_KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL ?? 'gemini-3.1-pro-preview';

const [figmaImg, implImg, outJson] = process.argv.slice(2);
if (!figmaImg || !implImg || !outJson) {
  console.error('usage: gemini-compare <figma.png> <impl.png> <out.json>');
  process.exit(1);
}

for (const p of [figmaImg, implImg]) {
  if (!fs.existsSync(p)) { console.error(`error: file not found: ${p}`); process.exit(1); }
}

const promptText = `You are reviewing two screenshots that should match pixel-for-pixel.
The first image is the Figma design (source of truth).
The second image is the current React implementation.
Report layout / color / typography / shadow / micro-detail deltas in priority order, then give a parity rating from 0 to 100. End the response with: PARITY: <number>`;

const body = {
  contents: [{
    parts: [
      { text: promptText },
      { inline_data: { mime_type: 'image/png', data: fs.readFileSync(figmaImg).toString('base64') } },
      { inline_data: { mime_type: 'image/png', data: fs.readFileSync(implImg).toString('base64') } },
    ],
  }],
};

const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${API_KEY}`;
const res = await fetch(url, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

const text = await res.text();
fs.mkdirSync(path.dirname(path.resolve(outJson)), { recursive: true });
fs.writeFileSync(outJson, text);

if (!res.ok) {
  console.error(`gemini-compare: HTTP ${res.status}`);
  console.error(text.slice(0, 500));
  process.exit(2);
}

console.log(`gemini-compare → ${outJson}`);
