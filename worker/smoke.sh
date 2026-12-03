#!/usr/bin/env bash
# Serves the built site through the real Worker with wrangler dev and checks the password gate end to end.
# Run from the repo root after `pnpm export`. Uses a throwaway password, never the real one.
set -euo pipefail
port=${PORT:-8797}
pw=smoke-test-password
base="http://127.0.0.1:$port"

log=$(mktemp)
headers=$(mktemp)
WRANGLER_SEND_METRICS=false npx -y wrangler@4.147.0 dev --ip 127.0.0.1 --port "$port" --show-interactive-dev-session=false --var "SITE_PASSWORD:$pw" >"$log" 2>&1 &
pid=$!
trap 'kill $pid 2>/dev/null || true; rm -f "$log" "$headers"' EXIT
for _ in $(seq 90); do
  curl -s -o /dev/null "$base/robots.txt" && break
  sleep 1
done

failed=0
expect() {
  if [[ $2 == "$3" ]]; then echo "ok: $1"; else echo "::error::$1: expected $3, got $2"; failed=1; fi
}
status() { curl -s -o /dev/null -w '%{http_code}' "$@"; }
unlock() { curl -s -D "$headers" -o /dev/null -X POST --data-urlencode "password=$1" --data-urlencode "next=$2" "$base/__unlock"; }

expect "locked page asks for the password" "$(status "$base/overview/")" 401
expect "robots.txt stays open" "$(status "$base/robots.txt")" 200
unlock wrong /overview/
expect "wrong password is refused" "$(sed -nE 's/^HTTP\/[0-9.]+ ([0-9]+).*/\1/p' "$headers" | tail -1)" 401
unlock "$pw" //evil.example
expect "redirect stays on this site" "$(sed -nE 's/^[Ll]ocation: ([^[:space:]]*).*/\1/p' "$headers")" /
unlock "$pw" /overview/
expect "right password returns to the page" "$(sed -nE 's/^[Ll]ocation: ([^[:space:]]*).*/\1/p' "$headers")" /overview/
cookie=$(sed -nE 's/^[Ss]et-[Cc]ookie: ([^;]*).*/\1/p' "$headers")
expect "unlocked page loads" "$(status -b "$cookie" "$base/overview/")" 200
expect "folder path without slash redirects" "$(status -b "$cookie" "$base/overview")" 307
expect "tampered cookie is refused" "$(status -b "${cookie}x" "$base/overview/")" 401

if [[ $failed == 1 ]]; then cat "$log"; fi
exit "$failed"
