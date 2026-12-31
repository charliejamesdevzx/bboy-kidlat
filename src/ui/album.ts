/** BBOY KIDLAT 2027, the Original Soundtrack: a record sleeve with a player in it. */
import './album.css';
import type { AudioEngine } from '../audio/engine';
import type { TrackDef } from '../audio/types';
import { byId } from '../fireworks/catalog';
import { getLang } from '../i18n';
import { AlbumPlayer } from '../modes/album';
import { DEST_COPY } from '../world/copy';
import { DEST_IDS, TRACK_TITLES, VARIATIONS, VARIATION_IDS, showSecs, type DestId, type ShowId, type VariationId } from '../world/score';
import { flag } from '../world/ticket';
import { h, icon } from './dom';

type Row = readonly [en: string, fil: string, ceb: string];
const S = {
  album: ['Original Soundtrack', 'Orihinal na Soundtrack', 'Orihinal nga Soundtrack'],
  close: ['Close the soundtrack', 'Isara ang soundtrack', 'Sirad-i ang soundtrack'],
  play: ['Play', 'Patugtugin', 'Patukara'],
  pause: ['Pause', 'Ihinto muna', 'Ihunong sa'],
  prev: ['Previous track', 'Naunang kanta', 'Miaging kanta'],
  next: ['Next track', 'Susunod na kanta', 'Sunod nga kanta'],
  shuffle: ['Shuffle', 'Halo-halo', 'Sagol-sagol'],
  repeatOff: ['Repeat: off', 'Ulit: patay', 'Balik: patay'],
  repeatAll: ['Repeat: all', 'Ulit: lahat', 'Balik: tanan'],
  repeatOne: ['Repeat: one', 'Ulit: isa', 'Balik: usa'],
  cont: ['Play on', 'Tuloy-tuloy', 'Padayon-dayon'],
  contHint: ['Continuous playback', 'Tuloy-tuloy na tugtog', 'Padayon nga pagpatukar'],
  volume: ['Music volume', 'Lakas ng musika', 'Kusog sa musika'],
  mute: ['Mute', 'I-mute', 'I-mute'],
  seek: ['Position in the song', 'Posisyon sa kanta', 'Posisyon sa kanta'],
  of: ['of', 'sa', 'sa'],
  concert: ['The Concert', 'Ang Konsiyerto', 'Ang Konsiyerto'],
  variations: ['Padayon Variations', 'Mga Bersiyon ng Padayon', 'Mga Bersiyon sa Padayon'],
  tracks: ['tracks', 'kanta', 'ka kanta'],
  min: ['min', 'min', 'min'],
  golden: ['Golden Heaven', 'Gintong Langit', 'Bulawanong Langit'],
  drones: ['Drone Symphony', 'Sayaw ng mga Drone', 'Sayaw sa mga Drone'],
  universe: ['Universe Breaker', 'Lampas sa Sansinukob', 'Lapas sa Uniberso'],
  onesky: ['World finale', 'Pandaigdigang pagtatapos', 'Kataposan sa kalibotan'],
  piano: ['Solo piano', 'Piano lang', 'Piano ra'],
  fiesta: ['Town fiesta', 'Pista sa bayan', 'Pista sa lungsod'],
  orchestra: ['Full orchestra', 'Buong orkestra', 'Tibuok orkestra'],
  electronic: ['Electronic night', 'Gabing elektroniko', 'Gabii nga elektroniko'],
  koto: ['After a Japanese garden', 'Himig-hardin ng Japan', 'Tono sa hardin sa Japan'],
  lantern: ['By parol light', 'Sa liwanag ng parol', 'Sa kahayag sa parol'],
} satisfies Record<string, Row>;
type Word = keyof typeof S;
const lang = (): 0 | 1 | 2 => ({ en: 0, fil: 1, ceb: 2 } as const)[getLang()];
const tr = (k: Word): string => S[k][lang()];

const OWN: Record<string, readonly [string, string]> = {
  golden: ['#ffb52e', '#fff0c2'], drones: ['#35c8f0', '#b48cff'], universe: ['#8a6bff', '#ff6bd0'], onesky: ['#3f86ff', '#ffd23c'],
  'padayon-piano': ['#8fb4ff', '#fff3d6'], 'padayon-fiesta': ['#ff4d5e', '#ffd23c'], 'padayon-orchestra': ['#d9a441', '#ff8c5a'],
  'padayon-electronic': ['#22e0c8', '#c86bff'], 'padayon-koto': ['#ff8fb8', '#ffe0ea'], 'padayon-lantern': ['#ff9a2e', '#7fe08a'],
};

export interface AlbumTrack { id: string; title: string; place: string; secs: number; colors: readonly [string, string]; group: 0 | 1 }

/** The album in playing order. Variations appear only once their music is there. */
export function albumTracks(has: (id: string) => boolean): AlbumTrack[] {
  const concert = [...DEST_IDS, 'golden', 'drones', 'universe', 'onesky'].map((id): AlbumTrack => {
    const c = DEST_COPY[id as DestId] as (typeof DEST_COPY)[DestId] | undefined;
    const fw = byId(id);
    return {
      id, group: 0, title: TRACK_TITLES[id as ShowId], secs: showSecs(id as ShowId),
      place: c ? `${flag(c.cc)} ${c.city === c.country[lang()] ? c.city : `${c.city}, ${c.country[lang()]}`}` : tr(id as Word),
      colors: OWN[id] ?? [fw?.colors[0] ?? '#ffc83d', fw?.colors[1] ?? '#3f86ff'],
    };
  });
  const more = VARIATION_IDS.filter(has).map((id: VariationId): AlbumTrack => ({
    id, group: 1, title: VARIATIONS[id].title, secs: (VARIATIONS[id].bars * 240) / VARIATIONS[id].bpm,
    place: tr(id.slice(8) as Word), colors: OWN[id]!,
  }));
  return [...concert, ...more];
}

export const clock = (secs: number): string => `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')}`;

/* ---------- the parol ---------- */
export interface Light { low: number; mid: number; high: number; t: number; progress: number; colors: readonly [string, string]; calm: boolean; bins: Uint8Array | null }

/** A capiz parol: its points answer the low notes, its rim the middle, its tassels the high; the rim lights up as the song goes by. */
export function drawParol(g: CanvasRenderingContext2D, w: number, h_: number, s: Light): void {
  const [a, b] = s.colors;
  const wide = w > h_ * 1.7;
  // Off centre wherever there is room, so the lettering never sits on the lantern.
  const cx = wide ? w * 0.77 : w * (w > h_ * 1.15 ? 0.63 : 0.6);
  const R = wide ? h_ * 0.36 : Math.min(w * 0.34, h_ * 0.29);
  const cy = wide ? h_ * 0.46 : h_ * 0.52;
  const drift = s.calm ? 0 : s.t;
  const sky = g.createLinearGradient(0, 0, 0, h_);
  sky.addColorStop(0, '#050817'); sky.addColorStop(0.7, '#0d1438'); sky.addColorStop(1, '#1b1540');
  g.globalAlpha = 1; g.fillStyle = sky; g.fillRect(0, 0, w, h_);
  const dot = (x: number, y: number, r: number, c: string, alpha: number): void => {
    g.globalAlpha = alpha; g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.globalAlpha = 1;
  };
  const glow = (x: number, y: number, r: number, c: string, alpha: number): void => {
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, c); rg.addColorStop(1, 'transparent');
    g.globalAlpha = alpha; g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1;
  };
  for (let i = 0; i < 44; i++) dot(((i * 137.5) % 100) / 100 * w, ((i * 61.8) % 100) / 100 * h_ * 0.85, i % 7 ? 0.7 : 1.2, '#dfe6ff', 0.25 + (i % 4) * 0.12);
  // Sky lanterns, far off and in no hurry.
  for (let i = 0; i < 7; i++) {
    const size = Math.max(3, R * (0.05 + (i % 3) * 0.018));
    const x = ((i * 0.29 + 0.07) % 1) * w + Math.sin(drift * 0.18 + i * 2) * 8;
    const y = h_ * 1.05 - (((i * 0.37 + drift * (0.008 + (i % 3) * 0.003)) % 1) * h_ * 1.1);
    glow(x, y, size * 3.2, '#ff9a3c', 0.22);
    g.globalAlpha = 0.6; g.fillStyle = '#ffb45a'; g.beginPath(); g.moveTo(x - size * 0.7, y - size); g.lineTo(x + size * 0.7, y - size); g.lineTo(x + size * 0.5, y + size * 0.8); g.lineTo(x - size * 0.5, y + size * 0.8); g.closePath(); g.fill(); g.globalAlpha = 1;
  }
  glow(cx, cy, R * 2.1, a, 0.16 + s.low * 0.34);
  g.strokeStyle = '#8a6b2c'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx, 0); g.lineTo(cx, cy - R); g.stroke();

  // Tassels hang from the lower rim and sway more when the bright instruments play.
  for (const side of [-1, 1]) {
    const x = cx + side * R * 0.7; const y = cy + R * 0.71;
    for (let k = -3; k <= 3; k++) {
      const sway = s.calm ? 0 : Math.sin(s.t * 2.1 + k * 0.7 + side) * R * (0.02 + s.high * 0.16);
      const len = R * (0.52 - Math.abs(k) * 0.035);
      g.strokeStyle = k % 2 ? b : a; g.globalAlpha = 0.85; g.lineWidth = Math.max(1, R * 0.014);
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + k * R * 0.045, y + len * 0.55, x + k * R * 0.05 + sway, y + len); g.stroke();
      dot(x + k * R * 0.05 + sway, y + len, Math.max(1.2, R * 0.02), '#fff3cf', 0.45 + s.high * 0.55);
    }
    dot(x, y, R * 0.06, '#ffc83d', 1);
  }

  // The rim: forty capiz discs, lit clockwise as far as the song has got.
  const N = 40;
  g.strokeStyle = '#7a5a22'; g.lineWidth = Math.max(1, R * 0.02); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke();
  for (let i = 0; i < N; i++) {
    const ang = -Math.PI / 2 + (i / N) * Math.PI * 2;
    // Mirrored left and right so no side of the ring is always brighter.
    const bin = s.calm || !s.bins ? 0 : (s.bins[4 + Math.min(i, N - i)] ?? 0) / 255;
    const x = cx + Math.cos(ang) * R; const y = cy + Math.sin(ang) * R;
    const lit = i / N < s.progress;
    if (bin > 0.3) glow(x, y, R * 0.16 * bin + 2, b, bin * 0.7);
    dot(x, y, R * (0.042 + bin * 0.028), lit ? '#ffd45c' : '#d9d2bd', lit ? 1 : 0.34 + s.mid * 0.4);
  }

  const at = (i: number, r: number): [number, number] => { const ang = -Math.PI / 2 + (i * Math.PI) / 5; return [cx + Math.cos(ang) * r, cy + Math.sin(ang) * r]; };
  const facet = (p: [number, number][], fill: string, alpha: number): void => {
    g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
    g.globalAlpha = alpha; g.fillStyle = fill; g.fill(); g.globalAlpha = 1; g.strokeStyle = '#ffe3a0'; g.lineWidth = Math.max(0.8, R * 0.012); g.stroke();
  };
  const star = (outer: number, inner: number, shell: string, tint: string, alpha: number): void => {
    for (let i = 0; i < 10; i += 2) {
      const tip = at(i, outer); const mid = at(i, inner * 0.45);
      for (const step of [-1, 1]) {
        const valley = at(i + step, inner);
        facet([[cx, cy], mid, valley], tint, alpha * (step < 0 ? 0.85 : 0.6));
        facet([mid, tip, valley], step < 0 ? shell : tint, alpha * (step < 0 ? 0.92 : 0.8));
      }
    }
  };
  const swell = s.calm ? 0 : s.low;
  // Capiz shines from a lamp inside it.
  glow(cx, cy, R * 0.95, '#ffcf6e', 0.55 + s.mid * 0.3);
  star(R * (0.91 + swell * 0.09), R * 0.4, '#ffedbe', a, 0.84 + s.low * 0.16);
  star(R * 0.56, R * 0.25, '#fff9ea', b, 0.7 + s.mid * 0.3);
  for (let i = 0; i < 10; i += 2) { const [x, y] = at(i, R * (0.91 + swell * 0.09)); glow(x, y, R * (0.12 + s.low * 0.2), '#fff0c2', 0.35 + s.low * 0.6); dot(x, y, R * 0.028, '#fff7e0', 1); }
  glow(cx, cy, R * (0.34 + s.mid * 0.16), '#fff0c2', 0.9);
  dot(cx, cy, R * 0.12, '#ffd45c', 1); dot(cx, cy, R * 0.065, b, 1);
}

/* ---------- the player ---------- */
export interface AlbumHost {
  audio: AudioEngine;
  volume(): number;
  setVolume(v: number): void;
  muted(): boolean;
  toggleMute(): void;
  /** Reduced motion or reduced flashes. */
  calm(): boolean;
  close(): void;
}

export interface AlbumView {
  el: HTMLElement;
  player: AlbumPlayer;
  /** True while the listener has it paused: the app must not resume audio then. */
  readonly holding: boolean;
  key(e: KeyboardEvent): boolean;
  toggle(): void;
  dispose(): void;
}

// Picks the variations up as soon as their file exists.
const extra = import.meta.glob<{ PADAYON_TRACKS?: Record<string, TrackDef> }>('../audio/padayon.ts', { eager: true });

export function openAlbum(host: AlbumHost): AlbumView {
  const { audio } = host;
  for (const m of Object.values(extra)) if (m.PADAYON_TRACKS) audio.addTracks(m.PADAYON_TRACKS);
  void audio.unlock();
  const tracks = albumTracks((id) => audio.hasTrack(id));
  const player = new AlbumPlayer(audio, tracks);

  const btn = (id: string, label: string, go: () => void, ...kids: (Node | string)[]): HTMLButtonElement =>
    h('button', { type: 'button', id, 'aria-label': label, title: label, click: go }, ...kids);
  const relabel = (el: HTMLElement, label: string): void => { el.setAttribute('aria-label', label); el.title = label; };

  const canvas = h('canvas', { 'aria-hidden': 'true' });
  const g = canvas.getContext('2d');
  const total = tracks.reduce((n, x) => n + x.secs, 0);
  const cover = h('div', { class: 'alb-cover' }, canvas,
    h('p', { class: 'alb-mark', 'aria-hidden': 'true' }, h('b', {}, 'BBOY KIDLAT'), h('em', {}, '2027'), h('span', {}, tr('album'))),
    h('p', { class: 'alb-sleeve' }, `${tracks.length} ${tr('tracks')} · ${Math.round(total / 60)} ${tr('min')}`));

  const title = h('b', { class: 'alb-title' });
  const place = h('span', { class: 'alb-place' });
  const now = h('div', { class: 'alb-now' }, h('span', { class: 'alb-no' }), h('p', {}, title, place));
  const elapsed = h('span', { class: 'alb-time' }, '0:00');
  const length = h('span', { class: 'alb-time' });
  let dragging = false;
  const seek = h('input', { id: 'alb-seek', type: 'range', min: 0, step: 1, 'aria-label': tr('seek'),
    input: () => { dragging = true; elapsed.textContent = clock(Number(seek.value)); },
    change: () => { dragging = false; player.seek(Number(seek.value)); } });

  const play = btn('alb-play', tr('play'), () => player.toggle(), icon('play'));
  const shuffle = btn('alb-shuffle', tr('shuffle'), () => player.toggleShuffle(), '⇄');
  const repeat = btn('alb-repeat', tr('repeatOff'), () => player.cycleRepeat(), '↻');
  const prev = btn('alb-prev', tr('prev'), () => player.prev(), icon('next'));
  const next = btn('alb-next', tr('next'), () => player.next(), icon('next'));
  const cont = btn('alb-cont', tr('contHint'), () => player.toggleContinuous(), tr('cont'));
  const mute = btn('alb-mute', tr('mute'), () => { host.toggleMute(); syncSound(); }, icon('sound'));
  const volume = h('input', { id: 'alb-volume', type: 'range', min: 0, max: 100, step: 5, 'aria-label': tr('volume'),
    input: () => { if (host.muted()) host.toggleMute(); host.setVolume(Number(volume.value) / 100); syncSound(); } });
  const syncSound = (): void => {
    mute.replaceChildren(icon(host.muted() ? 'mute' : 'sound'));
    mute.setAttribute('aria-pressed', String(host.muted()));
    volume.value = String(Math.round(host.volume() * 100));
  };

  const rows = tracks.map((x, i) => h('button', { type: 'button', class: 'alb-track', id: `alb-t-${x.id}`, style: `--a:${x.colors[0]}`, click: () => player.play(i) },
    h('span', { class: 'n' }, String(i + 1).padStart(2, '0')),
    h('span', { class: 'who' }, h('b', {}, x.title), h('small', {}, x.place)),
    h('span', { class: 'eq', 'aria-hidden': 'true' }, h('i', {}), h('i', {}), h('i', {})),
    h('span', { class: 'len' }, clock(x.secs))));
  const side = (group: 0 | 1, name: Word): (Node | null)[] => {
    const mine = rows.filter((_, i) => tracks[i]!.group === group);
    return mine.length ? [h('h3', { id: `alb-side-${group}` }, tr(name)), h('ol', { 'aria-labelledby': `alb-side-${group}` }, ...mine.map((r) => h('li', {}, r)))] : [null];
  };
  const list = h('div', { class: 'alb-list' }, ...side(0, 'concert'), ...side(1, 'variations'));

  const close = btn('alb-close', tr('close'), () => host.close(), icon('close'));
  const el = h('section', { class: 'album', role: 'dialog', 'aria-modal': 'true', 'aria-label': `BBOY KIDLAT 2027, ${tr('album')}` },
    h('header', {}, h('h2', {}, h('span', {}, 'BBOY KIDLAT 2027'), ` ${tr('album')}`), close),
    cover,
    h('div', { class: 'alb-deck' }, now,
      h('div', { class: 'alb-seek' }, elapsed, seek, length),
      h('div', { class: 'alb-transport' }, shuffle, prev, play, next, repeat),
      h('div', { class: 'alb-extra' }, cont, mute, volume)),
    list);

  /* ---------- picture ---------- */
  const light: Light = { low: 0, mid: 0, high: 0, t: 0, progress: 0, colors: tracks[0]!.colors, calm: false, bins: null };
  let raf = 0; let last = 0; let live = true; let w = 0; let ht = 0;
  const band = (d: Uint8Array, from: number, to: number): number => { let n = 0; for (let i = from; i < to; i++) n += d[i] ?? 0; return n / ((to - from) * 255); };
  const paint = (dt: number): void => {
    if (!g || !w) return;
    const x = player.track as AlbumTrack;
    light.calm = host.calm(); light.colors = x.colors; light.progress = player.pos / x.secs;
    const d = player.state === 'playing' ? audio.spectrum() : null;
    light.bins = d;
    const want = light.calm || !d ? [0.3, 0.35, 0.3] : [band(d, 0, 4) ** 2, band(d, 4, 32) * 1.3, band(d, 32, 128) * 1.8];
    (['low', 'mid', 'high'] as const).forEach((k, i) => { const v = Math.min(1, want[i]!); light[k] += (v - light[k]) * (dt ? (v > light[k] ? 0.5 : 0.18) : 1); });
    light.t += dt;
    drawParol(g, w, ht, light);
  };
  const frame = (at: number): void => {
    raf = 0;
    if (!live || document.hidden || player.state !== 'playing') return;
    raf = requestAnimationFrame(frame);
    // Thirty frames a second is plenty for a lantern.
    if (at - last < 32) return;
    const dt = Math.min(0.1, (at - last) / 1000); last = at;
    paint(dt);
  };
  const wake = (): void => { if (live && !raf && !document.hidden && player.state === 'playing') raf = requestAnimationFrame(frame); };
  const size = (): void => {
    w = canvas.clientWidth; ht = canvas.clientHeight;
    const r = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * r); canvas.height = Math.round(ht * r);
    g?.setTransform(r, 0, 0, r, 0, 0);
    cover.classList.toggle('wide', w > ht * 1.7);
    paint(0);
  };
  const sizer = typeof ResizeObserver === 'function' ? new ResizeObserver(size) : null;
  sizer?.observe(canvas);
  const seen = (): void => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else { wake(); paint(0); } };
  document.addEventListener('visibilitychange', seen);

  /* ---------- state ---------- */
  let shown = -1; let was = '';
  player.onChange = (): void => {
    const x = tracks[player.index]!;
    if (!dragging) { seek.value = String(Math.floor(player.pos)); elapsed.textContent = clock(player.pos); }
    seek.setAttribute('aria-valuetext', `${clock(player.pos)} ${tr('of')} ${clock(x.secs)}`);
    seek.style.setProperty('--p', `${(player.pos / x.secs) * 100}%`);
    const key = `${player.index} ${player.state} ${player.queue.repeat} ${player.queue.shuffle} ${player.continuous}`;
    if (key === was) return;
    was = key;
    const playing = player.state === 'playing';
    if (player.index !== shown) {
      rows[shown]?.removeAttribute('aria-current');
      shown = player.index;
      rows[shown]!.setAttribute('aria-current', 'true');
      now.firstElementChild!.textContent = String(shown + 1).padStart(2, '0');
      title.textContent = x.title; place.textContent = x.place; length.textContent = clock(x.secs);
      seek.max = String(Math.floor(x.secs));
      el.style.setProperty('--a', x.colors[0]); el.style.setProperty('--c', x.colors[1]);
      // Scroll the list only: scrollIntoView would move the whole page with it.
      const r = rows[shown]!.getBoundingClientRect(); const box = list.getBoundingClientRect();
      if (r.top < box.top || r.bottom > box.bottom) list.scrollTop += r.top - box.top - box.height / 3;
    }
    el.classList.toggle('playing', playing);
    play.replaceChildren(icon(playing ? 'pause' : 'play'));
    relabel(play, tr(playing ? 'pause' : 'play'));
    shuffle.setAttribute('aria-pressed', String(player.queue.shuffle));
    const rep = player.queue.repeat;
    repeat.setAttribute('aria-pressed', String(rep !== 'off'));
    repeat.dataset.mode = rep;
    relabel(repeat, tr(rep === 'off' ? 'repeatOff' : rep === 'all' ? 'repeatAll' : 'repeatOne'));
    cont.setAttribute('aria-pressed', String(player.continuous));
    paint(0);
    wake();
  };
  syncSound();
  player.onChange();
  queueMicrotask(() => play.focus({ preventScroll: true }));

  const move = (from: Element | null, by: number): boolean => {
    const i = rows.indexOf(from as HTMLButtonElement);
    if (i < 0) return false;
    rows[(i + by + rows.length) % rows.length]!.focus();
    return true;
  };

  return {
    el,
    player,
    get holding() { return player.state === 'paused'; },
    toggle: () => player.toggle(),
    key(e) {
      const at = e.target as HTMLElement;
      // A focused button or slider already does the right thing with these.
      if (e.key === ' ') { if (at.tagName === 'BUTTON' || at.tagName === 'INPUT') return false; e.preventDefault(); if (!e.repeat) player.toggle(); return true; }
      if (at.tagName === 'INPUT') return false;
      const k = e.key.toLowerCase();
      if (k === 'm' || k === 'p') { if (!e.repeat) { if (k === 'p') player.toggle(); else { host.toggleMute(); syncSound(); } } return true; }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); player.seek(player.pos + (e.key === 'ArrowLeft' ? -5 : 5)); return true; }
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); const by = e.key === 'ArrowUp' ? -1 : 1; if (!move(at, by)) { if (by < 0) player.prev(); else player.next(); } return true; }
      return false;
    },
    dispose() {
      if (!live) return;
      live = false;
      cancelAnimationFrame(raf); raf = 0;
      sizer?.disconnect();
      document.removeEventListener('visibilitychange', seen);
      player.dispose();
      el.remove();
    },
  };
}
