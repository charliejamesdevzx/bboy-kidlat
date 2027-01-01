import { AudioEngine } from '../audio';
import type * as Album from './album';
import type { AlbumView } from './album';
import type { Vec3 } from '../engine/particle';
import { follow } from '../engine/sync';
import { HOME, type World } from '../engine/world';
import { FIREWORKS, PUBLIC_FIREWORKS, SECRETS, byId, type FireworkMeta, type Group } from '../fireworks/catalog';
import { customEffect, type LabConfig } from '../fireworks/custom';
import { v3 } from '../fireworks/fx';
import { C, fromHex, hue, mix, scale } from '../fireworks/palette';
import { reactionFor, type Reaction } from '../fireworks/reactions';
import { LANGS, setLang, t } from '../i18n';
import { earned, ACHIEVEMENTS } from '../modes/achievements';
import { NEW_YEAR_PH, clockText, timeLeft } from '../modes/countdown';
import { Director } from '../modes/director';
import { startFinale } from '../modes/finale';
import { LivingSky } from '../modes/living';
import { SkyOrchestra } from '../modes/orchestra';
import { startTour } from '../modes/tour';
import { WISH, startWish } from '../modes/wishes';
import { LIMITS, cleanText, decodeShared, encodeShared, type Greeting, type Shared, type ShowConfig } from '../share/codec';
import { decodeSong } from '../share/orchestra-codec';
import type { Store } from '../storage/store';
import type * as Fest from '../world/festival';
import type { MusicTrack, TrackDef } from '../audio/types';
import { DEST_IDS, showSecs, type DestId, type ShowId } from '../world/score';
import { download, h, icon, share } from './dom';
import { greetingCard } from './greeting';
import { lesson, livingBar } from './living';
import { orchestraBar } from './orchestra';
import { panel, type PanelId } from './panels';
import { sachet } from './sachet';
import { Studio } from './studio';

type Mode = 'intro' | 'play' | 'finale' | 'count' | 'relax' | 'living' | 'wish' | 'orchestra' | 'album';
const SHUFFLE = 'shuffle';
/** A Sky Orchestra song in the address. */
const songInHash = (): string => { const c = /^#o=([A-Za-z0-9_-]+)$/.exec(location.hash)?.[1] ?? ''; return c && decodeSong(c) ? c : ''; };
const isPlace = (id: ShowId): id is DestId => (DEST_IDS as readonly string[]).includes(id);
/** What "Bahala na" serves first: the funniest and prettiest, alternating. */
const PLAYLIST = ['opus', 'sahod', 'hanabi', 'bisaya', 'marites', 'paris', 'gitpush', 'lechon', 'nagaoka', 'kidlat', 'tita', 'sydney', 'friday', 'sanaall', 'dragon', 'works', 'london', 'balikbayan', 'pambansang', 'dubai', 'utang', 'notfound', 'newyork', 'chairman', 'npm', 'hongkong', 'judgemental', 'cebu', 'vibe', 'rio', 'bug', 'eternal', 'sonnet', 'singapore', 'merge', 'hanabisugbo', 'overflow', 'singularity', 'seoul', 'breaker', 'montreal', 'liuyang', 'dragonkidlat', 'taipei', 'fiesta', 'rhine', 'harbour', 'skyline', 'aurorahanabi', 'alliance'];
const KONAMI = 'ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a';
const SPELLS: Record<string, string> = { hello: 'hello', rice: 'rice', kanin: 'rice', bboy: 'secret', commit: 'commit', continue: 'continue', konami: 'konami' };

export class App {
  readonly audio = new AudioEngine();
  readonly director = new Director(this.audio);
  world!: World;
  mode: Mode = 'intro';
  panelId: PanelId | null = null;
  selected = SHUFFLE;
  brush = 'kidlat';
  /** Words for the next lantern and for the simulated midnight. Never stored. */
  wishText = '';
  midnightText = '';
  greeting: Greeting = { to: '', from: '', message: '' };
  /** World Festival: the module (loaded on demand), the open destination, the greeting card's place. */
  fest: typeof Fest | null = null;
  place: DestId = 'nagaoka';
  theme: DestId | '' = '';
  private trip: { ids: readonly ShowId[]; at: number } | null = null;
  frozen = false;
  /** Living Sky: while set, the sky answers to hands instead of launching. */
  sky: LivingSky | null = null;
  /** Sky Orchestra: while set, the sky is an instrument. */
  orc: SkyOrchestra | null = null;
  discs: AlbumView | null = null;
  /** The interlude now playing: where it leads, and when that show's music is due. */
  private bridge: { to: ShowId; at: number } | null = null;
  private booth: Studio | null = null;
  private lastFired: { id: string; at: number } | null = null;
  private slim = false;
  paused = false;
  slow = false;
  auto = false;
  private speed = 1;
  private nextAuto = 0;
  private playIdx = 0;
  private counts: Record<string, number> = {};
  private group: Group | 'all' = 'all';
  private finaleGroup = 0;
  /** Show time of the current song's first beat; null when nothing has to follow the music. */
  songAt: number | null = null;
  private big: 'finale' | 'tour' | readonly ShowId[] = 'finale';
  private last = 0;
  private raf = 0;
  private skipFrame = false;
  private lastAction = performance.now();
  private typed: string[] = [];
  private logoTaps = 0;
  private incoming: Shared | null;
  private captionTimer = 0;
  private toastTimer = 0;
  private midnightDone = timeLeft(NEW_YEAR_PH, Date.now()).done;
  private returnFocus: HTMLElement | null = null;
  private pointers = new Map<number, { x: number; y: number; cx: number; cy: number; aim: boolean; hold: number }>();

  /* elements */
  private ui = document.getElementById('ui')!;
  private intro = h('div', { class: 'intro' });
  private hud = h('div', { class: 'hud off' });
  private clock = h('span', { class: 'clock' });
  private caption = h('div', { class: 'caption', role: 'status', 'aria-live': 'polite' }, h('b'), h('span'));
  private toastEl = h('div', { class: 'toast', role: 'status' });
  private tray = h('div', { class: 'tray' });
  private overlay = h('div');
  private panelHost = h('div');
  private aim = document.createElementNS('http://www.w3.org/2000/svg', 'svg');

  constructor(readonly store: Store, readonly canvas: HTMLCanvasElement) {
    this.incoming = decodeShared(location.hash);
    this.aim.setAttribute('class', 'aim');
    this.ui.append(this.hud, this.caption, this.intro, this.overlay, this.panelHost, this.toastEl, this.aim);
    this.director.onCaption = (m) => this.showCaption(m.name, m.line, 3.4);
    this.director.onSay = (x) => { if (this.mode === 'play' || this.trip) this.showCaption(null, x, 3.2); };
    this.director.onFired = (id) => this.record(id);
    this.director.onInvite = (on) => this.invite(on);
    this.director.onOpen = (p, r, col) => this.sky?.note(p, r, col);
  }

  start(world: World): void {
    this.world = world;
    this.director.bind(world);
    this.applySettings();
    this.bindInput();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
    if (world.kind === 'canvas2d') this.toast(t('lite'), 6);
  }

  /** Swap renderers if WebGL dies for good. */
  get running(): boolean { return this.raf !== 0; }

  /* ---------- loop ---------- */
  private tick = (now: number): void => {
    this.raf = requestAnimationFrame(this.tick);
    let dt = (now - this.last) / 1000;
    // An empty sky is mostly still water: half the frames is plenty, and kinder to batteries.
    const idle = this.mode === 'play' && now - this.lastAction > 12_000 && this.director.clock.size === 0 && !this.pointers.size;
    if (idle && !this.skipFrame) { this.skipFrame = true; return; }
    this.skipFrame = false;
    this.last = now;
    dt = Math.min(dt, this.mode === 'finale' ? 0.25 : 0.08);
    if (this.paused || this.mode === 'album') return;
    const goal = this.mode === 'finale' || this.mode === 'count' ? 1 : this.slow ? 0.28 : 1;
    this.speed += (goal - this.speed) * Math.min(1, dt * 5);
    let sim = this.frozen ? 0 : dt * this.speed;
    if (this.songAt !== null && this.mode === 'finale') {
      const f = follow(sim, this.director.clock.now - this.songAt, this.audio.songTime());
      if (f.seek !== null) this.audio.seekSong(f.seek);
      sim = f.step;
    }
    this.director.clock.advance(sim);
    this.autoFire();
    this.world.frame(dt, sim);
  };

  private autoFire(): void {
    const now = this.director.clock.now;
    if (this.mode !== 'living' && this.mode !== 'orchestra' && now < this.nextAuto) return;
    if (this.mode === 'intro') { this.nextAuto = now + 1.5; this.softBurst(true); }
    else if (this.mode === 'living') { if (!this.frozen) this.sky?.tick(); }
    else if (this.mode === 'orchestra') this.orc?.tick();
    else if (this.mode === 'relax') { this.nextAuto = now + 2.6 + Math.random() * 2; this.softBurst(false); }
    else if (this.mode === 'play' && this.auto && !this.panelId && !this.frozen) { const id = this.nextId(); this.director.fire(id, null); this.nextAuto = now + Math.max(1.7, (byId(id)?.secs ?? 4) * 0.7); this.lastAction = performance.now(); }
  }

  /** Quiet unnamed fireworks for the title screen and Relax. */
  private softBurst(sides: boolean): void {
    const { fx, rng } = this.director;
    const s = rng() > 0.5 ? 1 : -1;
    const wide = fx.halfW > 40;
    const x = sides && wide ? s * fx.halfW * (0.56 + rng() * 0.26) : (rng() - 0.5) * fx.halfW * 1.3;
    const p = v3(x, sides && !wide ? fx.topY + 3 - rng() * 6 : fx.topY - 5 - rng() * 17);
    const col = rng() > 0.45 ? mix(C.gold, C.amber, rng()) : hue(rng(), 1.2);
    fx.rise(v3(x * 0.8, 0.5), p, 0.9, col, () => {
      fx.boom(p, this.mode === 'relax' ? 'soft' : 'peony', 0.7, scale(col, 0.7), 0.6);
      if (rng() > 0.4) fx.burst(p, 'willow', 23, 190, { life: 4.6, lifeVar: 0.25, size: 0.4, a: col, b: C.ember, trail: 1.1, drag: 1, gravity: 4, twinkle: 0.4 });
      else fx.burst(p, 'chrysanthemum', 18, 190, { life: 2.8, lifeVar: 0.2, size: 0.48, a: col, b: C.gold, trail: 0.4, drag: 1.4, gravity: 2.6 });
    });
  }

  /* ---------- settings ---------- */
  applySettings(): void {
    const s = this.store.data.settings;
    setLang(s.lang);
    this.audio.setLevels(s.audio);
    this.world.setPrefs(s);
    this.world.setQuality(s.quality);
    this.store.save();
    this.renderHud();
    if (this.mode === 'intro') this.renderIntro();
  }

  /* ---------- intro ---------- */
  private renderIntro(): void {
    const s = this.store.data.settings;
    const inc = this.incoming;
    const note = inc && (inc.kind === 'greeting' ? `${t('forYou')}${inc.greeting.from ? `: ${inc.greeting.from}` : ''}` : inc.kind === 'lab' ? `${t('sharedLab')}: ${inc.lab.name}` : t('sharedShow'));
    const flash = h('input', { type: 'checkbox', checked: s.reduceFlash, style: 'width:22px;height:22px;accent-color:var(--gold);vertical-align:-5px;margin-right:7px', change: () => { s.reduceFlash = flash.checked; this.applySettings(); } });
    this.intro.replaceChildren(
      h('h1', { class: 'mark', 'aria-label': 'BBOY KIDLAT 2027' }, h('span', { class: 'bboy' }, 'BBOY'), h('span', { class: 'kidlat' }, 'KIDLAT'), h('span', { class: 'year' }, '2027')),
      h('div', {}, h('p', { class: 'sub' }, 'Ang Pambansang Paputok'), h('p', { class: 'tag' }, 'Hindi lang paputok. Pati langit, magre-restart.')),
      ...(note ? [h('p', { class: 'shared' }, note)] : []),
      h('div', { class: 'cta' }, h('button', { class: 'sign go', type: 'button', id: 'go', click: () => void this.begin() }, t('light')),
        h('button', { type: 'button', class: 'pill gold', id: 'go-best', click: () => void this.begin().then(() => this.travel(['best'])) }, icon('play'), `${t('best')} · 0:56`)),
      h('div', { class: 'note' }, h('span', {}, t('warn')), h('label', { style: 'pointer-events:auto;cursor:pointer;padding:11px 0;color:var(--ink)' }, flash, t('gentler'))),
      h('div', { class: 'langs', role: 'group', 'aria-label': t('language') }, ...LANGS.map((l) => h('button', { type: 'button', lang: l.id === 'ceb' ? 'ceb' : l.id, 'aria-pressed': String(l.id === s.lang), click: () => { s.lang = l.id; this.applySettings(); } }, l.label))),
    );
  }

  async begin(): Promise<void> {
    if (this.mode !== 'intro') return;
    this.mode = 'play';
    this.lastAction = performance.now();
    this.intro.classList.add('gone');
    this.intro.inert = true;
    const { fx, clock } = this.director;
    void this.audio.unlock().then(() => { this.audio.startAmbience(); if (this.mode === 'play') this.audio.startMusic('festive'); });
    // The signature firework is on screen in under a second.
    this.world.shot({ ...HOME, y: 5.5, z: 63, ly: 25 }, 0.8);
    const c = v3(0, fx.topY - 13);
    this.director.fire('kidlat', c, { from: 0 });
    for (const s of [-1, 1]) clock.after(0.25, () => fx.rise(v3(s * fx.halfW * 0.5, 0.5), v3(s * fx.halfW * 0.62, fx.topY - 14), 0.95, C.gold, () => { const p = v3(s * fx.halfW * 0.62, fx.topY - 14); fx.boom(p, 'willow', 1, C.gold); fx.burst(p, 'willow', 24, 220, { life: 4, lifeVar: 0.25, size: 0.42, a: C.gold, b: C.ember, trail: 1, drag: 1, gravity: 4.6, twinkle: 0.5 }); }, true));
    clock.after(1.9, () => { this.hud.classList.remove('off'); this.world.shot(HOME, 2.4); });
    // The light renderer explains itself first, then gives the hint.
    const lite = this.world.kind === 'canvas2d'; if (lite) this.toast(t('lite'), 8);
    clock.after(lite ? 9 : 4.2, () => { if (this.mode === 'play') this.toast(t('hint'), 5); });
    const inc = this.incoming;
    if (inc) clock.after(5, () => this.playShared(inc));
    const song = songInHash(); if (song) clock.after(2.5, () => { if (this.mode === 'play') this.orchestra(song); });
    setTimeout(() => { this.intro.hidden = true; }, 500);
  }

  private playShared(s: Shared): void {
    if (s.kind === 'lab') { this.store.data.lab = s.lab; this.store.save(); this.fireLab(s.lab); this.showCaption(s.lab.name, t('sharedLab'), 4); }
    else if (s.kind === 'show') { this.store.data.show = s.show; this.store.save(); this.playShow(s.show); }
    else {
      const { fx } = this.director; const g = s.greeting;
      const p = v3(0, fx.topY - 12);
      this.director.fire('sanaall', v3(0, fx.topY - 10), { silentCaption: true });
      this.director.clock.after(5.4, () => { fx.boom(p, 'heavy', 1.5, C.gold); fx.burst(p, 'chrysanthemum', 32, 340, { life: 3, size: 0.5, a: C.gold, b: C.red, trail: 0.4, drag: 1.5, gravity: 3 }); fx.text(p, (g.to || 'MGA KA-DEV').toUpperCase(), 11, { life: 5, size: 1, a: scale(C.white, 0.62), b: scale(C.gold, 0.4), drag: 6, gravity: 4, hold: 4 }); });
      this.showCaption(`${g.to ? `${g.to}! ` : ''}${t('hny')}`, `${g.message}${g.from ? ` — ${g.from}` : ''}`, 12);
    }
  }

  /* ---------- HUD ---------- */
  private renderHud(): void {
    const s = this.store.data.settings;
    const tool = (name: Parameters<typeof icon>[0], label: string, click: () => void, cls = ''): HTMLButtonElement => h('button', { type: 'button', class: `tool ${cls}`, 'aria-label': label, title: label, click }, icon(name));
    const toggle = (label: string, on: boolean, click: () => void, id: string): HTMLButtonElement => h('button', { type: 'button', class: 'toggle', id, 'aria-pressed': String(on), click }, label);
    this.hud.replaceChildren(
      h('div', { class: 'top' },
        h('div', { class: 'left' }, h('button', { type: 'button', class: 'logo', 'aria-label': 'BBOY KIDLAT 2027', click: () => { if (++this.logoTaps >= 7) { this.logoTaps = 0; this.unlockSecret('secret'); } } }, 'BBOY KIDLAT', this.clock),
          h('div', { class: 'quick' }, h('button', { type: 'button', class: 'pill gold', id: 'best', title: t('bestSub'), 'aria-label': `${t('best')}, 0:56`, click: () => void this.travel(['best']) }, icon('play'), t('bestShort')), h('button', { type: 'button', class: 'pill', id: 'living', title: `${t('livingSub')} (L)`, click: () => this.living() }, icon('hand'), t('living')), h('button', { type: 'button', class: 'pill', id: 'orchestra', 'aria-label': t('orchestra'), title: `${t('orchestraSub')} (O)`, click: () => this.orchestra() }, icon('music'), h('span', {}, t('orchestra'))))),
        h('div', { class: 'tools' },
          tool(s.audio.muted ? 'mute' : 'sound', `${t('sound')} (M)`, () => this.toggleMute()),
          tool(this.paused ? 'play' : 'pause', `${this.paused ? t('resume') : t('pause')} (P)`, () => this.togglePause()),
          tool('photo', t('photo'), () => void this.photo()),
          document.fullscreenEnabled ? tool('full', t('fullscreen'), () => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}), 'opt') : null,
          tool('menu', t('menu'), () => this.open(this.panelId ? null : 'menu')))),
      h('div', { class: 'dock' },
        h('div', { class: 'bar' },
          h('div', { class: 'chips', role: 'group', 'aria-label': t('collection') }, ...(['legend', 'pinoy', 'dev', 'world', 'fusion', 'secret'] as Group[]).map((g) => h('button', { type: 'button', class: 'chip', 'data-g': g, 'aria-pressed': 'false', click: () => this.scrollTo(g) }, t(g)))),
          toggle(t('auto'), this.auto, () => this.toggleAuto(), 'auto'), toggle(t('slow'), this.slow, () => this.toggleSlow(), 'slow'),
          h('button', { type: 'button', class: 'sign blue', id: 'mundo', title: 'World Tour — Libutin ang Mundo (W)', click: () => this.open(this.panelId === 'mundo' ? null : 'mundo') }, icon('globe'), 'World Tour'),
          h('button', { type: 'button', class: 'sign', id: 'finale', click: () => this.finale() }, t('finale')),
          h('button', { type: 'button', class: 'tool', id: 'slim', 'aria-label': t('tray'), title: t('tray'), 'aria-expanded': String(!this.slim), click: () => { this.slim = !this.slim; this.renderHud(); this.hud.querySelector<HTMLElement>('#slim')?.focus({ preventScroll: true }); } }, icon(this.slim ? 'up' : 'down'))),
        this.tray));
    this.hud.classList.toggle('slim', this.slim);
    this.group = 'all'; // the chips are new, so none is highlighted yet
    this.renderTray();
    this.updateClock();
  }

  private renderTray(): void {
    const left = this.tray.scrollLeft;
    const mystery = sachet({ id: SHUFFLE, name: t('shuffle'), short: t('shuffle'), line: '', colors: ['#ffc83d', '#ff5bd0'], thumb: 'spiral' }, () => { this.select(SHUFFLE); this.launch(null); });
    const found = SECRETS.filter((m) => this.store.data.seen.includes(m.id));
    const list = [...PUBLIC_FIREWORKS, ...found];
    const locked = found.length < SECRETS.length ? sachet({ ...SECRETS[0]!, id: 'locked', name: t('locked'), short: '???', line: t('secretHint'), colors: ['#59628f', '#59628f'] }, () => this.toast(t('secretHint'), 5)) : null;
    locked?.classList.add('unknown');
    if (locked) locked.dataset.g = 'secret';
    this.tray.replaceChildren(mystery, ...list.map((m) => { const b = sachet(m, () => { this.select(m.id); this.launch(null); }); b.dataset.g = m.group; return b; }), ...(locked ? [locked] : []));
    this.tray.onscroll = () => this.markGroup();
    this.tray.onwheel = (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) this.tray.scrollBy({ left: e.deltaY, behavior: 'instant' }); };
    this.tray.scrollTo({ left, behavior: 'instant' });
    this.markSelected();
    this.markGroup();
  }

  private scrollTo(g: Group): void {
    const el = this.tray.querySelector<HTMLElement>(`[data-g="${g}"]`);
    if (el) this.tray.scrollTo({ left: el.offsetLeft - 16 });
  }
  private markGroup(): void {
    const x = this.tray.scrollLeft + 24;
    let g = 'legend';
    if (this.tray.scrollLeft + this.tray.clientWidth >= this.tray.scrollWidth - 4 && this.tray.scrollLeft > 0) g = 'secret';
    else for (const el of this.tray.querySelectorAll<HTMLElement>('[data-g]')) { if (el.offsetLeft + el.offsetWidth > x) { g = el.dataset.g!; break; } }
    if (g === this.group) return;
    this.group = g as Group;
    this.hud.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String((c as HTMLElement).dataset.g === g)));
  }
  private markSelected(): void { this.tray.querySelectorAll('.sachet').forEach((s) => s.setAttribute('aria-pressed', String((s as HTMLElement).dataset.id === this.selected))); }

  updateClock(): void {
    const l = timeLeft(NEW_YEAR_PH, Date.now());
    this.clock.replaceChildren(...(l.done ? [t('hny')] : [clockText(l), ' ', h('i', {}, t('untilNY'))]));
    // At ten seconds to midnight in the Philippines, the sky takes over.
    if (!l.done && l.total <= 10 && !this.midnightDone && ['play', 'living', 'orchestra', 'wish', 'album'].includes(this.mode) && !this.paused) { this.midnightDone = true; this.countdown(l.total); }
  }

  select(id: string): void {
    this.selected = id;
    this.markSelected();
    this.tray.querySelector(`[data-id="${id}"]`)?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }

  toggleAuto(): void { this.auto = !this.auto; this.nextAuto = 0; this.press('auto', this.auto); }
  toggleSlow(): void { this.slow = !this.slow; this.press('slow', this.slow); }
  toggleMute(): void { const a = this.store.data.settings.audio; a.muted = !a.muted; this.applySettings(); }
  private press(id: string, on: boolean): void { this.hud.querySelector(`#${id}`)?.setAttribute('aria-pressed', String(on)); this.audio.ui('tap'); }

  togglePause(): void {
    if (this.mode === 'album') { this.discs?.toggle(); return; }
    if (this.mode === 'intro') return;
    this.paused = !this.paused;
    if (this.paused) { this.dropPointers(); this.audio.suspend(); this.overlay.append(h('div', { class: 'paused', id: 'paused' }, t('paused'))); }
    else { this.audio.resume(); document.getElementById('paused')?.remove(); this.last = performance.now(); }
    this.overlay.querySelector('#hold')?.replaceChildren(icon(this.paused ? 'play' : 'pause'));
    this.renderHud();
  }

  showCaption(title: string | null, line: string, secs: number): void {
    if (this.mode === 'relax') return;
    const [b, s] = [...this.caption.children] as HTMLElement[];
    if (title !== null) b!.textContent = title;
    b!.hidden = title === null;
    s!.textContent = line;
    this.caption.classList.add('on');
    clearTimeout(this.captionTimer);
    this.captionTimer = window.setTimeout(() => this.caption.classList.remove('on'), secs * 1000);
  }

  toast(text: string, secs = 2.6): void {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('on');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('on'), secs * 1000);
  }

  /* ---------- launching ---------- */
  private nextId(): string { return this.selected === SHUFFLE ? PLAYLIST[this.playIdx++ % PLAYLIST.length]! : this.selected; }

  launch(at: Vec3 | null, from?: number): void {
    if (this.paused) this.togglePause();
    this.lastAction = performance.now();
    const id = this.nextId(); const { now } = this.director.clock; const last = this.lastFired;
    this.director.fire(id, at, { from });
    // Two particular fireworks launched one after the other find each other.
    const r = last && now - last.at < 5 ? reactionFor(last.id, id) : undefined;
    this.lastFired = r ? null : { id, at: now };
    if (r) this.director.clock.after(2.4, () => { if (this.mode === 'play') { this.director.merge(r, this.world); this.showCaption(r.name, r.line, 5); } });
  }

  /** Where the sky is still visible next to an open panel. */
  private asideSpot(): Vec3 { const { halfW, topY } = this.director.fx; return innerWidth > 720 ? v3(-halfW * Math.min(0.42, 440 / innerWidth), topY - 13) : v3(0, topY - 3); }
  fireAside(id: string): void { this.lastAction = performance.now(); this.director.fire(id, this.asideSpot()); }
  fireLab(c: LabConfig): void { this.lastAction = performance.now(); this.director.run(customEffect({ ...c }), this.panelId ? this.asideSpot() : null, fromHex(c.c1)); }

  playShow(show: ShowConfig, onStep?: (step: number) => void): void {
    const { clock, fx } = this.director;
    if (!show.cells.length) return;
    const prev = clock.current; clock.current = this.director.newGroup();
    for (let i = 0; i <= LIMITS.steps; i++) clock.after(i * 0.75, () => onStep?.(i < LIMITS.steps ? i : -1));
    for (const c of show.cells) clock.after(c.step * 0.75, () => {
      // Rows are height; columns walk across the sky so neighbours never overlap.
      const x = Math.sin(c.step * 2.4 + c.lane) * fx.halfW * 0.6;
      this.director.fire(c.id, v3(x, fx.topY - 2 - c.lane * ((fx.topY - 20) / LIMITS.lanes)), { silentCaption: true });
    });
    clock.current = prev;
  }

  private record(id: string): void {
    this.counts[id] = (this.counts[id] ?? 0) + 1;
    const d = this.store.data;
    if (!d.seen.includes(id)) { d.seen.push(id); this.store.save(); }
    for (const a of earned({ counts: this.counts, seen: d.seen, lang: d.settings.lang, legends: FIREWORKS.filter((f) => f.group === 'legend').map((f) => f.id), secrets: SECRETS.map((f) => f.id), world: FIREWORKS.filter((f) => f.group === 'world').map((f) => f.id) })) this.award(a);
    if (this.mode !== 'play') return;
    if (id === 'lechon' && this.counts.lechon === 3) this.unlockSecret('rice', 4);
    if (id === 'gitpush' && this.counts.gitpush === 3) this.unlockSecret('commit', 4);
    if (id === 'opus' && this.counts.opus === 3) this.unlockSecret('continue', 5);
  }

  award(id: string): void {
    const d = this.store.data;
    if (d.achievements.includes(id)) return;
    d.achievements.push(id); this.store.save();
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    if (a && this.mode !== 'finale' && id !== 'first') { this.toast(`★ ${t('won')}: ${a.name}`, 3.4); this.audio.ui('unlock'); }
  }

  unlockSecret(id: string, delay = 0): void {
    if (this.mode !== 'play') return;
    const fresh = !this.store.data.seen.includes(id);
    this.director.clock.after(delay, () => {
      const m = byId(id) as FireworkMeta;
      this.director.fire(id, v3(0, this.director.fx.topY - 12));
      if (fresh) { this.toast(`${t('secret')}: ${m.name}`, 4); this.renderTray(); }
    });
  }

  /* ---------- modes ---------- */
  /** Lets go of every press on the sky, so that it cannot launch into whatever comes next. */
  private dropPointers(): void { for (const p of this.pointers.values()) clearInterval(p.hold); this.pointers.clear(); this.aim.replaceChildren(); }
  private clearStage(): void { this.dropPointers(); this.songAt = null; this.bridge = null; this.leaveStudio(); this.leaveSky(); this.leaveOrchestra(); this.leaveAlbum(); this.trip = null; this.lastFired = null; this.ui.classList.remove('showing'); this.world.setVenue(null); this.world.setNight(1); this.director.stop(); this.overlay.replaceChildren(); this.caption.classList.remove('on'); this.toastEl.classList.remove('on'); this.open(null); if (this.paused) this.togglePause(); }

  finale(): void { this.playBig('finale'); }
  tour(): void { this.playBig('tour'); }

  /** Hands the whole screen to a scripted show. */
  private playBig(which: 'finale' | 'tour' | readonly ShowId[]): void {
    if (typeof which !== 'string') { void this.travel(which); return; }
    if (this.mode === 'finale' || this.mode === 'intro') return;
    this.clearStage();
    this.mode = 'finale';
    this.big = which;
    this.hud.classList.add('off');
    if (which === 'tour') { this.audio.startMusic('festive'); this.finaleGroup = startTour(this.director, this.world, () => this.endFinale(true)); }
    else void this.audio.unlock().then(() => {
      const delay = Math.max(0.15, this.audio.startMusic('finale'));
      this.songAt = this.director.clock.now + delay;
      this.finaleGroup = startFinale(this.director, this.world, delay, () => this.endFinale(true));
    });
    this.overlay.replaceChildren(h('div', { class: 'over' }, h('button', { type: 'button', class: 'sign quiet', id: 'skip', click: () => this.endFinale(false) }, t('skip'))));
  }

  private endFinale(complete: boolean): void {
    if (this.mode !== 'finale') return;
    if (this.paused) this.togglePause();
    this.songAt = null; this.bridge = null; this.director.clock.cancel(this.finaleGroup); this.leaveSky();
    this.world.setParty(0); this.world.shot(HOME, 2); this.world.setVenue(null); this.world.setNight(1);
    this.trip = null; this.ui.classList.remove('showing');
    this.mode = 'play'; this.lastAction = performance.now();
    this.overlay.replaceChildren();
    if (!complete) { this.audio.stopMusic(0.8); this.backToPlay(); return; }
    if (this.big === 'finale') this.award('finale');
    this.overlay.replaceChildren(h('div', { class: 'end' }, h('h2', {}, t('hny')),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'sign', id: 'keep', click: () => this.backToPlay() }, t('keepPlaying')), h('button', { type: 'button', class: 'sign quiet', click: () => this.playBig(this.big) }, t('replay')),
        h('button', { type: 'button', class: 'sign quiet', click: () => { this.backToPlay(); this.open('greeting'); } }, t('greeting')),
        Array.isArray(this.big) && this.big[0] === 'best' && h('button', { type: 'button', class: 'sign quiet', id: 'try-living', click: () => { this.backToPlay(); this.living(); } }, t('living')),
        this.big !== 'finale' && h('button', { type: 'button', class: 'sign quiet', id: 'explore', click: () => { this.backToPlay(); this.open('mundo'); } }, t('explore')))));
    this.overlay.querySelector<HTMLElement>('#keep')?.focus({ preventScroll: true });
  }

  /** Fetches the festival chunk once. The service worker keeps it for offline play. */
  async loadFest(): Promise<typeof Fest | null> {
    if (this.fest) return this.fest;
    try { const f = await import('../world/festival'); this.audio.addTracks(f.WORLD_TRACKS); this.fest = f; }
    catch { this.toast(t('offline'), 5); }
    return this.fest;
  }

  /** Plays one or more performances back to back. */
  async travel(ids: readonly ShowId[]): Promise<void> {
    if (this.mode === 'intro' || this.mode === 'finale') return;
    if (!(await this.loadFest())) return;
    if ((this.mode as string) === 'finale') return; // a second tap while the chunk was loading
    this.clearStage();
    this.mode = 'finale';
    this.big = ids;
    const trip = this.trip = { ids, at: 0 };
    this.hud.classList.add('off'); this.ui.classList.add('showing');
    void this.audio.unlock().then(() => { if (this.trip === trip) this.arrive(); });
  }

  /** Music for the journey: starts as one stop ends and leads into the next one's first beat. */
  private passage(from: ShowId, to: ShowId): void {
    const { fest } = this; if (!fest) return;
    this.songAt = null; // The song clock belongs to the passage now, not to a show.
    this.audio.addTracks({ interlude: fest.interlude(from, to) } as Partial<Record<MusicTrack, TrackDef>>);
    this.audio.startMusic('interlude' as MusicTrack);
    this.bridge = { to, at: this.director.clock.now + fest.INTERLUDE_SECS };
  }
  private arrive(): void {
    const { trip, fest } = this;
    if (!trip || !fest) return;
    const id = trip.ids[trip.at]!; const { abroad } = this.store.data;
    // The highlight reel always travels: the places are half the point.
    const place = id === 'golden' ? 'nagaoka' : id;
    const art = place in fest.SKYLINES ? fest.SKYLINES[place as keyof typeof fest.SKYLINES] : null;
    const { clock } = this.director;
    const bridge = this.bridge?.to === id ? this.bridge : null;
    if (!bridge) { this.audio.stopMusic(0.6); this.bridge = null; }
    const solid = abroad || id === 'best' || id === 'golden';
    this.world.setVenue(art, solid); this.world.setParty(0);
    const bare = (name: Parameters<typeof icon>[0], label: string, btnId: string, click: () => void): HTMLElement => h('button', { type: 'button', class: 'tool', id: btnId, 'aria-label': label, title: label, click }, icon(name));
    this.overlay.replaceChildren(fest.boardingPass(id, trip.at + 1, trip.ids.length), h('div', { class: 'over trip' },
      bare(this.paused ? 'play' : 'pause', t('pause'), 'hold', () => this.togglePause()), bare('photo', t('photo'), 'snap', () => void this.photo()),
      trip.at + 1 < trip.ids.length ? h('button', { type: 'button', class: 'sign quiet', id: 'skip', click: () => this.nextStop(false) }, t('nextStop')) : null,
      h('button', { type: 'button', class: 'sign quiet', id: 'home', click: () => this.endFinale(false) }, t('endTrip'))));
    this.finaleGroup = this.director.newGroup();
    // Land first, then the first beat.
    clock.at(bridge ? Math.max(clock.now, bridge.at) : clock.now + 0.6, () => {
      this.bridge = null;
      const delay = Math.max(0.15, this.audio.startMusic(id));
      this.songAt = clock.now + delay;
      this.finaleGroup = fest.perform(this.director, this.world, id, delay, () => this.nextStop(true), solid).group;
      const next = trip.ids[trip.at + 1];
      if (next) clock.at(this.songAt + showSecs(id) - fest.BRIDGE_LEAD, () => this.passage(id, next), this.finaleGroup);
    }, this.finaleGroup);
  }

  private nextStop(watched: boolean): void {
    const { trip } = this; if (!trip || this.mode !== 'finale') return;
    if (this.paused) this.togglePause();
    const id = trip.ids[trip.at]!; const d = this.store.data;
    if (watched) {
      if (id === 'onesky') this.award('onesky');
      else if (isPlace(id) && !d.stamps.includes(id)) { d.stamps.push(id); this.store.save(); if (d.stamps.length === 16) this.award('passport'); }
    }
    this.songAt = null; this.director.clock.cancel(this.finaleGroup); this.leaveSky();
    if (++trip.at < trip.ids.length) this.arrive(); else this.endFinale(watched);
  }

  addToShow(id: string): void {
    const { cells } = this.store.data.show; const used = new Set(cells.map((c) => c.step));
    const step = Array.from({ length: LIMITS.steps }, (_, i) => i).filter((i) => i % 2 === 0 || cells.length > 7).find((i) => !used.has(i));
    if (step === undefined || cells.length >= LIMITS.cells) { this.toast(t('showFull')); return; }
    cells.push({ step, lane: 1, id }); this.brush = id; this.store.save(); this.open('composer');
  }

  /** Softer everything, in one press. */
  quiet(): void {
    const s = this.store.data.settings;
    Object.assign(s.audio, { sfx: 0.25, music: 0.4, muted: false }); Object.assign(s, { reduceFlash: true, reduceMotion: true, shake: false, density: 0.6 });
    this.applySettings(); this.toast(t('quiet'));
  }

  /* ---------- Living Sky ---------- */
  living(): void {
    if (this.mode === 'intro' || this.mode === 'living') return;
    this.clearStage();
    this.mode = 'living'; this.hud.classList.add('off'); this.ui.classList.add('playing-sky');
    this.sky = this.hands();
    this.audio.startMusic('festive'); this.world.shot({ ...HOME, y: 6, z: 72, ly: 24 }, 2.5); this.world.setNight(0.72);
    this.overlay.replaceChildren(livingBar(this, this.sky));
    // The first visit gets the lesson; later ones have the ? button.
    if (!this.store.data.taught) { this.store.data.taught = true; this.store.save(); this.teach(); } else this.toast(t('l_hint'), 4);
    this.sky.launch(v3(-this.director.fx.halfW * 0.36, this.director.fx.topY - 14));
  }
  private hands(): LivingSky { return new LivingSky(this.director, this.world, () => Math.min(innerWidth, innerHeight)); }
  teach(): void { this.overlay.querySelector('#lesson')?.remove(); this.overlay.append(lesson()); }
  /** Launches both halves of a pair and lets them meet. */
  meet(r: Reaction): void { if (!this.sky || this.sky.reacting || this.frozen) return; this.overlay.querySelector('#lesson')?.remove(); this.sky.react(r); this.showCaption(r.name, r.line, 5); }
  private leaveSky(): void { if (!this.sky) return; this.sky.dispose(); this.sky = null; this.ui.classList.remove('playing-sky'); }
  endLiving(): void { if (this.mode !== 'living') return; this.leaveSky(); this.caption.classList.remove('on'); this.world.setNight(1); this.world.shot(HOME, 1.5); if (this.paused) this.togglePause(); this.backToPlay(); }
  /** One stretch of a show in which the sky is the player's. */
  private invite(on: boolean): void { if (!on) { this.leaveSky(); return; } if (this.trip && !this.sky) { this.sky = this.hands(); this.ui.classList.add('playing-sky'); this.toast(t('l_hint'), 6); } }

  private livingKey(e: KeyboardEvent, el: HTMLElement): void {
    const { sky } = this; const k = e.key.toLowerCase(); if (!sky) return;
    const wind = ({ arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, 1], arrowdown: [0, -1] } as Record<string, [number, number]>)[k];
    if (wind) { e.preventDefault(); sky.wind(...wind); return; }
    if (k === '+' || k === '=') sky.scale(0.2); else if (k === '-' || k === '_') sky.scale(-0.15);
    else if (e.repeat) return;
    else if ((k === ' ' || k === 'enter') && el.tagName !== 'BUTTON') { e.preventDefault(); sky.touch(); }
    else if (k === 'g') sky.galaxy(); else if (k === 'c') sky.curtain(); else if (k === 'h' || k === '?') this.teach();
    else if (k === 'm') this.toggleMute(); else if (k === 'p') this.togglePause();
    else if (/^[1-4]$/.test(k)) this.overlay.querySelectorAll<HTMLElement>('.meet')[Number(k) - 1]?.click();
  }

  /* ---------- photo and director mode ---------- */
  studio(): void {
    if (this.mode !== 'play') return;
    if (this.paused) this.togglePause(); // it has its own freeze, and its controls need a running sky
    this.open(null); this.hud.classList.add('off');
    this.booth = new Studio(this); this.ui.classList.add('in-studio');
    this.overlay.replaceChildren(this.booth.el);
    this.overlay.querySelector<HTMLElement>('#shoot')?.focus({ preventScroll: true });
  }
  endStudio(): void { this.leaveStudio(); this.world.shot(HOME, 1.5); this.backToPlay(); }
  private leaveStudio(): void { if (!this.booth) return; this.booth.close(); this.booth = null; this.ui.classList.remove('in-studio'); this.frozen = false; this.renderHud(); }

  private backToPlay(): void { this.mode = 'play'; this.overlay.replaceChildren(); this.hud.classList.remove('off'); this.audio.startMusic('festive'); this.lastAction = performance.now(); }

  countdown(from = 10): void {
    if (this.mode === 'intro') return;
    this.clearStage();
    this.mode = 'count';
    this.hud.classList.add('off');
    this.audio.stopMusic(0.5);
    const { fx, clock } = this.director;
    const p = v3(0, fx.topY - 12);
    this.overlay.replaceChildren(h('div', { class: 'over' }, h('button', { type: 'button', class: 'sign quiet', click: () => { this.director.stop(); this.backToPlay(); } }, t('skip'))));
    for (let i = 0; i < from; i++) clock.after(0.05 + i, () => {
      const n = from - i;
      this.audio.ui('tick'); fx.audio.boom('pop', 0.5, 0);
      const col = n <= 3 ? C.red : n <= 6 ? C.amber : C.ice;
      fx.host.flash(p, col, 0.5, 3);
      fx.text(p, String(n), 34, { life: 1.02, lifeVar: 0.03, size: 1, a: scale(col, 0.75), b: scale(col, 0.5), drag: 9, gravity: 9, hold: 0.72 }, { n: 620 });
      fx.burst(p, 'ring', 30, 90, { life: 0.95, size: 0.4, a: col, drag: 2.6, trail: 0.12 });
    });
    clock.after(from + 0.05, () => {
      this.audio.ui('go'); this.award('ny');
      fx.boom(p, 'heavy', 1.9, C.gold); fx.shockwave(p, 50, C.white);
      fx.burst(p, 'chrysanthemum', 36, 480, { life: 3, size: 0.55, a: C.gold, b: C.red, trail: 0.5, drag: 1.5, gravity: 3 });
      fx.text(p, '2027', 25, { life: 2.4, size: 1, a: scale(C.gold, 0.62), b: scale(C.white, 0.5), drag: 6, gravity: 5, hold: 1.6 }, { n: 900 });
    });
    if (this.midnightText) clock.after(from + 0.3, () => this.showCaption(null, this.midnightText, 5));
    clock.after(from + 2.4, () => { this.mode = 'play'; this.finale(); });
  }

  /** Sky Orchestra. `code` is a song from a link, already checked. */
  orchestra(code = ''): void {
    if (this.mode === 'intro' || this.mode === 'orchestra') return;
    this.clearStage();
    this.mode = 'orchestra'; this.hud.classList.add('off');
    this.orc = new SkyOrchestra(this.director, this.world, this.audio, { calm: () => this.store.data.settings.reduceFlash || this.store.data.settings.reduceMotion });
    this.world.shot({ ...HOME, y: 6, z: 72, ly: 24 }, 1.5);
    this.overlay.replaceChildren(orchestraBar(this, this.orc));
    if (code) this.orc.load(code); // after the bar, so it can announce it
  }
  private leaveOrchestra(): void { this.orc?.dispose(); this.orc = null; }
  /** The soundtrack on its own, away from the fireworks. */
  async album(): Promise<void> {
    if (this.mode === 'intro' || this.mode === 'album' || !(await this.loadFest())) return;
    let m: typeof Album;
    try { m = await import('./album'); } catch { this.toast(t('offline'), 5); return; }
    if ((this.mode as Mode) === 'album') return;
    if (this.paused) this.togglePause();
    this.clearStage(); this.mode = 'album'; this.hud.classList.add('off'); const s = this.store.data.settings;
    this.discs = m.openAlbum({ audio: this.audio, volume: () => s.audio.music, setVolume: (v) => { s.audio.music = v; this.applySettings(); },
      muted: () => s.audio.muted, toggleMute: () => this.toggleMute(), calm: () => s.reduceFlash || s.reduceMotion, close: () => this.endAlbum() });
    this.overlay.replaceChildren(this.discs.el);
  }
  private leaveAlbum(): void { this.discs?.dispose(); this.discs = null; }
  endAlbum(): void { if (this.mode !== 'album') return; this.leaveAlbum(); this.last = performance.now(); this.backToPlay(); }

  endOrchestra(): void { if (this.mode !== 'orchestra') return; this.leaveOrchestra(); this.world.shot(HOME, 1.5); if (this.paused) this.togglePause(); this.backToPlay(); }

  /** One wish goes up as a lantern and becomes a star. */
  wish(): void {
    if (this.mode === 'intro') return;
    const text = this.wishText || t('wishHint');
    this.clearStage();
    this.mode = 'wish'; this.hud.classList.add('off');
    this.audio.startMusic('lantern');
    const out = (): void => { this.director.stop(); this.world.clear(); this.world.setNight(1); this.world.setParty(0); this.world.glow({ neon: 1, windows: 1 }); this.world.shot(HOME, 1.5); this.caption.classList.remove('on'); this.backToPlay(); };
    this.overlay.replaceChildren(h('div', { class: 'over trip' }, h('button', { type: 'button', class: 'tool', id: 'snap', 'aria-label': t('photo'), title: t('photo'), click: () => void this.photo() }, icon('photo')), h('button', { type: 'button', class: 'sign quiet', id: 'wish-out', click: out }, t('skip'))));
    this.showCaption(null, `“${text}”`, WISH.star - 0.5);
    startWish(this.director, this.world, () => {
      this.overlay.replaceChildren(h('div', { class: 'end' }, h('h2', {}, t('hny')), h('div', { class: 'row' },
        h('button', { type: 'button', class: 'sign', id: 'keep', click: out }, t('keepPlaying')),
        h('button', { type: 'button', class: 'sign quiet', id: 'another', click: () => { out(); this.wishText = ''; this.open('wish'); } }, t('another')),
        h('button', { type: 'button', class: 'sign quiet', click: () => { this.greeting.message = text; out(); this.open('greeting'); } }, t('greeting')))));
      this.overlay.querySelector<HTMLElement>('#keep')?.focus({ preventScroll: true });
    });
    this.director.clock.after(WISH.joined + 1, () => this.showCaption(null, 'Bagong taon. Bagong pag-asa.', 6));
  }

  relax(): void {
    this.clearStage();
    this.mode = 'relax'; this.nextAuto = this.director.clock.now + 0.4;
    this.hud.classList.add('off');
    this.audio.startMusic('relax');
    this.world.shot({ ...HOME, y: 5, z: 64, ly: 22 }, 6);
    this.toast(t('exitRelax'), 4);
  }

  private endRelax(): void { this.world.shot(HOME, 2); this.backToPlay(); }

  /* ---------- panels ---------- */
  open(id: PanelId | null): void {
    const was = this.panelId;
    if (!was && id) this.returnFocus = document.activeElement as HTMLElement | null;
    this.panelId = id;
    if (!id) { this.panelHost.replaceChildren(); if (was) (this.returnFocus?.isConnected ? this.returnFocus : this.canvas).focus(); return; }
    const old = this.panelHost.querySelector('.panel');
    const scroll = was === id ? (old?.scrollTop ?? 0) : 0;
    const { title, body } = panel(this, id);
    const close = h('button', { type: 'button', class: 'tool', 'aria-label': t('close'), click: () => this.open(null) }, icon('close'));
    const el = h('section', { class: 'panel', role: 'dialog', 'aria-label': title, 'data-panel': id }, h('header', {}, id !== 'menu' ? h('button', { type: 'button', class: 'tool', 'aria-label': t('back'), click: () => this.open('menu') }, icon('back')) : null, h('h2', {}, title), close), ...body.filter((x): x is Node | string => !!x));
    if (old) el.style.animation = 'none';
    this.panelHost.replaceChildren(el);
    el.scrollTop = scroll;
    if (was !== id) close.focus({ preventScroll: true });
  }

  panelTop(): void { this.panelHost.querySelector('.panel')?.scrollTo(0, 0); }

  /* ---------- sharing ---------- */
  async shareLink(s: Shared): Promise<void> {
    const url = `${location.origin}${location.pathname}#${encodeShared(s)}`;
    const r = await share(url, 'BBOY KIDLAT 2027');
    if (r === 'copied') this.toast(t('copied'));
    else if (r === 'failed') {
      const i = h('input', { class: 'link', readonly: true, value: url, 'aria-label': t('copyFail') });
      this.panelHost.querySelector('.panel')?.append(h('p', {}, t('copyFail')), i);
      i.focus(); i.select();
    }
  }

  async photo(): Promise<void> {
    let c = this.world.capture(); const a = this.booth?.frame ?? 0;
    if (a) {
      // Cut to the frame shown on screen.
      const w = Math.round(Math.min(c.width, c.height * a)); const hh = Math.round(w / a); const cut = h('canvas', { width: w, height: hh });
      cut.getContext('2d')!.drawImage(c, (c.width - w) / 2, (c.height - hh) / 2, w, hh, 0, 0, w, hh); c = cut;
    }
    const g = c.getContext('2d')!; const u = Math.min(c.height, c.width * 1.2) / 100;
    g.font = `${u * 3.4}px Bungee`; g.textAlign = 'right';
    g.fillStyle = '#e0202f'; g.fillText('BBOY KIDLAT 2027', c.width - u * 3 + u * 0.2, c.height - u * 3 + u * 0.24);
    g.fillStyle = '#ffc83d'; g.fillText('BBOY KIDLAT 2027', c.width - u * 3, c.height - u * 3);
    if (await download(c, 'bboy-kidlat-2027.jpg')) this.toast(t('photoSaved'));
  }

  async saveCard(): Promise<void> {
    const { fx, clock } = this.director;
    if (this.paused) this.togglePause();
    this.lastAction = performance.now();
    // Give the card something worth framing.
    const place = this.theme ? await this.loadFest() : null;
    const wait = (secs: number): Promise<void> => new Promise((ok) => clock.after(secs, () => { requestAnimationFrame(() => ok()); }));
    if (place && this.theme !== 'cebu') { this.world.setVenue(place.SKYLINES[this.theme as Exclude<DestId, 'cebu'>]); await wait(1.2); }
    this.director.fire(this.theme || 'kidlat', v3(0, fx.topY - 10), { instant: true, silentCaption: true });
    await wait(this.theme ? 2.2 : 0.95);
    const g = { to: this.greeting.to || t('mgaDev'), from: this.greeting.from, message: cleanText(this.greeting.message, LIMITS.message) || t('defaultMsg') };
    const card = await greetingCard(this.world.capture(), g, t('hny'), t('to'), t('from'));
    this.world.setVenue(null);
    if (await download(card, 'bati-2027.jpg')) this.toast(t('photoSaved'));
  }

  /* ---------- input ---------- */
  private bindInput(): void {
    const c = this.canvas;
    c.tabIndex = -1;
    c.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      if (this.orc) {
        if (this.paused) { this.togglePause(); return; }
        try { c.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
        this.orc.down(e.pointerId, e.clientX, e.clientY); return;
      }
      if (this.mode === 'living' && this.paused) { this.togglePause(); return; }
      if (this.sky && !this.paused && (this.mode === 'living' || this.trip)) {
        try { c.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
        this.overlay.querySelector('#lesson')?.remove(); this.sky.down(e.pointerId, e.clientX, e.clientY); return;
      }
      if (this.mode === 'relax') { this.endRelax(); return; }
      if (this.mode !== 'play' || this.overlay.querySelector('.end')) return;
      const hidden = this.overlay.querySelector('.studio.ghost');
      if (hidden) { hidden.classList.remove('ghost'); return; }
      if (this.frozen) return;
      if (this.world.hitsMoon(e.clientX, e.clientY)) { this.unlockSecret('hello'); return; }
      try { c.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
      const p = { x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY, aim: false, hold: 0 };
      p.hold = window.setInterval(() => { if (!p.aim) { this.launch(this.world.toWorld(p.cx, p.cy)); p.x = NaN; } }, 380);
      this.pointers.set(e.pointerId, p);
    });
    c.addEventListener('pointermove', (e) => {
      this.sky?.move(e.pointerId, e.clientX, e.clientY); this.orc?.move(e.pointerId, e.clientX, e.clientY);
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      p.cx = e.clientX; p.cy = e.clientY;
      if (!p.aim && Math.hypot(p.cx - p.x, p.cy - p.y) > 26) { p.aim = true; clearInterval(p.hold); }
      if (p.aim) this.drawAim(p);
    });
    const up = (fire: boolean) => (e: PointerEvent): void => {
      this.sky?.up(e.pointerId, !fire); this.orc?.up(e.pointerId, !fire);
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      clearInterval(p.hold);
      this.pointers.delete(e.pointerId);
      this.aim.replaceChildren();
      if (!fire || Number.isNaN(p.x) || this.mode !== 'play') return;
      if (p.aim) this.launch(this.world.toWorld(p.cx, p.cy), this.world.toWorld(p.x, p.y).x);
      else this.launch(this.world.toWorld(p.x, p.y));
    };
    c.addEventListener('pointerup', up(true));
    c.addEventListener('pointercancel', up(false));
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('wheel', (e) => { if (!this.sky) return; e.preventDefault(); this.sky.zoom(e.clientX, e.clientY, Math.max(-0.14, Math.min(0.14, -e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)))); }, { passive: false });
    addEventListener('keydown', this.key);
    addEventListener('resize', () => this.world.resize());
    addEventListener('orientationchange', () => setTimeout(() => this.world.resize(), 250));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { cancelAnimationFrame(this.raf); this.raf = 0; this.audio.suspend(); }
      else if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick); if (!this.paused && !this.discs?.holding) this.audio.resume(); }
    });
    addEventListener('hashchange', () => {
      const song = songInHash();
      if (song && this.mode !== 'intro') { if (this.orc) this.orc.load(song); else this.orchestra(song); return; }
      const s = decodeShared(location.hash);
      if (!s) return;
      if (this.mode === 'intro') { this.incoming = s; this.renderIntro(); return; }
      if (this.mode !== 'play' || this.overlay.childElementCount) { this.clearStage(); this.world.setParty(0); this.world.shot(HOME, 2); this.backToPlay(); }
      this.playShared(s);
    });
    setInterval(() => this.updateClock(), 250);
  }

  private drawAim(p: { x: number; y: number; cx: number; cy: number }): void {
    const NS = 'http://www.w3.org/2000/svg';
    const l = document.createElementNS(NS, 'line'); const o = document.createElementNS(NS, 'circle');
    for (const [k, v] of Object.entries({ x1: p.x, y1: p.y, x2: p.cx, y2: p.cy })) l.setAttribute(k, String(v));
    for (const [k, v] of Object.entries({ cx: p.cx, cy: p.cy, r: 20 })) o.setAttribute(k, String(v));
    this.aim.replaceChildren(l, o);
  }

  private key = (e: KeyboardEvent): void => {
    const el = e.target as HTMLElement;
    if (e.key === 'Escape') { if (this.panelId) this.open(null); else if (this.booth) this.overlay.querySelector<HTMLElement>('#done')?.click(); else if (this.mode === 'finale') this.endFinale(false); else if (this.mode === 'album') this.endAlbum(); else if (this.mode === 'orchestra') { if (this.overlay.querySelector('#orc-sheet:not([hidden])')) this.overlay.querySelector<HTMLElement>('#orc-more')?.click(); else this.endOrchestra(); } else if (this.mode === 'wish') this.overlay.querySelector<HTMLElement>('#keep, #wish-out')?.click(); else if (this.mode === 'living') this.endLiving(); else if (this.mode === 'relax') this.endRelax(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
    if (this.mode === 'album') { this.discs?.key(e); return; }
    if (this.mode === 'relax') { this.endRelax(); return; }
    if (this.mode === 'living') { this.livingKey(e, el); return; }
    if (this.mode === 'orchestra') { if (this.orc?.key(e) || e.repeat) return; const k = e.key.toLowerCase(); if (k === 'm') this.toggleMute(); else if (k === 'p') this.togglePause(); return; }
    if (this.trip && !e.repeat) { const k = e.key.toLowerCase(); if (k === 'p') this.togglePause(); else if (k === 'm') this.toggleMute(); else if (e.key === 'ArrowRight' && this.trip.at + 1 < this.trip.ids.length) this.nextStop(false); return; }
    if (this.mode !== 'play' || this.overlay.querySelector('.studio')) return;
    this.typed = [...this.typed, e.key.length === 1 ? e.key.toLowerCase() : e.key].slice(-12);
    if (this.typed.slice(-10).join(' ') === KONAMI) { this.typed = []; this.unlockSecret('konami'); return; }
    const word = this.typed.filter((k) => k.length === 1).join('');
    const spell = Object.keys(SPELLS).find((w) => word.endsWith(w));
    if (spell) { this.typed = []; this.unlockSecret(SPELLS[spell]!); return; }
    // Letters that begin a spell should not also trigger shortcuts mid-word.
    const spelling = Object.keys(SPELLS).some((w) => [2, 3, 4, 5, 6, 7].some((n) => w.length > n && word.endsWith(w.slice(0, n))));
    const key = e.key.toLowerCase();
    const onButton = el.tagName === 'BUTTON' || el.tagName === 'A';
    if (e.key === ' ' && !onButton) { e.preventDefault(); if (!e.repeat || this.director.clock.size < 200) this.launch(null); }
    else if (/^[1-9]$/.test(e.key)) { this.select(PUBLIC_FIREWORKS[Number(e.key) - 1]!.id); this.launch(null); }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const list = [SHUFFLE, ...PUBLIC_FIREWORKS.map((f) => f.id)];
      this.select(list[(list.indexOf(this.selected) + (e.key === 'ArrowRight' ? 1 : -1) + list.length) % list.length]!);
    } else if (e.repeat || spelling) return;
    else if (key === 'f') this.finale();
    else if (key === 'm') this.toggleMute();
    else if (key === 'p') this.togglePause();
    else if (key === 's') this.toggleSlow();
    else if (key === 'w') this.open('mundo');
    else if (key === 'l') this.living();
    else if (key === 'o') this.orchestra();
  };
}
