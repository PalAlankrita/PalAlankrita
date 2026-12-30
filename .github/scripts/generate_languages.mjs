import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '../..');

const username = process.env.GITHUB_REPOSITORY_OWNER || 'alankritaics';
const githubToken = process.env.GITHUB_TOKEN || '';

const EXCLUDED_FORMATS = new Set([
  'SVG',
  'Shell',
  'JSON',
  'Batchfile',
  'Procfile',
  'YAML',
  'Markdown',
  'Text',
  'Makefile',
  'Dockerfile',
  'Ignore List'
]);

const LANG_PALETTE = {
  Python: { dot: '#38bdf8', barStart: '#3b82f6', barEnd: '#38bdf8' },
  TypeScript: { dot: '#60a5fa', barStart: '#2563eb', barEnd: '#60a5fa' },
  JavaScript: { dot: '#facc15', barStart: '#eab308', barEnd: '#fde047' },
  'C++': { dot: '#f472b6', barStart: '#ec4899', barEnd: '#a855f7' },
  C: { dot: '#a855f7', barStart: '#9333ea', barEnd: '#6366f1' },
  Java: { dot: '#fb923c', barStart: '#ea580c', barEnd: '#f59e0b' },
  CSS: { dot: '#c084fc', barStart: '#a855f7', barEnd: '#ec4899' },
  HTML: { dot: '#fb7185', barStart: '#f97316', barEnd: '#fb7185' },
  SQL: { dot: '#34d399', barStart: '#10b981', barEnd: '#2dd4bf' },
  Go: { dot: '#22d3ee', barStart: '#06b6d4', barEnd: '#38bdf8' },
  Rust: { dot: '#f87171', barStart: '#ef4444', barEnd: '#fbbf24' }
};

const FALLBACK_COLORS = [
  { dot: '#38bdf8', barStart: '#3b82f6', barEnd: '#38bdf8' },
  { dot: '#f472b6', barStart: '#ec4899', barEnd: '#a855f7' },
  { dot: '#34d399', barStart: '#10b981', barEnd: '#2dd4bf' },
  { dot: '#fbbf24', barStart: '#f59e0b', barEnd: '#fde047' }
];

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function fetchJson(url) {
  const headers = {
    'User-Agent': 'Alankrita-Profile-Languages-Generator/1.0',
    Accept: 'application/vnd.github+json'
  };
  if (githubToken) {
    headers.Authorization = `Bearer ${githubToken}`;
  }
  const res = await fetch(url, { headers });
  if (!res.ok) {
    throw new Error(`GitHub API ${url} returned ${res.status} ${res.statusText}`);
  }
  return await res.json();
}

async function collectLanguages() {
  const repos = await fetchJson(`https://api.github.com/users/${username}/repos?per_page=100`);
  const totals = new Map();

  for (const repo of repos) {
    if (repo.fork) continue;
    const langs = await fetchJson(repo.languages_url);
    for (const [lang, bytes] of Object.entries(langs)) {
      if (EXCLUDED_FORMATS.has(lang)) continue;
      totals.set(lang, (totals.get(lang) || 0) + bytes);
    }
  }

  const entries = Array.from(totals.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);

  const grandTotal = entries.reduce((sum, [, bytes]) => sum + bytes, 0);
  if (grandTotal <= 0) {
    throw new Error('No programming language bytes found across repositories.');
  }

  return entries.map(([name, bytes]) => ({
    name,
    bytes,
    pct: (bytes / grandTotal) * 100
  }));
}

const langs = await collectLanguages();
console.log('Collected languages across all non-fork repos:');
for (const l of langs) {
  console.log(`  ${l.name}: ${l.bytes} bytes (${l.pct.toFixed(1)}%)`);
}

const W = 800;
const rowH = 40;
const startY = 82;
const H = startY + (langs.length - 1) * rowH + 34;

const trackX = 305;
const trackW = 455;
const trackH = 14;
const pctX = 278;

const gradDefs = [];
const rowsSvg = [];

langs.forEach((lang, idx) => {
  const pal = LANG_PALETTE[lang.name] || FALLBACK_COLORS[idx % FALLBACK_COLORS.length];
  const gradId = `barGrad${idx}`;
  gradDefs.push(`    <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${pal.barStart}" />
      <stop offset="100%" stop-color="${pal.barEnd}" />
    </linearGradient>`);

  const cy = startY + idx * rowH;
  const fillW = Math.max(14, Math.min(trackW, Math.round((lang.pct / 100) * trackW)));
  const pctStr = `${lang.pct.toFixed(1)}%`;

  rowsSvg.push(`  <!-- Row ${idx + 1}: ${escapeXml(lang.name)} (${pctStr}) -->
  <g transform="translate(0, ${cy})">
    <circle cx="42" cy="0" r="6" fill="${pal.dot}" />
    <text x="64" y="5" class="lang-name">${escapeXml(lang.name)}</text>
    <text x="${pctX}" y="5" text-anchor="end" class="lang-pct">${pctStr}</text>
    <rect x="${trackX}" y="${-trackH / 2}" width="${trackW}" height="${trackH}" rx="${trackH / 2}" fill="#1e293b" />
    <rect x="${trackX}" y="${-trackH / 2}" width="${fillW}" height="${trackH}" rx="${trackH / 2}" fill="url(#${gradId})" />
  </g>`);
});

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Most Used Languages">
  <title>Most Used Languages — ${escapeXml(username)}</title>
  <defs>
    <linearGradient id="langCardBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0a0f1d" />
      <stop offset="50%" stop-color="#111827" />
      <stop offset="100%" stop-color="#070a12" />
    </linearGradient>
    <linearGradient id="langCardBorder" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#c084fc" />
      <stop offset="45%" stop-color="#818cf8" />
      <stop offset="80%" stop-color="#38bdf8" />
      <stop offset="100%" stop-color="#34d399" />
    </linearGradient>
    <filter id="langCardGlow" x="-8%" y="-8%" width="116%" height="116%">
      <feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#818cf8" flood-opacity="0.22" />
    </filter>
${gradDefs.join('\n')}
  </defs>

  <style><![CDATA[
    .card-title {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      font-size: 20px;
      font-weight: 700;
      fill: #f1f5f9;
      letter-spacing: 0.3px;
    }
    .lang-name {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      font-size: 16.5px;
      font-weight: 600;
      fill: #f1f5f9;
    }
    .lang-pct {
      font-family: 'Fira Code', 'Consolas', 'Segoe UI', monospace;
      font-size: 15.5px;
      font-weight: 600;
      fill: #cbd5e1;
    }
  ]]></style>

  <!-- Card Container -->
  <rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="18" fill="url(#langCardBg)" stroke="url(#langCardBorder)" stroke-width="2.2" filter="url(#langCardGlow)" />

  <!-- Header: </> Most Used Languages -->
  <g transform="translate(36, 26)">
    <g fill="none" stroke="#c084fc" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
      <polyline points="7,3 1,9 7,15" />
      <polyline points="17,3 23,9 17,15" />
      <line x1="14" y1="2" x2="10" y2="16" />
    </g>
    <text x="34" y="15" class="card-title">Most Used Languages</text>
  </g>

  <!-- Header Divider -->
  <line x1="34" y1="54" x2="${W - 34}" y2="54" stroke="#1e293b" stroke-width="1.5" />

  <!-- Language Rows -->
${rowsSvg.join('\n')}
</svg>`;

const outPath = path.join(repoRoot, 'most-used-languages.svg');
fs.writeFileSync(outPath, svg, 'utf-8');
console.log(`Successfully wrote ${outPath}`);
