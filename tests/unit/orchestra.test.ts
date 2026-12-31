import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AudioEngine } from '../../src/audio';
import type { World } from '../../src/engine/world';
import { createRng } from '../../src/engine/rng';
import { Scheduler } from '../../src/engine/scheduler';
import { Fx } from '../../src/fireworks/fx';
import type { Director } from '../../src/modes/director';
import { INSTRUMENTS_ORC, Looper, SCALES, SkyOrchestra, degreeAt, due, hits, loopBars, noteName, quantise, rows, semitones } from '../../src/modes/orchestra';
import { CHROMA, MAX_CODE, ORC, decodeSong, encodeSong, loadSongs, storeSongs, type Note, type Song } from '../../src/share/orchestra-codec';

const note = (t: number, more: Partial<Note> = {}): Note => ({ t, i: 1, d: 3, x: 0.5, y: 0.5, v: 0.5, chord: false, len: 2, ...more });

describe('scales', () => {
  it('all start on D and climb two octaves without repeating', () => {
    SCALES.forEach((_, s) => {
      const up = Array.from({ length: rows(s) }, (_, d) => semitones(s, d));
      expect(up[0]).toBe(0); expect(up[up.length - 1]).toBe(24);
      up.slice(1).forEach((v, i) => expect(v).toBeGreaterThan(up[i]!));
      expect(noteName(s, 0)).toBe('D');
    });
  });
  it('higher on screen is higher in pitch, and stays in range off the edges', () => {
    expect(degreeAt(0, -1)).toBe(rows(0) - 1); expect(degreeAt(0, 2)).toBe(0);
    for (let f = 0; f < 1; f += 0.05) expect(degreeAt(0, f)).toBeGreaterThanOrEqual(degreeAt(0, f + 0.05));
  });
  it('the bed only plays under the major scales', () => {
    expect(SCALES.filter((s) => s.bed).map((s) => s.id)).toEqual(['happy', 'bright']);
  });
});

describe('timing', () => {
  it('quantises freely, gently or exactly', () => {
    expect(quantise(5.4, 0)).toBe(5.4); expect(quantise(5.4, 1)).toBeCloseTo(5.16); expect(quantise(5.4, 2)).toBe(5); expect(quantise(5.6, 2)).toBe(6);
  });
  it('rounds a loop up to 1, 2, 4 or 8 bars, forgiving a late stop', () => {
    expect([1, 16, 17.5, 19, 33, 65, 400].map(loopBars)).toEqual([1, 1, 1, 2, 2, 4, 8]);
  });
  it('plays each note once per time round, in order, however the windows fall', () => {
    const layers = [[note(0), note(7.5)], [note(3)]];
    const got: number[] = []; let from = -0.001;
    for (const to of [2, 2.5, 9, 16, 16.2, 40]) { got.push(...due(layers, 16, 0, from, to).map((d) => d.at)); from = to; }
    expect(got).toEqual([0, 3, 7.5, 16, 19, 23.5, 32, 35, 39.5]);
  });
});

describe('looper', () => {
  it('starts the first take on the bar of the first note and loops whole bars', () => {
    const l = new Looper(); expect(l.arm(37)).toBe(true);
    l.add(note(38)); l.add(note(50));
    expect(l.commit(62)).toBe(true);
    expect([l.bars, l.playing]).toEqual([2, true]);
    expect(l.layers[0]!.map((n) => n.t)).toEqual([6, 18]);
    // Once round later, at the same places.
    const seen: number[] = [];
    for (let p = 62; p < 110; p += 0.5) seen.push(...l.advance(p, 1).due.map((d) => d.at));
    expect(seen).toEqual([70, 82, 102]);
  });
  it('does not sound a hand-played note twice when the take ends early', () => {
    const l = new Looper(); l.arm(0); l.add(note(15.9));
    l.commit(15.6);
    expect(l.advance(15.7, 1).due).toEqual([]);
  });
  it('ends by itself after eight bars, and an overlay after once round', () => {
    const l = new Looper(); l.arm(0); l.add(note(0));
    let ended = false; for (let p = 0; p <= 129 && !ended; p += 1) ended = l.advance(p, 1).ended;
    expect([ended, l.bars]).toEqual([true, 8]);
    l.clear(); l.arm(0); l.add(note(1)); l.commit(15); l.arm(20); l.add(note(21));
    expect(l.advance(35, 1).ended).toBe(false); expect(l.advance(36.5, 1).ended).toBe(true);
    expect(l.layers[1]![0]!.t).toBeCloseTo(5);
  });
  it('keeps at most four layers of 200 events, undoes and clears', () => {
    const l = new Looper();
    for (let i = 0; i < 4; i++) { expect(l.arm(i * 16)).toBe(true); for (let k = 0; k < 250; k++) l.add(note(i * 16 + 1)); l.commit(i * 16 + 10); }
    expect(l.layers.map((x) => x.length)).toEqual([200, 200, 200, 200]);
    expect(l.arm(80)).toBe(false);
    expect(l.undo()).toBe(true); expect(l.layers.length).toBe(3);
    l.clear(); expect([l.layers.length, l.bars, l.playing, l.undo()]).toEqual([0, 0, false, false]);
  });
  it('an empty take leaves nothing behind', () => {
    const l = new Looper(); l.arm(0); expect(l.commit(20)).toBe(false); expect([l.layers.length, l.playing]).toEqual([0, false]);
  });
});

const song: Song = { scale: 2, tempo: 112, bars: 2, layers: [[note(0, { i: 0, d: 0, x: 0, y: 0, v: 0 }), note(31.875, { i: 8, d: 14, x: 1, y: 1, v: 1, chord: true, len: 64 })], [note(4.5, { d: CHROMA + 14 })]] };

describe('codec', () => {
  it('round-trips', () => {
    const code = encodeSong(song);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeSong(code)).toEqual({ ...song, layers: song.layers.map((l) => l.map((n) => ({ ...n, x: Math.round(n.x * 255) / 255, y: Math.round(n.y * 255) / 255, v: Math.round(n.v * 7) / 7 }))) });
  });
  it('fits the largest song inside its own limit', () => {
    const full: Song = { scale: 0, tempo: 96, bars: 8, layers: Array.from({ length: 4 }, () => Array.from({ length: 200 }, (_, k) => note(k % 128))) };
    const code = encodeSong(full);
    expect(code.length).toBeLessThanOrEqual(MAX_CODE); expect(decodeSong(code)!.layers.flat().length).toBe(800);
  });
  it('refuses anything that is not exactly a song', () => {
    const raw = (b: number[]): string => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const ok = [1, 0, 96, 1, 1, 1, 0, 0, 1, 3, 9, 9, 2];
    expect(decodeSong(raw(ok))).not.toBeNull();
    const bad = (at: number, v: number): number[] => ok.map((x, i) => (i === at ? v : x));
    for (const b of [bad(0, 2), bad(1, 6), bad(2, 69), bad(2, 141), bad(3, 3), bad(4, 0), bad(4, 5), bad(4, 2), bad(5, 0), bad(5, 201), bad(7, 1), bad(8, 9), bad(9, 40), bad(9, 80), bad(12, 0), bad(12, 65), ok.slice(0, -1), [...ok, 0], [1, 0]]) expect(decodeSong(raw(b))).toBeNull();
    for (const c of ['', '!!!', 'a', '<script>', 'A'.repeat(MAX_CODE + 1), 'A'.repeat(1_000_000), null, 7, {}]) expect(decodeSong(c)).toBeNull();
    const rnd = createRng(7);
    for (let k = 0; k < 500; k++) { const c = raw(Array.from({ length: 1 + Math.floor(rnd() * 40) }, () => Math.floor(rnd() * 256))); expect(() => decodeSong(c)).not.toThrow(); }
  });
});

describe('saved songs', () => {
  beforeEach(() => localStorage.clear());
  it('keeps at most six and drops whatever no longer reads', () => {
    expect(loadSongs()).toEqual([]);
    const code = encodeSong(song);
    storeSongs(Array.from({ length: 9 }, () => code)); expect(loadSongs().length).toBe(ORC.saves);
    for (const junk of ['{', '"x"', '{"a":1}', 'null', '[1,null,"nope",{}]']) { localStorage.setItem(ORC.key, junk); expect(loadSongs()).toEqual([]); }
    localStorage.setItem(ORC.key, JSON.stringify(['nope', code])); expect(loadSongs()).toEqual([code]);
  });
});

describe('instruments', () => {
  it('every instrument sounds for every row, inside what the engine accepts', () => {
    expect(INSTRUMENTS_ORC.length).toBe(ORC.instruments);
    SCALES.forEach((_, s) => INSTRUMENTS_ORC.forEach((_m, i) => {
      for (const chord of [false, true]) for (let d = 0; d < rows(s); d++) {
        const h = hits(note(0, { i, d, chord, len: 8 }), s, 0.156);
        expect(h.length).toBeGreaterThan(0);
        for (const x of h) { expect(x.gain).toBeGreaterThan(0); expect(x.gain).toBeLessThanOrEqual(1.5); if ('voice' in x) { expect(x.midi).toBeGreaterThanOrEqual(24); expect(x.midi).toBeLessThanOrEqual(108); expect(x.dur).toBeGreaterThan(0); } }
      }
    }));
  });
});

/** The mode with a hand-turned clock and stand-ins for sky and sound. */
function rig() {
  let t = 100; let sparks = 0;
  const host = { halfW: 50, topY: 50, density: 1, emit: () => { sparks++; }, flash: vi.fn(), smoke: () => {}, shake: () => {}, glitch: () => {} };
  const fx = new Fx(host, new Scheduler(), { launch: () => {}, boom: () => {}, signature: () => {} }, createRng(1), () => {});
  const world = { alive: 0, setNight: vi.fn(), toWorld: (x: number, y: number) => ({ x: x / 10, y: 60 - y / 10, z: -30 }) };
  const audio = { beatClock: undefined, note: vi.fn(), drum: vi.fn(), startMusic: vi.fn(() => 0.12), stopMusic: vi.fn(), wavOf: vi.fn() };
  const o = new SkyOrchestra({ fx } as unknown as Director, world as unknown as World, audio as unknown as AudioEngine, { now: () => t, floor: () => 600 });
  const run = (secs: number): void => { for (let k = 0; k < Math.round(secs * 60); k++) { t += 1 / 60; o.tick(); } };
  return { o, audio, world, host, run, sparks: () => sparks };
}

describe('the mode', () => {
  beforeEach(() => localStorage.clear());
  it('darkens the sky, starts the bed, and a tap sounds and shows at once', () => {
    const r = rig();
    expect(r.world.setNight).toHaveBeenCalledWith(0.6); expect(r.audio.startMusic).toHaveBeenCalledWith('orchestra');
    r.run(1); r.o.down(1, 100, 200); r.o.up(1); r.run(0.2);
    expect(r.audio.note).toHaveBeenCalledTimes(1); expect(r.sparks()).toBeGreaterThan(30); expect(r.sparks()).toBeLessThan(200);
  });
  it('records, then plays the loop on time, again and again', () => {
    const r = rig(); r.o.setQuant(2); r.run(0.12);
    r.o.record(); r.o.down(1, 100, 200); r.o.up(1); r.run(1); r.o.record();
    expect(r.o.state).toBe('looping'); expect(r.o.loop.bars).toBe(1);
    r.audio.note.mockClear(); r.run(10);
    // A bar of 16ths at 96 bpm lasts 2.5 s.
    expect(r.audio.note.mock.calls.length).toBe(4);
    for (const [c] of r.audio.note.mock.calls) expect(c.at).toBeLessThanOrEqual(0.2);
  });
  it('lets five fingers play and no more, and a still finger grows a chord', () => {
    const r = rig();
    for (let id = 0; id < 9; id++) r.o.down(id, 50 + id * 30, 200);
    expect(r.audio.note.mock.calls.length + 0).toBeLessThanOrEqual(5);
    for (let id = 1; id < 9; id++) r.o.up(id, true);
    r.o.record(); r.audio.note.mockClear(); r.run(1.5); r.o.up(0);
    expect(r.audio.note.mock.calls.length).toBeGreaterThanOrEqual(3);
    expect(r.o.loop.take!.some((n) => n.chord && n.len >= 4)).toBe(true);
  });
  it('a drag plays a run of different notes', () => {
    const r = rig(); r.o.down(1, 100, 500);
    for (let k = 1; k <= 20; k++) { r.run(0.05); r.o.move(1, 100 + k * 20, 500 - k * 20); }
    r.o.up(1); r.run(0.5);
    expect(new Set(r.audio.note.mock.calls.map(([c]) => c.midi)).size).toBeGreaterThan(5);
  });
  it('a minor scale turns the bed off; going back turns it on', () => {
    const r = rig(); r.o.setScale(2); expect(r.audio.stopMusic).toHaveBeenCalled(); expect(r.o.bedFits).toBe(false);
    r.audio.startMusic.mockClear(); r.o.setScale(0); expect(r.audio.startMusic).toHaveBeenCalledWith('orchestra');
    r.o.setTempo(500); expect(r.o.tempo).toBe(140); expect(r.o.bedFits).toBe(false);
  });
  it('keys play, choose, record and undo; Escape is not taken', () => {
    const r = rig(); const key = (k: string, more: KeyboardEventInit = {}): boolean => r.o.key(new KeyboardEvent('keydown', { key: k, ...more }));
    expect(key('a')).toBe(true); expect(r.audio.note).toHaveBeenCalled();
    expect(key('6')).toBe(true); expect(r.o.instrument).toBe(5);
    expect(key(' ')).toBe(true); expect(r.o.state).toBe('armed');
    expect(key('z')).toBe(true); expect(r.o.state).toBe('empty');
    expect(key('Escape')).toBe(false); expect(key('a', { ctrlKey: true })).toBe(false);
    r.o.setChromatic(true); r.audio.note.mockClear(); key('w');
    expect(r.audio.note.mock.calls[0]![0].midi % 12).toBe(3); // D#
  });
  it('saves, loads and refuses a bad code', () => {
    const r = rig(); expect(r.o.save()).toBe(false);
    r.o.record(); r.o.strike(2); r.run(1); r.o.record();
    expect(r.o.save()).toBe(true); const code = r.o.saved()[0]!;
    r.o.clear(); expect(r.o.load('garbage')).toBe(false); expect(r.o.loop.layers.length).toBe(0);
    expect(r.o.load(code)).toBe(true); expect(r.o.state).toBe('looping');
  });
  it('a loaded song starts on a bar of the running bed, without restarting it', () => {
    const r = rig(); r.run(1.3); r.audio.startMusic.mockClear();
    expect(r.o.load(encodeSong({ scale: 0, tempo: 96, bars: 1, layers: [[note(0)]] }))).toBe(true);
    expect(r.audio.startMusic).not.toHaveBeenCalled();
    r.audio.note.mockClear(); r.run(1); expect(r.audio.note).not.toHaveBeenCalled();
    r.run(0.5); expect(r.audio.note).toHaveBeenCalledTimes(1);
  });
  it('thins the fireworks when the sky is full', () => {
    const r = rig(); r.o.strike(3); r.run(0.3); const full = r.sparks();
    r.world.alive = 3000; r.o.strike(3); r.run(0.3);
    expect(r.sparks() - full).toBeLessThan(full / 2);
  });
  it('leaving stops everything', () => {
    const r = rig(); r.o.record(); r.o.strike(1); r.run(1); r.o.record(); r.o.down(1, 100, 100);
    r.o.dispose(); r.audio.note.mockClear(); const n = r.sparks(); r.run(6);
    expect(r.audio.note).not.toHaveBeenCalled(); expect(r.sparks()).toBe(n);
    expect(r.audio.stopMusic).toHaveBeenCalled(); expect(r.world.setNight).toHaveBeenLastCalledWith(1);
  });
});
