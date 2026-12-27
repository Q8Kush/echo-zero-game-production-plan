#!/usr/bin/env bash
# Usage: GODOT=/path/to/godot scripts/godot-poc.sh   (Godot 4.8 with matching web export templates installed)
set -euo pipefail
cd "$(dirname "$0")/../poc/godot"
mkdir -p shared build
cp ../../src/levels/*.json ../fixtures/parity.json shared/
timeout 60 "$GODOT" --headless --import 2>&1 | grep -A2 "SCRIPT ERROR" && exit 1
timeout 40 "$GODOT" --headless -- --parity
timeout 120 "$GODOT" --headless --export-release Web build/index.html
