export interface Achievement { id: string; name: string; how: { en: string; fil: string; ceb: string } }

export const ACHIEVEMENTS: readonly Achievement[] = [
  { id: 'first', name: 'First Sindi', how: { en: 'Launch your first firework', fil: 'Magsindi ng unang paputok', ceb: 'Sindihi ang unang pabuto' } },
  { id: 'marites', name: 'Certified Marites', how: { en: 'Spread Marites Overload 3 times', fil: 'Ikalat ang Marites Overload nang 3 beses', ceb: 'Ikatag ang Marites Overload og 3 ka beses' } },
  { id: 'bisaya', name: 'Bisaya Pride', how: { en: 'Launch Super Bisaya 9000 while playing in Bisaya', fil: 'Paputukin ang Super Bisaya 9000 habang naka-Bisaya', ceb: 'Pabuthi ang Super Bisaya 9000 samtang Binisaya ang dula' } },
  { id: 'token', name: 'Token Survivor', how: { en: 'Witness Claude Opus 9000', fil: 'Masaksihan ang Claude Opus 9000', ceb: 'Makita ang Claude Opus 9000' } },
  { id: 'friday', name: 'Friday Deployer', how: { en: 'Deploy on Friday. On purpose.', fil: 'Mag-deploy ng Friday. Sinadya.', ceb: 'Pag-deploy og Biyernes. Gituyo.' } },
  { id: 'git', name: 'Git Warrior', how: { en: 'Launch both git fireworks', fil: 'Paputukin ang dalawang git fireworks', ceb: 'Pabuthi ang duha ka git fireworks' } },
  { id: 'cebu', name: 'Cebu Legend', how: { en: 'Launch every Alamat firework', fil: 'Paputukin lahat ng Alamat', ceb: 'Pabuthi ang tanang Alamat' } },
  { id: 'finale', name: 'Grand Finale Master', how: { en: 'Watch the Grand Finale to the last spark', fil: 'Tapusin ang Grand Finale hanggang huling kislap', ceb: 'Humana ang Grand Finale hangtod sa kataposang aligato' } },
  { id: 'artist', name: 'Fireworks Artist', how: { en: 'Save a firework of your own', fil: 'Mag-save ng sariling paputok', ceb: 'Pag-save og kaugalingong pabuto' } },
  { id: 'world', name: 'World Tourist', how: { en: 'See every Mundo firework. No visa needed.', fil: 'Makita lahat ng Mundo. Hindi kailangan ng visa.', ceb: 'Makita ang tanang Mundo. Dili kinahanglan og visa.' } },
  { id: 'passport', name: 'OFW: Overseas Fireworks Watcher', how: { en: 'Fill the passport: watch all 16 performances to the end', fil: 'Punuin ang pasaporte: tapusin ang 16 na palabas', ceb: 'Pun-a ang pasaporte: humana ang 16 ka pasundayag' } },
  { id: 'onesky', name: 'One Sky, One World', how: { en: 'Watch One Sky, One World to the last lantern', fil: 'Tapusin ang One Sky, One World hanggang huling parol', ceb: 'Humana ang One Sky, One World hangtod sa kataposang parol' } },
  { id: 'secret', name: 'Tsismoso', how: { en: 'Find a secret firework', fil: 'Makahanap ng lihim na paputok', ceb: 'Makakita og tinago nga pabuto' } },
  { id: 'ny', name: 'New Year 2027', how: { en: 'Finish a countdown', fil: 'Tapusin ang countdown', ceb: 'Humana ang countdown' } },
];

/** Which achievements the current history has earned. `counts` holds launches this session. */
export function earned(ctx: { counts: Record<string, number>; seen: readonly string[]; lang: string; legends: readonly string[]; secrets: readonly string[]; world: readonly string[] }): string[] {
  const has = (id: string): boolean => ctx.seen.includes(id);
  const out: string[] = [];
  if (ctx.seen.length) out.push('first');
  if ((ctx.counts.marites ?? 0) >= 3) out.push('marites');
  if (ctx.lang === 'ceb' && (ctx.counts.bisaya ?? 0) > 0) out.push('bisaya');
  if (has('opus')) out.push('token');
  if (has('friday')) out.push('friday');
  if (has('gitpush') && has('merge')) out.push('git');
  if (ctx.legends.every(has)) out.push('cebu');
  if (ctx.world.every(has)) out.push('world');
  if (ctx.secrets.some(has)) out.push('secret');
  return out;
}
