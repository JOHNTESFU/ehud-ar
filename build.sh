#!/bin/sh
# Rebuild after editing any .js, .css or asset, then commit. Needs Node.js.
#   1) ./build.sh          bundles the scripts into dist/   -> commit and push
#   2) ./build.sh pages    points the pages at that commit  -> commit and push
set -e
cd "$(dirname "$0")"
# jsDelivr refuses files from a repository over 50 MB, so stop before that happens.
size=$(git ls-files -z | xargs -0 cat | wc -c)
echo "Repository: $((size / 1000000)) MB of the 50 MB the CDN allows"
if [ "$size" -gt 49000000 ]; then echo "Too big for the CDN: make some videos smaller first."; exit 1; fi
if [ "$1" = pages ]; then node build-pages.mjs "$(git rev-parse HEAD)"; exit; fi
for v in 8thwall mindar; do
  npx --yes esbuild@0.25 $v/app.js --bundle --minify --format=iife --target=es2020,safari15 --outfile=dist/$v.js --log-level=error --external:string_decoder --external:node-fetch --external:util --external:fs --external:path --external:crypto --external:buffer --external:os --external:worker_threads --external:perf_hooks \
    --alias:three=./vendor/three/three.module.min.js --alias:three/addons/renderers/CSS3DRenderer.js=./vendor/three/CSS3DRenderer.js
done
