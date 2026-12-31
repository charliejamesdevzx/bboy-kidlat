import type { PatternName } from './patterns';

export type Group = 'legend' | 'pinoy' | 'dev' | 'world' | 'secret';
export type Rarity = 'alamat' | 'bigatin' | 'pangmasa' | 'lihim';

export interface FireworkMeta {
  id: string;
  name: string;
  /** Short label for the sachet. */
  short: string;
  group: Group;
  rarity: Rarity;
  colors: [string, string];
  thumb: PatternName;
  /** The joke. Kept in the language it is funniest in. */
  line: string;
  /** Seconds from burst until the show is over: used for auto-fire spacing. */
  secs: number;
}

const f = (id: string, name: string, short: string, group: Group, rarity: Rarity, colors: [string, string], thumb: PatternName, line: string, secs = 4): FireworkMeta =>
  ({ id, name, short, group, rarity, colors, thumb, line, secs });

export const FIREWORKS: readonly FireworkMeta[] = [
  f('kidlat', 'BBOY KIDLAT 2027', 'BBOY Kidlat', 'legend', 'alamat', ['#2f7bff', '#ffd23c'], 'star', 'Hindi lang paputok. Pati langit, magre-restart.', 5),
  f('opus', 'Claude Opus 9000 — Token Limit Destroyer', 'Opus 9000', 'legend', 'alamat', ['#a05bff', '#ffc23c'], 'sun', 'Isang tanong lang daw. Ayun, ubos ang token.', 7),
  f('bisaya', 'Super Bisaya 9000', 'Super Bisaya', 'legend', 'alamat', ['#ff4d2e', '#39e07a'], 'chrysanthemum', 'Kusog kaayo, bai! Dungog hangtod Bohol.', 5),
  f('dragon', 'Cebu Dragon', 'Cebu Dragon', 'legend', 'alamat', ['#ffb02e', '#ff3b30'], 'spiral', 'Taga-Carbon Market. Pinalaki sa puso at lechon.', 8),
  f('pambansang', 'Pambansang Finale', 'Pambansa', 'legend', 'alamat', ['#1f5bff', '#ff2e3e'], 'sun', 'Tatlong bituin, isang araw, sandaang milyong ingay.', 6),
  f('sonnet', 'Sonnet Turbo 5.6', 'Sonnet Turbo', 'legend', 'alamat', ['#ff9a4d', '#5bd1ff'], 'ring', 'Labing-apat na putok, bago ka pa makakurap.', 4),
  f('breaker', '2027 World Breaker', 'World Breaker', 'legend', 'alamat', ['#ffd23c', '#ff5bd0'], 'galaxy', 'Paalam, 2026. Walang samaan ng loob.', 12),

  f('marites', 'Marites Overload', 'Marites', 'pinoy', 'bigatin', ['#ff5bd0', '#ffd23c'], 'crossette', 'Isang sindi, buong barangay nakakaalam.', 6),
  f('sahod', 'Sahod Gone in 60 Seconds', 'Sahod', 'pinoy', 'bigatin', ['#39e07a', '#ffd23c'], 'willow', 'Kakapasok lang, ubos na agad.', 6),
  f('tita', "Tita's Interrogation", 'Si Tita', 'pinoy', 'bigatin', ['#c77dff', '#ff8fc7'], 'spiral', 'May jowa ka na ba?', 6),
  f('lechon', 'Lechon Supreme', 'Lechon', 'pinoy', 'bigatin', ['#ff7a1a', '#ffd23c'], 'chrysanthemum', 'Cebu lechon. Hindi kailangan ng sarsa.', 6),
  f('utang', 'Utang Mo Bayaran Mo', 'Utang Mo', 'pinoy', 'bigatin', ['#ff3b30', '#39e07a'], 'saturn', 'Seen 8:42 PM.', 6),
  f('judgemental', 'Bawal Ang Judgemental', 'Bawal Judge', 'pinoy', 'pangmasa', ['#ff3b30', '#5b8bff'], 'rose', 'Kahit anong kulay, kahit anong hugis. Tanggap ka dito.', 4),
  f('balikbayan', 'Balikbayan Express', 'Balikbayan', 'pinoy', 'bigatin', ['#5bd1ff', '#d9a066'], 'palm', 'May corned beef. May tsokolate. May tsinelas na isa lang.', 6),
  f('sanaall', 'Sana All Deluxe', 'Sana All', 'pinoy', 'pangmasa', ['#ff4d7a', '#ffd23c'], 'heart', 'May ka-New Year’s kiss. Sana all.', 5),
  f('chairman', 'Barangay Chairman Ultimate', 'Si Kapitan', 'pinoy', 'bigatin', ['#ffd23c', '#2f7bff'], 'palm', 'Project of: Kapitan. (May mukha niya ang tarpaulin.)', 6),

  f('gitpush', 'Git Push --Force', 'Push --Force', 'dev', 'bigatin', ['#ff5a36', '#ff9a4d'], 'pixel', 'Kaninong commits ’yun? Wala na. Kasama na sa usok.', 5),
  f('friday', 'Deploy on Friday', 'Friday Deploy', 'dev', 'bigatin', ['#39e07a', '#ff3b30'], 'chrysanthemum', '4:59 PM. Friday. “Maliit na change lang ’to.”', 7),
  f('works', 'Works on My Machine', 'Works on Mine', 'dev', 'bigatin', ['#5bd1ff', '#ffffff'], 'ring', '99%... 99%... 99%...', 7),
  f('merge', 'Merge Conflict', 'Merge Conflict', 'dev', 'pangmasa', ['#39e07a', '#ff5bd0'], 'saturn', 'Accept both changes. Bahala na si Batman.', 6),
  f('notfound', '404 Firework Not Found', '404', 'dev', 'pangmasa', ['#ff3b30', '#ffffff'], 'pixel', 'Nandito lang ’yun kanina, promise.', 5),
  f('bug', 'Production Bug', 'Prod Bug', 'dev', 'pangmasa', ['#7dff5b', '#ffb02e'], 'butterfly', 'Hindi ’yan bug. Feature ’yan.', 6),
  f('npm', 'npm Install Everything', 'npm install', 'dev', 'pangmasa', ['#ff3b30', '#ff9a9a'], 'palm', 'added 1,847 packages para sa isang button.', 5),
  f('vibe', 'Vibe Coding Overdrive', 'Vibe Coding', 'dev', 'pangmasa', ['#ff2bd6', '#2bffea'], 'rose', 'Hindi ko alam paano gumana. Huwag mong galawin.', 6),
  f('overflow', 'Stack Overflow Supreme', 'Stack Overflow', 'dev', 'pangmasa', ['#ff8c2e', '#ffd9b0'], 'willow', 'Closed as duplicate of another firework.', 6),

  // Mundo: tributes to famous displays.
  f('hanabi', 'Hanabi Senpai (Tokyo, Japan)', 'Hanabi Senpai', 'world', 'bigatin', ['#ffc23c', '#ff5b7a'], 'chrysanthemum', 'Perpektong bilog. Pati usok, nakapila.', 8),
  f('nagaoka', 'Phoenix ng Nagaoka (Niigata, Japan)', 'Nagaoka Phoenix', 'world', 'bigatin', ['#ff8c2e', '#ffd23c'], 'willow', 'Dalawang kilometrong ginto. Bumabangon kahit Lunes.', 9),
  f('sydney', 'Sydney Harbour, Mate!', 'Sydney, Mate!', 'world', 'bigatin', ['#5bd1ff', '#ff5bd0'], 'palm', 'Nauna na naman silang mag-New Year. Sana all.', 7),
  f('hongkong', 'Hong Kong Swerte 8', 'HK Swerte 8', 'world', 'bigatin', ['#ff3b30', '#39e07a'], 'saturn', 'May laser, may tore, may pasalubong.', 7),
  f('dubai', 'Dubai Overtime', 'Dubai Overtime', 'world', 'bigatin', ['#ffd23c', '#9fd8ff'], 'star', 'Burj Khalifa. Kalahati ng nanonood, kabayan.', 7),
  f('paris', 'Paris, Je T’aime Kita', 'Paris T’aime', 'world', 'bigatin', ['#5b8bff', '#ff4d5e'], 'heart', 'Eiffel Tower. Kamukha ng cell site sa amin.', 7),
  f('london', 'London Eye Bag', 'London Eye Bag', 'world', 'bigatin', ['#6f7bff', '#ff5bd0'], 'ring', 'Umiikot buong gabi. Parang ikaw, hindi makatulog.', 7),
  f('newyork', 'Happy New York', 'Happy New York', 'world', 'bigatin', ['#ff4d4d', '#8fb4ff'], 'crossette', 'Isang bola, isang milyong tao, walang CR.', 7),

  f('hello', 'Hello World 2027', 'Hello World', 'secret', 'lihim', ['#39e07a', '#ffffff'], 'pixel', 'Dito nagsimula ang lahat.', 5),
  f('konami', 'Konami Celebration', 'Konami', 'secret', 'lihim', ['#ff5bd0', '#ffd23c'], 'star', '+30 lives. Isa lang ang kailangan mo bukas.', 5),
  f('secret', 'BBOY Secret Protocol', 'BBOY Protocol', 'secret', 'lihim', ['#2f7bff', '#ffffff'], 'spiral', 'Freeze. Windmill. Ship it.', 6),
  f('rice', 'Unlimited Rice', 'Unli Rice', 'secret', 'lihim', ['#ffffff', '#ffe9b0'], 'willow', 'Kuya, extra rice pa po. Pang-lima na.', 6),
  f('commit', 'One More Commit', 'One More Commit', 'secret', 'lihim', ['#39d353', '#0e6b32'], 'pixel', '“Last na ’to, promise.” — 3:47 AM', 6),
  f('continue', 'Claude Please Continue', 'Pls Continue', 'secret', 'lihim', ['#ff9a4d', '#fff3cf'], 'sun', 'Naputol sa gitna ng', 7),
];

export const byId = (id: string): FireworkMeta | undefined => FIREWORKS.find((w) => w.id === id);
export const PUBLIC_FIREWORKS = FIREWORKS.filter((w) => w.group !== 'secret');
export const SECRETS = FIREWORKS.filter((w) => w.group === 'secret');
