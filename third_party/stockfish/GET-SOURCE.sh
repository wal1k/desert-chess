#!/bin/sh
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
DEST="$SCRIPT_DIR/source"

if [ -e "$DEST" ]; then
  echo "Destination already exists: $DEST" >&2
  echo "Remove it first if you want to clone the source again." >&2
  exit 1
fi

git clone --branch v19.0.2 --depth 1 \
  https://github.com/nmrugg/stockfish.js.git "$DEST"

REV=$(git -C "$DEST" rev-parse --short HEAD)
case "$REV" in
  6ab3d63*) echo "Pinned Stockfish.js source checked out: $REV" ;;
  *) echo "Warning: expected commit prefix 6ab3d63, got $REV" >&2 ;;
esac

echo "Source ready at: $DEST"
