import { byId } from '../fireworks/catalog';
import { DEFAULT_LAB, LAB_SHAPES, LAB_SOUNDS, type LabConfig } from '../fireworks/custom';
import { PATTERN_NAMES } from '../fireworks/patterns';

/** Everything shareable travels in the URL hash, so it is never sent to a server. */
export const LIMITS = { hash: 1400, name: 18, from: 24, message: 90, cells: 40, steps: 16, lanes: 5 } as const;

export interface ShowCell { step: number; lane: number; id: string }
export interface ShowConfig { cells: ShowCell[] }
export interface Greeting { to: string; from: string; message: string }
export type Shared = { kind: 'lab'; lab: LabConfig } | { kind: 'show'; show: ShowConfig } | { kind: 'greeting'; greeting: Greeting };

/** What may not appear in text. The first part finds the joiner inside an emoji such as a family, which stays. */
const HIDDEN = /(\p{Extended_Pictographic}[\uFE0F\p{Emoji_Modifier}]?\u200D)(?=\p{Extended_Pictographic})|[\p{Cc}\p{Cf}\p{Co}\p{Cs}<>]/gu;

/** Plain visible text only: no control characters, bidi overrides or markup brackets. */
export function cleanText(v: unknown, max: number): string {
  if (typeof v !== 'string') return '';
  const s = v.slice(0, max * 8).normalize('NFC').replace(HIDDEN, (_, joined?: string) => joined ?? ' ').replace(/\s+/g, ' ').trim();
  return [...s].slice(0, max).join('').replace(/\u200D$/, '').trim();
}

const num = (v: unknown, lo: number, hi: number): number | null => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null);
const HEX = /^#[0-9a-f]{6}$/i;

export function cleanLab(v: unknown): LabConfig | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const density = num(o.density, 0, 1); const trail = num(o.trail, 0, 1); const glow = num(o.glow, 0, 1); const secs = num(o.secs, 1, 6);
  if (typeof o.c1 !== 'string' || typeof o.c2 !== 'string' || !HEX.test(o.c1) || !HEX.test(o.c2)) return null;
  if (density === null || trail === null || glow === null || secs === null) return null;
  const pattern = PATTERN_NAMES.find((p) => p === o.pattern); const shape = LAB_SHAPES.find((p) => p === o.shape); const sound = LAB_SOUNDS.find((p) => p === o.sound);
  if (!pattern || !shape || !sound) return null;
  return { name: cleanText(o.name, LIMITS.name) || DEFAULT_LAB.name, c1: o.c1.toLowerCase(), c2: o.c2.toLowerCase(), pattern, shape, sound, density, trail, glow, secs };
}

export function cleanShow(v: unknown): ShowConfig | null {
  const cells = (v as { cells?: unknown } | null)?.cells;
  if (!Array.isArray(cells)) return null;
  const seen = new Set<string>(); const out: ShowCell[] = [];
  for (const c of cells.slice(0, LIMITS.cells * 2)) {
    const { step, lane, id } = (c ?? {}) as Record<string, unknown>;
    if (!Number.isInteger(step) || !Number.isInteger(lane) || typeof id !== 'string') continue;
    const s = step as number; const l = lane as number;
    if (s < 0 || s >= LIMITS.steps || l < 0 || l >= LIMITS.lanes || !byId(id) || seen.has(`${s},${l}`)) continue;
    seen.add(`${s},${l}`); out.push({ step: s, lane: l, id });
    if (out.length >= LIMITS.cells) break;
  }
  return { cells: out };
}

const enc = (v: unknown): string => {
  const bytes = new TextEncoder().encode(JSON.stringify(v));
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const dec = (s: string): unknown => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
};
const r2 = (n: number): number => Math.round(n * 100) / 100;

export function encodeShared(s: Shared): string {
  if (s.kind === 'lab') { const c = s.lab; return `lab=${enc([c.name, c.c1, c.c2, PATTERN_NAMES.indexOf(c.pattern), LAB_SHAPES.indexOf(c.shape), r2(c.density), r2(c.trail), r2(c.glow), r2(c.secs), LAB_SOUNDS.indexOf(c.sound)])}`; }
  if (s.kind === 'show') return `show=${enc(s.show.cells.map((c) => [c.step * LIMITS.lanes + c.lane, c.id]))}`;
  return `bati=${enc([s.greeting.to, s.greeting.from, s.greeting.message])}`;
}

/** Returns null for anything that is not exactly a valid share link. */
export function decodeShared(hash: string): Shared | null {
  const h = hash.replace(/^#/, '');
  if (!h || h.length > LIMITS.hash) return null;
  const m = /^(lab|show|bati)=([A-Za-z0-9_-]+)$/.exec(h);
  if (!m) return null;
  let v: unknown;
  try { v = dec(m[2]!); } catch { return null; }
  if (!Array.isArray(v)) return null;
  if (m[1] === 'lab') {
    const lab = cleanLab({ name: v[0], c1: v[1], c2: v[2], pattern: PATTERN_NAMES[v[3] as number], shape: LAB_SHAPES[v[4] as number], density: v[5], trail: v[6], glow: v[7], secs: v[8], sound: LAB_SOUNDS[v[9] as number] });
    return lab && { kind: 'lab', lab };
  }
  if (m[1] === 'show') {
    const show = cleanShow({ cells: v.map((c) => (Array.isArray(c) && Number.isInteger(c[0]) ? { step: Math.floor((c[0] as number) / LIMITS.lanes), lane: (c[0] as number) % LIMITS.lanes, id: c[1] } : null)) });
    return show && show.cells.length ? { kind: 'show', show } : null;
  }
  const greeting = { to: cleanText(v[0], LIMITS.from), from: cleanText(v[1], LIMITS.from), message: cleanText(v[2], LIMITS.message) };
  return greeting.to || greeting.message ? { kind: 'greeting', greeting } : null;
}
