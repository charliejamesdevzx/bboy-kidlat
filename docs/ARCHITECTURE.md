# Architecture

A static single-page app: TypeScript, Vite and three.js. No UI framework and no server code.

## Start-up

`src/main.ts` waits briefly for the display font (sky text is sampled from it), loads the save, then picks a renderer:

- `engine/stage.ts`: WebGL2 through three.js, imported dynamically.
- `engine/fallback2d.ts`: Canvas 2D, used when WebGL2 is missing or fails, or with `?canvas2d`.

Both implement the `World` interface in `engine/world.ts`, so fireworks do not care which one they are drawn by. `ui/app.ts` then runs the loop, input, HUD and modes. `?debug` exposes the app as `window.kidlat`.

## Map

| Folder | Holds |
| --- | --- |
| `src/engine` | Renderers, particle pools, shaders, seeded random numbers, scheduler |
| `src/fireworks` | Catalog (names and jokes), effects, launch patterns, shapes, palette, Lab effect |
| `src/world` | World Fireworks Festival: scores, choreography engine, skylines, performances, picker and passport |
| `src/scene` | Sky, city, bridge, water and foreground props |
| `src/audio` | Web Audio synthesis: booms, signature sounds, music |
| `src/modes` | Director, Grand Finale, Living Sky, Sky Orchestra, soundtrack queue, wishes, achievements |
| `src/ui` | App controller, panels, sachet tray, greeting card, DOM helpers, CSS |
| `src/share` | Share-link encoding and validation |
| `src/storage` | Save data |
| `src/i18n` | Strings in Filipino, Bisaya and English |

## Firing a firework

1. A tap, key or panel calls `App.launch` or `Director.fire`.
2. The director looks up the catalog entry and its effect, opens a cancellable group on its clock, sends up a shell, and runs the effect where it bursts. At most 9 shows are live; the oldest has its pending steps cancelled.
3. The effect talks to `Fx` (`fireworks/fx.ts`), which emits particles, sound, flashes, smoke and shake through the `FxHost` interface in `engine/host.ts`.

All timing goes through the scheduler rather than `setTimeout`, so pause and slow motion affect whole shows. The Grand Finale and countdown run at normal speed.

## The festival

`src/world/festival.ts` is the entry of a chunk that loads when the World Tour is first opened. The service worker caches it with everything else, so it also works offline.

- `score.ts` fixes each performance's tempo, length and energy per bar. The music (`audio/world-tracks.ts`) and the choreography both read it, which is what keeps them in step.
- `show.ts` is the choreography engine. Scripts in `shows/` place cues in bars and in normalised coordinates, so one script fits phones and wide screens. Random numbers are seeded, so a show is the same every time.
- `venue.ts` draws the skyline from paths in `skylines.ts`. Over Cebu, the landmark appears as a drawing in light instead.
- `run.ts` performs one show and gives its length. `App.travel` strings them into a tour, and `audio/interludes.ts` writes the music between two stops from the key of one and the colour of the next.

### One clock

The scheduler counts frames and the audio hardware counts samples, so over a long show the two part. `AudioEngine.songTime()` gives the position of the music as it is heard, including the output delay the browser reports. `App.tick` passes it to `follow()` in `engine/sync.ts`, which runs the show slightly faster or slower to close small gaps. A picture that falls behind catches up at once; sound that falls far behind is moved to the picture. With sound off or blocked, the show runs on its own clock.

## Rendering

Particles live in fixed-size pools and are drawn as instanced geometry; only changed ranges are uploaded. The CPU writes each particle's starting values and the shaders in `engine/shaders.ts` animate it. Post-processing is bloom plus a final pass.

There are three quality tiers (low, medium, high), chosen from core count, memory, texture size and whether the device looks like a phone. In Auto, slow frames first lower the render resolution, then the tier. It never steps back up, so it cannot oscillate. An idle sky renders at half rate and the loop stops while the tab is hidden.

## Skies and swarms

`scene/cosmos.ts` draws the portal, galaxy and planets as one full-sky shader that exists only while a show uses it. `scene/swarm.ts` draws the drones as one instanced mesh and moves each light between drawings in `world/formations.ts`. Both are optional on `World`, and leaving a show, changing venue or calling `setNight(1)` puts them away.

## Living Sky

Sparks follow a closed-form path, so nothing on the CPU can push them. `engine/field.ts` keeps at most four *bends* (place, reach, wind, growth, spin); the vertex shaders pass every spark through them, and `Field.warp` mirrors that on the CPU. One gesture moves thousands of sparks for the price of eight uniforms and adds no particles.

`modes/gesture.ts` reads a stroke as a tap, circle, line or bend. `modes/living.ts` turns strokes, keys and buttons into bends or fireworks, stops adding sparks above a fixed number, and cancels everything it scheduled when it ends. `App` sends it input only in Living Sky or while a show calls `director.onInvite(true)`.

`fireworks/reactions.ts` is a short list of written pairs, not a mixer. Each one has a fixed length and a tested ceiling on sparks.

The same uniforms carry the mood of the show (`uMood`, `uEnergy`, `uCheer`): the city, crowd and water read them, and nothing in the scenery knows about particular fireworks. Long exposure (`engine/hold-pass.ts`) keeps the brighter of the new frame and a fading copy of the last one. Its buffers exist only while it is on.

## Audio

Everything is synthesised with the Web Audio API, starting after the first button press. There are no audio files.

- `synth.ts` makes single sounds, `instruments.ts` builds voices from them, `kit.ts` turns a written score into a running track. The pieces are in `abroad-tracks.ts`, `home-tracks.ts` and `music.ts`. One six-note theme (`MOTIF`) belongs to Cebu and returns through the finale.
- `mix.ts` is the signal chain. Music, effects, booms, interface, waterfront and player instruments each have a bus. The music bus trims the lowest bass, lifts the range small speakers can play and adds a little width that cancels in mono. All buses meet in a gentle compressor and a limiter. Big booms dip the music by 2.5 dB.
- A listening mode (phone speaker, headphones, night) is another set of numbers for the same chain. Automatic picks the phone curve on phones.

The Grand Finale is 24 bars at 128 BPM, and `modes/finale.ts` cuts its shots to those bars.

## Untrusted input

- **Share links** (`#lab=`, `#show=`, `#bati=`) are base64url JSON, at most 1400 characters. `share/codec.ts` checks every field, clamps numbers, strips control characters and angle brackets, and rejects anything else. They are encoded, not encrypted.
- **Sky Orchestra songs** (`#o=`) are packed bytes. `share/orchestra-codec.ts` rejects the whole link if any note, time or instrument is out of range. Up to six songs are saved under their own key.
- **Wishes** and the midnight message are trimmed, shown as text and kept in memory only.
- **Save data** is one localStorage key, `bboy-kidlat.v1`. `storage/store.ts` rebuilds it field by field and falls back to defaults. If storage is blocked the toy still runs.
- **DOM text** is inserted as text nodes by `h()`.

## Offline

A small plugin in `vite.config.ts` writes `sw.js` from `src/sw.js` with the list of built files and a version hash. Page loads go to the network first, but a new page is shown only if it arrives within four seconds and every file it names is cached or downloads in full; otherwise the saved release plays. Other same-origin requests are served from the cache first. The current release and one complete earlier release are kept, nothing else, and nothing is cached at runtime. The service worker is registered in production builds only.

## Deployment

`vercel.json` describes a static Vite build served from `dist`, with no functions. It sets a Content-Security-Policy that allows only same-origin scripts and styles (images may also be `data:` or `blob:`), refuses framing, and caches `/assets/*` as immutable while `/` and `/sw.js` are revalidated.
