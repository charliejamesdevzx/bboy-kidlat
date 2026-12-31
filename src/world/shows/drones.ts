import type { RGB } from '../../engine/particle';
import { v3 } from '../../fireworks/fx';
import { C, mix, scale } from '../../fireworks/palette';
import { DroneSwarm, type Figure, type SwarmView } from '../../scene/swarm';
import { dot, weep, type Show } from '../show';

export { formationNames } from '../formations';

/** Bars the lights take to change drawing; every change ends on a downbeat. */
const CHANGE = 0.85;
const LOW = 15;

/**
 * DRONE SYMPHONY. The lights are the performers: fireworks only mark the edges, low on the water or
 * out in the corners, and never cross a drawing.
 */
export function drones(s: Show): void {
  const { fx, world } = s; const narrow = s.W < 40;
  const webgl = !!world.setSwarm;
  // Without WebGL the same lights are painted as sparks, far fewer of them.
  const count = !webgl ? Math.round(160 + 140 * world.density) : world.density < 0.45 ? 300 : narrow ? 420 : world.density < 0.9 ? 560 : 700;
  const swarm = new DroneSwarm(count);
  const form = (bar: number, figure: Figure, bars = CHANGE): void => s.at(bar - bars, () => swarm.form(figure, bars * s.bar));

  s.at(0, () => { world.setNight(0.3); world.setSwarm?.(swarm); swarm.form('carpet'); });
  if (!webgl) {
    const view = (): SwarmView => ({ halfW: world.halfW, topY: world.topY, dpr: 1, reduceMotion: false });
    s.motion(0, s.bars, () => {
      swarm.update(1 / 20, view());
      const p = swarm.points();
      for (let i = 0; i < count; i++) { const c = swarm.colour(i); if (c[0] + c[1] + c[2] > 0.04) fx.host.emit(p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!, 0, 0, 0, { life: 0.08, size: 0.5, a: c, drag: 1 }); }
    }, 20);
  }

  form(2, 'parol', 1.6); form(4, 'butterfly'); form(6, 'whale'); form(8, 'jeepney'); form(10, 'heart'); form(12, 'globe');
  form(14, 'phoenix'); form(16, 'dragon'); form(18, 'sun'); form(20, 'kidlat'); form(22, 'year');
  s.at(23.3, () => { swarm.form('carpet', 0.75 * s.bar); });
  s.at(23.7, () => swarm.fade(0.5 * s.bar));
  s.at(s.bars + 0.22, () => world.setSwarm?.(null));

  /* ---------- the accents ---------- */
  /** Fans from both ends of the water, too short to reach the drawing. */
  const banks = (bar: number, col: RGB, col2: RGB = C.ember, at = 0.9, power = LOW): void => s.at(bar, () => { for (const q of [-1, 1]) s.fan(v3(s.x(q * at), 0.6), { n: 5, spread: 0.8, lean: q * 0.12, power, col, col2, life: 1.5, size: 0.34 }); });
  /** Small flowers far out in the top corners, only where a wide sky leaves room. */
  const corners = (bar: number, a: RGB, b: RGB, ny = 0.86, r = 9): void => {
    if (narrow) return;
    for (const q of [-1, 1]) s.shell(bar + (q > 0 ? 0.25 : 0), q * 0.93, ny, scale(a, 0.8), (p) => s.flower(p, [{ r, n: 56, a, b, look: 'dot', o: { life: 1.6, size: 0.4 } }]), { boom: 'soft', size: 0.45, smoke: 0 });
  };

  s.cam(0, { y: 10, z: 76, ly: 19 }, 0.1); s.cam(0.4, { y: 7, z: 72, ly: 24 }, 1.8);
  s.say(0.2, 'Drone Symphony. Tingala, Cebu!');
  banks(2, C.gold, C.ember); s.say(2.05, 'Parol muna. Pasko pa sa Pinas hanggang Enero.');
  s.cam(3.2, { x: -4, y: 7, z: 73, ly: 25 }, 2);
  banks(4, C.turq, C.violet); corners(4.1, C.violet, C.ice); s.say(4.05, 'Alibangbang. Hinay-hinay ang pakpak.');
  s.cam(5.4, { x: 4, y: 6, z: 74, ly: 25 }, 2);
  for (const b of [6, 7]) banks(b, C.ice, C.blue, 0.94); corners(6.5, C.ice, C.blue, 0.9); s.say(6.05, 'Balyena sa langit. Ayaw siya’g sabada.');
  s.cam(7.2, { x: -3, y: 7, z: 72, ly: 24 }, 1.5);
  for (const b of [8, 8.5, 9, 9.5]) banks(b, b % 1 ? C.red : C.gold, C.amber, 0.96, 11);
  s.say(8.05, 'Byahe na! Libre pamasahe sa jeep na ’to.');
  s.cam(9.3, { x: 0, y: 7, z: 70, ly: 25 }, 1.5);
  s.say(10.05, 'Kalma. Para sa imong gimingaw.'); s.glow(10, { neon: 0.3, windows: 0.5 });
  s.cam(11.3, { y: 7, z: 75, ly: 25 }, 1.5);
  corners(12.1, C.ice, C.turq, 0.82, 8); s.say(12.05, 'One World. Naa ta diha, kanang bulawan.');
  s.cam(13.2, { x: 3, y: 6, z: 74, ly: 26 }, 1.5);
  banks(14, C.amber, C.red, 0.94, 18); corners(14.6, C.gold, C.red); s.at(14, () => world.setParty(0.3)); s.say(14.05, 'Phoenix! Bangon, bag-ong tuig na.');
  s.wave(14.8, 0.6, 4, 0, { n: 3, spread: 0.3, power: 11, col: C.amber, col2: C.red, life: 1.2, quiet: true });
  s.cam(15.3, { x: -5, y: 7, z: 76, ly: 25 }, 1.5);
  banks(16, C.red, C.ember, 0.94); corners(16.2, C.red, C.gold, 0.92); corners(17, C.gold, C.amber, 0.66); s.say(16.05, 'Dragon! Swerte pasulod, ayaw isira ang pultahan.');
  s.cam(17.2, { x: 0, y: 7, z: 74, ly: 25 }, 1.4);
  s.pulse(18, 22, 0.45, 1); s.glow(18, { neon: 0.8, windows: 0.9 });
  for (const b of [18, 19]) banks(b, C.gold, C.amber, 0.92, 17); corners(18.5, C.gold, C.champagne, 0.9, 10); s.say(18.05, 'Araw ug tulo ka bituon. Pilipinas!');
  s.wave(20, 0.7, 6, 0, { n: 3, spread: 0.35, power: 10, col: C.gold, col2: C.red, life: 1.2, quiet: true });
  s.wave(21, 0.9, 8, 1, { n: 3, spread: 0.3, power: 13, col: C.champagne, col2: C.gold, life: 1.3, quiet: true });
  s.cam(19.3, { y: 7, z: 76, ly: 25 }, 1.5); s.say(20.05, 'BBOY KIDLAT!'); s.at(20, () => fx.audio.signature('lightning', 0));

  // Midnight: the year in lights, gold falling on either side of it and the whole shore saluting.
  s.at(22, () => {
    world.setParty(0.8);
    fx.boom(v3(0, s.y(1.05)), 'heavy', 2, mix(C.gold, C.champagne, 0.4), 0);
    for (const q of [-1, 1]) {
      const p = s.p(q * (narrow ? 0.9 : 0.93), narrow ? 1.08 : 0.92);
      fx.burst(p, 'chrysanthemum', narrow ? 9 : 16, narrow ? 60 : 110, weep(C.kin, { life: 3.4, trail: 1.3 }));
      if (!narrow) fx.burst(p, 'ring', 8, 40, dot(C.white, C.gold, { life: 1.4 }));
    }
  });
  s.row(22, narrow ? 5 : 11, { n: 5, spread: 0.75, leanOut: 0.2, col: C.gold, col2: C.amber, power: 14, life: 1.6 });
  banks(22.5, C.champagne, C.gold, 0.96, 20); corners(22.5, C.gold, C.rose, 0.6, 11);
  s.cam(22, { y: 8, z: 80, ly: 25 }, 1);
  s.say(22.05, '2027! Bag-ong tuig, bag-ong paglaum.');
}
