#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
VERSION="$(node -p "require('${SCRIPT_DIR}/manifest.json').version")"
OUT_DIR="${SCRIPT_DIR}/dist"
OUT_ZIP="${OUT_DIR}/webatrice-browser-theme-sync-${VERSION}.zip"

mkdir -p "${OUT_DIR}"
rm -f "${OUT_ZIP}"

(
  cd "${SCRIPT_DIR}"
  zip -q -r "${OUT_ZIP}" manifest.json background.js content.js icon.svg
)

echo "Built ${OUT_ZIP}"
