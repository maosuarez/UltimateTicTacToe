#!/usr/bin/env node
// Loads every route at several widths against a faked Supabase and fails when a
// page scrolls sideways or a control or text is covered by another one. On phones
// it also fails on controls under 44px, text under 12px and fields under 16px.
//
//   node apps/web/scripts/check-layout.mjs [--only /friends,/settings] [--widths 360,768] [--shots dir] [--lang es]
//
// See browse.mjs for what it needs to run.
import { arg, checkRoutes } from './browse.mjs';

/** Runs in the page: returns the layout problems of what is on screen. */
function audit() {
  const problems = [];
  const vw = document.documentElement.clientWidth;
  const name = (el) => {
    const text = (el.innerText || el.getAttribute('title') || el.getAttribute('placeholder') || '').trim().replace(/\s+/g, ' ').slice(0, 30);
    return `${el.tagName.toLowerCase()}${typeof el.className === 'string' && el.className ? `.${el.className.split(' ')[0]}` : ''}"${text}"`;
  };
  // No container is meant to scroll sideways, so every scrollable one counts.
  for (const el of [document.documentElement, ...document.body.querySelectorAll('*')]) {
    if (el !== document.documentElement && !/auto|scroll/.test(getComputedStyle(el).overflowX)) continue;
    if (el.scrollWidth > el.clientWidth + 1) problems.push(`scrolls sideways: ${el.className || el.tagName} ${el.scrollWidth} > ${el.clientWidth}`);
  }
  const visible = (el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const isText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  // An open dialog covers the page on purpose: only its own content counts.
  const items = [...(document.querySelector('[aria-modal="true"]') ?? document.body).querySelectorAll('*')].filter((el) => !el.closest('svg, script, style, nextjs-portal, .sr-only, [data-testid^="cell-"]')
    && (el.matches('a, button, input, select, textarea') || isText(el)) && visible(el));

  for (const el of items) {
    let target = el;
    if (el.matches('input') && el.closest('label')) target = el.closest('label');
    target.scrollIntoView({ block: 'center', inline: 'nearest' });
    let rect;
    if (el.matches('a, button, input, select, textarea')) rect = target.getBoundingClientRect();
    else { const r = document.createRange(); r.selectNodeContents(el); rect = r.getBoundingClientRect(); }
    if (rect.width < 5 || rect.height < 5) continue;
    if (vw < 768) {
      const size = parseFloat(getComputedStyle(el).fontSize);
      const initials = !el.className && /^\w{1,2}$/.test(el.innerText ?? ''); // of an avatar, next to the full name
      if (isText(el) && !initials && size < 12) problems.push(`text of ${size}px: ${name(el)}`);
      if (el.matches('input:not([type=radio], [type=range], [type=checkbox]), textarea, select') && size < 16) problems.push(`field of ${size}px, iOS zooms in: ${name(el)}`);
      // Links inside a sentence are exempt, as in WCAG 2.5.8; a switch grows with its ::before.
      const inline = el.matches('a') && getComputedStyle(el).display === 'inline';
      if (el.matches('a, button') && !inline && !el.matches('.switch') && rect.height < 43.5) problems.push(`target of ${Math.round(rect.height)}px: ${name(el)}`);
    }
    if (rect.right > vw + 1 || rect.left < -1) {
      // Text cut with an ellipsis is contained by an ancestor that does fit.
      const clip = [el, el.parentElement].find((p) => getComputedStyle(p).textOverflow === 'ellipsis');
      if (!clip || clip.getBoundingClientRect().right > vw + 1) { problems.push(`outside the window: ${name(el)} ${Math.round(rect.left)}..${Math.round(rect.right)}`); continue; }
    }
    let box = { l: rect.left, t: rect.top, r: rect.right, b: rect.bottom };
    for (let p = el; p; p = p.parentElement) {
      if (getComputedStyle(p).overflow === 'visible') continue;
      const c = p.getBoundingClientRect();
      box = { l: Math.max(box.l, c.left), t: Math.max(box.t, c.top), r: Math.min(box.r, c.right), b: Math.min(box.b, c.bottom) };
    }
    if (box.r - box.l < 4 || box.b - box.t < 4) { problems.push(`hidden by its container: ${name(el)}`); continue; }
    const xs = [box.l + 3, (box.l + box.r) / 2, box.r - 3], ys = [box.t + 3, (box.t + box.b) / 2, box.b - 3];
    for (const [x, y] of xs.flatMap((x) => ys.map((y) => [x, y]))) {
      const top = document.elementFromPoint(x, y);
      if (!top || top.closest('nextjs-portal') || target.contains(top) || top.contains(target)) continue;
      if (top.closest('svg') && top.closest('svg').parentElement.contains(target)) continue;
      // Status dots and marks sit on top of their avatar or card on purpose.
      const over = top.getBoundingClientRect();
      if (!top.innerText && over.width <= 34 && over.height <= 34) continue;
      problems.push(`covered: ${name(el)} by ${name(top)}`);
      break;
    }
  }
  document.querySelector('.main')?.scrollTo(0, 0);
  if (!document.querySelector('.main, .is-fullscreen')?.innerText.trim()) problems.push('blank page');
  return [...new Set(problems)];
}

await checkRoutes((arg('--widths') ?? '360,390,768,1024').split(',').map(Number), (page) => page.evaluate(audit));
