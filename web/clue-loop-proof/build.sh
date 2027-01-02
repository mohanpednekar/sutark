#!/usr/bin/env bash
set -euo pipefail
# Test-only. Invoke solely after the existing PR internal preview upload
# exclusion and the removal of deploy headers; never run on ordinary output.
test "${PUZZALL_INTERNAL_PUZZLES:-}" = true
test "${GITHUB_EVENT_NAME:-}" = pull_request
cd "$(dirname "$0")"
dest="$PWD/../dist/clue-loop-proof"
test -d "$PWD/../dist"
test ! -e "$PWD/../dist/_headers"
test ! -e "$dest"
swift package --swift-sdk swift-6.4.4-RELEASE_wasm js -c release
core=.build/checkouts/puzzlecore
test "$(git -C "$core" rev-parse HEAD)" = 6606a37aefd73291ff9444aa09aa9e2abb184ae9
mkdir -p "$dest/engine" "$dest/shared"
cp -a .build/plugins/PackageToJS/outputs/Package/. "$dest/engine/"
test -s "$dest/engine/index.js"
test -s "$dest/engine/ClueLoopProof.wasm"
npm install --prefix "$dest/engine" --ignore-scripts --omit=dev --no-audit --no-fund
mkdir -p "$dest/engine/vendor/browser_wasi_shim"
cp -a "$dest/engine/node_modules/@bjorn3/browser_wasi_shim/dist" "$dest/engine/vendor/browser_wasi_shim/"
rm -rf "$dest/engine/node_modules"
test -s "$dest/engine/vendor/browser_wasi_shim/dist/index.js"
# A dedicated module worker does not inherit the document import map.
# JavaScriptKit 0.65.0 emits this exact bare import in platforms/browser.js.
# Rewrite that one generated fixture-only dependency to the vendored module.
node --input-type=module - "$dest/engine/platforms/browser.js" <<'JS'
import {readFileSync,writeFileSync} from 'node:fs';
const path=process.argv[2],before=readFileSync(path,'utf8');
const from="'@bjorn3/browser_wasi_shim'";
const parts=before.split(from);
if(parts.length!==2||!/import\s*\{[^}]*WASI[^}]*\}\s*from\s+'@bjorn3\/browser_wasi_shim';/.test(before))
  throw Error('Unexpected JavaScriptKit 0.65.0 worker import; do not fall back.');
writeFileSync(path,parts.join("'../vendor/browser_wasi_shim/dist/index.js'"));
JS
for file in controller.mjs view.mjs style.css; do
    git -C "$core" show "HEAD:web/clue-loop/$file" > "$dest/shared/$file"
    test -s "$dest/shared/$file"
done
git -C "$core" show HEAD:web/storage/indexeddb-cas.mjs > "$dest/shared/indexeddb-cas.mjs"
test -s "$dest/shared/indexeddb-cas.mjs"
cp index.html worker.mjs transport.mjs harness.mjs "$dest/"
( cd "$dest"; test -z "$(find . -type l -print -quit)"; find . -type f ! -name proof-sha256.txt -print0 | sort -z | xargs -0 sha256sum > proof-sha256.txt )
cat "$dest/proof-sha256.txt"
