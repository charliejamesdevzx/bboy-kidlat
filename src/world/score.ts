/**
 * The contract between music and choreography. A show and its track share a tempo,
 * a length and an energy curve, so both can be written separately and still agree.
 * Every arc ends the same way: the last big hit lands on the downbeat of bar `hitBar(id)`,
 * then the music rings out for `coda` bars (two unless a show has something left to say).
 */
export interface Score {
  bpm: number;
  bars: number;
  /** One number per bar: 0 = silence, 1 = everything. */
  arc: readonly number[];
  /** Bars from the last big hit to the end. */
  coda: number;
}

export const DEST_IDS = ['nagaoka', 'hanabi', 'dubai', 'sydney', 'singapore', 'london', 'paris', 'hongkong', 'seoul', 'rio', 'montreal', 'liuyang', 'rhine', 'newyork', 'taipei', 'cebu'] as const;
export type DestId = (typeof DEST_IDS)[number];
/** Performances that are not a place on the map. */
export const SPECIAL_IDS = ['golden', 'drones', 'universe'] as const;
export type SpecialId = (typeof SPECIAL_IDS)[number];
export type ShowId = DestId | SpecialId | 'onesky' | 'best';

const s = (bpm: number, ...arc: number[]): Score => ({ bpm, bars: arc.length, arc, coda: 2 });

export const SCORES: Record<ShowId, Score> = {
  nagaoka: s(80, 0.1, 0.2, 0.3, 0.45, 0.6, 0.5, 0.2, 0.55, 0.75, 0.9, 1, 0.3),
  hanabi: s(72, 0.2, 0.3, 0.45, 0.4, 0.6, 0.3, 0.7, 0.85, 1, 0.3),
  dubai: s(100, 0.15, 0.3, 0.45, 0.6, 0.7, 0.75, 0.4, 0.3, 0.6, 0.8, 0.9, 0.95, 1, 0.3),
  sydney: s(124, 0.2, 0.35, 0.5, 0.65, 0.7, 0.75, 0.8, 0.5, 0.3, 0.45, 0.7, 0.85, 0.9, 0.95, 1, 0.3),
  singapore: s(120, 0.2, 0.3, 0.4, 0.55, 0.6, 0.65, 0.5, 0.3, 0.45, 0.6, 0.75, 0.8, 0.9, 0.95, 1, 0.3),
  london: s(96, 0.25, 0.25, 0.3, 0.4, 0.85, 0.8, 0.55, 0.6, 0.8, 0.9, 1, 0.3),
  paris: s(84, 0.15, 0.25, 0.35, 0.5, 0.6, 0.45, 0.3, 0.55, 0.7, 0.85, 1, 0.3),
  hongkong: s(116, 0.2, 0.35, 0.5, 0.6, 0.7, 0.75, 0.55, 0.4, 0.5, 0.65, 0.8, 0.85, 0.9, 0.95, 1, 0.3),
  seoul: s(104, 0.15, 0.25, 0.4, 0.5, 0.6, 0.7, 0.4, 0.25, 0.5, 0.7, 0.85, 0.9, 1, 0.3),
  rio: s(132, 0.4, 0.5, 0.6, 0.7, 0.75, 0.8, 0.8, 0.5, 0.3, 0.4, 0.6, 0.8, 0.85, 0.9, 0.95, 0.95, 1, 0.3),
  montreal: s(90, 0.1, 0.2, 0.3, 0.35, 0.6, 0.75, 0.25, 0.2, 0.6, 0.85, 1, 0.3),
  liuyang: s(108, 0.2, 0.3, 0.45, 0.55, 0.65, 0.7, 0.4, 0.35, 0.55, 0.75, 0.85, 0.9, 1, 0.3),
  rhine: s(76, 0.15, 0.25, 0.4, 0.5, 0.6, 0.35, 0.6, 0.8, 1, 0.3),
  newyork: s(120, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.7, 0.4, 0.5, 0.6, 0.75, 0.85, 0.9, 0.95, 1, 0.3),
  taipei: s(110, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.5, 0.35, 0.55, 0.7, 0.85, 0.95, 1, 0.3),
  cebu: s(112, 0.15, 0.2, 0.3, 0.45, 0.6, 0.65, 0.7, 0.75, 0.4, 0.3, 0.4, 0.55, 0.7, 0.8, 0.25, 0.85, 0.9, 0.95, 1, 0.3),
  // GOLDEN HEAVEN: 0-3 dark water and one falling ember, 4-6 first willows, 7-8 stillness, 9-11 layers left and right,
  // 12-13 near silence, 14-15 gathering, 16 the sky falls in gold and keeps falling through a four-bar coda.
  golden: { ...s(66, 0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.45, 0.2, 0.15, 0.5, 0.65, 0.7, 0.2, 0.1, 0.6, 0.85, 1, 0.5, 0.3, 0.15), coda: 4 },
  // DRONE SYMPHONY: a new formation every two bars from bar 2. 0-1 lights lift off, 2 parol, 4 butterfly, 6 whale, 8 jeepney,
  // 10 heart (hushed), 12 globe, 14 phoenix, 16 dragon, 18 sun and three stars, 20 BBOY KIDLAT, 22 "2027" (hit), 23 landing.
  drones: s(100, 0.15, 0.25, 0.4, 0.45, 0.45, 0.5, 0.5, 0.55, 0.65, 0.7, 0.3, 0.25, 0.5, 0.55, 0.7, 0.75, 0.75, 0.8, 0.8, 0.85, 0.9, 0.95, 1, 0.3),
  // UNIVERSE BREAKER: 0-2 Cebu goes quiet, 3-5 stars gather, 6-7 the portal, 8 into the galaxy, 9-12 planets and constellations,
  // 13-16 fireworks in orbit, 17-19 the phoenix crosses, 20 held breath, 21 climax, 22-24 golden dust, Cebu, "2027".
  universe: { ...s(84, 0.1, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 0.65, 0.8, 0.45, 0.4, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.95, 0.15, 1, 0.45, 0.35, 0.2), coda: 4 },
  // ONE SKY, ONE WORLD, Symphony Edition: twelve acts (0-based bars). 0 silence before midnight, 3 Japan, 7 cities of light,
  // 10 harbours, 13 romance, 16 festival of nations, 19 the living universe (hushed, then a crescendo), 23 homecoming,
  // 25 Pilipinas, 28 half a bar of silence and then the count: 5 on the last beat of bar 28, 4-3-2-1 on the beats of bar 29,
  // 30 midnight, 31 Pag-asa (gentle), 34 Padayon.
  onesky: { ...s(88, 0.05, 0.1, 0.2, 0.35, 0.45, 0.55, 0.5, 0.6, 0.65, 0.7, 0.75, 0.8, 0.8, 0.45, 0.5, 0.5, 0.75, 0.85, 0.9, 0.2, 0.35, 0.65, 0.85, 0.4, 0.5, 0.65, 0.75, 0.85, 0.1, 0.25, 1, 0.4, 0.3, 0.25, 0.2, 0.1), coda: 6 },
  // BEST OF BBOY KIDLAT, 56 seconds: 0-1 Cebu and the first notes of Padayon, 2-3 Omagari, 4-5 Golden Heaven, 6-7 Sydney,
  // 8 Dubai, 9 Paris, 10-12 drones (whale, then jeepney), 13 the portal, 14 the galaxy, 15-16 the phoenix, 17 held breath,
  // 18-20 parols, sun and three stars, 21-22 the flag and the climb (last beat of 22 silent), 23 midnight, 24-25 Padayon.
  best: { ...s(112, 0.35, 0.45, 0.45, 0.6, 0.5, 0.55, 0.75, 0.85, 0.9, 0.7, 0.45, 0.5, 0.6, 0.5, 0.8, 0.85, 0.9, 0.2, 0.55, 0.65, 0.75, 0.9, 0.95, 1, 0.35, 0.25), coda: 3 },
};

/** 0-based bar whose downbeat carries the last big hit. */
export const hitBar = (id: ShowId): number => SCORES[id].bars - SCORES[id].coda;
export const barSecs = (id: ShowId): number => 240 / SCORES[id].bpm;
export const showSecs = (id: ShowId): number => SCORES[id].bars * barSecs(id);

/** The original compositions, by name. */
export const TRACK_TITLES: Record<ShowId, string> = {
  nagaoka: 'Phoenix of a Thousand Wishes', hanabi: 'Flowers of Eternity', dubai: 'Crown Above the Clouds', sydney: 'Harbour of Tomorrow',
  singapore: 'Lion City Frequency', london: 'The Midnight Crown', paris: 'Lumière du Cœur', hongkong: 'Dragon Across Victoria', seoul: 'Midnight Dreamscape',
  rio: 'Carnaval das Estrelas', montreal: 'Aurora in Motion', liuyang: 'Dynasty of Light', rhine: 'Castles Beneath the Stars', newyork: 'Liberty Rising',
  taipei: 'Midnight Ascension', cebu: 'Padayon — Bagong Taon, Bagong Pag-asa', golden: 'A Thousand Falling Stars', drones: 'Drone Symphony',
  universe: 'Symphony of the Cosmos', onesky: 'One Sky, One World', best: 'Best of BBOY KIDLAT',
};

/** Padayon in other clothes: the same melody, for the soundtrack and for quiet places in the app. */
export const VARIATION_IDS = ['padayon-piano', 'padayon-fiesta', 'padayon-orchestra', 'padayon-electronic', 'padayon-koto', 'padayon-lantern'] as const;
export type VariationId = (typeof VARIATION_IDS)[number];
export const VARIATIONS: Record<VariationId, { title: string; bpm: number; bars: number }> = {
  'padayon-piano': { title: 'Padayon (Piano)', bpm: 72, bars: 16 },
  'padayon-fiesta': { title: 'Padayon (Fiesta)', bpm: 116, bars: 24 },
  'padayon-orchestra': { title: 'Padayon (Orchestra)', bpm: 80, bars: 20 },
  'padayon-electronic': { title: 'Padayon (Electronic)', bpm: 124, bars: 28 },
  'padayon-koto': { title: 'Padayon (Sa Japan)', bpm: 76, bars: 16 },
  'padayon-lantern': { title: 'Padayon (Parol)', bpm: 66, bars: 14 },
};
