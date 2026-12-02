# Hosting the FDIC Secondary Review prototype

A fully static site: HTML, JS and CSS only. No server, database, API keys or outbound calls. All data is synthetic and bundled, and each viewer's actions are kept in their own browser's localStorage.

## Option A: upload the prebuilt site (served from a domain root)
`fdic-secondary-review-static.zip` is built to be served at the **root** of a host, for example `https://fdic.demos.<kaizen-domain>/`.
1. Unzip it. `index.html` sits at the top level.
2. Upload the contents to any static host (S3 + CloudFront, Vercel, Netlify, Cloudflare Pages, nginx).
3. Open the URL. A plain `pnpm export` redirects `/` to the stand-in staff sign-in at `/sign-in/`. Builds made with `prototype/hosting/deploy.sh` put the start page (guided or plain demo, plus chapter links) at `/` instead.

Host requirements: serve `index.html` for directory paths (`/overview/` → `/overview/index.html`) and redirect `/overview` to `/overview/`. Most static hosts do both by default. If the host sets a Content-Security-Policy, it needs `script-src 'self' 'unsafe-inline'` for Next.js's inline data scripts.

## Option B: serve from a sub-path (for example `https://demos.<kaizen-domain>/fdic/`)
Rebuild from source with the sub-path baked in:
```
unzip fdic-secondary-review-source.zip -d fdic-secondary-review && cd fdic-secondary-review
pnpm install            # needs Kaizen GitHub Packages access for @the-kaizen-labs/taproot
BASE_PATH=/fdic pnpm export
```
Upload the contents of `.next-export/` to that sub-path.

Both a root build and a `/fdic-secondary-review` sub-path build were clicked through on a plain static server before handoff (`python3 -m http.server`).

## Notes
- Node 24+ and pnpm are needed to rebuild. Data rebuild scripts and tests are in `package.json` (`pnpm test`, `pnpm data`, `pnpm agents`, `pnpm score`).
- Pages: `/sign-in/`, `/overview/`, `/review-run/`, `/queue/`, `/case/?id=SR-101`, `/policy/`, `/runs/`, `/activity/`, `/integrations/`.
- **Reset demo** in the top bar restores the seeded state for a viewer.
- Add `?reset=1&as=specialist|supervisor|auditor` to any URL to start fresh as a given persona, and `&guide=1` (or `&guide=<chapter id>`) to start the guided walkthrough.
- Synthetic data only: a fictional bank, people and amounts. No FDIC seal or logo, and no FDIC system connection.
