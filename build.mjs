// Build step: concatenates the app scripts (in load order), minifies with esbuild,
// writes a content-hashed bundle and points index.html at it.
// Usage: node build.mjs
import fs from 'node:fs';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';

const SOURCES = [
  'core.js', 'dashboard.js', 'period-comparison.js', 'branches.js', 'comparisons.js', 'forecast.js',
  'contracts.js', 'services.js', 'data-io.js', 'filters.js', 'filters-modern.js', 'trial-balance.js',
  'fleet.js', 'management-reports.js', 'home-reports.js', 'risk.js', 'executive-report.js',
  'reports-email.js', 'extra-reports.js', 'report-builder.js', 'home-dashboard.js'
];

const missing = SOURCES.filter(f => !fs.existsSync(f));
if (missing.length) { console.error('Missing sources:', missing.join(', ')); process.exit(1); }

// Normalize line endings so the output is identical on Windows and Linux.
const joined = SOURCES.map(f => '/* ==== ' + f + ' ==== */\n' + fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n')).join('\n;\n');

const res = spawnSync('npx', ['--yes', 'esbuild', '--minify', '--target=es2020', '--loader=js', '--charset=utf8', '--legal-comments=none'], {
  input: joined,
  encoding: 'utf8',
  shell: process.platform === 'win32',
  maxBuffer: 64 * 1024 * 1024
});
if (res.status !== 0) { console.error(res.stderr || 'esbuild failed'); process.exit(1); }
const min = res.stdout;
if (!min.includes('window.')) { console.error('Unexpected esbuild output'); process.exit(1); }

const hash = crypto.createHash('sha256').update(min).digest('hex').slice(0, 8);
const name = `app.bundle.${hash}.min.js`;
fs.writeFileSync(name, min);
for (const f of fs.readdirSync('.')) {
  if (/^app\.bundle\.[0-9a-f]+\.min\.js$/.test(f) && f !== name) fs.unlinkSync(f);
}

const tag = `<script src="${name}"></script>`;
let html = fs.readFileSync('index.html', 'utf8');
const bundleRe = /<script src="app\.bundle\.[0-9a-f]+\.min\.js"><\/script>/;
if (bundleRe.test(html)) {
  html = html.replace(bundleRe, tag);
} else {
  const firstIdx = html.indexOf(`src="${SOURCES[0]}`);
  const lastIdx = html.indexOf(`src="${SOURCES[SOURCES.length - 1]}`);
  if (firstIdx < 0 || lastIdx < 0) { console.error('Could not locate the source script block in index.html'); process.exit(1); }
  const startTag = html.lastIndexOf('<script', firstIdx);
  const endTag = html.indexOf('</script>', lastIdx) + '</script>'.length;
  html = html.slice(0, startTag) + tag + html.slice(endTag);
}
fs.writeFileSync('index.html', html);
console.log('Built', name, '(' + (min.length / 1024).toFixed(1) + ' KB)');
