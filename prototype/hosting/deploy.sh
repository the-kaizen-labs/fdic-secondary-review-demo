#!/bin/zsh
# Rebuilds the static site for the local copy at http://localhost:3400 (what the Start FDIC ... .command launchers
# serve). The hosted copy, https://fdic-secondary-review.kaizenlabs.com/, is a Cloudflare Worker deployed from this repo
# with `npx wrangler deploy` (see README), by someone with access to Kaizen's Cloudflare account.
#
# GitHub Pages is no longer used: the repo is public, so its gh-pages branch now only holds a page pointing to the
# Kaizen link. Don't push the demo build there, or it would be open to anyone without the password.
#
#   prototype/hosting/deploy.sh
set -e
cd "$(dirname "$0")/../.."
ROOT=$PWD
NEXT=./node_modules/.bin/next
# Each deploy gets a build ID. Open tabs compare it with version.json and move to the newest build (version-watch.tsx).
BUILD="$(date +%Y%m%d%H%M%S)-$(git rev-parse --short HEAD)"
A="$(git log -1 --format=%an)"; E="$(git log -1 --format=%ae)"

finish() { # $1 = built site folder: start page at the root, build ID beside it
  cp prototype/hosting/launcher.html "$1/index.html"
  echo "{\"build\":\"$BUILD\"}" > "$1/version.json"
}

echo "== Building"
rm -rf .next-export
STATIC_EXPORT=1 NEXT_PUBLIC_BUILD_ID="$BUILD" $NEXT build >/dev/null
finish .next-export

# 1. Local: the static server reads .next-export directly; start it if it isn't running.
if ! lsof -ti tcp:3400 >/dev/null; then
  nohup python3 -m http.server 3400 --directory "$ROOT/.next-export" >/dev/null 2>&1 &
fi
echo "Local updated: http://localhost:3400/"


