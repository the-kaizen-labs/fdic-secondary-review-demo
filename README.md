# FDIC Deposit Insurance Determination · Secondary Review (prototype)

A Kaizen Labs demo prototype for FDIC's Division of Resolutions and Receiverships. It shows a secondary review workbench for a large-bank closing: a rules engine recomputes every owner group under 12 CFR Part 330, agents review the exceptions that carry documents, and a versioned routing policy sends higher-risk and ambiguous cases to a specialist, supervisor or counsel. It includes an optional guided walkthrough (49 steps) for presenters.

The app is light only, so a dark-mode browser sees the same FDIC-styled screens. All data is synthetic. Harbor Vale Bank is fictional, there is no FDIC seal or logo, and the app connects to nothing outside the browser.

## Hosting it

The app is a **fully static site** (HTML, JS, CSS). There's no server, database, API keys or outbound calls. Each viewer's demo state lives in their own browser storage.

**What we'd like.** A `.kaizenlabs.com` address that FDIC can open off-VPN, behind a shared password like the one on the video site (fdic-deposit-insurance-demo.kaizenlabs.com). Either of these works:

- **Its own subdomain**, for example `fdic-secondary-review.kaizenlabs.com`. Build with `pnpm export` and serve `.next-export/` from the root.
- **The existing FDIC demo site, under `/app/`.** This is already open as [kaizendocs PR #40](https://github.com/the-kaizen-labs/kaizendocs/pull/40). It adds the build under `sites/fdic-deposit-insurance-demo/app/`, a `/app/`-only Content-Security-Policy that allows the export's scripts, and folder redirects. It reuses that site's password gate. Merging it is all that's needed.

**Host requirements.** Serve `index.html` for folder paths (`/overview/` → `/overview/index.html`) and redirect `/overview` to `/overview/`. The pages use Next.js's inline data scripts, so a Content-Security-Policy needs `script-src 'self' 'unsafe-inline'`.

## Build

Needs Node 24+, pnpm, and read access to Kaizen's GitHub Packages (for `@the-kaizen-labs/taproot`).

```bash
pnpm install
pnpm export                    # static site for a domain root → .next-export/
BASE_PATH=/app pnpm export     # same, for a sub-path
```

`prototype/hosting/deploy.sh` does the full release from one build: it rebuilds, puts the start page (`prototype/hosting/launcher.html`) at `index.html`, writes `version.json` so open tabs pick up new deploys, updates the local copy, pushes the private GitHub Pages copy (`gh-pages` branch), and with `--kaizen` refreshes the kaizendocs PR branch.

## Copies today

| Where | Address | Who can open it |
|---|---|---|
| GitHub Pages (private) | https://refactored-adventure-zqy8gq4.pages.github.io/ | Kaizen GitHub org members |
| Kaizen site, after PR #40 merges | https://fdic-deposit-insurance-demo.kaizenlabs.com/app/ | Anyone with the site password |
| A laptop | `Start FDIC Guided Demo.command` serves http://localhost:3400/ | That laptop |

## Checks

```bash
pnpm test                                    # coverage engine matches hand-worked cases to the cent; validator tests
pnpm typecheck && pnpm lint
cd prototype/videos && npm i                  # Playwright, once
node guide-check.mjs                          # clicks all 49 guided steps (BASE=… PASSWORD=… for a hosted or gated copy)
node guide-controls-check.mjs                 # guide switch, resume, Reset demo
node guide-mouse-check.mjs                    # real mouse clicks inside dialogs
node guide-fit-check.mjs                      # guide card stays on screen, including short screens
node dark-mode-check.mjs "$TMPDIR"           # the app stays light for dark-mode visitors
```

## More

- `prototype/HANDOFF.md` covers personas, screens, what's real and what's mocked, and measured agent results.
- `prototype/HOSTING.md` has host-specific notes.
- `src/demo/guide/tour.ts` is the guided walkthrough script.
