#!/usr/bin/env bash
set -euo pipefail

website_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
hub_root="${1:-${NOOIR_HUB_SOURCE_ROOT:-}}"
"$website_root/scripts/generate-hub-smart-compression-golden.sh" "$hub_root"
node "$website_root/scripts/add-fflate-smart-compression-sizes.mjs" "$website_root/tests/fixtures/hub-smart-compression-golden-v1.json"
cd "$website_root"
npm run test -- src/tools/smartCompression.test.ts
