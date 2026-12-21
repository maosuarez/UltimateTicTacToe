// Shared i18n guard. Pure functions over a per-app config so web, desktop and
// mobile can run the same checks from a vitest test (see apps/web/src/__tests__/i18nGuard.test.ts).
// Uses only node built-ins and the TypeScript parser that every app already installs.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';

export interface GuardConfig {
  /** Absolute path of the source folder to scan. */
  srcDir: string;
  /** Language code → absolute path of its JSON dictionary. */
  localeFiles: Record<string, string>;
  baseLang: string;
  /** Plural categories each language must define (Intl.PluralRules), e.g. es needs `many`. */
  pluralForms: Record<string, string[]>;
  /** Exact texts that are allowed to stay hardcoded (brand, symbols, units), each with a reason. */
  allowedTexts: ReadonlyArray<{ text: string; reason: string }>;
  /** Files (relative to srcDir, '/'-separated prefix) exempt from the text scan, each with a reason. */
  allowedFiles?: ReadonlyArray<{ path: string; reason: string }>;
  /** Locale key prefixes that are intentionally not referenced from this app, each with a reason. */
  unusedAllowed?: ReadonlyArray<{ prefix: string; reason: string }>;
  /** Extra JSX props of this app's own components that carry visible text (`desc`, `sub`, …). */
  extraTextAttrs?: readonly string[];
  /** Extra object keys that carry visible text in this app (`desc`, `detail`, …). */
  extraTextKeys?: readonly string[];
}

export interface Violation {
  file: string;
  line: number;
  kind: string;
  text: string;
}

const A11Y_ATTRS = new Set(['aria-label', 'aria-description', 'aria-placeholder', 'aria-roledescription', 'aria-valuetext', 'title', 'placeholder', 'alt', 'label']);
// Object keys whose string value is shown to the user.
const TEXT_KEYS = new Set(['label', 'title', 'description', 'message', 'text', 'placeholder', 'body', 'heading', 'subtitle', 'hint', 'error', 'tooltip', 'ariaLabel', 'caption', 'summary', 'cta']);
// Calls whose string arguments are shown to the user.
const TEXT_CALLS = new Set(['setError', 'setMessage', 'setNotice', 'setStatus', 'setFeedback', 'toast', 'showToast', 'announce', 'alert']);
const LOCALE_METHODS = new Set(['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString']);

const HAS_LETTER = /\p{L}/u;
const looksLikeProse = (s: string): boolean => HAS_LETTER.test(s) && (/\s/.test(s.trim()) || /^\p{Lu}/u.test(s.trim()));
// A capitalized word or phrase ("Loading final board"), as opposed to a class name or a code.
const looksLikeLabel = (s: string): boolean => /^\p{Lu}[^\n]*\p{Ll}/u.test(s.trim());

export function listSourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry === 'node_modules' || entry === '__tests__' || entry === 'locales' || entry === '.next') continue;
      listSourceFiles(full, out);
    } else if (/\.(ts|tsx)$/.test(entry) && !/\.(test|spec)\.(ts|tsx)$/.test(entry) && !entry.endsWith('.d.ts')) {
      out.push(full);
    }
  }
  return out;
}

function parse(file: string, source = readFileSync(file, 'utf8')): ts.SourceFile {
  return ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
}

/** String pieces a (possibly conditional) expression can evaluate to directly. */
function stringLeaves(node: ts.Expression): string[] {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return [node.text];
  if (ts.isTemplateExpression(node)) return [node.head.text, ...node.templateSpans.map((s) => s.literal.text)].filter((s) => s !== '');
  if (ts.isParenthesizedExpression(node)) return stringLeaves(node.expression);
  if (ts.isAsExpression(node)) return stringLeaves(node.expression);
  if (ts.isConditionalExpression(node)) return [...stringLeaves(node.whenTrue), ...stringLeaves(node.whenFalse)];
  if (ts.isBinaryExpression(node)) {
    const op = node.operatorToken.kind;
    if (op === ts.SyntaxKind.AmpersandAmpersandToken) return stringLeaves(node.right);
    if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken) return [...stringLeaves(node.left), ...stringLeaves(node.right)];
    if (op === ts.SyntaxKind.PlusToken) return [...stringLeaves(node.left), ...stringLeaves(node.right)];
  }
  return [];
}

function calleeName(call: ts.CallExpression): string {
  const e = call.expression;
  if (ts.isIdentifier(e)) return e.text;
  if (ts.isPropertyAccessExpression(e)) return e.name.text;
  return '';
}

export function scanHardcodedText(file: string, source: string, cfg: Pick<GuardConfig, 'allowedTexts' | 'extraTextAttrs' | 'extraTextKeys'>): Violation[] {
  const sf = parse(file, source);
  const textAttrs = new Set([...A11Y_ATTRS, ...(cfg.extraTextAttrs ?? [])]);
  const textKeys = new Set([...TEXT_KEYS, ...(cfg.extraTextKeys ?? [])]);
  const allowed = new Set(cfg.allowedTexts.map((a) => a.text));
  const out: Violation[] = [];
  const add = (node: ts.Node, kind: string, text: string): void => {
    const trimmed = text.trim();
    if (!HAS_LETTER.test(trimmed) || allowed.has(trimmed)) return;
    out.push({ file, line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1, kind, text: trimmed });
  };
  const checkLeaves = (expr: ts.Expression, kind: string, prose: boolean): void => {
    for (const s of stringLeaves(expr)) if (!prose || looksLikeProse(s)) add(expr, kind, s);
  };

  const visit = (node: ts.Node): void => {
    if (ts.isJsxText(node)) add(node, 'jsx-text', node.getText(sf));
    else if (ts.isJsxExpression(node) && node.expression && (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent))) {
      checkLeaves(node.expression, 'jsx-text', false);
    } else if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name) || ts.isJsxAttribute(node) && ts.isJsxNamespacedName(node.name)) {
      const name = node.name.getText(sf);
      const init = node.initializer;
      if (textAttrs.has(name) && init) {
        if (ts.isStringLiteral(init)) add(init, `attr:${name}`, init.text);
        else if (ts.isJsxExpression(init) && init.expression) checkLeaves(init.expression, `attr:${name}`, false);
      }
    } else if (ts.isPropertyAssignment(node) && (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name)) && textKeys.has(node.name.text)) {
      checkLeaves(node.initializer, `prop:${node.name.text}`, true);
    } else if (ts.isCallExpression(node)) {
      const name = calleeName(node);
      if (TEXT_CALLS.has(name)) for (const a of node.arguments) checkLeaves(a, `call:${name}`, true);
      if (LOCALE_METHODS.has(name) && ts.isPropertyAccessExpression(node.expression)) {
        add(node, `locale:${name}`, 'toLocale* ignores the selected language; use utils/format');
      }
      if (ts.isPropertyAccessExpression(node.expression) && ts.isIdentifier(node.expression.expression) && node.expression.expression.text === 'Intl') {
        const first = node.arguments[0];
        if (first && stringLeaves(first).length > 0) add(node, 'intl-fixed-locale', 'Intl with a fixed locale');
      }
    } else if (ts.isNewExpression(node) && ts.isPropertyAccessExpression(node.expression) && ts.isIdentifier(node.expression.expression) && node.expression.expression.text === 'Intl') {
      const first = node.arguments?.[0];
      if (first && stringLeaves(first).length > 0) add(node, 'intl-fixed-locale', 'Intl with a fixed locale');
    } else if (ts.isConditionalExpression(node) || (ts.isBinaryExpression(node) && (node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken || node.operatorToken.kind === ts.SyntaxKind.BarBarToken))) {
      // Labels picked by a condition or used as a fallback, wherever they end up.
      const branches = ts.isConditionalExpression(node) ? [node.whenTrue, node.whenFalse] : [node.right];
      for (const b of branches) if ((ts.isStringLiteral(b) || ts.isNoSubstitutionTemplateLiteral(b)) && looksLikeLabel(b.text)) add(b, 'conditional-text', b.text);
    }
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && node.left.getText(sf) === 'document.title') {
      checkLeaves(node.right, 'document.title', false);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out;
}

export function scanSource(cfg: GuardConfig): Violation[] {
  const skipped = cfg.allowedFiles ?? [];
  const out: Violation[] = [];
  for (const file of listSourceFiles(cfg.srcDir)) {
    const rel = relative(cfg.srcDir, file).split('\\').join('/');
    if (skipped.some((s) => rel.startsWith(s.path))) continue;
    out.push(...scanHardcodedText(rel, readFileSync(file, 'utf8'), cfg));
  }
  return out;
}

// ── Locale checks ──────────────────────────────────────────────────────────

const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;
export type Flat = Map<string, string>;

export function flatten(value: unknown, prefix = '', out: Flat = new Map()): Flat {
  if (typeof value === 'string') out.set(prefix, value);
  else if (typeof value === 'object' && value !== null) {
    for (const [k, v] of Object.entries(value)) flatten(v, prefix === '' ? k : `${prefix}.${k}`, out);
  }
  return out;
}

export function loadLocales(cfg: GuardConfig): Record<string, Flat> {
  const out: Record<string, Flat> = {};
  for (const [lang, path] of Object.entries(cfg.localeFiles)) out[lang] = flatten(JSON.parse(readFileSync(path, 'utf8')));
  return out;
}

const baseKey = (key: string): string => key.replace(PLURAL_SUFFIX, '');
const variables = (text: string): string[] => [...new Set([...text.matchAll(/\{\{\s*([\w.]+)\s*\}\}|<\/?(\w+)>/g)].map((m) => m[1] ?? `<${m[2]}>`))].sort();

/** Same keys (plural suffixes aside), same interpolation variables, and the plural forms each language needs. */
export function checkLocales(locales: Record<string, Flat>, cfg: GuardConfig): string[] {
  const problems: string[] = [];
  const base = locales[cfg.baseLang];
  const baseKeys = new Set([...base.keys()].map(baseKey));
  for (const [lang, flat] of Object.entries(locales)) {
    const keys = new Set([...flat.keys()].map(baseKey));
    for (const k of baseKeys) if (!keys.has(k)) problems.push(`${lang}: missing key ${k}`);
    for (const k of keys) if (!baseKeys.has(k)) problems.push(`${lang}: extra key ${k}`);
    const wanted = cfg.pluralForms[lang] ?? ['one', 'other'];
    const families = new Map<string, Set<string>>();
    for (const k of flat.keys()) {
      if (!PLURAL_SUFFIX.test(k)) continue;
      const set = families.get(baseKey(k)) ?? new Set<string>();
      set.add(k.slice(k.lastIndexOf('_') + 1));
      families.set(baseKey(k), set);
    }
    for (const [fam, forms] of families) for (const w of wanted) if (!forms.has(w)) problems.push(`${lang}: ${fam} lacks plural form _${w}`);
    for (const [k, v] of flat) if (v.trim() === '') problems.push(`${lang}: ${k} is empty`);
  }
  // Variables are compared per key family, so a Spanish `_many` form may differ in wording but not in variables.
  const vars = (flat: Flat): Map<string, string> => {
    const m = new Map<string, Set<string>>();
    for (const [k, v] of flat) {
      const set = m.get(baseKey(k)) ?? new Set<string>();
      for (const name of variables(v)) set.add(name);
      m.set(baseKey(k), set);
    }
    return new Map([...m].map(([k, s]) => [k, [...s].sort().join(',')]));
  };
  const baseVars = vars(base);
  for (const [lang, flat] of Object.entries(locales)) {
    if (lang === cfg.baseLang) continue;
    for (const [k, v] of vars(flat)) if (baseVars.has(k) && baseVars.get(k) !== v) problems.push(`${lang}: ${k} uses {${v}} but ${cfg.baseLang} uses {${baseVars.get(k)}}`);
  }
  return problems;
}

// ── Key usage ──────────────────────────────────────────────────────────────

export interface KeyUsage {
  /** `t('key')` calls: exact keys, with their location. */
  calls: Array<{ file: string; line: number; key: string }>;
  /** Dynamic keys: literal head of a template, e.g. `settings.modes.${x}`. */
  prefixes: Array<{ file: string; line: number; head: string; tail: string }>;
  /** Every string literal in the source, so keys referenced through constants count as used. */
  literals: Set<string>;
}

export function collectKeyUsage(cfg: GuardConfig): KeyUsage {
  const usage: KeyUsage = { calls: [], prefixes: [], literals: new Set() };
  for (const file of listSourceFiles(cfg.srcDir)) {
    const rel = relative(cfg.srcDir, file).split('\\').join('/');
    const sf = parse(file);
    const line = (n: ts.Node): number => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
    const addArg = (arg: ts.Expression): void => {
      const e = ts.isParenthesizedExpression(arg) ? arg.expression : arg;
      if (ts.isConditionalExpression(e)) {
        addArg(e.whenTrue);
        addArg(e.whenFalse);
      } else if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) usage.calls.push({ file: rel, line: line(e), key: e.text });
      else if (ts.isTemplateExpression(e)) {
        const tail = e.templateSpans[e.templateSpans.length - 1]?.literal.text ?? '';
        usage.prefixes.push({ file: rel, line: line(e), head: e.head.text, tail });
      }
    };
    const visit = (node: ts.Node): void => {
      if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) usage.literals.add(node.text);
      if (ts.isTemplateExpression(node)) {
        usage.literals.add(node.head.text);
      }
      if (ts.isCallExpression(node)) {
        const name = calleeName(node);
        if (name === 't' && node.arguments[0]) addArg(node.arguments[0]);
      }
      if (ts.isJsxAttribute(node) && node.name.getText(sf) === 'i18nKey' && node.initializer) {
        if (ts.isStringLiteral(node.initializer)) usage.calls.push({ file: rel, line: line(node), key: node.initializer.text });
        else if (ts.isJsxExpression(node.initializer) && node.initializer.expression) addArg(node.initializer.expression);
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  return usage;
}

const keyExists = (flat: Flat, key: string): boolean =>
  flat.has(key) || [...flat.keys()].some((k) => baseKey(k) === key || k.startsWith(`${key}.`));

export function checkKeyUsage(usage: KeyUsage, locales: Record<string, Flat>): string[] {
  const problems: string[] = [];
  for (const [lang, flat] of Object.entries(locales)) {
    for (const c of usage.calls) if (!keyExists(flat, c.key)) problems.push(`${lang}: ${c.file}:${c.line} uses missing key "${c.key}"`);
    for (const p of usage.prefixes) {
      if (p.head === '') continue;
      if (![...flat.keys()].some((k) => k.startsWith(p.head))) problems.push(`${lang}: ${p.file}:${p.line} uses dynamic key "${p.head}…" with no match`);
    }
  }
  return problems;
}

export function findUnusedKeys(usage: KeyUsage, flat: Flat, cfg: GuardConfig): string[] {
  const used = (key: string): boolean => {
    const base = baseKey(key);
    if (usage.literals.has(base) || usage.literals.has(key)) return true;
    for (const c of usage.calls) if (c.key === base || base.startsWith(`${c.key}.`)) return true;
    for (const p of usage.prefixes) {
      if (p.head !== '' && base.startsWith(p.head)) return true;
      if (p.head === '' && p.tail !== '' && base.endsWith(p.tail)) return true;
    }
    // A key may be reached through a shorter literal prefix, e.g. t(`${base}.title`) with base = 'empty.friends'.
    for (const lit of usage.literals) if (lit.includes('.') && /^[\w.]+$/.test(lit) && base.startsWith(`${lit}.`)) return true;
    return false;
  };
  const exempt = (key: string): boolean => (cfg.unusedAllowed ?? []).some((u) => key.startsWith(u.prefix));
  return [...new Set([...flat.keys()].map(baseKey))].filter((k) => !exempt(k) && !used(k));
}
