import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = process.cwd();
const require = createRequire(import.meta.url);

// Resolve esbuild from client/node_modules or root node_modules
let esbuild;
try {
  esbuild = require(path.join(ROOT, 'client', 'node_modules', 'esbuild'));
} catch {
  esbuild = require('esbuild');
}

const IGNORED_DIRS = new Set(['node_modules', 'dist', '.git', '.aistudio', '.playwright-cli', 'public', 'data']);

function collectFiles(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(fullPath, files);
    } else if (entry.name.endsWith('.js') || entry.name.endsWith('.jsx') || entry.name.endsWith('.mjs')) {
      files.push(fullPath);
    }
  }
  return files;
}

function resolveRelativeImport(fromFile, specifier) {
  const basePath = path.resolve(path.dirname(fromFile), specifier);
  const candidates = [
    basePath,
    `${basePath}.js`,
    `${basePath}.jsx`,
    `${basePath}.css`,
    path.join(basePath, 'index.js'),
    path.join(basePath, 'index.jsx'),
  ];
  return candidates.some((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
}

const IMPORT_RE = /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"]+)['"]\s*\)/g;

async function main() {
  const files = collectFiles(ROOT);
  const errors = [];

  for (const file of files) {
    const rel = path.relative(ROOT, file);
    const code = fs.readFileSync(file, 'utf8');
    const loader = file.endsWith('.jsx') ? 'jsx' : 'js';

    try {
      await esbuild.transform(code, {
        loader,
        jsx: 'automatic',
        sourcefile: rel,
      });
    } catch (err) {
      errors.push(`Syntax error in ${rel}: ${err.message}`);
      continue;
    }

    let match;
    IMPORT_RE.lastIndex = 0;
    while ((match = IMPORT_RE.exec(code)) !== null) {
      const specifier = match[1] || match[2];
      if (!resolveRelativeImport(file, specifier)) {
        errors.push(`Unresolved relative import "${specifier}" in ${rel}`);
      }
    }
  }

  if (errors.length > 0) {
    console.error('JavaScript lint check failed:\n' + errors.map((e) => `  - ${e}`).join('\n'));
    process.exit(1);
  }

  console.log(`JavaScript syntax and import check passed (${files.length} files verified).`);
}

main();
