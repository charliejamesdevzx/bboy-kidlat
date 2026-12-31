/**
 * The contract between music and choreography. A show and its track share a tempo,
 * a length and an energy curve, so both can be written separately and still agree.
 * Every arc ends the same way: the last big hit lands on the downbeat of bar `bars - 2`,
 * then two bars ring out.
 */
export interface Score {
  bpm: number;
  bars: number;
  /** One number per bar: 0 = silence, 1 = everything. */
  arc: readonly number[];
}

export const DEST_IDS = ['nagaoka', 'hanabi', 'dubai', 'sydney', 'singapore', 'london', 'paris', 'hongkong', 'seoul', 'rio', 'montreal', 'liuyang', 'rhine', 'newyork', 'taipei', 'cebu'] as const;
export type DestId = (typeof DEST_IDS)[number];
export type ShowId = DestId | 'onesky' | 'best';

const s = (bpm: number, ...arc: number[]): Score => ({ bpm, bars: arc.length, arc });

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
  // One Sky, One World: twelve acts. 1-3 quiet Cebu, 4-7 Japan, 8-10 towers, 11-14 harbours, 15-17 romance,
  // 18-20 carnival, 21-22 constellations (near silence), 23-25 home, sun and stars, 26-27 lightning, 28 one held breath, 29 "2027", 30 and after: lanterns.
  onesky: s(90, 0.05, 0.1, 0.2, 0.35, 0.45, 0.5, 0.45, 0.55, 0.65, 0.7, 0.65, 0.7, 0.75, 0.8, 0.45, 0.5, 0.5, 0.75, 0.85, 0.9, 0.2, 0.15, 0.4, 0.55, 0.65, 0.85, 0.95, 0.2, 1, 0.3),
  // BEST OF BBOY KIDLAT, 45 seconds: 0-3 Japan, 4-6 the great harbour, 7-10 Living Sky (hushed, the player's turn),
  // 11-13 Midnight Singularity, 14-15 the sky tears through many cities, 16-18 home to Cebu, 19 the grand hit, 20 ringing out.
  best: s(112, 0.15, 0.3, 0.5, 0.7, 0.75, 0.85, 0.9, 0.35, 0.25, 0.4, 0.5, 0.6, 0.7, 0.85, 0.55, 0.9, 0.8, 0.9, 0.95, 1, 0.3),
};

export const barSecs = (id: ShowId): number => 240 / SCORES[id].bpm;
export const showSecs = (id: ShowId): number => SCORES[id].bars * barSecs(id);
