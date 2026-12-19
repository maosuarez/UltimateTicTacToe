import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/** Test-only helper: finds `var(--x)` uses (no fallback) that nothing defines for an app. */

export interface VarUse { name: string; file: string }

const SOURCE = /\.(tsx?|css)$/;
const IS_TEST = /(\.test\.|[\\/]__tests__[\\/])/;
const USE = /var\(\s*(--[\w-]+)\s*\)/g;
// A custom property set from script: object keys ('--x': v) and setProperty('--x', v).
const RUNTIME_DEF = /(?:['"`](--[\w-]+)['"`]\s*:|setProperty\(\s*['"`](--[\w-]+)['"`])/g;
// next/font exposes its family through `variable: '--font-x'`.
const FONT_DEF = /\bvariable\s*:\s*['"`](--[\w-]+)['"`]/g;

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === '.next' || entry === 'dist') continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (SOURCE.test(entry) && !IS_TEST.test(path)) out.push(path);
  }
  return out;
}

function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

/** Names declared in stylesheets, split by whether any declaring rule applies in the dark theme. */
function cssDefinitions(css: string, dark: Set<string>, light: Set<string>): void {
  const stack: string[] = [];
  let buf = '';
  for (const ch of stripComments(css)) {
    if (ch === '{') { stack.push(buf.trim()); buf = ''; }
    else if (ch === '}') { collect(buf); stack.pop(); buf = ''; }
    else if (ch === ';') { collect(buf); buf = ''; }
    else buf += ch;
  }
  function collect(decl: string): void {
    const m = /^\s*(--[\w-]+)\s*:/.exec(decl);
    if (!m) return;
    const inLight = stack.some((sel) => /\[data-theme=["']?light["']?\]/.test(sel));
    (inLight ? light : dark).add(m[1]);
  }
}

export interface AuditInput {
  /** Directories whose source files use and define variables for this app. */
  appDirs: string[];
  /** Shared directories (e.g. packages/ui): their definitions count, their uses are checked too. */
  sharedDirs: string[];
  /** Used only to print repo-relative paths. */
  root: string;
}

/** Returns human-readable problems; an empty list means every used variable is defined. */
export function auditCssVars({ appDirs, sharedDirs, root }: AuditInput): string[] {
  const files = [...appDirs, ...sharedDirs].flatMap((d) => walk(d));
  const dark = new Set<string>();
  const light = new Set<string>();
  const runtimeNames = new Set<string>();
  const uses: VarUse[] = [];
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    if (file.endsWith('.css')) cssDefinitions(text, dark, light);
    else {
      for (const m of text.matchAll(RUNTIME_DEF)) runtimeNames.add(m[1] ?? m[2]);
      for (const m of text.matchAll(FONT_DEF)) runtimeNames.add(m[1]);
    }
    const body = file.endsWith('.css') ? stripComments(text) : text;
    for (const m of body.matchAll(USE)) uses.push({ name: m[1], file: relative(root, file) });
  }
  // Runtime/inline definitions apply in every theme; CSS-only light names leave dark undefined.
  const problems = new Map<string, string>();
  for (const { name, file } of uses) {
    const key = `${name}@${file}`;
    const anywhere = dark.has(name) || light.has(name) || runtimeNames.has(name);
    if (!anywhere) problems.set(key, `${name} is used in ${file} but defined nowhere for this app`);
    else if (!dark.has(name) && !runtimeNames.has(name)) {
      problems.set(key, `${name} is used in ${file} but only defined in the light theme`);
    }
  }
  return [...problems.values()].sort();
}
