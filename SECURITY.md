# Security

## Reporting a problem

Please report vulnerabilities privately, through "Report a vulnerability" on the [repository's Security tab](https://github.com/charliejamesdevzx/bboy-kidlat/security). Do not open a public issue for them. Include the steps to reproduce and the browser you used.

This is a small personal project, so there is no bounty and no promised response time.

## What is in scope

The app is a static site: no server code, accounts or database. The interesting surfaces are:

- Share links (the URL hash), decoded and validated in `src/share/codec.ts`.
- Saved data in localStorage, rebuilt field by field in `src/storage/store.ts`.
- The service worker (`src/sw.js`).
- The response headers in `vercel.json`, including the Content-Security-Policy.

## Supported version

Only the version currently live at https://paputok.bboy.agency/.
