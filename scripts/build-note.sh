#!/bin/sh
# Turns docs/product-note.html into docs/product-note.pdf with Google Chrome.
cd "$(dirname "$0")/.." || exit 1
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --no-pdf-header-footer --allow-file-access-from-files --user-data-dir="$(mktemp -d)" --print-to-pdf="$PWD/docs/product-note.pdf" "file://$PWD/docs/product-note.html"
