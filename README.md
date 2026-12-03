# FDIC Deposit Insurance Determination · Secondary Review (prototype)

A Kaizen Labs demo prototype for FDIC's Division of Resolutions and Receiverships. It shows a secondary review workbench for a large-bank closing: a rules engine recomputes every owner group under 12 CFR Part 330, agents review the exceptions that carry documents, and a versioned routing policy sends higher-risk and ambiguous cases to a specialist, supervisor or counsel. It includes an optional guided walkthrough (49 steps) for presenters.

The app is light only, so a dark-mode browser sees the same FDIC-styled screens. All data is synthetic. Harbor Vale Bank is fictional, there is no FDIC seal or logo, and the app connects to nothing outside the browser.

## Hosting it

The app is a **fully static site** (HTML, JS, CSS). There's no server, database, API keys or outbound calls. Each viewer's demo state lives in their own browser storage.

**What we'd like.** A `.kaizenlabs.com` address on Kaizen's Cloudflare that FDIC can open off-VPN, behind a password or Access rule like the one on the video site (fdic-deposit-insurance-demo.kaizenlabs.com).

- **Fastest: deploy the `gh-pages` branch as-is.** It's the prebuilt static site, with the start page at `/` and no build step, so the host doesn't need Kaizen's private packages. `prototype/hosting/deploy.sh` keeps it current.
- **Or build from `main`.** `pnpm install && pnpm export`, then serve `.next-export/` from the root. This needs a GitHub Packages token for `@the-kaizen-labs/taproot`.

**Host requirements.** Serve `index.html` for folder paths (`/overview/` → `/overview/index.html`) and redirect `/overview` to `/overview/`. The pages use Next.js's inline data scripts, so a Content-Security-Policy needs `script-src 'self' 'unsafe-inline'`.

## Build

Needs Node 24+, pnpm, and read access to Kaizen's GitHub Packages (for `@the-kaizen-labs/taproot`).

```bash
pnpm install
pnpm export                    # static site for a domain root → .next-export/
BASE_PATH=/fdic pnpm export    # same, for a sub-path
```

`prototype/hosting/deploy.sh` does the full release from one build: it rebuilds, puts the start page (`prototype/hosting/launcher.html`) at `index.html`, writes `version.json` so open tabs pick up new deploys, updates the local copy, and pushes the `gh-pages` branch (the private GitHub Pages copy and the prebuilt site for Cloudflare).

### Cloudflare (fdic-secondary-review.kaizenlabs.com)

`wrangler.jsonc` deploys `.next-export/` as the `fdic-secondary-review` Worker. `worker/index.js` puts a shared password gate in front of every path; the password is the `SITE_PASSWORD` Worker secret, and without it the site answers 503.

```bash
pnpm export && worker/smoke.sh                   # build, then check the gate locally with a throwaway password
npx wrangler@4.147.0 deploy                      # lands on /sign-in/; needs `npx wrangler login` to the Kaizen account
npx wrangler@4.147.0 secret put SITE_PASSWORD    # first deploy only, or to change the password (signs everyone out)
```

## Copies today

| Where | Address | Who can open it |
|---|---|---|
| GitHub Pages (private) | https://refactored-adventure-zqy8gq4.pages.github.io/ | Kaizen GitHub org members |
| Kaizen Cloudflare | https://fdic-secondary-review.kaizenlabs.com/ | Anyone with the site password |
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
