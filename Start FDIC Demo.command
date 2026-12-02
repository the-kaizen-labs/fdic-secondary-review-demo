#!/bin/zsh
# FDIC secondary review demo without the guide. Click "Guided demo" in the top bar to turn it on anytime.
cd "$(dirname "$0")"
[ -d .next-export ] || pnpm export
lsof -ti tcp:3400 | xargs kill 2>/dev/null
(sleep 1; open "http://localhost:3400/overview/?reset=1&as=specialist&guide=0") &
python3 -m http.server 3400 --directory .next-export
