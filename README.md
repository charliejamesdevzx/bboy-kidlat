# BBOY KIDLAT 2027: Ang Pambansang Paputok

**Hindi lang paputok. Pati langit, magre-restart.**

A virtual fireworks festival over a Cebu-inspired waterfront, in your browser. No smoke in your lungs, no missing fingers, no galit na kapitbahay.

**Play: https://paputok.bboy.agency/**

![BBOY KIDLAT 2027 fireworks over the night skyline](docs/screenshot.jpg)

Built by Charlie James Abejo (BBOY Agency) for the "Claude Pro Giveaway: Online Paputok Edition".

## How to play

Press **SINDIHAN NA!**, then:

| Do this | Para sa |
| --- | --- |
| Tap or click the sky | Launch where you tapped |
| Drag, then release | Aim: the shell launches from where you started and bursts where you let go |
| Hold | Sunod-sunod na putok |
| Pick a sachet in the tray | Choose a firework and launch it. "Bahala na" picks for you |
| Auto / Slow-mo | Hands-free show / savour it |

### Keyboard

| Key | Action |
| --- | --- |
| Space | Launch the selected firework |
| 1 to 9 | Select and launch one of the first nine |
| Left / Right arrow | Change the selected firework |
| F | Grand Finale |
| M | Mute or unmute |
| P | Pause or resume |
| S | Slow motion |
| Esc | Close a panel, skip the finale, leave Relax |

## Ang paninda

Thirty-three on the shelf, sold tingi.

### Alamat

| Paputok | Ang sabi |
| --- | --- |
| BBOY KIDLAT 2027 | Hindi lang paputok. Pati langit, magre-restart. |
| Claude Opus 9000 — Token Limit Destroyer | Isang tanong lang daw. Ayun, ubos ang token. |
| Super Bisaya 9000 | Kusog kaayo, bai! Dungog hangtod Bohol. |
| Cebu Dragon | Taga-Carbon Market. Pinalaki sa puso at lechon. |
| Pambansang Finale | Tatlong bituin, isang araw, sandaang milyong ingay. |
| Sonnet Turbo 5.6 | Labing-apat na putok, bago ka pa makakurap. |
| 2027 World Breaker | Paalam, 2026. Walang samaan ng loob. |

### Pinoy

| Paputok | Ang sabi |
| --- | --- |
| Marites Overload | Isang sindi, buong barangay nakakaalam. |
| Sahod Gone in 60 Seconds | Kakapasok lang, ubos na agad. |
| Tita's Interrogation | May jowa ka na ba? |
| Lechon Supreme | Cebu lechon. Hindi kailangan ng sarsa. |
| Utang Mo Bayaran Mo | Seen 8:42 PM. |
| Bawal Ang Judgemental | Kahit anong kulay, kahit anong hugis. Tanggap ka dito. |
| Balikbayan Express | May corned beef. May tsokolate. May tsinelas na isa lang. |
| Sana All Deluxe | May ka-New Year’s kiss. Sana all. |
| Barangay Chairman Ultimate | Project of: Kapitan. (May mukha niya ang tarpaulin.) |

### Dev

| Paputok | Ang sabi |
| --- | --- |
| Git Push --Force | Kaninong commits ’yun? Wala na. Kasama na sa usok. |
| Deploy on Friday | 4:59 PM. Friday. “Maliit na change lang ’to.” |
| Works on My Machine | 99%... 99%... 99%... |
| Merge Conflict | Accept both changes. Bahala na si Batman. |
| 404 Firework Not Found | Nandito lang ’yun kanina, promise. |
| Production Bug | Hindi ’yan bug. Feature ’yan. |
| npm Install Everything | added 1,847 packages para sa isang button. |
| Vibe Coding Overdrive | Hindi ko alam paano gumana. Huwag mong galawin. |
| Stack Overflow Supreme | Closed as duplicate of another firework. |

### Mundo

Tributes to the world's best-known displays, seen from Cebu.

| Paputok | Inspired by | Ang sabi |
| --- | --- | --- |
| Hanabi Senpai | Classic Japanese shells, Sumida River, Tokyo | Perpektong bilog. Pati usok, nakapila. |
| Phoenix ng Nagaoka | Nagaoka Festival, Niigata, Japan | Dalawang kilometrong ginto. Bumabangon kahit Lunes. |
| Sydney Harbour, Mate! | Sydney Harbour Bridge | Nauna na naman silang mag-New Year. Sana all. |
| Hong Kong Swerte 8 | Victoria Harbour | May laser, may tore, may pasalubong. |
| Dubai Overtime | Burj Khalifa | Burj Khalifa. Kalahati ng nanonood, kabayan. |
| Paris, Je T’aime Kita | Eiffel Tower, Bastille Day | Eiffel Tower. Kamukha ng cell site sa amin. |
| London Eye Bag | London Eye and Big Ben | Umiikot buong gabi. Parang ikaw, hindi makatulog. |
| Happy New York | Times Square ball drop | Isang bola, isang milyong tao, walang CR. |

And **six are lihim**. We are not telling. The moon knows one, and so does your keyboard.

## Modes

- **Grand Finale**: 45 seconds, sound on.
- **World Tour**: Japan, Sydney, Hong Kong, Dubai, Paris, London and New York back to back, then home to Cebu. About a minute.
- **Fireworks Lab**: design your own (colours, pattern, spark shape, density, trail, glow, duration, sound), save up to 12, share by link.
- **Show Composer**: arrange a 12-second show on a grid and share it.
- **Countdown**: time to 2027 in the Philippines and where you are, plus a ten-second countdown into the finale. If you are playing when Philippine midnight approaches, the sky takes over.
- **Send a greeting**: share a link, or download a greeting card made from your own sky.
- **Relax**: quiet fireworks, no buttons. Tap to return.
- **Photo** and **Achievements**: keep the evidence.

## Run it locally

You need a recent Node.js and npm.

```sh
git clone https://github.com/charliejamesdevzx/bboy-kidlat.git
cd bboy-kidlat
npm install
npm run dev
```

| Script | Does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Type check, then build into `dist/` |
| `npm run preview` | Serve the build on port 4173 |
| `npm run typecheck` | Type check only |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | Browser tests (Playwright) |
| `npm run lint` | ESLint |
| `npm run format` | Prettier, writes changes |

Add `?canvas2d` to the URL to try the fallback renderer.

## How it works

TypeScript, three.js and Vite. Particles are animated in shaders, sounds and music are synthesised with the Web Audio API, and the scenery is drawn in code. Without WebGL2 you get a lighter Canvas 2D version. After one visit it works offline. Details in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Cost and privacy

- Static files only. No backend, no database, no accounts, no paid APIs.
- No analytics and no trackers. The web host still handles ordinary requests, as any host does.
- Settings, saved fireworks, your show and achievements stay in your browser's localStorage.
- Share links keep their content after the `#`, which the browser does not send to the server. Anyone who has the link can read it, so huwag ilagay ang sikreto sa bati.

## Accessibility

- Contains bright, flickering lights. **Gentler flashes** can be switched on from the first screen.
- Settings: gentler flashes, less motion, camera shake, glow, particle amount, graphics quality, and separate volume for music and fireworks.
- Your system's reduced-motion preference turns on the gentler defaults on first visit.
- Keyboard controls, labelled buttons, visible focus and on-screen captions for named fireworks.
- Filipino, Bisaya and English.

## Safety

Purely virtual. Nothing here explodes, and it is not a guide to making anything that does. For the real New Year, leave fireworks to licensed displays and keep the kids (and yourself) away from paputok.

## Credits and licence

Code: [MIT](LICENSE). Fonts and libraries: [CREDITS.md](CREDITS.md). A fan-made contest entry, not affiliated with Anthropic.

Made with love in Cebu. Manigong Bagong Taon 2027!
