#!/usr/bin/env bash
set -euo pipefail

node --version
npm --version
python3 --version
git --version

if [ -f package-lock.json ]; then
  npm_config_cache=/tmp/nooir-website-npm-cache npm ci
fi

if [ ! -x /usr/bin/chromium ] && [ ! -x /usr/bin/chromium-browser ]; then
  npx playwright install chromium
fi
