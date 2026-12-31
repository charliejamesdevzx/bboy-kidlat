import { FIREWORKS, SECRETS, byId, type Group } from '../fireworks/catalog';
import { DEFAULT_LAB, LAB_SHAPES, LAB_SOUNDS, PATTERN_NAMES, type LabConfig } from '../fireworks/custom';
import { LANGS, getLang, t, type Key } from '../i18n';
import { ACHIEVEMENTS } from '../modes/achievements';
import { NEW_YEAR_PH, clockText, newYearLocal, timeLeft } from '../modes/countdown';
import { LIMITS, cleanText } from '../share/codec';
import { MAX_LABS } from '../storage/store';
import type { App } from './app';
import { h, icon, type Child } from './dom';
import { sachet } from './sachet';

export type PanelId = 'menu' | 'collection' | 'lab' | 'composer' | 'countdown' | 'greeting' | 'awards' | 'settings' | 'mundo' | 'place' | 'wish';
const MODES = ['auto', 'speaker', 'headphones', 'night'] as const;
const NAMES = ['Bagyong Ligaya', 'Kilig Cannon', 'Puso ng Sugbo', 'Walang Tulugan', 'Isa Pa Daw', 'Buhos Biyaya', 'Aray Ko Beh', 'Huling El Bimbo-m'];

const btn = (label: string, click: () => void, cls = 'sign quiet'): HTMLButtonElement => h('button', { type: 'button', class: cls, click }, label);

export function panel(app: App, id: PanelId): { title: string; body: Child[] } {
  switch (id) {
    case 'menu': return { title: t('menu'), body: menu(app) };
    case 'collection': return { title: t('collection'), body: collection(app) };
    case 'lab': return { title: t('lab'), body: lab(app) };
    case 'composer': return { title: t('composer'), body: composer(app) };
    case 'countdown': return { title: t('countdown'), body: countdown(app) };
    case 'greeting': return { title: t('greeting'), body: greeting(app) };
    case 'awards': return { title: t('awards'), body: awards(app) };
    case 'settings': return { title: t('settings'), body: settings(app) };
    case 'mundo': return { title: t('tour'), body: app.fest ? app.fest.mundo(app) : loading(app, id) };
    case 'wish': return { title: t('wish'), body: wish(app) };
    case 'place': return { title: byId(app.place)!.name, body: app.fest ? app.fest.place(app, app.place) : loading(app, id) };
  }
}

function loading(app: App, id: PanelId): Child[] { void app.loadFest().then((f) => { if (f && app.panelId === id) app.open(id); }); return [h('p', {}, t('loading'))]; }

function menu(app: App): Child[] {
  const item = (k: Key, sub: Key, go: () => void): HTMLElement => h('button', { type: 'button', class: 'item', 'data-id': k, click: go }, h('span', {}, h('b', {}, t(k)), h('small', {}, t(sub))), icon('next'));
  return [
    item('best', 'bestSub', () => void app.travel(['best'])),
    item('living', 'livingSub', () => app.living()),
    item('orchestra', 'orchestraSub', () => { app.open(null); app.orchestra(); }),
    item('album', 'albumSub', () => { app.open(null); void app.album(); }),
    item('tour', 'tourSub', () => app.open('mundo')),
    h('h3', {}, t('shows')),
    item('drones', 'dronesSub', () => void app.travel(['drones'])),
    item('golden', 'goldenSub', () => void app.travel(['golden'])),
    item('universe', 'universeSub', () => void app.travel(['universe'])),
    item('wish', 'wishSub', () => app.open('wish')),
    item('finale', 'finaleSub', () => app.finale()),
    h('h3', {}, t('more')),
    item('collection', 'collectionSub', () => app.open('collection')),
    item('lab', 'labSub', () => app.open('lab')),
    item('composer', 'composerSub', () => app.open('composer')),
    item('countdown', 'countdownSub', () => app.open('countdown')),
    item('greeting', 'greetingSub', () => app.open('greeting')),
    item('studio', 'studioSub', () => app.studio()),
    item('relax', 'relaxSub', () => app.relax()),
    h('div', { class: 'row' }, btn(t('awards'), () => app.open('awards')), btn(t('settings'), () => app.open('settings'))),
    h('p', { class: 'credit' }, 'Made with ❤️ in Cebu, Philippines.', h('br'), 'Built by Charlie James Abejo — ', h('a', { href: 'https://bboy.agency/', target: '_blank', rel: 'noopener' }, 'BBOY Agency'), '.'),
  ];
}

function collection(app: App): Child[] {
  const out: Child[] = [];
  for (const g of ['legend', 'pinoy', 'dev', 'world', 'fusion', 'secret'] as Group[]) {
    out.push(h('h3', {}, t(g)));
    if (g === 'secret') out.push(h('p', { style: 'margin-bottom:12px' }, t('secretHint')));
    if (g === 'world') out.push(h('div', { class: 'row', style: 'margin:0 0 12px' }, btn(t('tour'), () => app.open('mundo'), 'sign')));
    for (const m of FIREWORKS.filter((x) => x.group === g)) {
      const hidden = g === 'secret' && !app.store.data.seen.includes(m.id);
      const s = hidden ? sachet({ ...m, short: '???', name: '???', line: t('locked'), colors: ['#59628f', '#59628f'] }, () => app.toast(t('secretHint'))) : sachet(m, () => { app.select(m.id); app.fireAside(m.id); });
      if (hidden) s.classList.add('unknown');
      out.push(h('div', { class: 'shelf' }, s, h('div', { class: 'about' }, h('b', {}, hidden ? '???' : m.name), h('i', {}, t(`r_${m.rarity}` as Key)), h('span', {}, hidden ? t('locked') : m.line))));
    }
  }
  return out;
}

function field(label: string, input: HTMLElement, cls = ''): HTMLElement { return h('label', { class: `field ${cls}` }, h('span', {}, label), input); }
function select(value: string, options: readonly string[], on: (v: string) => void, label: (v: string) => string = (v) => v): HTMLSelectElement {
  const s = h('select', { change: () => on(s.value) }, ...options.map((o) => h('option', { value: o, selected: o === value }, label(o))));
  return s;
}
function slider(value: number, min: number, max: number, step: number, on: (v: number) => void): HTMLInputElement {
  const s = h('input', { type: 'range', min, max, step, value, input: () => on(Number(s.value)) });
  return s;
}
function check(label: string, value: boolean, on: (v: boolean) => void): HTMLElement {
  const c = h('input', { type: 'checkbox', checked: value, change: () => on(c.checked) });
  return field(label, c, 'check');
}

function lab(app: App): Child[] {
  const d = app.store.data;
  const c = d.lab;
  let timer = 0;
  // Live preview: relaunch shortly after the last change.
  const changed = (patch: Partial<LabConfig>): void => { Object.assign(c, patch); app.store.save(); clearTimeout(timer); timer = window.setTimeout(() => { if (app.panelId === 'lab') app.fireLab(c); }, 260); };
  const name = h('input', { type: 'text', maxlength: LIMITS.name, value: c.name, autocomplete: 'off', input: () => { c.name = cleanText(name.value, LIMITS.name) || DEFAULT_LAB.name; app.store.save(); } });
  const color = (k: 'c1' | 'c2'): HTMLInputElement => { const i = h('input', { type: 'color', value: c[k], input: () => changed({ [k]: i.value }) }); return i; };
  const saves = d.labs.map((l, i) => h('div', { class: 'saved' },
    h('button', { type: 'button', click: () => { d.lab = { ...l }; app.store.save(); app.fireLab(l); app.open('lab'); } }, h('span', { class: 'dot', style: `background:${l.c1}` }), l.name),
    h('button', { type: 'button', class: 'tool', 'aria-label': `${t('remove')}: ${l.name}`, click: () => { d.labs.splice(i, 1); app.store.save(); app.open('lab'); } }, icon('close'))));
  const any = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)]!;
  const hex = (): string => { const f = document.createElement('canvas').getContext('2d')!; f.fillStyle = `hsl(${Math.random() * 360} 95% 60%)`; return String(f.fillStyle); };
  return [
    field(t('name'), name), field(t('pattern'), select(c.pattern, PATTERN_NAMES, (v) => changed({ pattern: v as LabConfig['pattern'] }))),
    field(t('c1'), color('c1')), field(t('c2'), color('c2')),
    field(t('shape'), select(c.shape, LAB_SHAPES, (v) => changed({ shape: v as LabConfig['shape'] }))),
    field(t('density'), slider(c.density, 0.05, 1, 0.05, (v) => changed({ density: v }))), field(t('trail'), slider(c.trail, 0, 1, 0.05, (v) => changed({ trail: v }))),
    field(t('glow'), slider(c.glow, 0, 1, 0.05, (v) => changed({ glow: v }))), field(t('secs'), slider(c.secs, 1, 6, 0.25, (v) => changed({ secs: v }))),
    field(t('boom'), select(c.sound, LAB_SOUNDS, (v) => changed({ sound: v as LabConfig['sound'] }))),
    h('div', { class: 'row' },
      btn(t('test'), () => app.fireLab(c), 'sign'),
      btn(t('random'), () => { d.lab = { name: any(NAMES), c1: hex(), c2: hex(), pattern: any(PATTERN_NAMES), shape: any(LAB_SHAPES), sound: any(LAB_SOUNDS), density: 0.3 + Math.random() * 0.7, trail: Math.random(), glow: 0.3 + Math.random() * 0.6, secs: 2 + Math.random() * 3 }; app.store.save(); app.fireLab(d.lab); app.open('lab'); }),
      btn(t('save'), () => { d.labs = [{ ...c }, ...d.labs.filter((l) => l.name !== c.name)].slice(0, MAX_LABS); app.store.save(); app.award('artist'); app.toast(t('saved')); app.open('lab'); }),
      btn(t('share'), () => void app.shareLink({ kind: 'lab', lab: c }))),
    saves.length > 0 && h('h3', {}, t('saved')), ...saves,
  ];
}

function composer(app: App): Child[] {
  const show = app.store.data.show;
  let brush = app.brush;
  const grid = h('div', { class: 'grid', role: 'group', 'aria-label': t('composer') });
  const paint = (el: HTMLElement, id?: string): void => { const m = id ? byId(id) : undefined; el.classList.toggle('on', !!m); el.style.setProperty('--c', m?.colors[0] ?? ''); el.title = m?.name ?? ''; el.setAttribute('aria-label', `${Number(el.dataset.s) + 1}, ${Number(el.dataset.l) + 1}: ${m?.name ?? '–'}`); };
  for (let lane = 0; lane < LIMITS.lanes; lane++) for (let step = 0; step < LIMITS.steps; step++) {
    const cell: HTMLButtonElement = h('button', { type: 'button', class: 'cell', 'data-s': step, 'data-l': lane, click: () => {
      const i = show.cells.findIndex((x) => x.step === step && x.lane === lane);
      if (i >= 0) { show.cells.splice(i, 1); paint(cell); } else if (show.cells.length < LIMITS.cells) { show.cells.push({ step, lane, id: brush }); paint(cell, brush); app.audio.ui('select'); }
      app.store.save();
    } });
    paint(cell, show.cells.find((x) => x.step === step && x.lane === lane)?.id);
    grid.append(cell);
  }
  const usable = FIREWORKS.filter((m) => m.group !== 'secret' || app.store.data.seen.includes(m.id));
  const picks = h('div', { class: 'pick' }, ...usable.map((m) => { const b: HTMLButtonElement = h('button', { type: 'button', style: `--c:${m.colors[0]}`, 'aria-pressed': String(m.id === brush), click: () => { brush = app.brush = m.id; picks.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); } }, m.short); return b; }));
  return [
    h('p', {}, t('composerHelp')), grid,
    h('div', { class: 'row' }, btn(t('play'), () => app.playShow(show, (step) => {
      grid.querySelectorAll('.cell').forEach((c) => c.classList.toggle('now', (c as HTMLElement).dataset.s === String(step)));
      // Follow the playhead when the grid is wider than the panel.
      const now = grid.querySelector<HTMLElement>('.cell.now');
      grid.scrollTo({ left: now ? now.offsetLeft - grid.offsetLeft - grid.clientWidth / 2 : 0, behavior: 'smooth' });
    }), 'sign'),
      btn(t('share'), () => { if (show.cells.length) void app.shareLink({ kind: 'show', show }); }), btn(t('clear'), () => { show.cells = []; app.store.save(); app.open('composer'); })),
    picks,
  ];
}

function wish(app: App): Child[] {
  // Kept in memory only: a wish is nobody's data.
  const text = h('textarea', { maxlength: LIMITS.message, rows: 3, placeholder: t('wishHint'), id: 'wish-text', input: () => { app.wishText = cleanText(text.value, LIMITS.message); } });
  text.value = app.wishText;
  return [h('p', {}, t('wishHelp')), field(t('wishLabel'), text, 'stack'), h('div', { class: 'row' }, h('button', { type: 'button', class: 'sign', id: 'release', click: () => app.wish() }, t('release')))];
}

function countdown(app: App): Child[] {
  const msg = h('input', { type: 'text', maxlength: 60, value: app.midnightText, placeholder: t('hny'), autocomplete: 'off', input: () => { app.midnightText = cleanText(msg.value, 60); } });
  const ph = h('div', { class: 'time' }); const loc = h('div', { class: 'time' });
  const tick = (): void => {
    if (!ph.isConnected && ph.dataset.on) { clearInterval(iv); return; }
    ph.dataset.on = '1';
    for (const [el, target] of [[ph, NEW_YEAR_PH], [loc, newYearLocal()]] as const) { const l = timeLeft(target, Date.now()); el.textContent = l.done ? '2027!' : clockText(l); }
  };
  const iv = setInterval(tick, 500);
  queueMicrotask(tick);
  return [h('h3', { style: 'margin-top:4px' }, t('ph')), ph, h('h3', {}, t('local')), loc, field(t('countMsg'), msg, 'stack'), h('div', { class: 'row' }, btn(t('start10'), () => app.countdown(), 'sign'), btn(t('start30'), () => app.countdown(30)))];
}

function greeting(app: App): Child[] {
  const g = app.greeting;
  if (!g.message) g.message = t('defaultMsg');
  const line = (k: 'to' | 'from'): HTMLInputElement => { const i = h('input', { type: 'text', maxlength: LIMITS.from, value: g[k], placeholder: k === 'to' ? t('mgaDev') : '', autocomplete: 'off', input: () => { g[k] = cleanText(i.value, LIMITS.from); } }); return i; };
  const msg = h('textarea', { maxlength: LIMITS.message, rows: 3, input: () => { g.message = cleanText(msg.value, LIMITS.message); } });
  msg.value = g.message;
  const places = FIREWORKS.filter((f) => f.group === 'world');
  const theme = select(app.theme, ['', ...places.map((f) => f.id)], (v) => { app.theme = v as typeof app.theme; }, (v) => byId(v)?.name ?? 'BBOY KIDLAT 2027');
  return [field(t('theme'), theme), h('div', { style: 'height:8px' }), field(t('to'), line('to')), h('div', { style: 'height:8px' }), field(t('from'), line('from')), h('div', { style: 'height:8px' }), field(t('message'), msg),
    h('div', { class: 'row' }, btn(t('download'), () => void app.saveCard(), 'sign'), btn(t('copyLink'), () => void app.shareLink({ kind: 'greeting', greeting: { ...g, to: g.to || t('mgaDev') } })))];
}

function awards(app: App): Child[] {
  return ACHIEVEMENTS.map((a) => h('div', { class: `award${app.store.data.achievements.includes(a.id) ? ' won' : ''}` }, h('b', {}, a.name), a.how[getLang()]))
    .concat(h('p', { style: 'margin-top:16px' }, `${app.store.data.achievements.length} / ${ACHIEVEMENTS.length} · ${SECRETS.filter((s) => app.store.data.seen.includes(s.id)).length} / ${SECRETS.length} ${t('secret')}`));
}

function settings(app: App): Child[] {
  const s = app.store.data.settings;
  const set = (fn: () => void): void => { fn(); app.applySettings(); };
  const listening = select(s.audio.mode ?? 'auto', MODES, (v) => set(() => { s.audio.mode = v as typeof s.audio.mode; }), (v) => t(`m_${v}` as Key)); listening.id = 'listening';
  const quality = select(s.quality, ['auto', 'low', 'medium', 'high'], (v) => set(() => { s.quality = v as typeof s.quality; }), (v) => t(`q_${v}` as Key)); quality.id = 'quality';
  return [
    field(t('language'), select(s.lang, LANGS.map((l) => l.id), (v) => { set(() => { s.lang = v as typeof s.lang; }); app.open('settings'); }, (v) => LANGS.find((l) => l.id === v)!.label)),
    h('h3', {}, t('sound')),
    field(t('volume'), slider(s.audio.master, 0, 1, 0.05, (v) => set(() => { s.audio.master = v; s.audio.muted = false; }))),
    field(t('music'), slider(s.audio.music, 0, 1, 0.05, (v) => set(() => { s.audio.music = v; }))), field(t('sfx'), slider(s.audio.sfx, 0, 1, 0.05, (v) => set(() => { s.audio.sfx = v; }))),
    field(t('ambience'), slider(s.audio.ambience ?? 0.7, 0, 1, 0.05, (v) => set(() => { s.audio.ambience = v; }))),
    field(t('listening'), listening),
    h('div', { class: 'row', style: 'margin-top:20px' }, btn(t('quiet'), () => { app.quiet(); app.open('settings'); })), h('p', {}, t('quietHelp')),
    h('h3', {}, t('quality')),
    field(t('quality'), quality),
    field(t('amount'), slider(s.density, 0.3, 1, 0.05, (v) => set(() => { s.density = v; }))),
    check(t('bloom'), s.bloom, (v) => set(() => { s.bloom = v; })), check(t('reduceFlash'), s.reduceFlash, (v) => set(() => { s.reduceFlash = v; })),
    check(t('reduceMotion'), s.reduceMotion, (v) => set(() => { s.reduceMotion = v; })), check(t('shake'), s.shake, (v) => set(() => { s.shake = v; })),
  ];
}
