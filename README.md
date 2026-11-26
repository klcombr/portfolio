# KL — Kauê Leandro

Backend developer focused on systems that connect intent to execution: Python, TypeScript and Rust.

This is a cinematic portfolio, not a brochure. It is built to be read by people who already care about code, product decisions and how a project behaves on a real machine, not by people who want a pretty landing page.

## What you will find here

- **Identity**: a short statement about what I do and why I work this way.
- **Archive**: four projects, presented through a single CRT interface.
- **Contact**: a direct way to reach me when there is something worth building together.

The project is meant for technical readers first. If a section does not help you understand what I have built or how I think about a system, it probably should not be here.

## Stack

- React 18
- TypeScript
- Three.js for the CRT scene
- GSAP + ScrollTrigger for scroll-driven motion
- Vite for development and build

Performance notes:

- Fonts are self-hosted (latin subset, ~53 kB total); there is no Google Fonts
  request on the critical path.
- The city plate ships as AVIF (116 kB) with WebP and JPEG fallbacks via
  `image-set()`.
- The Three.js bundle is fetched only when the archive approaches the viewport,
  so the first paint does not pay for WebGL.

The CRT scene is WebGL, but the site degrades gracefully: unsupported devices get a static DOM fallback instead of a broken renderer.

## Running locally

```bash
npm install
npm run dev
```

Build:

```bash
npm run build
npm run preview
```

Lint:

```bash
npm run lint
```

## Build-time data

The VISUALIS channel is fed by `src/data/visualis.json`, extracted from the
VISUALIS repository (README, `pyproject.toml`, source layout and tests) and
regenerated at build time. The site never calls the GitHub API at runtime and
there is no loading state to render.

```bash
npm run meta   # regenerate src/data/visualis.json
npm run og     # regenerate public/og.png
```

`npm run build` runs `meta` first, then typecheck and bundle.

## Deep links

Every channel has a shareable URL (`#archive/visualis`), kept in sync while you
switch channels, and honoured on load, paste and back/forward navigation.

## Verification

With a server running (`npm run dev` or `npm run preview`):

```bash
npm run verify -- http://localhost:5173
```

It drives Chromium through Playwright and writes screenshots plus
`screenshots/report.json`. It covers the deep link, channel switching, console
errors and the mobile viewport.

## SEO

`index.html` carries the canonical URL, Open Graph and Twitter cards; `robots.txt`
and `sitemap.xml` live in `public/`. Update the canonical host, the sitemap and
the OG URL together when the domain changes.

## Repository hygiene

- Keep the source map out of the public build.
- Do not commit secrets or API keys.
- Keep the project data close to the source of truth: project copy lives in `src/data/projects.ts`.
- If a new project is added, update the archive copy and the OG/social metadata together.

## Deployment

The build output lives in `dist/`. The site is served as static files.

## License

Personal portfolio. The code is shared as part of the public profile; do not assume a broad license for the projects listed here unless the project itself states one.
