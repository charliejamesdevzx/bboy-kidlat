import { HOME, type Pose } from '../engine/world';
import { t, type Key } from '../i18n';
import type { App } from './app';
import { h } from './dom';

/** Where the camera can stand. The last three are close, low and off to the side: they suit long exposures. */
const VIEWS: readonly [Key, Partial<Pose>][] = [
  ['v_home', {}], ['v_low', { y: 2.2, z: 56, ly: 27 }], ['v_wide', { y: 13, z: 104, ly: 24 }], ['v_left', { x: -36, y: 6, z: 56, lx: 4 }],
  ['v_right', { x: 36, y: 6, z: 56, lx: -4 }], ['v_sky', { y: 16, z: 34, ly: 34 }], ['v_water', { y: 1.4, z: 44, ly: 19 }],
];
const FRAMES: readonly [string, number][] = [['—', 0], ['9:16', 9 / 16], ['1:1', 1], ['4:5', 4 / 5], ['16:9', 16 / 9]];
const CLIP_SECONDS = 30;
const TYPES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];

const clipType = (canvas: HTMLCanvasElement): string | null =>
  typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function' ? null : (TYPES.find((x) => MediaRecorder.isTypeSupported(x)) ?? null);

/**
 * Photo and director mode. Everything here changes only how the sky is looked at, and `close` puts
 * every setting back, so nothing leaks into the shows.
 */
export class Studio {
  /** Width over height of the picture; 0 keeps the screen's own shape. */
  frame = 0;
  readonly el: HTMLElement;
  private view = 0;
  private long = false;
  private light = 1;
  private tails = 1;
  private directing = 0;
  private clip: { rec: MediaRecorder; stop(): void } | null = null;
  private guide = h('div', { class: 'frame', hidden: true });

  constructor(private readonly app: App) {
    const flip = (label: Key, id: string, on: (v: boolean) => void, now = false): HTMLButtonElement => { let v = now; const b: HTMLButtonElement = h('button', { type: 'button', class: 'toggle', id, 'aria-pressed': String(v), click: () => { v = !v; b.setAttribute('aria-pressed', String(v)); on(v); } }, t(label)); return b; };
    const slide = (label: Key, id: string, min: number, max: number, on: (v: number) => void): HTMLElement => { const i: HTMLInputElement = h('input', { type: 'range', id, min, max, step: 0.05, value: 1, input: () => on(Number(i.value)) }); return h('label', { class: 'slide' }, h('span', {}, t(label)), i); };
    const angle: HTMLButtonElement = h('button', { type: 'button', class: 'toggle', id: 'angle', click: () => { this.view = (this.view + 1) % VIEWS.length; angle.textContent = `${t('angle')}: ${t(VIEWS[this.view]![0])}`; this.look(1.6); } }, `${t('angle')}: ${t('v_home')}`);
    let f = 0;
    const frame: HTMLButtonElement = h('button', { type: 'button', class: 'toggle', id: 'frame', click: () => { f = (f + 1) % FRAMES.length; const [name, a] = FRAMES[f]!; this.frame = a; frame.textContent = `${t('frame')}: ${name}`; this.guide.hidden = !a; this.guide.style.setProperty('--a', String(a || 1)); } }, `${t('frame')}: —`);
    const type = clipType(app.canvas);
    const rec: HTMLButtonElement | null = type ? h('button', { type: 'button', class: 'sign quiet', id: 'record', 'aria-pressed': 'false', click: () => this.record(rec!, type) }, t('record')) : null;
    this.el = h('div', {}, this.guide, h('div', { class: 'studio', role: 'group', 'aria-label': t('studio') },
      h('div', { class: 'strip' },
        flip('freeze', 'freeze', (v) => { app.frozen = v; }), flip('slow', 'slowmo', (v) => { app.slow = v; }, app.slow), angle,
        flip('director', 'director', (v) => this.direct(v)), flip('longExp', 'long', (v) => { this.long = v; this.apply(); }), frame),
      h('div', { class: 'strip sliders' }, slide('light_', 'exposure', 0.5, 1.8, (v) => { this.light = v; this.apply(); }), slide('trail', 'tails', 0.4, 3, (v) => { this.tails = v; this.apply(); })),
      h('div', { class: 'strip' },
        h('button', { type: 'button', class: 'sign', id: 'shoot', click: () => void app.photo() }, t('photo')), rec,
        h('button', { type: 'button', class: 'toggle', id: 'hide', click: () => this.el.querySelector('.studio')?.classList.add('ghost') }, t('hideUi')),
        h('button', { type: 'button', class: 'sign quiet', id: 'done', click: () => app.endStudio() }, t('done')))));
  }

  private apply(): void {
    // Film left open gathers light, so the lens closes a little to keep the picture from burning out.
    this.app.world.setCamera(this.light * (this.long ? 0.5 : 1), this.long ? 0.72 : 0);
    this.app.world.setExposure(this.tails * (this.long ? 1.3 : 1));
  }
  private look(seconds: number): void { this.app.world.shot({ ...HOME, ...VIEWS[this.view]![1] }, seconds); }

  /** Cuts between camera positions by itself, slowly, always moving. */
  private direct(on: boolean): void {
    clearInterval(this.directing); this.directing = 0;
    if (!on) { this.look(2); return; }
    const cut = (): void => { if (this.app.frozen) return; this.view = (this.view + 1 + Math.floor(Math.random() * (VIEWS.length - 2))) % VIEWS.length; this.look(5); };
    cut(); this.directing = window.setInterval(cut, 7000);
  }

  /** Records what is on the canvas to a file on this device. Nothing is uploaded. */
  private record(btn: HTMLButtonElement, type: string): void {
    if (this.clip) { this.clip.stop(); return; }
    const { app } = this; const video = app.canvas.captureStream(30); const audio = app.audio.stream();
    const stream = new MediaStream([...video.getVideoTracks(), ...(audio?.stream.getAudioTracks() ?? [])]); const parts: Blob[] = [];
    let rec: MediaRecorder;
    try { rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 9_000_000 }); } catch { audio?.stop(); app.toast(t('recFail')); return; }
    const timer = window.setTimeout(() => this.clip?.stop(), CLIP_SECONDS * 1000);
    rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    rec.onstop = () => {
      clearTimeout(timer); audio?.stop(); for (const tr of video.getTracks()) tr.stop();
      this.clip = null; btn.setAttribute('aria-pressed', 'false'); btn.textContent = t('record');
      if (!parts.length) { app.toast(t('recFail')); return; }
      const url = URL.createObjectURL(new Blob(parts, { type })); h('a', { href: url, download: `bboy-kidlat-2027.${type.includes('mp4') ? 'mp4' : 'webm'}` }).click();
      setTimeout(() => URL.revokeObjectURL(url), 20_000); app.toast(t('recSaved'));
    };
    rec.start(1000);
    this.clip = { rec, stop: () => { if (rec.state !== 'inactive') rec.stop(); } };
    btn.setAttribute('aria-pressed', 'true'); btn.textContent = t('recStop');
  }
  get recording(): boolean { return this.clip !== null; }

  close(): void {
    this.clip?.stop(); clearInterval(this.directing);
    this.app.frozen = false; this.app.slow = false; this.app.world.setExposure(1); this.app.world.setCamera(1, 0); this.el.remove();
  }
}
