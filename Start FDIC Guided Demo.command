#!/bin/zsh
# FDIC secondary review demo with the guided walkthrough on: highlights every click and shows the talking points.
# Serves the prebuilt static site, so it starts in seconds and works offline.
cd "$(dirname "$0")"
[ -d .next-export ] || pnpm export
lsof -ti tcp:3400 | xargs kill 2>/dev/null
(sleep 1; open "http://localhost:3400/overview/?reset=1&as=specialist&guide=1") &
python3 -m http.server 3400 --directory .next-export
