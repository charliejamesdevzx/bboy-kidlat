/** Sky Orchestra songs as compact, URL-safe text. Links and device saves are read back with the same strict checks. */

export const ORC = { instruments: 9, scales: 6, layers: 4, events: 200, bars: [1, 2, 4, 8], tempoLo: 70, tempoHi: 140, quants: 3, saves: 6, key: 'bboy-kidlat.orchestra.v1' } as const;
/** Sixteenths in a bar, and the parts a sixteenth is cut into when stored. */
export const BAR = 16;
export const FINE = 8;
/** Highest scale row, and where chromatic keyboard notes start. */
export const TOP_DEGREE = 14;
export const CHROMA = 64;
export const TOP_CHROMA = CHROMA + 14;
export const MAX_LEN = 64;

export interface Note {
  /** Position in sixteenths from the start of the loop. */
  t: number;
  /** Instrument number. */
  i: number;
  /** Scale row (0 lowest), or CHROMA + semitones above the root. */
  d: number;
  /** Where its firework opens, as fractions of the sky. */
  x: number;
  y: number;
  /** How hard, 0..1. */
  v: number;
  /** A held chord, and for how many sixteenths. */
  chord: boolean;
  len: number;
}
export interface Song { scale: number; tempo: number; bars: number; layers: Note[][] }

const HEAD = 5;
const EVENT = 7;
export const MAX_CODE = Math.ceil(((HEAD + ORC.layers * (1 + ORC.events * EVENT)) * 4) / 3);

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export function encodeSong(s: Song): string {
  const layers = s.layers.filter((l) => l.length).slice(0, ORC.layers);
  const out: number[] = [1, s.scale, s.tempo, s.bars, layers.length];
  for (const layer of layers) {
    const notes = layer.slice(0, ORC.events);
    out.push(notes.length);
    for (const n of notes) {
      const t = clamp(Math.round(n.t * FINE), 0, s.bars * BAR * FINE - 1);
      out.push(t & 255, t >> 8, n.i | (n.chord ? 16 : 0) | (clamp(Math.round(n.v * 7), 0, 7) << 5), n.d, clamp(Math.round(n.x * 255), 0, 255), clamp(Math.round(n.y * 255), 0, 255), clamp(Math.round(n.len), 1, MAX_LEN));
    }
  }
  let bin = '';
  for (const b of out) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Returns null for anything that is not exactly a valid song. */
export function decodeSong(code: unknown): Song | null {
  if (typeof code !== 'string' || !code || code.length > MAX_CODE || !/^[A-Za-z0-9_-]+$/.test(code)) return null;
  let bin: string;
  try { bin = atob(code.replace(/-/g, '+').replace(/_/g, '/')); } catch { return null; }
  const b = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  const [version, scale, tempo, bars, count] = b as unknown as number[];
  if (b.length < HEAD || version !== 1 || scale! >= ORC.scales || tempo! < ORC.tempoLo || tempo! > ORC.tempoHi || !(ORC.bars as readonly number[]).includes(bars!) || count! < 1 || count! > ORC.layers) return null;
  const layers: Note[][] = [];
  let at = HEAD;
  for (let l = 0; l < count!; l++) {
    const n = b[at++];
    if (!n || n > ORC.events || at + n * EVENT > b.length) return null;
    const layer: Note[] = [];
    for (let k = 0; k < n; k++, at += EVENT) {
      const t = b[at]! | (b[at + 1]! << 8); const p = b[at + 2]!; const d = b[at + 3]!; const len = b[at + 6]!;
      const i = p & 15;
      if (t >= bars! * BAR * FINE || i >= ORC.instruments || !(d <= TOP_DEGREE || (d >= CHROMA && d <= TOP_CHROMA)) || len < 1 || len > MAX_LEN) return null;
      layer.push({ t: t / FINE, i, d, x: b[at + 4]! / 255, y: b[at + 5]! / 255, v: (p >> 5) / 7, chord: (p & 16) !== 0, len });
    }
    layers.push(layer);
  }
  return at === b.length ? { scale: scale!, tempo: tempo!, bars: bars!, layers } : null;
}

/** Songs kept on this device, newest first. Anything that no longer reads is dropped. */
export function loadSongs(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(ORC.key) ?? '[]');
    return Array.isArray(v) ? v.slice(0, ORC.saves * 2).filter((c): c is string => !!decodeSong(c)).slice(0, ORC.saves) : [];
  } catch { return []; }
}

/** False when the device will not keep it. */
export function storeSongs(codes: readonly string[]): boolean {
  try { localStorage.setItem(ORC.key, JSON.stringify(codes.slice(0, ORC.saves))); return true; } catch { return false; }
}
