#!/bin/zsh
# One command updates every copy of the demo from the same build:
#   1. local       http://localhost:3400  (the static site the Start FDIC ... .command launchers serve)
#   2. hosted      private GitHub Pages for the-kaizen-labs/fdic-secondary-review-demo (gh-pages branch)
#   3. Kaizen site https://fdic-deposit-insurance-demo.kaizenlabs.com/app/  (with --kaizen: refreshes the kaizendocs
#                  branch fdic-clickable-demo and its pull request; the site updates when the PR merges)
#
#   prototype/hosting/deploy.sh            local + GitHub Pages
#   prototype/hosting/deploy.sh --kaizen   local + GitHub Pages + kaizendocs PR
set -e
cd "$(dirname "$0")/../.."
ROOT=$PWD
REPO=the-kaizen-labs/fdic-secondary-review-demo
KAIZENDOCS=${KAIZENDOCS:-$HOME/Code/kaizendocs}
KSITE=sites/fdic-deposit-insurance-demo/app
NEXT=./node_modules/.bin/next
# Each deploy gets a build ID. Open tabs compare it with version.json and move to the newest build (version-watch.tsx).
BUILD="$(date +%Y%m%d%H%M%S)-$(git rev-parse --short HEAD)"
A="$(git log -1 --format=%an)"; E="$(git log -1 --format=%ae)"

finish() { # $1 = built site folder: start page at the root, build ID beside it
  cp prototype/hosting/launcher.html "$1/index.html"
  echo "{\"build\":\"$BUILD\"}" > "$1/version.json"
}

if [[ "$1" == "--kaizen" ]]; then
  echo "== Building for the Kaizen site (served under /app)"
  rm -rf .next-export .next-kaizen
  STATIC_EXPORT=1 BASE_PATH=/app NEXT_PUBLIC_BUILD_ID="$BUILD" $NEXT build >/dev/null
  mv .next-export .next-kaizen; finish .next-kaizen
fi

echo "== Building for local and GitHub Pages"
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

# 3. Kaizen site (kaizendocs pull request).
if [[ "$1" == "--kaizen" ]]; then
  cd "$KAIZENDOCS"
  git fetch -q origin main
  if git ls-remote --exit-code --heads origin fdic-clickable-demo >/dev/null; then
    git fetch -q origin fdic-clickable-demo:refs/remotes/origin/fdic-clickable-demo
    git checkout -q -B fdic-clickable-demo origin/fdic-clickable-demo
  else
    git checkout -q -B fdic-clickable-demo origin/main
  fi
  rm -rf "$KSITE"; mkdir -p "$KSITE"; cp -R "$ROOT/.next-kaizen/." "$KSITE/"
  git add -A "$KSITE"
  if git diff --cached --quiet; then echo "Kaizen site: no changes."; else
    git -c user.name="$A" -c user.email="$E" commit -qm "FDIC demo site: update the clickable demo under /app ($BUILD)"
    git push -q -u origin fdic-clickable-demo
    echo "Kaizen branch pushed: fdic-clickable-demo. The site updates when its pull request merges."
  fi
  git checkout -q main
fi
