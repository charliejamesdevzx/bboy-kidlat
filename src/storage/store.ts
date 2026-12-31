import type { AudioLevels, ListeningMode } from '../audio';
import type { QualityPref } from '../engine/world';
import { ACHIEVEMENTS } from '../modes/achievements';
import { byId } from '../fireworks/catalog';
import { DEFAULT_LAB, type LabConfig } from '../fireworks/custom';
import { cleanLab, cleanShow, type ShowConfig } from '../share/codec';
import type { Lang } from '../i18n';
import { DEST_IDS, type DestId } from '../world/score';

export interface Settings {
  lang: Lang; quality: QualityPref; audio: AudioLevels; density: number;
  reduceMotion: boolean; reduceFlash: boolean; shake: boolean; bloom: boolean;
}
export interface Save { settings: Settings; achievements: string[]; seen: string[]; lab: LabConfig; labs: LabConfig[]; show: ShowConfig;
  /** World Festival: places watched to the end, favourites, and whether to travel or stay over Cebu. */
  stamps: DestId[]; faves: DestId[]; abroad: boolean;
  /** Has seen the Living Sky lesson. */
  taught: boolean }

export const KEY = 'bboy-kidlat.v1';
export const MAX_LABS = 12;

export function defaults(reduced = false): Save {
  return {
    settings: { lang: 'fil', quality: 'auto', audio: { master: 0.8, music: 0.6, sfx: 0.9, muted: false, ambience: 0.7, mode: 'auto' }, density: 1, reduceMotion: reduced, reduceFlash: reduced, shake: !reduced, bloom: true },
    achievements: [], seen: [], lab: { ...DEFAULT_LAB }, labs: [], show: { cells: [] }, stamps: [], faves: [], abroad: true, taught: false,
  };
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const bool = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d);
const unit = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : d);
const oneOf = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);
const ids = (v: unknown, ok: (s: string) => boolean): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && ok(x)))] : []);

const places = (v: unknown): DestId[] => ids(v, (x) => (DEST_IDS as readonly string[]).includes(x)) as DestId[];

/** Rebuilds a save from untrusted JSON; anything malformed falls back to its default. */
export function parseSave(raw: string | null, reduced = false): Save {
  const d = defaults(reduced);
  if (!raw || raw.length > 60_000) return d;
  let j: Record<string, unknown>;
  try { j = obj(JSON.parse(raw)); } catch { return d; }
  const s = obj(j.settings); const a = obj(s.audio); const q = d.settings;
  return {
    settings: {
      lang: oneOf(s.lang, ['en', 'fil', 'ceb'], q.lang), quality: oneOf(s.quality, ['auto', 'low', 'medium', 'high'], q.quality),
      audio: { master: unit(a.master, 0.8), music: unit(a.music, 0.6), sfx: unit(a.sfx, 0.9), muted: bool(a.muted, false), ambience: unit(a.ambience, 0.7), mode: oneOf<ListeningMode>(a.mode, ['auto', 'speaker', 'headphones', 'night'], 'auto') },
      density: Math.max(0.3, unit(s.density, 1)), reduceMotion: bool(s.reduceMotion, q.reduceMotion), reduceFlash: bool(s.reduceFlash, q.reduceFlash), shake: bool(s.shake, q.shake), bloom: bool(s.bloom, true),
    },
    achievements: ids(j.achievements, (x) => ACHIEVEMENTS.some((y) => y.id === x)),
    seen: ids(j.seen, (x) => !!byId(x)),
    lab: cleanLab(j.lab) ?? d.lab,
    labs: (Array.isArray(j.labs) ? j.labs : []).slice(0, MAX_LABS).map(cleanLab).filter((x): x is LabConfig => !!x),
    show: cleanShow(j.show) ?? d.show,
    stamps: places(j.stamps), faves: places(j.faves), abroad: bool(j.abroad, true), taught: bool(j.taught, false),
  };
}

export class Store {
  data: Save;
  constructor(private readonly storage: Storage | null, reduced = false) {
    let raw: string | null = null;
    try { raw = storage?.getItem(KEY) ?? null; } catch { /* storage blocked: play without saving */ }
    this.data = parseSave(raw, reduced);
  }
  save(): void { try { this.storage?.setItem(KEY, JSON.stringify(this.data)); } catch { /* full or blocked */ } }
}
