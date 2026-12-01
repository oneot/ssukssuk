/**
 * SVG for the 쑥쑥이 mascots: the same soft jelly in an app-icon tile with a
 * sprout on top, one colour per agent. The geometry follows the app's
 * public/agent.js. Shapes and gradients are declared once per page
 * (MascotDefs.astro) and every mascot uses them, so each face costs little HTML.
 * Class names (a-tile, a-body, …) are what src/scripts/ai-mascots.ts animates.
 */
import { agents, type AgentId } from '../../data/ai';

const EYES = [
  [129, 170],
  [171, 170],
] as const;
const STEM = 'M0 1.5C.3-3.6-.7-7.2.4-11.6';
const LEAVES =
  'M.4-11.3C2.3-18.5 9.7-21.9 15.7-19.6 13.4-13.2 7-10.2.4-11.3ZM.2-9.7C-1.8-15.1-7.7-17.3-11.9-15.1-9.6-10.7-4.6-8.9.2-9.7Z';
const RIBS = 'M1.8-12C6-15.1 10-17.6 13.6-18.9M-.7-10.5C-4.1-12.7-7.5-14.3-10.3-15';

/** App-icon tile: a superellipse around (cx, cy). */
function squircle(cx: number, cy: number, r: number, n = 4.4, steps = 96): string {
  const f = (v: number) => Number(v.toFixed(1));
  let d = '';
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const x = cx + r * Math.sign(c) * Math.abs(c) ** (2 / n);
    const y = cy + r * Math.sign(s) * Math.abs(s) ** (2 / n);
    d += `${i ? 'L' : 'M'}${f(x)} ${f(y)}`;
  }
  return `${d}Z`;
}

const stops = (list: [number, string, number?][]) =>
  list
    .map(
      ([offset, colour, opacity]) =>
        `<stop offset="${offset}" stop-color="${colour}"${opacity === undefined ? '' : ` stop-opacity="${opacity}"`}/>`,
    )
    .join('');

/** Shared shapes and per-agent gradients (ids start with "ai-"). */
export function mascotDefs(): string {
  const shared = [
    `<path id="ai-tile" d="${squircle(150, 150, 84)}"/>`,
    `<clipPath id="ai-clip"><use href="#ai-tile"/></clipPath>`,
    `<radialGradient id="ai-rim" gradientUnits="userSpaceOnUse" cx="150" cy="213" r="116">${stops([
      [0.82, '#fff', 0],
      [0.888, '#fff', 0.8],
      [0.94, '#fff', 0.2],
      [1, '#fff', 0],
    ])}</radialGradient>`,
    `<linearGradient id="ai-leaf" x1="0" y1="1" x2="1" y2="0">${stops([
      [0, '#6EC046'],
      [1, '#D2F383'],
    ])}</linearGradient>`,
    `<linearGradient id="ai-gloss" gradientUnits="userSpaceOnUse" x1="0" y1="66" x2="0" y2="234">${stops([
      [0, '#fff', 0.7],
      [0.4, '#fff', 0],
    ])}</linearGradient>`,
    `<g id="ai-sprout">` +
      `<path d="${LEAVES}" fill="#1F7A4C" opacity=".18" transform="translate(.8 1.4)"/>` +
      `<path d="${STEM}" fill="none" stroke="#56AE4D" stroke-width="2.4" stroke-linecap="round"/>` +
      `<path d="${LEAVES}" fill="url(#ai-leaf)"/>` +
      `<path d="${RIBS}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width=".9" stroke-linecap="round"/>` +
      `</g>`,
  ];
  const personal = agents.map(({ id, persona: p }) =>
    [
      `<linearGradient id="ai-${id}-tile" x1=".72" y1="0" x2=".22" y2="1">${stops([
        [0, p.tile[0]],
        [1, p.tile[1]],
      ])}</linearGradient>`,
      `<radialGradient id="ai-${id}-jelly" gradientUnits="userSpaceOnUse" cx="150" cy="198" r="116">${stops([
        [0, p.jelly[0]],
        [0.38, p.jelly[1]],
        [0.6, p.jelly[2]],
        [0.75, p.jelly[3]],
        [0.84, p.jelly[4]],
        [1, '#FFFFFF'],
      ])}</radialGradient>`,
      `<linearGradient id="ai-${id}-eye" x1=".3" y1="0" x2=".7" y2="1">${stops([
        [0, '#FFFFFF'],
        [0.6, p.eye[0]],
        [1, p.eye[1]],
      ])}</linearGradient>`,
      `<radialGradient id="ai-${id}-shadow">${stops([
        [0, p.shadow, 0.3],
        [0.6, p.shadow, 0.12],
        [1, p.shadow, 0],
      ])}</radialGradient>`,
    ].join(''),
  );
  return [...shared, ...personal].join('');
}

/** One mascot, at rest (the pose the animation starts from). */
export function mascotSvg(agent: AgentId): string {
  const shadow = agents.find(({ id }) => id === agent)?.persona.eyeShadow ?? '#2A9566';
  const eye = ([x, y]: readonly [number, number]) =>
    `<g class="a-eye"><g class="a-open">` +
    `<ellipse cx="${x + 0.8}" cy="${y + 2.4}" rx="13" ry="18" fill="${shadow}" opacity=".2"/>` +
    `<ellipse cx="${x}" cy="${y}" rx="13" ry="18" fill="url(#ai-${agent}-eye)"/></g>` +
    `<path class="a-glad" d="M${x - 11} ${y + 5}Q${x} ${y - 10} ${x + 11} ${y + 5}" fill="none" stroke="#fff" stroke-width="4.8" stroke-linecap="round" opacity="0"/>` +
    `</g>`;
  return (
    `<svg viewBox="0 0 300 300" aria-hidden="true" focusable="false">` +
    `<ellipse class="a-shadow" cx="150" cy="254" rx="66" ry="10" fill="url(#ai-${agent}-shadow)"/>` +
    `<g class="a-tile"><use href="#ai-tile" fill="url(#ai-${agent}-tile)"/>` +
    `<g clip-path="url(#ai-clip)"><g class="a-body">` +
    `<circle class="a-jelly" cx="150" cy="198" r="103" fill="url(#ai-${agent}-jelly)"/>` +
    `<circle cx="150" cy="213" r="116" fill="url(#ai-rim)"/>` +
    `<g class="a-sprout" transform="translate(151 111) scale(1.15)"><use href="#ai-sprout"/></g>` +
    `<g class="a-face">${EYES.map(eye).join('')}</g>` +
    `</g></g>` +
    `<use href="#ai-tile" fill="none" stroke="url(#ai-gloss)" stroke-width="1.6"/>` +
    `</g></svg>`
  );
}
