#!/bin/sh
# Run at repository root to stage self-hosted English OCR for a preview build.
set -eu
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
npm install --ignore-scripts --no-fund --no-audit --prefix "$work" tesseract.js@6.0.1 tesseract.js-core@6.1.2 @tesseract.js-data/eng@1.0.0
src="$work/node_modules"
out=assets/apri-ocr
mkdir -p "$out"
cp "$src"/tesseract.js/dist/*.min.js*LICENSE* "$src"/tesseract.js/dist/tesseract.min.js "$src"/tesseract.js/dist/worker.min.js "$src"/tesseract.js-core/tesseract-core-lstm.wasm.js "$src"/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz "$src"/tesseract.js/LICENSE.md "$src"/tesseract.js-core/LICENSE "$out/"
