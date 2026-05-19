#!/usr/bin/env node
// Responsive review via Gemini — sends Figma base + 6 breakpoint screenshots, writes JSON response.
// SCREEN_SLUG / SCREEN_NAME env vars parameterize the input paths + prompt (default: "screen" / "Screen").
import fs from 'node:fs';
import path from 'node:path';

// Auto-load .env from project root (first match wins: .env.local > .env).
// Minimal parser — avoids dotenv dep; handles KEY=VALUE lines, ignores comments + blanks.
for (const envfile of ['.env.local', '.env']) {
  if (process.env.GEMINI_API_KEY) break;
  if (!fs.existsSync(envfile)) continue;
  for (const line of fs.readFileSync(envfile, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m) continue;
    const key = m[1];
    let val = m[2];
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

const API_KEY = process.env.GEMINI_API_KEY;
if (!API_KEY) {
  console.error('error: GEMINI_API_KEY not set');
  console.error('get a key at https://aistudio.google.com/app/apikey, then save it:');
  console.error('  echo "GEMINI_API_KEY=<your-key>" >> .env');
  console.error('(or export it inline:  export GEMINI_API_KEY=<your-key>)');
  process.exit(1);
}
const MODEL = process.env.GEMINI_MODEL ?? 'gemini-3.1-pro-preview';
const SLUG = process.env.SCREEN_SLUG || 'screen';
const NAME = process.env.SCREEN_NAME || 'Screen';
const OUT = process.argv[2];
const FIGMA_DESIGN = process.argv[3] ?? `review/${SLUG}/figma-design.png`;
if (!OUT) {
  console.error('usage: gemini-responsive.mjs <output-json> [<figma-design-path>]');
  process.exit(1);
}

const PROMPT = `So sánh bản responsive của ${NAME} qua 6 breakpoint (768, 900, 1024, 1200, 1280, 1440) với Figma base (1024).
Đánh giá chi tiết:
- Horizontal overflow, text bị cắt, element chồng lên nhau
- Cross-breakpoint consistency: tỉ lệ card, padding, spacing có đều nhau không
- Typography: có bước nhảy font-size lớn bất hợp lý không (ví dụ 13→17)
- Dimensional scaling: cards/sidebar có scale đều theo viewport không
- Regression so với Figma base: bản 1024 có khác Figma không
- Mỗi breakpoint: strength, weakness, điểm cần fix
Trả lời theo section: TỔNG QUAN | 768 | 900 | 1024 (so với Figma) | 1200 | 1280 | 1440 | KIẾN NGHỊ ƯU TIÊN`;

const b64 = (p) => fs.readFileSync(p).toString('base64');

const parts = [
  { text: PROMPT },
  { text: '\n\nẢnh 1 — Figma design (base 1024):' },
  { inline_data: { mime_type: 'image/png', data: b64(FIGMA_DESIGN) } },
];

for (const w of [768, 900, 1024, 1200, 1280, 1440]) {
  parts.push({ text: `\nẢnh ${w}px:` });
  parts.push({ inline_data: { mime_type: 'image/png', data: b64(`review/${SLUG}/responsive/screenshots/${SLUG}-${w}.png`) } });
}

const body = JSON.stringify({
  contents: [{ parts }],
  generationConfig: { temperature: 0.2, maxOutputTokens: 8192 },
});

const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${API_KEY}`;
const res = await fetch(url, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body,
});

const text = await res.text();
fs.writeFileSync(OUT, text);
if (!res.ok) {
  console.error(`HTTP ${res.status} — wrote response to ${OUT}`);
  process.exit(2);
}
console.log(`✓ wrote ${OUT}`);
