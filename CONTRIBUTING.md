# Contributing

Salamat. Bug reports and small pull requests are welcome.

## Set up

```sh
npm install
npm run dev
```

Before opening a pull request:

```sh
npm run typecheck
npm test
npm run build
```

## Ground rules

- Frontend only. No backend, no analytics, no trackers, no paid APIs.
- Generate art and sound in code. Do not add assets you did not make or cannot license.
- Treat anything from the URL hash or localStorage as untrusted. Validate it in `src/share/codec.ts` or `src/storage/store.ts`.
- Build DOM with `h()` from `src/ui/dom.ts`. Do not use `innerHTML`.
- The Content-Security-Policy in `vercel.json` forbids inline scripts, inline `style` attributes and `eval`. Set styles through `element.style`.
- New UI text goes in `src/i18n/index.ts` in all three languages. Write each one naturally.
- Jokes punch at situations (sahod, deploys, rice), not at people.

## Adding a firework

1. Add its entry to `src/fireworks/catalog.ts`.
2. Add an effect with the same id in `src/fireworks/effects.ts`.
3. If it should come up under "Bahala na", add the id to `PLAYLIST` in `src/ui/app.ts`.

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) first.
