import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const REQUIRED_HTML = [
  'index.html',
  'welcome.html',
  'materi.html',
  'refleksi.html',
  'games.html',
  'ai.html',
  'profil.html',
  'daftar.html',
  'admin.html',
  'privacy.html',
];

function collectJsFiles(dir, result = []) {
  if (!fs.existsSync(dir)) return result;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectJsFiles(full, result);
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      result.push(full);
    }
  }
  return result;
}

let failed = false;

for (const htmlFile of REQUIRED_HTML) {
  const fullPath = path.join(ROOT, htmlFile);
  if (!fs.existsSync(fullPath)) {
    console.error(`Missing required HTML file: ${htmlFile}`);
    failed = true;
  }
}

const jsFiles = [path.join(ROOT, 'server.js'), ...collectJsFiles(path.join(ROOT, 'js'))];

for (const fullPath of jsFiles) {
  const relPath = path.relative(ROOT, fullPath);
  if (!fs.existsSync(fullPath)) {
    console.error(`Missing required JS file: ${relPath}`);
    failed = true;
    continue;
  }
  try {
    execFileSync(process.execPath, ['--check', fullPath], { stdio: 'pipe' });
  } catch (err) {
    console.error(`Syntax error in ${relPath}:`);
    console.error(err.stderr?.toString() || err.message);
    failed = true;
  }
}

if (failed) {
  process.exit(1);
}

console.log(
  `Build verification passed: ${REQUIRED_HTML.length} HTML pages and ${jsFiles.length} JS modules checked.`
);
