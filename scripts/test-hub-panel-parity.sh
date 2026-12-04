#!/usr/bin/env bash
set -euo pipefail

website_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
hub_root="${1:-${NOOIR_HUB_SOURCE_ROOT:-/tmp/nooir-hub-reference}}"
export NOOIR_HUB_SOURCE_ROOT="$hub_root"

"$website_root/scripts/generate-hub-panel-golden.sh" "$hub_root"
"$website_root/scripts/build-hub-panel-engine.sh" "$hub_root"
cd "$website_root"
npm run test -- tests/parity/hubPanelParity.test.ts
