import { REACTIONS } from '../fireworks/reactions';
import { t, type Key } from '../i18n';
import type { LivingSky } from '../modes/living';
import type { App } from './app';
import { h, icon } from './dom';

const NS = 'http://www.w3.org/2000/svg';
/** The gestures, drawn: a fingertip and the way it goes. */
const SIGNS: readonly [Key, string, string][] = [
  ['l_bend', 'M8 40 C18 14 34 50 52 20', '52,20'], ['l_pinch', 'M27 33 L10 50 M33 27 L50 10', '10,50 50,10'], ['l_circle', 'M46 18 A20 20 0 1 0 50 34', '50,34'],
  ['l_line', 'M8 22 L52 22 M16 28 V48 M27 28 V52 M38 28 V46 M48 28 V50', '52,22'], ['l_tap', 'M30 10 V18 M30 42 V50 M10 30 H18 M42 30 H50', '30,30'],
];

function sign(path: string, tips: string): SVGSVGElement {
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 60 60'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(NS, 'path'); p.setAttribute('d', path); s.append(p);
  for (const q of tips.split(' ')) { const [x, y] = q.split(','); const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', x!); c.setAttribute('cy', y!); c.setAttribute('r', '5'); s.append(c); }
  return s;
}

/** Five pictures for a few seconds. Any touch puts them away. */
export function lesson(secs = 7): HTMLElement {
  const el = h('div', { class: 'lesson', id: 'lesson', role: 'note' }, ...SIGNS.map(([k, d, tip]) => h('div', {}, sign(d, tip), h('span', {}, t(k)))));
  setTimeout(() => el.classList.add('gone'), secs * 1000); setTimeout(() => el.remove(), secs * 1000 + 500);
  return el;
}

/** Everything the gestures do, as buttons too, for mouse and keyboard; then the four meetings. */
export function livingBar(app: App, sky: LivingSky): HTMLElement {
  const act = (k: Key, id: string, key: string, go: () => void): HTMLElement => h('button', { type: 'button', class: 'toggle', id, title: `${t(k)} (${key})`, 'aria-keyshortcuts': key, click: go }, t(k));
  return h('div', { class: 'living', role: 'group', 'aria-label': t('living') },
    h('div', { class: 'strip meets', role: 'group', 'aria-label': t('meets') }, ...REACTIONS.map((r) => h('button', { type: 'button', class: 'meet', 'data-meet': r.id, style: `--a:${r.colors[0]};--b:${r.colors[1]}`, click: () => app.meet(r) }, h('i', { 'aria-hidden': 'true' }), h('span', {}, h('b', {}, r.name), h('small', {}, `${r.a} + ${r.b}`))))),
    h('div', { class: 'strip' },
      act('l_touch', 'l-touch', 'Enter', () => sky.touch()), act('l_galaxy', 'l-galaxy', 'G', () => sky.galaxy()), act('l_curtain', 'l-curtain', 'C', () => sky.curtain()),
      act('l_grow', 'l-grow', '+', () => sky.scale(0.35)), act('l_shrink', 'l-shrink', '-', () => sky.scale(-0.25)),
      h('button', { type: 'button', class: 'tool', id: 'l-photo', 'aria-label': t('photo'), title: t('photo'), click: () => void app.photo() }, icon('photo')),
      h('button', { type: 'button', class: 'tool', id: 'l-help', 'aria-label': t('l_help'), title: `${t('l_help')} (H)`, click: () => app.teach() }, '?'),
      h('button', { type: 'button', class: 'sign quiet', id: 'l-done', click: () => app.endLiving() }, t('done'))));
}
