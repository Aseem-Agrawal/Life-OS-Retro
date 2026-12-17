#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

PORT="${PORT:-3001}"

if [ -z "${APP_PASSWORD:-}" ]; then
  echo "============================================================"
  echo "  SECURITY NOTICE: APP_PASSWORD is not set!"
  echo "  Press Ctrl+C to cancel, or enter a passcode for mobile:"
  read -r -s -p "  Passcode (leave blank for open local access): " INPUT_PW
  echo ""
  if [ -n "$INPUT_PW" ]; then
    export APP_PASSWORD="$INPUT_PW"
  fi
fi

if [ ! -d "dist" ]; then
  echo "Building production bundle..."
  pnpm run build
fi

SERVER_PID=""
cleanup() {
  if [ -n "$SERVER_PID" ] && kill -0 "$SERVER_PID" 2>/dev/null; then
    kill "$SERVER_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

if (echo >/dev/tcp/127.0.0.1/"$PORT") 2>/dev/null; then
  if [ -n "${APP_PASSWORD:-}" ]; then
    PORT=$((PORT + 1))
    echo "Port 3001 already running; starting password-protected tunnel server on port $PORT..."
    PORT="$PORT" node server/index.js &
    SERVER_PID=$!
    sleep 1
  else
    echo "LIFE OS server already listening on port $PORT."
  fi
else
  echo "Starting LIFE OS // RETRO-77 server on port $PORT..."
  PORT="$PORT" node server/index.js &
  SERVER_PID=$!
  sleep 1
fi

if command -v cloudflared >/dev/null 2>&1; then
  echo "Opening free Cloudflare HTTPS tunnel -> http://localhost:$PORT"
  echo "Open the https://....trycloudflare.com link below on your phone!"
  cloudflared tunnel --url "http://localhost:$PORT"
else
  echo "cloudflared is not installed yet."
  echo "Install it on Omarchy / Arch with:  sudo pacman -S cloudflared"
  echo ""
  echo "Falling back to zero-install SSH HTTPS tunnel (localhost.run)..."
  ssh -o StrictHostKeyChecking=accept-new -R 80:localhost:"$PORT" nokey@localhost.run
fi
