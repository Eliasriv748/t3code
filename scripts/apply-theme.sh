#!/usr/bin/env bash
set -euo pipefail

CSS="apps/web/src/index.css"
IMPORT='@import "./catppuccin-terminal.css";'

if grep -qF "$IMPORT" "$CSS"; then
  echo "✓ Theme import already present — nothing to do."
else
  printf '\n%s\n' "$IMPORT" >> "$CSS"
  echo "✓ Re-added theme import to $CSS"
fi
