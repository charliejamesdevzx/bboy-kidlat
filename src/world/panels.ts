import { FIREWORKS, byId } from '../fireworks/catalog';
import { getLang, t } from '../i18n';
import type { App } from '../ui/app';
import { h, type Child } from '../ui/dom';
import { sachet } from '../ui/sachet';
import { DEST_COPY } from './copy';
import { FESTIVAL, tripSeconds } from './run';
import { DEST_IDS, SPECIAL_IDS, TRACK_TITLES, type DestId, type ShowId, type SpecialId } from './score';
import { flag, ticketArt } from './ticket';

const L = (): 0 | 1 | 2 => ({ en: 0, fil: 1, ceb: 2 } as const)[getLang()];
const mmss = (s: number): string => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const btn = (label: string, click: () => void, cls = 'sign quiet'): HTMLButtonElement => h('button', { type: 'button', class: cls, click }, label);

function passport(app: App): HTMLElement {
  const got = app.store.data.stamps;
  return h('div', { class: 'passport' },
    h('p', {}, h('b', {}, `${t('passport')}: ${got.length} / ${DEST_IDS.length}`), ` ${t('passportHelp')}`),
    h('div', { class: 'stamps', role: 'img', 'aria-label': `${t('passport')}: ${got.map((id) => DEST_COPY[id].city).join(', ') || '0'}` },
      ...DEST_IDS.map((id, i) => h('span', { class: `stamp${got.includes(id) ? ' on' : ''}`, style: `--r:${((i * 47) % 24) - 12}deg;--c:${byId(id)!.colors[0]}` }, DEST_COPY[id].city))));
}

/** The travel agency: pick a tour, or pick a place. */
export function mundo(app: App): Child[] {
  const d = app.store.data;
  const leg = (label: string, secs: number, sub: string, go: () => void, id: string): HTMLElement => h('button', { type: 'button', class: 'leg', id, click: go }, h('b', {}, label), h('span', {}, mmss(secs)), h('small', {}, sub));
  const where = (abroad: boolean, label: string): HTMLButtonElement => h('button', { type: 'button', class: 'toggle', 'aria-pressed': String(d.abroad === abroad), click: () => { d.abroad = abroad; app.store.save(); app.open('mundo'); } }, label);
  const order = [...DEST_IDS].sort((a, b) => Number(d.faves.includes(b)) - Number(d.faves.includes(a)));
  return [
    h('p', { class: 'motto' }, 'Isang sindi. Libutin ang mundo.'),
    h('button', { type: 'button', class: 'onesky', id: 'onesky', click: () => void app.travel(['onesky']) }, h('b', {}, 'One Sky, One World'), h('span', {}, `${t('oneskySub')} ${mmss(tripSeconds(['onesky']))}`)),
    h('div', { class: 'legs', role: 'group', 'aria-label': t('tour') },
      leg(t('express'), 66, t('expressSub'), () => app.tour(), 'express'),
      leg(t('festival'), tripSeconds(FESTIVAL), t('festivalSub'), () => void app.travel(FESTIVAL), 'festival'),
      leg(t('complete'), tripSeconds([...DEST_IDS, 'onesky']), t('completeSub'), () => void app.travel([...DEST_IDS, 'onesky']), 'complete')),
    h('div', { class: 'row where', role: 'group', 'aria-label': t('where') }, where(true, t('abroad')), where(false, t('overCebu'))),
    passport(app),
    h('div', { class: 'tickets' }, ...order.map((id) => {
      const c = DEST_COPY[id]; const m = byId(id)!;
      return h('button', { type: 'button', class: `ticket${d.stamps.includes(id) ? ' been' : ''}`, 'data-place': id, style: `--a:${m.colors[0]};--b:${m.colors[1]}`, 'aria-label': `${c.city}, ${c.country[L()]}. ${m.name}`, click: () => { app.place = id; app.open('place'); } },
        ticketArt(id), h('span', { class: 'where' }, `${flag(c.cc)} ${c.city}`, d.faves.includes(id) && h('i', { 'aria-label': t('fave') }, ' ★')), h('b', {}, m.short));
    })),
    h('h3', {}, t('fusion')), h('p', { style: 'margin-bottom:10px' }, t('fusionHelp')),
    h('div', { class: 'wrap' }, ...FIREWORKS.filter((m) => m.group === 'fusion').map((m) => sachet(m, () => { app.select(m.id); app.fireAside(m.id); }))),
  ];
}

/** One destination: what we made, everything you can do with it, and what is true about the real one. */
export function place(app: App, id: DestId): Child[] {
  const c = DEST_COPY[id]; const m = byId(id)!; const d = app.store.data; const l = L(); const fave = d.faves.includes(id);
  return [
    h('div', { class: 'poster', style: `--a:${m.colors[0]}` }, ticketArt(id, 760, 472), d.stamps.includes(id) && h('span', { class: 'stamp on', style: `--r:-11deg;--c:${m.colors[1]}` }, c.city)),
    h('p', { class: 'from' }, `${flag(c.cc)} ${c.city}, ${c.country[l]}`),
    h('p', { style: 'color:var(--ink)' }, c.blurb[l]),
    h('div', { class: 'row' },
      h('button', { type: 'button', class: 'sign', id: 'watch', click: () => void app.travel([id]) }, `${t('watch')} ${mmss(tripSeconds([id]))}`),
      btn(t('justOne'), () => { app.select(id); app.fireAside(id); }),
      btn(t('addShow'), () => app.addToShow(id)),
      h('button', { type: 'button', class: 'sign quiet', id: 'fave', 'aria-pressed': String(fave), click: () => { d.faves = fave ? d.faves.filter((x) => x !== id) : [...d.faves, id]; app.store.save(); app.open('place'); } }, `${fave ? '★' : '☆'} ${t('fave')}`),
      btn(t('greeting'), () => { app.theme = id; app.open('greeting'); })),
    h('h3', {}, t('museum')),
    h('p', {}, t('museumHelp')),
    h('ul', { class: 'facts' }, ...c.facts.map((f) => h('li', {}, f[l]))),
    h('p', {}, h('a', { href: c.source, target: '_blank', rel: 'noopener noreferrer' }, t('source')), ` · ${t('inspired')}: ${c.inspiredBy}`),
    h('div', { class: 'row' }, btn(t('nextPlace'), () => { app.place = DEST_IDS[(DEST_IDS.indexOf(id) + 1) % DEST_IDS.length]!; app.open('place'); app.panelTop(); })),
  ];
}

const isSpecial = (id: ShowId): id is SpecialId => (SPECIAL_IDS as readonly string[]).includes(id);
export const SPECIAL_COPY: Record<SpecialId, { name: string; sub: string }> = {
  golden: { name: 'Golden Heaven', sub: 'A Thousand Falling Stars' },
  drones: { name: 'Drone Symphony', sub: 'Mga ilaw na sumasayaw' },
  universe: { name: 'Universe Breaker', sub: 'Symphony of the Cosmos' },
};

/** Boarding pass shown while the scenery changes. */
export function boardingPass(id: ShowId, n: number, of: number): HTMLElement {
  if (id === 'onesky') return h('div', { class: 'pass', role: 'status' }, h('b', {}, 'One Sky, One World'), h('span', {}, 'A Thousand Melodies'));
  if (isSpecial(id)) return h('div', { class: 'pass', role: 'status' }, h('b', {}, SPECIAL_COPY[id].name), h('span', {}, SPECIAL_COPY[id].sub));
  if (id === 'best') return h('div', { class: 'pass', role: 'status' }, h('b', {}, 'BEST OF BBOY KIDLAT'), h('span', {}, t('bestPass')));
  const c = DEST_COPY[id];
  return h('div', { class: 'pass', role: 'status' }, h('small', {}, `${flag(c.cc)} ${c.city}, ${c.country[L()]}${of > 1 ? `  ·  ${n} / ${of}` : ''}`), h('b', {}, byId(id)!.name), h('span', {}, `♪ ${TRACK_TITLES[id]}`));
}
