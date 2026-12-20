#!/usr/bin/env node
// Runs axe (WCAG 2 A and AA) on every route in the dark and light themes, and
// requires one <h1> per page.
//
//   node apps/web/scripts/check-a11y.mjs [--only /friends,/settings] [--widths 390,1280] [--lang es]
//
// See browse.mjs for what it needs to run.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { arg, checkRoutes } from './browse.mjs';

const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

await checkRoutes((arg('--widths') ?? '1280').split(',').map(Number), async (page) => {
  await page.evaluate(axeSource);
  const problems = [];
  for (const theme of ['dark', 'light']) {
    // Colors are read once the transitions of the theme change end.
    await page.evaluate(async (t) => {
      document.documentElement.setAttribute('data-theme', t);
      for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
      await Promise.all(document.getAnimations()
        .filter((a) => a.effect.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => {})));
    }, theme);
    problems.push(...await page.evaluate(async (t) => {
      const { violations } = await window.axe.run({ exclude: ['nextjs-portal'] }, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
      return violations.flatMap((v) => v.nodes.map((n) => {
        const color = n.any.find((c) => c.id === 'color-contrast')?.data;
        return `${t} ${v.id}: ${n.html.slice(0, 110)}${color ? ` (${color.fgColor} on ${color.bgColor}: ${color.contrastRatio})` : ''}`;
      }));
    }, theme));
  }
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  const headings = await page.locator('h1').count();
  if (headings !== 1) problems.push(`${headings} <h1> elements`);
  return problems;
});
