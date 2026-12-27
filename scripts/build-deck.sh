#!/bin/sh
# Turns docs/pitch-deck.html into docs/pitch-deck.pdf with Google Chrome.
# Add another name to build that one instead: sh scripts/build-deck.sh pitch-deck-merchant
cd "$(dirname "$0")/.." || exit 1
NAME="${1:-pitch-deck}"
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --virtual-time-budget=8000 --no-pdf-header-footer --allow-file-access-from-files --user-data-dir="$(mktemp -d)" --print-to-pdf="$PWD/docs/$NAME.pdf" "file://$PWD/docs/$NAME.html"
