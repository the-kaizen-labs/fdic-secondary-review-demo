#!/bin/zsh
# One command updates both copies of the demo from the same build:
#   1. local   http://localhost:3400  (the static site the Start FDIC ... .command launchers serve)
#   2. hosted  the gh-pages branch of the-kaizen-labs/fdic-secondary-review-demo, which is private GitHub Pages and
#              the prebuilt site Kaizen's Cloudflare hosting can serve as-is (no build step)
#
#   prototype/hosting/deploy.sh
set -e
cd "$(dirname "$0")/../.."
ROOT=$PWD
REPO=the-kaizen-labs/fdic-secondary-review-demo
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

# 2. GitHub Pages.
WORK=$(mktemp -d)
if git clone -q --branch gh-pages "https://github.com/$REPO.git" "$WORK" 2>/dev/null; then
  find "$WORK" -mindepth 1 -maxdepth 1 -not -name .git -not -name _next -exec rm -rf {} +
  # Keep script and style files from recent deploys. A page cached from the previous deploy asks for the previous
  # deploy's files, and deleting them breaks navigation for a few minutes after each deploy.
  for c in $(git -C "$WORK" rev-list -n 6 HEAD); do git -C "$WORK" checkout -q "$c" -- _next/static 2>/dev/null || true; done
else
  git -C "$WORK" init -q -b gh-pages; git -C "$WORK" remote add origin "https://github.com/$REPO.git"
fi
cp -R .next-export/. "$WORK/"; touch "$WORK/.nojekyll"
(cd "$WORK" && git add -A && git -c user.name="$A" -c user.email="$E" commit -qm "Update FDIC secondary review demo ($BUILD)" && git push -q origin gh-pages)
rm -rf "$WORK"
echo "GitHub Pages pushed. GitHub rebuilds the site in about a minute."

