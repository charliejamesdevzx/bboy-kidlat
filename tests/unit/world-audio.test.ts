import { describe, expect, it } from 'vitest';
import type { Group, NoiseOpts, ToneOpts } from '../../src/audio/synth';
import { WORLD_SIGNATURES } from '../../src/audio/world-signatures';
import { WORLD_TRACKS } from '../../src/audio/world-tracks';
import { SCORES, hitBar, type ShowId } from '../../src/world/score';

interface Event {
  step: number;
  t: number;
  end: number;
  gain: number;
  sources: number;
}

/** A Group that records what would be scheduled and rejects bad numbers. */
function recorder() {
  const events: Event[] = [];
  let step = 0;
  const check = (values: Record<string, number | undefined>): void => {
    for (const [name, v] of Object.entries(values)) {
      if (v !== undefined && !(Number.isFinite(v) && v > 0)) throw new Error(`${name} = ${v} at step ${step}`);
    }
  };
  const push = (o: ToneOpts | NoiseOpts, sources: number): void => {
    if (!(Number.isFinite(o.t) && o.t >= 0)) throw new Error(`t = ${o.t}`);
    check({ dur: o.dur, gain: o.gain, chop: o.chop, attack: o.attack, release: o.release, freqF: o.filter?.freq, toF: o.filter?.to, q: o.filter?.q });
    events.push({ step, t: o.t, end: o.t + o.dur, gain: o.gain, sources: sources + (o.chop ? 1 : 0) });
  };
  const fake = {
    tone(o: ToneOpts) {
      check({ freq: o.freq, to: o.to, vibRate: o.vibrato?.rate, vibDepth: o.vibrato?.depth });
      push(o, o.vibrato ? 2 : 1);
    },
    noise(o: NoiseOpts) {
      push(o, 1);
    },
    bell(t: number, freq: number, dur: number, gain: number) {
      this.tone({ t, freq, dur, gain });
      this.tone({ t, freq: freq * 2.76, dur: dur * 0.45, gain: gain * 0.35 });
      this.tone({ t, freq: freq * 5.4, dur: dur * 0.18, gain: gain * 0.14 });
    },
  };
  return { g: fake as unknown as Group, events, at: (s: number) => void (step = s) };
}

const ids = Object.keys(SCORES) as ShowId[];
const sum = (list: number[]): number => list.reduce((a, b) => a + b, 0);

function render(id: ShowId): Event[] {
  const track = WORLD_TRACKS[id];
  const sd = 15 / track.bpm;
  const rec = recorder();
  for (let step = 0; step < track.steps!; step++) {
    rec.at(step);
    track.play(rec.g, step, step * sd, sd);
  }
  return rec.events;
}

describe('world tracks', () => {
  it('has one per show', () => {
    expect(Object.keys(WORLD_TRACKS).sort()).toEqual([...ids].sort());
  });

  it.each(ids)('%s follows its score', (id) => {
    const { bpm, bars, arc } = SCORES[id];
    expect(WORLD_TRACKS[id].bpm).toBe(bpm);
    expect(WORLD_TRACKS[id].steps).toBe(bars * 16);
    const events = render(id);
    const starts = (step: number): Event[] => events.filter((e) => e.step === step);
    const end = hitBar(id) * 16;

    arc.forEach((energy, bar) => {
      if (energy >= 0.6) expect(starts(bar * 16).length, `downbeat ${bar}`).toBeGreaterThan(0);
    });
    expect(starts(end).length).toBeGreaterThan(5);
    expect(Math.max(...starts(end).map((e) => e.gain))).toBeGreaterThanOrEqual(0.5);

    // After the last hit: only a few soft ring-out notes.
    const tail = events.filter((e) => e.step > end && e.step < end + (SCORES[id].coda > 2 ? 16 : 32));
    expect(tail.length).toBeLessThanOrEqual(6);
    for (const e of tail) expect(e.gain).toBeLessThanOrEqual(0.03);

    const perBar = Array.from({ length: hitBar(id) }, (_, bar) => sum(events.filter((e) => Math.floor(e.step / 16) === bar).map((e) => e.gain)));
    const playing = arc.slice(0, hitBar(id));
    const loud = perBar[playing.indexOf(Math.max(...playing))]!;
    playing.forEach((energy, bar) => {
      // Risers into a big bar are excluded from "quiet" by the margin.
      if (energy <= 0.25) expect(perBar[bar]!, `quiet bar ${bar}`).toBeLessThan(loud * 0.3);
    });
    expect(Math.min(...perBar)).toBeLessThan(loud * 0.3);

    let perStep = 0;
    let sounding = 0;
    for (let step = 0; step < bars * 16; step++) {
      const now = starts(step);
      if (now.length === 0) continue;
      perStep = Math.max(perStep, sum(now.map((e) => e.sources)));
      const t = step * (15 / bpm) + 0.001;
      sounding = Math.max(sounding, sum(events.filter((e) => e.step <= step && e.end > t).map((e) => e.sources)));
    }
    expect(perStep, 'sources on one step').toBeLessThanOrEqual(14);
    expect(sounding, 'sources at once').toBeLessThanOrEqual(60);
  });
});

describe('world signatures', () => {
  const expected = ['singapore', 'seoul', 'rio', 'montreal', 'liuyang', 'rhine', 'taipei', 'cebu', 'hanabisugbo', 'skyline', 'harbour', 'eternal', 'fiesta', 'aurorahanabi', 'alliance', 'dragonkidlat', 'singularity'];

  it('has all 17', () => {
    expect(Object.keys(WORLD_SIGNATURES).sort()).toEqual([...expected].sort());
  });

  it.each(expected)('%s plays a short sting', (id) => {
    const rec = recorder();
    WORLD_SIGNATURES[id]!(rec.g, 1);
    expect(rec.events.length).toBeGreaterThan(0);
    const length = Math.max(...rec.events.map((e) => e.end)) - 1;
    expect(length).toBeGreaterThanOrEqual(1);
    expect(length).toBeLessThanOrEqual(2.5);
  });
});
