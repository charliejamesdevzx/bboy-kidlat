import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AlbumPlayer, Queue, prefs, type Deck } from '../../src/modes/album';

/** Deterministic "random". */
const seeded = (seed = 1) => () => ((seed = (seed * 48271) % 2147483647) / 2147483647);

describe('Queue', () => {
  it('walks the album and stops at the end unless told to wrap', () => {
    const q = new Queue(3);
    expect([q.current, q.next(false), q.next(false), q.next(false)]).toEqual([0, 1, 2, null]);
    expect(q.current).toBe(2);
    expect(q.next(true)).toBe(0);
    expect(q.prev()).toBe(2);
  });

  it('shuffle plays every track once before any repeats, round after round', () => {
    const q = new Queue(20, seeded(7));
    q.select(4); q.setShuffle(true);
    expect(q.current).toBe(4);
    for (let round = 0; round < 3; round++) {
      const heard = [q.current];
      for (let i = 1; i < 20; i++) heard.push(q.next(true)!);
      expect(new Set(heard).size).toBe(20);
      const last = heard[19];
      expect(q.next(true)).not.toBe(last);
    }
  });

  it('choosing a track by hand keeps the unheard ones for later in the round', () => {
    const q = new Queue(8, seeded(3));
    q.setShuffle(true);
    const heard = [q.current, q.next(false)!];
    const pick = [0, 1, 2, 3, 4, 5, 6, 7].find((i) => !heard.includes(i))!;
    q.select(pick); heard.push(pick);
    let n: number | null;
    while ((n = q.next(false)) !== null) heard.push(n);
    expect(new Set(heard).size).toBe(8);
    expect(heard).toHaveLength(8);
  });

  it('turning shuffle off carries on from the same track in album order', () => {
    const q = new Queue(10, seeded(5));
    q.setShuffle(true); q.next(false);
    const at = q.current;
    q.setShuffle(false);
    expect(q.current).toBe(at);
    expect(q.next(true)).toBe((at + 1) % 10);
  });

  it('ignores a track that is not there', () => {
    const q = new Queue(3);
    q.select(9); q.select(-1);
    expect(q.current).toBe(0);
  });
});

class FakeDeck implements Deck {
  calls: string[] = [];
  time: number | null = 0;
  startMusic(id: string): number { this.calls.push(`start ${id}`); this.time = 0; return 0.1; }
  stopMusic(): void { this.calls.push('stop'); }
  songTime(): number | null { return this.time; }
  seekSong(s: number): void { this.calls.push(`seek ${s}`); this.time = s; }
  suspend(): void { this.calls.push('suspend'); this.time = null; }
  resume(): void { this.calls.push('resume'); }
  startAmbience(): void { this.calls.push('ambience on'); }
  stopAmbience(): void { this.calls.push('ambience off'); }
  closeSpectrum(): void { this.calls.push('untap'); }
}

const tracks = [{ id: 'a', secs: 30 }, { id: 'b', secs: 40 }, { id: 'c', secs: 50 }];

describe('AlbumPlayer', () => {
  let deck: FakeDeck;
  let p: AlbumPlayer;
  beforeEach(() => {
    vi.useFakeTimers();
    Object.assign(prefs, { repeat: 'off', shuffle: false, continuous: true });
    deck = new FakeDeck();
    p = new AlbumPlayer(deck, tracks, seeded());
  });
  afterEach(() => { p.dispose(); vi.useRealTimers(); });

  const finish = (): void => { deck.time = p.track.secs + 2; vi.advanceTimersByTime(200); };

  it('opens quiet, then plays, pauses and resumes without restarting the song', () => {
    expect(deck.calls).toEqual(['stop', 'ambience off']);
    p.toggle();
    expect(p.state).toBe('playing');
    deck.time = 12; vi.advanceTimersByTime(200);
    expect(p.pos).toBe(12);
    p.toggle();
    expect(p.state).toBe('paused');
    vi.advanceTimersByTime(5000);
    expect(p.pos).toBe(12);
    expect(vi.getTimerCount()).toBe(0);
    p.toggle();
    expect(p.state).toBe('playing');
    expect(deck.calls.filter((c) => c.startsWith('start'))).toEqual(['start a']);
  });

  it('moves on at the end of a track and stops after the last', () => {
    p.play(1); finish();
    expect(p.index).toBe(2);
    finish();
    expect([p.index, p.state, p.pos]).toEqual([2, 'stopped', 0]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('also moves on when the engine has already let the track go', () => {
    p.play(0); deck.time = 30.4; vi.advanceTimersByTime(200);
    deck.time = null; vi.advanceTimersByTime(200);
    expect(p.index).toBe(1);
  });

  it('a missing clock in mid-song (tab hidden) is not the end', () => {
    p.play(0); deck.time = 10; vi.advanceTimersByTime(200);
    deck.time = null; vi.advanceTimersByTime(60_000);
    expect([p.index, p.pos]).toEqual([0, 10]);
  });

  it('repeat one, repeat all and continuous off', () => {
    p.cycleRepeat(); p.cycleRepeat();
    p.play(1); finish();
    expect(p.index).toBe(1);
    p.cycleRepeat(); p.cycleRepeat();
    expect(p.queue.repeat).toBe('all');
    p.play(2); finish();
    expect([p.index, p.state]).toEqual([0, 'playing']);
    p.toggleContinuous(); finish();
    expect([p.index, p.state]).toEqual([0, 'stopped']);
  });

  it('previous restarts the song first, then goes back; next wraps', () => {
    p.play(1); deck.time = 20; vi.advanceTimersByTime(200);
    p.prev();
    expect(p.index).toBe(1);
    p.prev();
    expect(p.index).toBe(0);
    p.play(2); p.next();
    expect(p.index).toBe(0);
  });

  it('seeks within the song, also from paused and from stopped', () => {
    p.seek(15);
    expect([p.state, p.pos]).toEqual(['playing', 15]);
    p.toggle(); p.seek(999);
    expect([p.state, p.pos]).toEqual(['paused', 29.5]);
    p.seek(-4);
    expect(deck.calls.at(-1)).toBe('seek 0');
    p.seek(NaN);
    expect(p.pos).toBe(0);
  });

  it('keeps repeat and shuffle for the next visit', () => {
    p.cycleRepeat(); p.toggleShuffle(); p.dispose();
    const again = new AlbumPlayer(new FakeDeck(), tracks);
    expect([again.queue.repeat, again.queue.shuffle]).toEqual(['all', true]);
    again.dispose();
  });

  it('closing from paused silences the song, wakes the engine and leaves no timer', () => {
    p.play(0); p.toggle();
    deck.calls = [];
    p.dispose(); p.dispose(); p.toggle(); p.next();
    expect(deck.calls).toEqual(['stop', 'resume', 'untap', 'ambience on']);
    expect(vi.getTimerCount()).toBe(0);
  });
});
