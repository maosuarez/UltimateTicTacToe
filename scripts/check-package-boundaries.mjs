#!/usr/bin/env node
// Fails if packages/game-core or packages/types import Tauri, src-tauri, or an app-specific module.
// Enforces architecture spec: "Shared Package Boundaries" (openspec/specs/architecture/spec.md)
// and ai-engine spec: "AI Availability by Platform".
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const guardedPackages = ['packages/game-core', 'packages/types', 'packages/ui'];
const forbiddenPatterns = [
  { pattern: /@tauri-apps\//, reason: '@tauri-apps/* import' },
  { pattern: /src-tauri/, reason: 'src-tauri reference' },
  { pattern: /apps\/(desktop|web|mobile)/, reason: 'app-specific import' },
];

function walk(dir, files = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      if (entry === 'node_modules' || entry === 'dist') continue;
      walk(full, files);
    } else if (/\.(ts|tsx)$/.test(entry)) {
      files.push(full);
    }
  }
  return files;
}

const importLineRe =
  /^\s*(?:import|export)\b.*\bfrom\s+['"]([^'"]+)['"]|^\s*import\s+['"]([^'"]+)['"]|require\(\s*['"]([^'"]+)['"]\s*\)/;

let violations = [];

for (const pkg of guardedPackages) {
  const pkgDir = join(root, pkg, 'src');
  let files;
  try {
    files = walk(pkgDir);
  } catch {
    continue;
  }
  for (const file of files) {
    const lines = readFileSync(file, 'utf8').split('\n');
    for (const line of lines) {
      const match = line.match(importLineRe);
      if (!match) continue;
      const specifier = match[1] ?? match[2] ?? match[3];
      for (const { pattern, reason } of forbiddenPatterns) {
        if (pattern.test(specifier)) {
          violations.push(`${relative(root, file)}: ${reason} (${specifier})`);
        }
      }
    }
  }
}

if (violations.length > 0) {
  console.error('Package boundary violations found:\n' + violations.map((v) => `  - ${v}`).join('\n'));
  process.exit(1);
}

console.log('Package boundary check passed: no shared package depends on a Tauri/app-specific module.');
