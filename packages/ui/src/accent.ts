/**
 * Derives the master accent custom properties from a single base color (the
 * user's Player X color). Hover/dim tones use CSS `color-mix()` so any valid
 * CSS color works without JS color math. `--blue*` are aliased because most
 * existing styles still reference them.
 */
export function buildAccentVars(primary: string): Record<string, string> {
  const hi = `color-mix(in srgb, ${primary} 80%, white)`;
  const dim = `color-mix(in srgb, ${primary} 14%, transparent)`;
  return {
    '--primary': primary,
    '--primary-hi': hi,
    '--primary-dim': dim,
    '--blue': primary,
    '--blue-hi': hi,
    '--blue-dim': dim,
  };
}
