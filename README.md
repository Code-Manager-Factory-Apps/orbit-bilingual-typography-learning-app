# ORBIT | مَدَار

ORBIT is a React + TypeScript + Vite bilingual typography studio. It uses client-side routes `/en`, `/ar`, `/mix`, and `/lab`; the root route redirects to `/lab`. Text shaping is implemented through `harfbuzzjs` and the proof renderer consumes shaped outlines. Runtime shaping and rendering could not be qualified in this lane because Vite currently cannot resolve the HarfBuzz WASM URL import (details in [QA.md](./QA.md)).

## Run locally

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Open `http://127.0.0.1:5173/lab` (or `/en`, `/ar`, `/mix`). To build and serve the production bundle:

```sh
npm run build
npm run preview -- --host 127.0.0.1
```

The build command includes a live source URL check, TypeScript checking, and Vite bundling. Run browser qualification with `npm run e2e`; Playwright starts Vite on `http://127.0.0.1:4173` and includes Chromium desktop and mobile projects. The current qualification outcome and known blockers are recorded in [QA.md](./QA.md).

The Playwright report and failure screenshots are generated locally under `playwright-report/` and `test-results/` when tests run. No deployment was performed.
